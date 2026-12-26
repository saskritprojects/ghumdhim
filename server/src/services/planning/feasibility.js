import { haversineKm, estimateTravelHours } from './geo.js';

/**
 * Check whether selected destinations fit within available days.
 */
export function checkFeasibility({ destinations = [], days = 0, budget = 0 }) {
  const dayCount = Number(days) > 0 ? Number(days) : 0;
  const destCount = destinations.length;
  const issues = [];
  const warnings = [];

  const minDaysNeeded = Math.max(destCount, Math.ceil(destCount * 1.5));
  if (destCount === 0) {
    issues.push('Select at least one destination');
  } else if (dayCount > 0 && dayCount < destCount) {
    issues.push(
      `You selected ${destCount} destinations but only have ${dayCount} day(s). Need at least ${destCount} days.`
    );
  } else if (dayCount > 0 && dayCount < minDaysNeeded) {
    warnings.push(
      `Tight itinerary: ${dayCount} days for ${destCount} places. Consider ${minDaysNeeded}+ days.`
    );
  }

  let totalTravelHours = 0;
  for (let i = 0; i < destinations.length - 1; i += 1) {
    const a = destinations[i];
    const b = destinations[i + 1];
    const km = haversineKm(a.latitude, a.longitude, b.latitude, b.longitude);
    const hours = estimateTravelHours(km);
    if (Number.isFinite(hours)) totalTravelHours += hours;
  }

  const travelDaysEquiv = totalTravelHours / 8;
  if (dayCount > 0 && travelDaysEquiv > dayCount * 0.4) {
    warnings.push(
      `Estimated inter-destination travel is ~${Math.round(totalTravelHours)} hours — leave buffer days.`
    );
  }

  if (budget > 0 && dayCount > 0) {
    const estimated = destinations.reduce((sum, d) => {
      const daily = Number(d.estimatedDailyBudget) || 0;
      return sum + daily * Math.max(1, Math.floor(dayCount / Math.max(1, destCount)));
    }, 0);
    if (estimated > budget * 1.25) {
      warnings.push('Estimated destination costs may exceed your budget');
    }
  }

  return {
    feasible: issues.length === 0,
    issues,
    warnings,
    minDaysNeeded,
    estimatedTravelHours: Math.round(totalTravelHours * 10) / 10,
  };
}
