import type { SeasonPhase } from '../conditioning/types';

export type RoadmapDurationMonths = 3 | 6 | 12;

export type RoadmapTemplateId =
  | 'rehab_to_run'
  | 'fat_loss_recomp'
  | 'strength_hypertrophy'
  | 'sport_season';

export interface PhaseGateCriterion {
  id: string;
  label: string;
  metricHint: string;
  passed: boolean;
}

export interface RoadmapPhaseItem {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  startWeek: number;
  endWeek: number;
  nasmPhase: 1 | 2 | 3 | 4 | 5;
  seasonPhase: SeasonPhase;
  weeklyGymTarget: number;
  weeklySportOrCardioTarget: number;
  rpeRange: string;
  focusSummary: string;
  keyMilestones: string[];
  nutritionCue: string;
  gates: PhaseGateCriterion[];
  status: 'completed' | 'active' | 'upcoming';
}

export interface ClientRoadmapState {
  durationMonths: RoadmapDurationMonths;
  templateId: RoadmapTemplateId;
  startDate: string;
  currentWeek: number;
  overallGoal: string;
  phases: RoadmapPhaseItem[];
}

export interface RoadmapSummaryMetrics {
  totalWeeks: number;
  progressPct: number;
  activePhase: RoadmapPhaseItem;
  activePhaseIndex: number;
  passedGatesCount: number;
  totalGatesCount: number;
  canAdvancePhase: boolean;
  nextPhase: RoadmapPhaseItem | null;
  totalGatesPassedAll: number;
  totalGatesAll: number;
}
