import { Coord } from '../data/fixtures';

// Real distance math instead of a fixed etaMin per mechanic fixture —
// makes the dispatch/matching screens react to actual coordinates
// instead of always showing the same canned numbers.
export function haversineMiles(a: Coord, b: Coord): number {
  const R = 3958.8; // Earth radius, miles
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(h));
}

/** Rough road-speed ETA — a service truck isn't making highway time on
 * every leg, so this errs toward a realistic average rather than a
 * straight-line best case. */
export function estimateEtaMin(distanceMiles: number, avgMph = 32): number {
  return Math.max(3, Math.round((distanceMiles / avgMph) * 60));
}
