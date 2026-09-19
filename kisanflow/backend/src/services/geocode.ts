import { haversineKm, roundKm } from '../utils/geo.ts';

/**
 * Offline district-centroid lookup for Haryana (and a few neighbours).
 * Used to place a farmer on the map from their district/village so we can
 * compute real distances to procurement centres — with zero external API calls.
 * This keeps centre discovery working fully offline (a core requirement for
 * rural / low-connectivity deployment).
 */
export const DISTRICT_CENTROIDS: Record<string, { lat: number; lng: number }> = {
  Karnal: { lat: 29.6857, lng: 76.9905 },
  Panipat: { lat: 29.3909, lng: 76.9635 },
  Kurukshetra: { lat: 29.9695, lng: 76.8783 },
  Ambala: { lat: 30.3782, lng: 76.7767 },
  Sonipat: { lat: 28.9931, lng: 77.0151 },
  Kaithal: { lat: 29.801, lng: 76.3998 },
  Yamunanagar: { lat: 30.129, lng: 77.2674 },
  Hisar: { lat: 29.1492, lng: 75.7217 },
  Rohtak: { lat: 28.8955, lng: 76.6066 },
  Jind: { lat: 29.3162, lng: 76.314 },
  Panchkula: { lat: 30.6942, lng: 76.8606 },
  Fatehabad: { lat: 29.5152, lng: 75.4554 },
};

export const HARYANA_DISTRICTS = Object.keys(DISTRICT_CENTROIDS);

/** Small deterministic hash so a given village name always maps to the same spot. */
function hash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * Resolve an approximate lat/lng for a farmer from district + village.
 * Adds a small, stable offset per village so distances feel realistic and
 * two villages in the same district are not identical. Falls back to Karnal
 * if the district is unknown (never throws — safe for any user input).
 */
export function geocodeFarmer(
  district: string,
  village: string,
): { lat: number; lng: number; usedFallback: boolean } {
  const base = DISTRICT_CENTROIDS[district];
  const usedFallback = !base;
  const centroid = base ?? DISTRICT_CENTROIDS.Karnal;
  const h = hash(`${district}|${village}`);
  // Offset up to ~0.12 deg (~13 km) deterministically from the village name.
  const dLat = ((h % 240) - 120) / 1000;
  const dLng = (((h >> 8) % 240) - 120) / 1000;
  return { lat: centroid.lat + dLat, lng: centroid.lng + dLng, usedFallback };
}

export { haversineKm, roundKm };
