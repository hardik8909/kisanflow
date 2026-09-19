// -----------------------------------------------------------------------------
// Display constants — the presentation layer's lookup tables. These decide how
// operational states and domain values are labelled and coloured across the UI,
// so a "high load" centre or a "processing" token looks the same everywhere.
// -----------------------------------------------------------------------------

import type { CentreStatus, Crop, ProcurementStage, QueueStatus } from './types';

/** Haryana districts KisanFlow can place on the map (mirrors backend geocode). */
export const HARYANA_DISTRICTS = [
  'Karnal',
  'Panipat',
  'Kurukshetra',
  'Ambala',
  'Sonipat',
  'Kaithal',
  'Yamunanagar',
  'Hisar',
  'Rohtak',
  'Jind',
  'Panchkula',
  'Fatehabad',
] as const;

/** Minimum Support Price (₹/quintal) — illustrative demo values, labelled as such. */
export const CROP_MSP: Record<Crop, number> = {
  Wheat: 2425,
  Paddy: 2300,
  Maize: 2225,
  Mustard: 5950,
  Cotton: 7521,
  Other: 2000,
};

export interface StatusMeta {
  label: string;
  /** Tailwind text colour class for the label. */
  text: string;
  /** Tailwind background + text for a solid pill. */
  pill: string;
  /** Tailwind background + text + ring for a soft badge. */
  soft: string;
  /** Hex for charts / inline dots. */
  hex: string;
}

export const CENTRE_STATUS: Record<CentreStatus, StatusMeta> = {
  normal: {
    label: 'Running normally',
    text: 'text-status-normal',
    pill: 'bg-status-normal text-white',
    soft: 'bg-forest-50 text-forest-700 ring-1 ring-forest-100',
    hex: '#2f6a4a',
  },
  busy: {
    label: 'Moderately busy',
    text: 'text-status-busy',
    pill: 'bg-status-busy text-white',
    soft: 'bg-wheat-50 text-wheat-700 ring-1 ring-wheat-100',
    hex: '#b47f1f',
  },
  high_load: {
    label: 'Heavy load',
    text: 'text-status-high',
    pill: 'bg-status-high text-white',
    soft: 'bg-[#fbeae4] text-[#8f2f14] ring-1 ring-[#f1c9bc]',
    hex: '#b3401f',
  },
  closed: {
    label: 'Closed',
    text: 'text-status-closed',
    pill: 'bg-status-closed text-white',
    soft: 'bg-line/60 text-ink-muted ring-1 ring-line-strong',
    hex: '#6b736b',
  },
};

/** Short status word for tight badges (queue boards, chips). */
export const CENTRE_STATUS_SHORT: Record<CentreStatus, string> = {
  normal: 'Normal',
  busy: 'Busy',
  high_load: 'Heavy',
  closed: 'Closed',
};

export interface QueueStatusMeta {
  label: string;
  soft: string;
  hex: string;
}

export const QUEUE_STATUS: Record<QueueStatus, QueueStatusMeta> = {
  booked: { label: 'Booked', soft: 'bg-forest-50 text-forest-700 ring-1 ring-forest-100', hex: '#2f6a4a' },
  waiting: { label: 'Waiting', soft: 'bg-wheat-50 text-wheat-700 ring-1 ring-wheat-100', hex: '#b47f1f' },
  processing: { label: 'At counter', soft: 'bg-[#e7f7f0] text-forest-700 ring-1 ring-forest-200', hex: '#2f6a4a' },
  completed: { label: 'Completed', soft: 'bg-forest-600 text-white', hex: '#1f5438' },
  no_show: { label: 'No-show', soft: 'bg-line/60 text-ink-muted ring-1 ring-line-strong', hex: '#6b736b' },
};

/** Order and short descriptions for the eight procurement stages. */
export const STAGE_ORDER: ProcurementStage[] = [
  'registered',
  'slot_booked',
  'arrived',
  'processing',
  'quality_check',
  'procurement',
  'payment_initiated',
  'payment_completed',
];

export const STAGE_HINT: Record<ProcurementStage, string> = {
  registered: 'Farmer profile created on KisanFlow',
  slot_booked: 'A time slot and token are reserved',
  arrived: 'Checked in at the centre gate',
  processing: 'Being served at a procurement counter',
  quality_check: 'Grain moisture and quality inspected',
  procurement: 'Weighed and procured against MSP',
  payment_initiated: 'Payment released to the bank account',
  payment_completed: 'Money credited — procurement closed',
};
