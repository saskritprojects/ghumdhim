import { haversineKm, estimateTravelHours } from './geo.js';

/**
 * Check whether selected destinations fit within available days.
 */
export function checkFeasibility({ destinations = [], days = 3, budget = 0 }) {
  const dayCount = Math.max(1, Number(days) || 3);
  const destCount = destinations.length;
  const issues = [];
  const warnings = [];

  const minDaysNeeded = Math.max(destCount, Math.ceil(destCount * 1.5));
  if (destCount === 0) {
    issues.push('Select at least one destination');
  } else if (dayCount < destCount) {
    issues.push(
      `You selected ${destCount} destinations but only have ${dayCount} day(s). Need at least ${destCount} days.`
    );
  } else if (dayCount < minDaysNeeded) {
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
    totalTravelHours += Number.isFinite(hours) ? hours : 6;
  }

  const travelDaysEquiv = totalTravelHours / 8;
  if (travelDaysEquiv > dayCount * 0.4) {
    warnings.push(
      `Estimated inter-destination travel is ~${Math.round(totalTravelHours)} hours — leave buffer days.`
    );
  }

  if (budget > 0) {
    const estimated = destinations.reduce((sum, d) => {
      const daily = Number(d.estimatedDailyBudget) || 5000;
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
