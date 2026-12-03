export type CheckinReviewStatus = 'pending' | 'reviewed';

export type FormReviewRating = 'excellent' | 'minor_fix' | 'needs_correction';

export interface WeeklyCheckinEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weekLabel: string;
  painVas: number; // 0 - 10
  painRegion: string;
  painTrigger: string;
  sleepHours: number;
  sleepQuality: number; // 1 - 10
  fatigueScore: number; // 1 - 10
  trainingAdherencePct: number; // 0 - 100
  nutritionAdherencePct: number; // 0 - 100
  weightKg: number | null;
  videoExercise: string;
  videoUrl: string;
  clientNotes: string;
  reviewStatus: CheckinReviewStatus;
  formRating: FormReviewRating | null;
  coachStrengths: string;
  coachCues: string;
  coachLoadAdjustment: string;
  reviewedAt: string | null;
}

export interface ClientCheckinState {
  entries: WeeklyCheckinEntry[];
  targetPainVas: number;
}

export interface CheckinSummary {
  totalCount: number;
  pendingCount: number;
  reviewedCount: number;
  latestVas: number | null;
  firstVas: number | null;
  vasDelta: number | null; // latest - first (negative = improved)
  painSpikeAlert: {
    active: boolean;
    severity: 'none' | 'warning' | 'danger';
    message: string;
  };
  avgSleepHours: number | null;
  avgFatigue: number | null;
  avgTrainingAdherence: number | null;
  avgNutritionAdherence: number | null;
}
