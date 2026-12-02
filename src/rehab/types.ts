export type RegionId =
  | 'neck_shoulder'
  | 'shoulder'
  | 'elbow'
  | 'wrist'
  | 'low_back'
  | 'hip'
  | 'knee'
  | 'ankle'
  | 'foot';

export type RehabPhase = 'inhibit' | 'lengthen' | 'activate' | 'integrate';

export type InjuryStage = 'acute' | 'subacute' | 'chronic';

export type EquipmentLevel = 'none' | 'band_ball' | 'gym';

export type TestOutcome = 'untested' | 'positive' | 'negative' | 'painful';

export type CyriaxState = 'none' | 'pain' | 'limited' | 'weak';

export interface RedFlagItem {
  id: string;
  label: string;
  severity: 'stop' | 'caution';
  advice: string;
}

export interface SubjectiveSymptom {
  id: string;
  label: string;
  category: 'quality' | 'trigger' | 'onset';
  pathologyWeights: Record<string, number>;
}

export interface ClinicalSpecialTest {
  id: string;
  regionId: RegionId;
  name: string;
  engName: string;
  purpose: string;
  howTo: string;
  positiveSign: string;
  isRedFlagTest?: boolean;
  redFlagWarning?: string;
  pathologyWeights: Record<string, number>;
}

export interface AnatomicalRegion {
  id: RegionId;
  name: string;
  shortName: string;
  engName: string;
  summary: string;
  bodyMapSide: 'front' | 'back' | 'both';
  mapPin: { x: number; y: number };
  redFlags: RedFlagItem[];
  symptoms: SubjectiveSymptom[];
}

export interface PathologyItem {
  id: string;
  regionId: RegionId;
  name: string;
  engName: string;
  shortSummary: string;
  mechanism: string;
  typicalSigns: string[];
  overactiveMuscles: string[];
  underactiveMuscles: string[];
  contraindicatedTags: string[];
  avoidMovements: string[];
  lifestyleTips: string[];
  requiresMedicalClearance?: boolean;
  medicalReferralNote?: string;
  linkedOhsaFlags?: string[];
  linkedStructures?: string[];
  recommendedExercises: {
    inhibit: string[];
    lengthen: string[];
    activate: string[];
    integrate: string[];
  };
}

export interface RehabExercise {
  id: string;
  name: string;
  engName: string;
  phase: RehabPhase;
  regions: RegionId[];
  level: 1 | 2 | 3;
  equipment: EquipmentLevel;
  targetMuscles: string;
  dosage: {
    acute: { sets: number; reps: string; tempo: string; rest: number };
    subacute: { sets: number; reps: string; tempo: string; rest: number };
    chronic: { sets: number; reps: string; tempo: string; rest: number };
  };
  cues: string[];
  faults: string[];
  regression: string;
  progression: string;
  isIsometric?: boolean;
  avoidIfTags?: string[];
  boostForStructures?: string[];
  boostForLifestyles?: string[];
}

export interface PersonalizationProfile {
  age: number;
  gender: 'male' | 'female';
  skeletalStructures: string[];
  lifestyleHabits: string[];
  vasPain: number;
  stage: InjuryStage;
  equipment: EquipmentLevel;
  notes: string;
}

export interface ClinicalScreeningState {
  regionId: RegionId;
  redFlagsChecked: string[];
  symptomsChecked: string[];
  cyriax: {
    arom: CyriaxState;
    prom: CyriaxState;
    resisted: CyriaxState;
  };
  testResults: Record<string, TestOutcome>;
}

export interface SuspectedPathologyMatch {
  pathology: PathologyItem;
  score: number;
  confidencePct: number;
  matchedEvidence: string[];
  referralAlert: boolean;
}

export interface ProtocolExerciseEntry {
  exercise: RehabExercise;
  phase: RehabPhase;
  sets: number;
  reps: string;
  tempo: string;
  rest: number;
  personalizationNote?: string;
  sourceReason: string;
}

export type ChronicCategory = 'cardiovascular' | 'metabolic' | 'respiratory';

export interface ChronicConditionItem {
  id: string;
  category: ChronicCategory;
  name: string;
  engName: string;
  shortSummary: string;
  requiresMedicalClearance: boolean;
  medicalClearanceNote: string;
  blockedTags: string[];
  avoidMovements: string[];
  fittVp: {
    warmupMinutes: number;
    cooldownMinutes: number;
    maxTargetRpe: number;
    minRestSeconds: number;
    repRangeGuide: string;
    cardioWeeklyTarget: string;
    sessionFrequency: string;
  };
  breathingAndPostureRules: string[];
  stopExerciseCriteria: string[];
  lifestyleTips: string[];
  recommendedSupportExercises: string[];
  checksRequired: Array<'bp' | 'glucose' | 'beta_blocker' | 'inhaler' | 'neuropathy'>;
}

export interface ChronicVitalsGate {
  selectedConditionIds: string[];
  medicalClearanceConfirmed: boolean;
  takingBetaBlocker: boolean;
  hasInhalerReady: boolean;
  hasDiabeticNeuropathy: boolean;
  preBpSystolic: number | null;
  preBpDiastolic: number | null;
  preBloodGlucose: number | null;
}

export interface ChronicModifierSummary {
  conditions: ChronicConditionItem[];
  gateStatus: 'clear' | 'caution' | 'stop_hold';
  gateAlerts: string[];
  blockedTags: string[];
  avoidMovements: string[];
  fittVp: {
    warmupMinutes: number;
    cooldownMinutes: number;
    maxTargetRpe: number;
    minRestSeconds: number;
    repRangeGuide: string;
    intensityMethod: string;
    cardioWeeklyTarget: string;
    sessionFrequency: string;
  };
  breathingRules: string[];
  stopCriteria: string[];
  lifestyleTips: string[];
  supportExerciseIds: string[];
}

export interface GeneratedRehabProtocol {
  createdAt: string;
  pathologies: PathologyItem[];
  chronicSummary: ChronicModifierSummary | null;
  profile: PersonalizationProfile;
  safetyStatus: 'clear' | 'caution' | 'stop_refer';
  safetyMessages: string[];
  personalizationReasons: string[];
  phases: Record<RehabPhase, ProtocolExerciseEntry[]>;
  excludedNotes: string[];
  avoidMovements: string[];
  lifestyleChecklist: string[];
  estimatedMinutes: number;
  totalExercises: number;
}

export interface RehabHistoryRecord {
  id: string;
  date: string;
  mode: 'diagnosed' | 'screened';
  regionIds: RegionId[];
  pathologyIds: string[];
  pathologyNames: string[];
  chronicConditionNames?: string[];
  vasPain: number;
  stage: InjuryStage;
  positiveTests: string[];
  safetyStatus: 'clear' | 'caution' | 'stop_refer';
  protocolSummary: string;
  exerciseCount: number;
  note: string;
}

export interface ClientRehabState {
  mode: 'screened' | 'diagnosed' | 'chronic';
  activeRegionId: RegionId;
  screening: ClinicalScreeningState;
  selectedPathologyIds: string[];
  chronic: ChronicVitalsGate;
  profile: PersonalizationProfile;
  history: RehabHistoryRecord[];
  lastProtocol?: GeneratedRehabProtocol;
}
