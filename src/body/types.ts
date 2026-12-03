export interface BodyMeasurementLog {
  id: string;
  date: string;
  weightKg: number;
  bodyFatPct: number | null;
  waistCm: number | null;
  hipCm: number | null;
  chestCm: number | null;
  thighCm: number | null;
  armCm: number | null;
  note: string;
}

export type PhotoAngle = 'front' | 'side' | 'back';

export interface PhotoAdjustments {
  zoom: number; // 100 - 220 (%)
  panX: number; // -40 - 40 (%)
  panY: number; // -40 - 40 (%)
  rotateDeg: number; // -15 - 15 (deg)
  flipX: boolean;
  brightness: number; // 70 - 140 (%)
  contrast: number; // 80 - 135 (%)
  saturate: number; // 70 - 130 (%)
}

export interface ProgressPhotoEntry {
  id: string;
  date: string;
  label: string;
  angle: PhotoAngle;
  weightKg: number | null;
  imageDataUrl: string;
  note: string;
  adjust?: PhotoAdjustments;
}

export interface ClientBodyProgressState {
  targetWeightKg: number | null;
  targetBodyFatPct: number | null;
  targetWaistCm: number | null;
  logs: BodyMeasurementLog[];
  photos: ProgressPhotoEntry[];
  compareLeftId: string | null;
  compareRightId: string | null;
  compareSliderPct: number;
}

export interface BodyProgressSummary {
  latest: BodyMeasurementLog | null;
  first: BodyMeasurementLog | null;
  weightDelta: number | null;
  bodyFatDelta: number | null;
  latestLeanMassKg: number | null;
  leanMassDelta: number | null;
  waistDelta: number | null;
  bmi: number | null;
  whr: number | null;
  goalWeightProgressPct: number | null;
}
