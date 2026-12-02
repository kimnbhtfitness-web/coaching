import type { EquipmentLevel, RegionId } from '../rehab/types';

export type SportCategory =
  | 'racket_rotational'
  | 'rotational_precision'
  | 'endurance_cyclic'
  | 'field_court_combat';

export type SeasonPhase = 'off_season' | 'pre_season' | 'in_season' | 'taper';

export type AthleteLevel = 'recreational' | 'semi_pro' | 'competitive';

export type ConditioningGoal =
  | 'balanced'
  | 'strength_foundation'
  | 'explosive_power'
  | 'agility_cod'
  | 'rsa_endurance'
  | 'injury_prevention';

export type ConditioningBlockKey = 'ramp_prehab' | 'power_saq' | 'strength' | 'esd';

export interface SportDrill {
  id: string;
  name: string;
  engName: string;
  block: 'power_saq' | 'strength' | 'esd';
  equipment: EquipmentLevel;
  level: 1 | 2 | 3;
  targetQuality: string;
  planes: string;
  dosage: {
    off_season: { sets: number; reps: string; tempo: string; rest: number; rpe: number };
    pre_season: { sets: number; reps: string; tempo: string; rest: number; rpe: number };
    in_season: { sets: number; reps: string; tempo: string; rest: number; rpe: number };
    taper: { sets: number; reps: string; tempo: string; rest: number; rpe: number };
  };
  workRestRatio?: string;
  hrZoneTarget?: 'Z2' | 'Z3' | 'Z4' | 'Z5';
  cues: string[];
  faults: string[];
  regression: string;
  progression: string;
  avoidIfTags?: string[];
  safeAlternativeId?: string;
  boostForGoals?: ConditioningGoal[];
}

export interface SportProfile {
  id: string;
  category: SportCategory;
  name: string;
  engName: string;
  summary: string;
  energySystems: {
    atpPcPct: number;
    glycolyticPct: number;
    aerobicPct: number;
  };
  dominantPlanes: string;
  keyPhysicalQualities: string[];
  highRiskRegions: RegionId[];
  riskInjurySummary: string;
  prehabExerciseIds: string[];
  powerSaqDrillIds: string[];
  strengthDrillIds: string[];
  esdDrillIds: string[];
  recommendedBenchmarks: {
    primaryTest: string;
    targetRecreational: string;
    targetCompetitive: string;
  };
  recoveryTips: string[];
}

export interface AthleteBenchmarks {
  broadJumpCm: number | null;
  shuttle5105Sec: number | null;
  squatRatioBw: number | null;
  enduranceNote: string;
}

export interface ClientConditioningState {
  sportId: string;
  seasonPhase: SeasonPhase;
  level: AthleteLevel;
  sportDaysPerWeek: number;
  scDaysPerWeek: number;
  primaryGoal: ConditioningGoal;
  equipment: EquipmentLevel;
  maxHrOverride: number | null;
  restingHr: number | null;
  benchmarks: AthleteBenchmarks;
  notes: string;
}

export interface ConditioningExerciseEntry {
  id: string;
  name: string;
  engName: string;
  block: ConditioningBlockKey;
  targetQuality: string;
  sets: number;
  reps: string;
  tempo: string;
  rest: number;
  targetRpe: number;
  hrZoneLabel?: string;
  workRestRatio?: string;
  cues: string[];
  faults: string[];
  regression: string;
  progression: string;
  equipment: EquipmentLevel;
  level: 1 | 2 | 3;
  adaptationNote?: string;
  sourceReason: string;
}

export interface WeeklyScheduleDay {
  dayLabel: string;
  role: 'sport' | 'sc_primary' | 'sc_power' | 'recovery' | 'match_or_long';
  title: string;
  detail: string;
}

export interface HrZoneBand {
  zone: 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5';
  name: string;
  minBpm: number;
  maxBpm: number;
  pctRange: string;
  purpose: string;
}

export interface GeneratedConditioningPlan {
  createdAt: string;
  sport: SportProfile;
  state: ClientConditioningState;
  maxHr: number;
  hrZones: HrZoneBand[];
  useRpeOverHr: boolean;
  rpeCap: number;
  minRestFloor: number;
  safetyStatus: 'clear' | 'caution' | 'stop_hold';
  crossSafetyNotes: string[];
  swappedOrFilteredNotes: string[];
  individualizationReasons: string[];
  loadBalanceWarning?: string;
  blocks: Record<ConditioningBlockKey, ConditioningExerciseEntry[]>;
  weeklySchedule: WeeklyScheduleDay[];
  totalExercises: number;
  estimatedMinutes: number;
}
