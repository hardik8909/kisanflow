import type { Crop } from '../types.ts';

/**
 * Minimum Support Price (₹ per quintal), used to compute realistic demo
 * payment amounts on the procurement status page. Values are illustrative
 * (labelled as demo in the UI) and roughly reflect recent MSP announcements.
 */
export const CROP_MSP: Record<Crop, number> = {
  Wheat: 2425,
  Paddy: 2300,
  Maize: 2225,
  Mustard: 5950,
  Cotton: 7521,
  Other: 2000,
};

/** Acceptable moisture band per crop, used in quality-inspection notes. */
export const CROP_MOISTURE: Record<Crop, { min: number; max: number }> = {
  Wheat: { min: 10, max: 12 },
  Paddy: { min: 12, max: 17 },
  Maize: { min: 11, max: 14 },
  Mustard: { min: 6, max: 8 },
  Cotton: { min: 8, max: 12 },
  Other: { min: 10, max: 14 },
};

export function estimatePayment(crop: Crop, quantity: number): number {
  return Math.round(CROP_MSP[crop] * quantity);
}
