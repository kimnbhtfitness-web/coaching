export type TrainingDayType =
  | 'rest_recovery'
  | 'moderate_training'
  | 'heavy_or_match'
  | 'carb_load_taper';

export type SweatRateLevel = 'low' | 'moderate' | 'heavy_hot';

export type DietaryPreference =
  | 'vietnamese_home'
  | 'low_gi_clinical'
  | 'pescatarian'
  | 'plant_forward';

export interface ClientNutritionPersonalizationState {
  dayType: TrainingDayType;
  sweatRate: SweatRateLevel;
  dietaryPref: DietaryPreference;
  takingMetformin: boolean;
  hasKidneyRestriction: boolean;
  includeSportSync: boolean;
  includeRehabSync: boolean;
  customNotes: string;
  checkedMicroIds: string[];
}

export interface MicronutrientCatalogItem {
  id: string;
  name: string;
  engName: string;
  category: 'tendon_joint' | 'energy_sport' | 'cardio_metabolic' | 'recovery_nerve';
  targetDose: string;
  timing: string;
  baseRationale: string;
  vietnameseFoodSources: string[];
  supplementNote: string;
  cautionNote?: string;
}

export interface MicronutrientRecommendation extends MicronutrientCatalogItem {
  priority: 'critical' | 'high' | 'support';
  triggerReasons: string[];
}

export interface PeriWorkoutWindow {
  phase: 'pre' | 'intra' | 'post';
  label: string;
  timing: string;
  macroTarget: string;
  hydrationTarget: string;
  vietnameseExamples: string[];
  specialNote?: string;
}

export interface FoodRedFlag {
  id: string;
  title: string;
  sourceLabel: string;
  avoidList: string[];
  reason: string;
  swapWith: string;
}

export interface LabCheckSuggestion {
  id: string;
  marker: string;
  why: string;
  referenceHint: string;
}

export interface AdjustedMacroPlan {
  targetCalories: number;
  baseCalories: number;
  calorieDelta: number;
  proteinG: number;
  proteinPerKg: number;
  carbG: number;
  carbPerKg: number;
  fatG: number;
  fatPerKg: number;
  fiberG: number;
  sodiumMaxMg: number;
  potassiumTargetMg: number;
  dailyWaterMl: number;
  handPortions: {
    proteinPalms: number;
    veggieFists: number;
    carbCups: number;
    fatThumbs: number;
  };
  carbStrategyLabel: string;
  adjustmentReasons: string[];
}

export interface PersonalizedNutritionPlan {
  createdAt: string;
  state: ClientNutritionPersonalizationState;
  activeSportName: string | null;
  activeSeasonLabel: string | null;
  activePathologyNames: string[];
  activeChronicNames: string[];
  macroPlan: AdjustedMacroPlan;
  micronutrients: MicronutrientRecommendation[];
  periWorkout: PeriWorkoutWindow[];
  redFlags: FoodRedFlag[];
  labSuggestions: LabCheckSuggestion[];
  scopeDisclaimer: string;
}
