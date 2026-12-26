/**
 * Rule-based Nepal travel assistant (no external AI required).
 * Budget answers use live catalog prices when Mongo is available.
 */
import Hotel from '../../models/Hotel.js';
import Activity from '../../models/Activity.js';
import Guide from '../../models/Guide.js';
import { publicListingFilter, publicHotelFilter } from '../../utils/listingFilter.js';

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

async function catalogBudgetReply() {
  try {
    const [hotels, activities, guides] = await Promise.all([
      Hotel.find(await publicHotelFilter()).select('pricePerNight').lean(),
      Activity.find(publicListingFilter()).select('price').lean(),
      Guide.find(publicListingFilter()).select('dailyRate').lean(),
    ]);
    const hotelPrices = hotels
      .map((item) => Number(item.pricePerNight))
      .filter((n) => n > 0);
    const activityPrices = activities
      .map((item) => Number(item.price))
      .filter((n) => n > 0);
    const guideRates = guides
      .map((item) => Number(item.dailyRate))
      .filter((n) => n > 0);
    const parts = [];
    if (hotelPrices.length) {
      parts.push(
        `listed hotel nights currently range from NPR ${Math.min(...hotelPrices).toLocaleString()} to NPR ${Math.max(...hotelPrices).toLocaleString()} (median NPR ${median(hotelPrices).toLocaleString()})`
      );
    }
    if (activityPrices.length) {
      parts.push(
        `activity prices range from NPR ${Math.min(...activityPrices).toLocaleString()} to NPR ${Math.max(...activityPrices).toLocaleString()} (median NPR ${median(activityPrices).toLocaleString()})`
      );
    }
    if (guideRates.length) {
      parts.push(
        `listed guide daily rates range from NPR ${Math.min(...guideRates).toLocaleString()} to NPR ${Math.max(...guideRates).toLocaleString()} (median NPR ${median(guideRates).toLocaleString()})`
      );
    }
    if (!parts.length) {
      return 'Live catalog prices are not available right now. Open hotel, activity, and guide listings for current rates.';
    }
    return `From the current GhumDhim catalog, ${parts.join('; ')}. Transport, permits, and meals depend on your route — check each listing for the exact rate.`;
  } catch {
    return 'Live catalog prices are not available right now. Open hotel, activity, and guide listings for current rates.';
  }
}

export async function chat({ message, context = {} }) {
  const text = String(message || '').trim();
  const lower = text.toLowerCase();
  const sources = [];
  const snippets = [];

  if (context.destinationName) {
    snippets.push(`Destination focus: ${context.destinationName}`);
  }
  if (context.tripTitle) {
    snippets.push(`Trip: ${context.tripTitle}`);
  }
  if (context.budget) {
    snippets.push(`Budget context: NPR ${context.budget}`);
  }
  if (Array.isArray(context.interests) && context.interests.length) {
    snippets.push(`Interests: ${context.interests.join(', ')}`);
  }

  let reply;

  if (!text) {
    reply =
      'Ask me anything about travelling in Nepal — destinations, seasons, budgets, hotels, or guides.';
  } else if (/budget|cost|price|expensive|cheap|npr|rupee/i.test(lower)) {
    reply = await catalogBudgetReply();
    sources.push({ type: 'catalog', label: 'Live listing prices' });
  } else if (/trek|trekking|everest|annapurna|langtang|manaslu/i.test(lower)) {
    reply =
      'Popular treks: Annapurna Circuit / Base Camp (varied difficulty, tea-house lodges), Everest Base Camp (higher altitude, fly into Lukla), and Langtang (closer to Kathmandu). Best seasons are usually March–May and September–November. Pack layers, broken-in boots, and altitude awareness — ascend gradually and consider Diamox after consulting a doctor.';
    sources.push({ type: 'tip', label: 'Trekking basics' });
  } else if (/pokhara|lake|sarangkot|fewa/i.test(lower)) {
    reply =
      'Pokhara is ideal for lakeside relaxation, paragliding, and as a gateway to Annapurna treks. Stay around Lakeside for restaurants and boat rides on Phewa Lake; visit Sarangkot early for sunrise mountain views. Pair with a day trip to World Peace Pagoda or Begnas Lake.';
    if (context.destinationName) sources.push({ type: 'context', label: context.destinationName });
  } else if (/kathmandu|thamel|patan|bhaktapur|durbar/i.test(lower)) {
    reply =
      'Kathmandu Valley mixes heritage and chaos in the best way: explore Kathmandu, Patan, and Bhaktapur Durbar Squares, Swayambhunath, and Boudhanath. Base in Thamel for tourist services, or Patan for a calmer cultural stay. Allow at least 2–3 days before heading to the mountains.';
  } else if (/chitwan|safari|jungle|rhino|wildlife/i.test(lower)) {
    reply =
      'Chitwan National Park is Nepal’s classic wildlife stop — jeep safaris, canoe rides, and guided walks (when permitted). Stay in Sauraha. Combine well after trekking as a warmer lowland contrast. Book activities with licensed operators and follow park rules.';
  } else if (/season|weather|month|when to (go|visit)|monsoon/i.test(lower)) {
    reply =
      'Peak seasons: spring (Mar–May) and autumn (Sep–Nov) for clear mountain views. Winter (Dec–Feb) is great for cities and Chitwan but cold at altitude. Monsoon (Jun–Aug) brings lush landscapes and fewer crowds, but landslides and flight delays are common — plan flexible buffers.';
  } else if (/hotel|stay|accommodation|lodge/i.test(lower)) {
    reply =
      'On GhumDhim you can browse verified hotels by destination, filter by price and amenities, then book rooms with clear cancellation policies. Lakeside Pokhara and Thamel Kathmandu fill up in peak season — book early. For treks, tea-houses are first-come; no luxury guarantees above certain altitudes.';
    sources.push({ type: 'product', label: 'Hotel browsing' });
  } else if (/guide|porter|language/i.test(lower)) {
    reply =
      'Licensed guides improve safety on treks and deepen cultural visits in cities. Filter by specialization (trekking, cultural, wildlife), languages, and daily rate. Confirm meeting point and itinerary before accepting a booking. Tips of 10–15% are appreciated for good service.';
    sources.push({ type: 'product', label: 'Guide browsing' });
  } else if (/visa|permit|tims|acap/i.test(lower)) {
    reply =
      'Most tourists get a visa on arrival at Tribhuvan Airport or apply online. Trekking areas often need permits (e.g. TIMS, Annapurna Conservation Area). Carry passport copies, passport photos, and cash for permit offices. Rules change — verify with official immigration/tourism sites before travel.';
  } else if (/festival|dashain|tihar|holi|event/i.test(lower)) {
    reply =
      'Major festivals like Dashain and Tihar transform cities with family gatherings and lights — wonderful to witness, but expect closures and busy transport. Check GhumDhim festival listings for dates overlapping your trip and add them to your itinerary days.';
  } else if (/itinerary|plan|days|schedule/i.test(lower)) {
    reply =
      'A simple starter plan: 2 days Kathmandu → 3–4 days Pokhara (or start a trek) → optional Chitwan wildlife. Use the trip planner to score destinations by interest, month, and budget, then regenerate if costs look high. Keep one buffer day for mountain flights.';
    if (context.tripTitle) {
      reply += ` For “${context.tripTitle}”, review each day’s transport blocks so travel time stays realistic.`;
    }
  } else if (/food|dal bhat|momos|cuisine/i.test(lower)) {
    reply =
      'Dal bhat is the fuel of Nepal — nutritious and often refillable. Try momos, Newari dishes in Kathmandu Valley, and thakali sets. On treks, menus shrink with altitude; carry snacks and stay hydrated. Tap water is not safe — use sealed bottles or purification.';
  } else if (/cancel|cancellation/i.test(lower)) {
    reply =
      'Booking cancellations on GhumDhim follow the provider’s policy snapshot taken at booking time. You can cancel from your Bookings page. If eligible for a refund, the system calculates the percentage based on policy cutoff hours, and an automated refund attempt is processed via Khalti. For disputes or assistance, you can also open a support ticket under the Support Tickets tab.';
    sources.push({ type: 'policy', label: 'Cancellation & Refunds' });
  } else if (/refund|money back/i.test(lower)) {
    reply =
      'Refunds are determined by the listing’s cancellation tiers. When a cancellation or rejected booking with completed payment occurs, GhumDhim triggers an automated Khalti gateway refund. Your updated invoice reflecting the refund is available under your Booking Invoices. If a refund is marked pending or you need manual review, our admin team can verify it via a Support Ticket.';
    sources.push({ type: 'policy', label: 'Refund Processing' });
  } else if (/khalti|payment|pay|invoice/i.test(lower)) {
    reply =
      'GhumDhim supports direct online payments via Khalti ePayment gateway. After payment, an official downloadable invoice PDF is automatically generated. You can view all transaction receipts and payment statuses in your Payments dashboard.';
    sources.push({ type: 'product', label: 'Payments & Invoices' });
  } else if (/ticket|support|helpdesk|contact admin|human/i.test(lower)) {
    reply =
      'You are currently in GhumDhim Support! For instant guidance, you can chat with me here. If your issue requires administrative action, account review, or payment reconciliation, switch to the "Support Tickets" tab above and click "New Ticket" to submit a formal helpdesk inquiry.';
    sources.push({ type: 'support', label: 'Support Helpdesk' });
  } else if (/reschedule|date change|change dates/i.test(lower)) {
    reply =
      'To change booking dates, go to your Bookings tab and submit a Reschedule request. The hotel, guide, or provider will review availability for the requested dates and either accept or decline. If unavailable, your original booking dates remain active.';
    sources.push({ type: 'product', label: 'Reschedule Workflow' });
  } else if (/verify|verification|license|document/i.test(lower)) {
    reply =
      'Hotels, guides, and activity providers require admin verification before public listings are displayed. Documents submitted during registration or profile setup are reviewed by GhumDhim administration. You can track verification status directly in your dashboard mast or profile.';
    sources.push({ type: 'admin', label: 'Provider Verification' });
  } else if (/hello|hi |namaste|hey/i.test(lower)) {
    reply =
      'Namaste! I am your GhumDhim travel and platform support assistant. Ask me about Nepal destinations, itineraries, booking policies, cancellations, refunds, or how to open a support ticket.';
  } else {
    reply =
      'Nepal rewards flexible plans: pair heritage cities with mountains or wildlife, watch seasonal weather, and book verified stays and guides through GhumDhim. If you have questions about bookings, refunds, or platform features, ask away or open a support ticket under the Support Tickets tab.';
  }

  if (snippets.length) {
    reply += `\n\n(Using your context: ${snippets.join('; ')})`;
  }

  return { reply, sources };
}
