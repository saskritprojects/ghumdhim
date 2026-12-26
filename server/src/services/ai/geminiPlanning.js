import {
  generateGeminiJson,
  isGeminiConfigured,
} from './geminiClient.js';

function cleanSentence(value, max = 280) {
  const text = String(value || '')
    .replace(/\s+/g, ' ')
    .replace(/[*_`#]/g, '')
    .trim();
  return text ? text.slice(0, max) : '';
}

function uniqueItems(items, max = 20) {
  const seen = new Set();
  const result = [];
  for (const value of items) {
    const item = cleanSentence(
      typeof value === 'string' ? value : value?.item,
      90
    );
    const key = item.toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    result.push({ item, checked: false });
    if (result.length >= max) break;
  }
  return result;
}

export async function enrichDestinationRecommendations(
  recommendations,
  prefs = {}
) {
  if (!isGeminiConfigured() || !recommendations?.length) {
    return { recommendations, provider: 'rules', model: null };
  }

  try {
    const input = recommendations.map((row, index) => ({
      index,
      name: row.name,
      score: row.score,
      category: row.category,
      region: row.region,
      estimatedDailyBudget: row.estimatedDailyBudget,
      ruleExplanation: row.explanation,
    }));
    const { data, model } = await generateGeminiJson({
      system:
        'You explain Nepal destination recommendations for GhumDhim. Return strict JSON only. Never change ranking, score, prices, names, or indexes. Write one concise, personalized plain-text sentence per destination (maximum 220 characters, no Markdown).',
      user: JSON.stringify({
        task: 'Improve each recommendation explanation using the traveller preferences.',
        traveller: {
          budgetNpr: prefs.budget || 0,
          days: prefs.days || 0,
          month: prefs.month || '',
          travellers: prefs.travellers || 1,
          interests: prefs.interests || [],
          travelStyle: prefs.travelStyle || '',
          startingLocation: prefs.startingLocation || '',
        },
        destinations: input,
        outputSchema: {
          explanations: [{ index: 0, explanation: 'plain sentence' }],
        },
      }),
      temperature: 0.45,
      maxOutputTokens: 1400,
    });

    const byIndex = new Map();
    for (const item of Array.isArray(data?.explanations)
      ? data.explanations
      : []) {
      const index = Number(item?.index);
      const explanation = cleanSentence(item?.explanation, 240);
      if (
        Number.isInteger(index) &&
        index >= 0 &&
        index < recommendations.length &&
        explanation
      ) {
        byIndex.set(index, explanation);
      }
    }

    return {
      recommendations: recommendations.map((row, index) => ({
        ...row,
        explanation: byIndex.get(index) || row.explanation,
      })),
      provider: byIndex.size ? 'gemini' : 'rules',
      model: byIndex.size ? model : null,
    };
  } catch (error) {
    console.warn('Gemini recommendation fallback:', error.message);
    return { recommendations, provider: 'rules', model: null };
  }
}

export async function enrichListingRecommendations(
  items,
  entityType,
  prefs = {}
) {
  if (!isGeminiConfigured() || !items?.length) {
    return { items, provider: 'rules', model: null };
  }

  try {
    const compact = items.map((item, index) => ({
      index,
      name: item.name,
      score: item.score,
      destination: item.destination || item.location || '',
      priceNpr:
        item.pricePerNight || item.dailyRate || item.price || item.pricePerDay || 0,
      rating: item.rating || 0,
      category: item.category || item.specialization || '',
      languages: item.languages || [],
      ruleExplanation: item.explanation || '',
    }));
    const { data, model } = await generateGeminiJson({
      system: `You explain ranked Nepal ${entityType} recommendations for GhumDhim. Return strict JSON only. Never change order, score, availability, prices, names, or indexes. Write one concise personalized plain-text sentence per item (maximum 220 characters, no Markdown).`,
      user: JSON.stringify({
        traveller: prefs,
        items: compact,
        outputSchema: {
          explanations: [{ index: 0, explanation: 'plain sentence' }],
        },
      }),
      temperature: 0.4,
      maxOutputTokens: 1200,
    });

    const byIndex = new Map();
    for (const value of Array.isArray(data?.explanations)
      ? data.explanations
      : []) {
      const index = Number(value?.index);
      const explanation = cleanSentence(value?.explanation, 240);
      if (
        Number.isInteger(index) &&
        index >= 0 &&
        index < items.length &&
        explanation
      ) {
        byIndex.set(index, explanation);
      }
    }

    return {
      items: items.map((item, index) => ({
        ...item,
        explanation: byIndex.get(index) || item.explanation,
      })),
      provider: byIndex.size ? 'gemini' : 'rules',
      model: byIndex.size ? model : null,
    };
  } catch (error) {
    console.warn(`Gemini ${entityType} recommendation fallback:`, error.message);
    return { items, provider: 'rules', model: null };
  }
}

export async function enrichItineraryDays(days, prefs = {}, retryCount = 0) {
  if (!days?.length) {
    return { days: days || [], provider: 'rules', model: null };
  }
  if (!isGeminiConfigured()) {
    return { days, provider: 'rules', model: null };
  }

  try {
    const compactDays = days.map((day) => ({
      dayNumber: day.dayNumber,
      destinationName: day.destinationName || '',
      items: (day.items || []).map((item) => ({
        type: item.type,
        title: item.title,
        startTime: item.startTime,
        endTime: item.endTime,
        location: item.location,
      })),
    }));
    const { data, model } = await generateGeminiJson({
      system:
        'You add practical narrative notes to an already validated Nepal itinerary. Return strict JSON only. Do not add, remove, reorder, or alter itinerary items, dates, times, costs, routes, bookings, or IDs. Provide one useful plain-text note per day, maximum 220 characters, no Markdown.',
      user: JSON.stringify({
        traveller: {
          budgetNpr: prefs.budget || 0,
          month: prefs.month || '',
          travellers: prefs.travellers || 1,
          interests: prefs.interests || [],
          travelStyle: prefs.travelStyle || '',
        },
        days: compactDays,
        outputSchema: {
          days: [{ dayNumber: 1, notes: 'practical day note' }],
        },
      }),
      temperature: 0.5,
      maxOutputTokens: 1600,
    });

    const noteByDay = new Map();
    for (const item of Array.isArray(data?.days) ? data.days : []) {
      const dayNumber = Number(item?.dayNumber);
      const note = cleanSentence(item?.notes, 240);
      if (Number.isInteger(dayNumber) && note) {
        noteByDay.set(dayNumber, note);
      }
    }
    if (!noteByDay.size && retryCount < 1) {
      return enrichItineraryDays(days, prefs, retryCount + 1);
    }

    return {
      days: days.map((day) => ({
        ...day,
        notes: noteByDay.get(day.dayNumber) || day.notes || '',
      })),
      provider: noteByDay.size ? 'gemini' : 'rules',
      model: noteByDay.size ? model : null,
    };
  } catch (error) {
    console.warn('Gemini itinerary fallback:', error.message);
    return { days, provider: 'rules', model: null };
  }
}

export async function enrichPackingList(
  baseChecklist,
  prefs = {},
  destinations = []
) {
  const base = uniqueItems(baseChecklist, 20);
  if (!isGeminiConfigured()) {
    return { checklist: base, provider: 'rules', model: null };
  }

  try {
    const { data, model } = await generateGeminiJson({
      system:
        'You create safe, practical packing suggestions for Nepal travel. Return strict JSON only. Suggest short item names, not explanations. Do not recommend prescription medicines or unsafe equipment. Maximum 12 suggestions.',
      user: JSON.stringify({
        traveller: {
          month: prefs.month || '',
          days: prefs.days || 0,
          travellers: prefs.travellers || 1,
          interests: prefs.interests || [],
          travelStyle: prefs.travelStyle || '',
        },
        destinations,
        requiredBaseItems: base.map((item) => item.item),
        outputSchema: { items: ['Short packing item'] },
      }),
      temperature: 0.35,
      maxOutputTokens: 700,
    });

    const suggestions = Array.isArray(data?.items) ? data.items : [];
    const checklist = uniqueItems([...base, ...suggestions], 20);
    return {
      checklist,
      provider: checklist.length > base.length ? 'gemini' : 'rules',
      model: checklist.length > base.length ? model : null,
    };
  } catch (error) {
    console.warn('Gemini packing fallback:', error.message);
    return { checklist: base, provider: 'rules', model: null };
  }
}
