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

export interface ProgressPhotoEntry {
  id: string;
  date: string;
  label: string;
  angle: PhotoAngle;
  weightKg: number | null;
  imageDataUrl: string;
  note: string;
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
