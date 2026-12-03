import {
  ANATOMICAL_REGIONS,
  CLINICAL_SPECIAL_TESTS,
  LIFESTYLE_HABIT_OPTIONS,
  REGION_MAP,
  SKELETAL_STRUCTURE_OPTIONS,
  getTestsByRegion,
} from './dataRegionsAndTests';
import { PATHOLOGY_CATALOG, PATHOLOGY_MAP } from './dataPathologies';
import { REHAB_EXERCISE_MAP } from './dataExercises';
import {
  CHRONIC_CATEGORY_META,
  CHRONIC_CONDITIONS_CATALOG,
} from './dataChronicConditions';
import {
  evaluateChronicModifiers,
  evaluateClinicalScreening,
  evaluateScreeningSafety,
  generatePersonalizedProtocol,
  getAllChronicConditionsCount,
  getAllExercisesCount,
  interpretCyriax,
} from './rehabEngine';
import type {
  ChronicCategory,
  ChronicVitalsGate,
  ClientRehabState,
  CyriaxState,
  EquipmentLevel,
  GeneratedRehabProtocol,
  InjuryStage,
  PersonalizationProfile,
  RegionId,
  RehabHistoryRecord,
  RehabPhase,
  TestOutcome,
} from './types';

export interface KNHostClient {
  id: string;
  name: string;
  age?: number;
  gender?: 'male' | 'female';
  weight?: number;
  height?: number;
  bodyFat?: number | string | null;
  goal?: string;
  activity?: number;
  nasmPhase?: number;
  assessment?: {
    ohsaFlags?: string[];
    parqFlags?: string[];
    injuryNotes?: string;
  };
  program?: {
    phase: number;
    sessions: Array<{
      id: string;
      name: string;
      focus: string;
      items: Array<{
        uid: string;
        exerciseId: string;
        sets: number;
        reps: string;
        tempo: string;
        rest: number;
        targetRpe: number;
      }>;
    }>;
  };
  rehab?: ClientRehabState;
  conditioning?: import('../conditioning/types').ClientConditioningState;
  nutritionPersonalization?: import('../nutrition/types').ClientNutritionPersonalizationState;
  roadmap?: import('../roadmap/types').ClientRoadmapState;
  bodyProgress?: import('../body/types').ClientBodyProgressState;
  checkins?: import('../checkin/types').ClientCheckinState;
  wearables?: {
    restingHr?: number;
    hrv?: number;
  };
}

export interface KNHostBridge {
  getActiveClient: () => KNHostClient | null;
  getRole: () => 'coach' | 'client';
  getCoachProfile: () => {
    brandName?: string;
    coachName?: string;
    slogan?: string;
    phone?: string;
    logoDataUrl?: string;
    accentColor?: string;
  };
  getExercises: () => Array<Record<string, unknown>>;
  saveState: () => void;
  renderMainViewport: () => void;
  showToast: (msg: string, type?: 'success' | 'warning' | 'error') => void;
  setView: (viewId: string) => void;
}

const PHASE_META: Record<
  RehabPhase,
  { order: string; title: string; eng: string; purpose: string }
> = {
  inhibit: {
    order: '01',
    title: 'Giải tỏa cơ quá tải',
    eng: 'Inhibit (SMR)',
    purpose: 'Giảm co cứng điểm kích hoạt và hạ trương lực cơ đang bù trừ quá mức.',
  },
  lengthen: {
    order: '02',
    title: 'Kéo giãn & Di động khớp',
    eng: 'Lengthen & Mobility',
    purpose: 'Khôi phục chiều dài cơ co ngắn, độ trượt dây thần kinh và biên độ khớp an toàn.',
  },
  activate: {
    order: '03',
    title: 'Kích hoạt & Tăng sức cơ sâu',
    eng: 'Activate (Isometric / Isolation)',
    purpose: 'Đánh thức nhóm cơ yếu bị ức chế và tái tạo khả năng chịu tải của gân–cơ.',
  },
  integrate: {
    order: '04',
    title: 'Tích hợp chức năng đời sống',
    eng: 'Integrate (Functional)',
    purpose: 'Đưa khớp và cơ về mẫu chuyển động đa khớp bền vững, phòng ngừa tái phát.',
  },
};

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Transient UI state (search, sub-tab, expanded exercise notes, client checkmarks)
const uiState = {
  subTab: 'workflow' as 'workflow' | 'history',
  catalogSearch: '',
  catalogRegionFilter: 'all' as 'all' | RegionId,
  chronicCategoryFilter: 'all' as 'all' | ChronicCategory,
  clientDoneExercises: new Set<string>(),
  expandedExerciseId: '' as string,
  expandedPathologyId: '' as string,
  retestNote: '',
};

function createDefaultChronicGate(): ChronicVitalsGate {
  return {
    selectedConditionIds: [],
    medicalClearanceConfirmed: false,
    takingBetaBlocker: false,
    hasInhalerReady: false,
    hasDiabeticNeuropathy: false,
    preBpSystolic: null,
    preBpDiastolic: null,
    preBloodGlucose: null,
  };
}

export function ensureClientRehabState(client: KNHostClient): ClientRehabState {
  if (client.rehab && client.rehab.screening && client.rehab.profile) {
    if (!client.rehab.chronic) {
      client.rehab.chronic = createDefaultChronicGate();
    }
    return client.rehab;
  }

  const ohsaFlags = client.assessment?.ohsaFlags || [];
  const inferredStructures: string[] = [];
  for (const opt of SKELETAL_STRUCTURE_OPTIONS) {
    if (opt.mappedOhsa && ohsaFlags.includes(opt.mappedOhsa)) {
      inferredStructures.push(opt.id);
    }
  }

  const inferredLifestyles: string[] = [];
  if (client.id === 'client-1') {
    inferredLifestyles.push('desk_worker', 'smartphone_neck');
  } else if (client.id === 'client-2') {
    inferredLifestyles.push('running_impact');
  }

  const defaultRegion: RegionId =
    client.id === 'client-2'
      ? 'knee'
      : ohsaFlags.includes('lowBackArch')
      ? 'low_back'
      : 'neck_shoulder';

  const defaultProfile: PersonalizationProfile = {
    age: Number(client.age) || 30,
    gender: client.gender === 'female' ? 'female' : 'male',
    skeletalStructures: inferredStructures,
    lifestyleHabits: inferredLifestyles,
    vasPain: 4,
    stage: 'subacute',
    equipment: 'band_ball',
    notes: client.assessment?.injuryNotes || '',
  };

  const defaultSelected =
    client.id === 'client-1'
      ? ['neck_upper_crossed', 'lb_mechanical_apt']
      : client.id === 'client-2'
      ? ['kn_pfps']
      : [];

  const rehabState: ClientRehabState = {
    mode: 'screened',
    activeRegionId: defaultRegion,
    screening: {
      regionId: defaultRegion,
      redFlagsChecked: [],
      symptomsChecked: [],
      cyriax: { arom: 'none', prom: 'none', resisted: 'none' },
      testResults: {},
    },
    selectedPathologyIds: defaultSelected,
    chronic: createDefaultChronicGate(),
    profile: defaultProfile,
    history:
      client.id === 'client-1'
        ? [
            {
              id: 'rh-init-1',
              date: new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10),
              mode: 'screened',
              regionIds: ['neck_shoulder', 'low_back'],
              pathologyIds: ['neck_upper_crossed', 'lb_mechanical_apt'],
              pathologyNames: [
                'Hội chứng Chéo Trên (Cổ rùa & Vai cuộn)',
                'Đau thắt lưng cơ học / Hội chứng Chéo Dưới (Võng lưng)',
              ],
              vasPain: 6,
              stage: 'subacute',
              positiveTests: ['Test sức bền cơ gập cổ sâu (DNF)', 'Modified Thomas Test (Cơ gập hông)'],
              safetyStatus: 'clear',
              protocolSummary: 'Phác đồ 4 bước giải tỏa cổ vai + ổn định cột sống trung lập',
              exerciseCount: 8,
              note: 'Đánh giá đầu vào — ngồi văn phòng >9h/ngày, mỏi gáy và lưng dưới cuối chiều.',
            },
          ]
        : [],
  };

  client.rehab = rehabState;
  return rehabState;
}

function renderBodyMapSvg(activeRegionId: RegionId, selectedPathologyIds: string[]): string {
  const selectedRegions = new Set<RegionId>(
    selectedPathologyIds
      .map((id) => PATHOLOGY_MAP[id]?.regionId)
      .filter((r): r is RegionId => Boolean(r))
  );

  const pins = ANATOMICAL_REGIONS.map((region) => {
    const isActive = region.id === activeRegionId;
    const hasSelected = selectedRegions.has(region.id);
    const fill = isActive ? '#10b981' : hasSelected ? '#f59e0b' : '#52525b';
    const r = isActive ? 8.5 : 6.5;
    return `
      <g
        role="button"
        tabindex="0"
        aria-label="Chọn vùng ${esc(region.name)}"
        onclick="window.KNRehab.selectRegion('${region.id}')"
        class="cursor-pointer"
      >
        ${
          isActive
            ? `<circle cx="${region.mapPin.x}" cy="${region.mapPin.y}" r="14" fill="#10b981" fill-opacity="0.22" />`
            : ''
        }
        <circle
          cx="${region.mapPin.x}"
          cy="${region.mapPin.y}"
          r="${r}"
          fill="${fill}"
          stroke="#ffffff"
          stroke-width="2"
        />
        <title>${esc(region.name)} (${esc(region.engName)})</title>
      </g>
    `;
  }).join('');

  return `
    <div class="relative flex flex-col items-center justify-center py-3 px-2 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800">
      <svg viewBox="0 0 220 360" class="w-full max-w-[215px] h-auto select-none" aria-label="Bản đồ giải phẫu 9 vùng cơ xương khớp">
        <!-- Đường trục giữa tham chiếu tư thế -->
        <line x1="110" y1="14" x2="110" y2="346" stroke="currentColor" stroke-opacity="0.14" stroke-dasharray="3 4" />
        <!-- Hình dáng giải phẫu tối giản (Head, Neck, Torso, Arms, Legs) -->
        <circle cx="110" cy="30" r="17" fill="none" stroke="currentColor" stroke-opacity="0.45" stroke-width="2" />
        <path
          d="M102 47 L102 62 L72 72 C64 75 60 83 58 92 L45 142 L38 180 C37 186 43 189 47 183 L59 144 L70 100 L76 164 L78 248 L76 322 L66 336 C65 340 72 342 82 341 L95 336 L96 250 L106 184 L114 184 L124 250 L125 336 L138 341 C148 342 155 340 154 336 L144 322 L142 248 L144 164 L150 100 L161 144 L173 183 C177 189 183 186 182 180 L175 142 L162 92 C160 83 156 75 148 72 L118 62 L118 47"
          fill="currentColor"
          fill-opacity="0.06"
          stroke="currentColor"
          stroke-opacity="0.4"
          stroke-width="1.8"
          stroke-linejoin="round"
        />
        <!-- Đường phân khu cột sống ngực & thắt lưng -->
        <line x1="84" y1="138" x2="136" y2="138" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.2" />
        <line x1="78" y1="176" x2="142" y2="176" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.2" />
        ${pins}
      </svg>
      <div class="mt-2 flex items-center justify-center gap-4 text-[11px] text-zinc-500 dark:text-zinc-400">
        <span><strong class="text-emerald-600 dark:text-emerald-400">Xanh:</strong> Đang kiểm tra</span>
        <span><strong class="text-amber-600 dark:text-amber-400">Vàng:</strong> Đã chọn bệnh lý</span>
      </div>
    </div>
  `;
}

function renderScreeningBranch(client: KNHostClient, rehab: ClientRehabState): string {
  const region = REGION_MAP[rehab.activeRegionId] || ANATOMICAL_REGIONS[0];
  const tests = getTestsByRegion(region.id);
  const safety = evaluateScreeningSafety(rehab.screening);
  const cyriaxInfo = interpretCyriax(rehab.screening.cyriax);
  const ohsaFlags = client.assessment?.ohsaFlags || [];
  const matches = evaluateClinicalScreening(rehab.screening, rehab.profile, ohsaFlags);
  const topMatches = matches.filter((m) => m.score > 0);

  const selectedRegions = new Set<RegionId>(
    rehab.selectedPathologyIds
      .map((id) => PATHOLOGY_MAP[id]?.regionId)
      .filter((r): r is RegionId => Boolean(r))
  );

  const cyriaxRows: Array<{
    key: 'arom' | 'prom' | 'resisted';
    title: string;
    desc: string;
  }> = [
    {
      key: 'arom',
      title: 'Chủ động (AROM)',
      desc: 'Khách tự cử động khớp hết tầm bình thường',
    },
    {
      key: 'prom',
      title: 'Thụ động (PROM)',
      desc: 'Khách thả lỏng, HLV nhẹ nhàng di chuyển khớp',
    },
    {
      key: 'resisted',
      title: 'Kháng lực đẳng trường (Resisted)',
      desc: 'Khách gồng giữ giữa tầm chống lực cản của HLV',
    },
  ];

  const cyriaxStates: Array<{ id: CyriaxState; label: string }> = [
    { id: 'none', label: 'Bình thường' },
    { id: 'pain', label: 'Có đau' },
    { id: 'limited', label: 'Hạn chế tầm' },
    { id: 'weak', label: 'Yếu rõ' },
  ];

  return `
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <!-- Cột trái: Bản đồ 9 vùng giải phẫu -->
      <aside class="xl:col-span-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 space-y-4">
        <div>
          <h2 class="text-base font-bold text-zinc-900 dark:text-zinc-50">Bước 1 · Chọn vùng giải phẫu</h2>
          <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Nhấn điểm trên hình hoặc chọn danh sách 9 vùng để mở bộ test lâm sàng tương ứng.
          </p>
        </div>

        ${renderBodyMapSvg(region.id, rehab.selectedPathologyIds)}

        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-1.5">
          ${ANATOMICAL_REGIONS.map((r) => {
            const isActive = r.id === region.id;
            const pathCount = PATHOLOGY_CATALOG.filter((p) => p.regionId === r.id).length;
            const testCount = CLINICAL_SPECIAL_TESTS.filter((t) => t.regionId === r.id).length;
            const hasSel = selectedRegions.has(r.id);
            return `
              <button
                type="button"
                onclick="window.KNRehab.selectRegion('${r.id}')"
                class="w-full min-h-[42px] px-3 py-2 rounded-lg text-left flex items-center justify-between gap-2 transition-colors border ${
                  isActive
                    ? 'bg-emerald-500/12 border-emerald-500/60 text-emerald-700 dark:text-emerald-300 font-semibold'
                    : 'bg-transparent border-zinc-200/80 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/70'
                }"
              >
                <span class="text-xs sm:text-sm truncate">${esc(r.name)}</span>
                <span class="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
                  ${hasSel ? 'Đã chọn · ' : ''}${testCount} test / ${pathCount} bệnh
                </span>
              </button>
            `;
          }).join('')}
        </div>
      </aside>

      <!-- Cột phải: Quy trình Test Lâm sàng 4 lớp cho vùng đang chọn -->
      <div class="xl:col-span-8 space-y-6">
        <!-- Tiêu đề vùng & Trạng thái an toàn -->
        <section class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-5">
          <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
            <div>
              <p class="text-xs text-zinc-500 dark:text-zinc-400">
                Sàng lọc vận động vùng giải phẫu · ${esc(region.engName)}
              </p>
              <h2 class="text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-50 mt-0.5">
                ${esc(region.name)}
              </h2>
              <p class="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                ${esc(region.summary)}
              </p>
            </div>
            <button
              type="button"
              onclick="window.KNRehab.resetRegionScreening()"
              class="h-9 px-3.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-200 whitespace-nowrap shrink-0 transition-colors"
            >
              Làm mới phiếu test
            </button>
          </div>

          <!-- LỚP 1A: SÀNG LỌC CỜ ĐỎ -->
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                01. Sàng lọc Cờ đỏ An toàn (Red Flags)
              </h3>
              <span class="text-xs text-zinc-500 dark:text-zinc-400">
                Bắt buộc hỏi trước khi làm test
              </span>
            </div>

            <div class="space-y-2">
              ${region.redFlags
                .map((rf) => {
                  const checked = rehab.screening.redFlagsChecked.includes(rf.id);
                  return `
                    <label class="flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      checked
                        ? rf.severity === 'stop'
                          ? 'bg-red-500/10 border-red-500/50 text-red-900 dark:text-red-200'
                          : 'bg-amber-500/10 border-amber-500/50 text-amber-900 dark:text-amber-200'
                        : 'bg-zinc-50/70 dark:bg-zinc-950/40 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }">
                      <input
                        type="checkbox"
                        ${checked ? 'checked' : ''}
                        onchange="window.KNRehab.toggleRedFlag('${rf.id}')"
                        class="mt-0.5 w-4 h-4 accent-red-600 rounded shrink-0"
                      />
                      <div class="min-w-0 flex-1">
                        <div class="text-xs sm:text-sm font-medium">
                          ${esc(rf.label)}
                          <span class="text-[11px] font-semibold ml-1.5 ${
                            rf.severity === 'stop'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }">
                            (${rf.severity === 'stop' ? 'Cờ đỏ dừng tải' : 'Cần thận trọng'})
                          </span>
                        </div>
                        ${
                          checked
                            ? `<p class="text-xs mt-1 font-medium">${esc(rf.advice)}</p>`
                            : ''
                        }
                      </div>
                    </label>
                  `;
                })
                .join('')}
            </div>

            ${
              safety.status !== 'clear'
                ? `
                <div class="p-3.5 rounded-lg border ${
                  safety.status === 'stop_refer'
                    ? 'bg-red-500/10 border-red-500/50 text-red-800 dark:text-red-200'
                    : 'bg-amber-500/10 border-amber-500/50 text-amber-900 dark:text-amber-200'
                }">
                  <p class="text-xs font-bold">
                    ${
                      safety.status === 'stop_refer'
                        ? 'CẢNH BÁO CỜ ĐỎ — Khuyến nghị thăm khám Bác sĩ chuyên khoa'
                        : 'LƯU Ý AN TOÀN — Hạn chế tải nặng & theo dõi triệu chứng'
                    }
                  </p>
                  <ul class="mt-1.5 space-y-1 text-xs list-disc pl-4">
                    ${safety.messages.map((m) => `<li>${esc(m)}</li>`).join('')}
                  </ul>
                </div>`
                : ''
            }
          </div>

          <!-- LỚP 1B: HỎI TRIỆU CHỨNG CHỦ QUAN -->
          <div class="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                02. Triệu chứng & Hành vi kích đau (Subjective)
              </h3>
              <span class="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                Đã chọn ${rehab.screening.symptomsChecked.length}/${region.symptoms.length}
              </span>
            </div>
            <div class="grid grid-cols-1 gap-2">
              ${region.symptoms
                .map((sym) => {
                  const checked = rehab.screening.symptomsChecked.includes(sym.id);
                  return `
                    <label class="flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-emerald-500/10 border-emerald-500/50 text-zinc-900 dark:text-zinc-50'
                        : 'bg-zinc-50/50 dark:bg-zinc-950/30 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/50'
                    }">
                      <input
                        type="checkbox"
                        ${checked ? 'checked' : ''}
                        onchange="window.KNRehab.toggleSymptom('${sym.id}')"
                        class="mt-0.5 w-4 h-4 accent-emerald-500 rounded shrink-0"
                      />
                      <span class="text-xs sm:text-sm leading-relaxed">${esc(sym.label)}</span>
                    </label>
                  `;
                })
                .join('')}
            </div>
          </div>

          <!-- LỚP 2: PHÂN LOẠI NGUỒN GỐC MÔ CYRIAX -->
          <div class="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
            <div>
              <h3 class="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                03. Phân biệt nhanh Mô Cơ/Gân hay Mô Khớp (Nguyên tắc Cyriax)
              </h3>
              <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Đánh dấu cảm giác của khách ở 3 kiểu vận động để xác định cấu trúc gây đau chính.
              </p>
            </div>
            <div class="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
              ${cyriaxRows
                .map((row) => {
                  const current = rehab.screening.cyriax[row.key];
                  return `
                    <div class="p-3 bg-zinc-50/40 dark:bg-zinc-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div class="min-w-0">
                        <p class="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100">${esc(row.title)}</p>
                        <p class="text-[11px] text-zinc-500 dark:text-zinc-400">${esc(row.desc)}</p>
                      </div>
                      <div class="inline-flex flex-wrap gap-1 p-1 rounded-lg bg-zinc-200/70 dark:bg-zinc-800/80 shrink-0">
                        ${cyriaxStates
                          .map(
                            (st) => `
                            <button
                              type="button"
                              onclick="window.KNRehab.setCyriax('${row.key}', '${st.id}')"
                              class="px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                                current === st.id
                                  ? st.id === 'none'
                                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-sm'
                                    : 'bg-amber-500 text-zinc-950 shadow-sm'
                                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                              }"
                            >
                              ${esc(st.label)}
                            </button>`
                          )
                          .join('')}
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
            <div class="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800">
              <p class="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Định hướng mô: ${esc(cyriaxInfo.title)}
              </p>
              <p class="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">
                ${esc(cyriaxInfo.explanation)}
              </p>
            </div>
          </div>

          <!-- LỚP 3: CỤM TEST LÂM SÀNG ĐẶC HIỆU -->
          <div class="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  04. Cụm Test Lâm sàng đặc hiệu — ${esc(region.name)} (${tests.length} test)
                </h3>
                <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Thực hiện 2–4 test để tăng độ chính xác (hạn chế dương tính giả từ 1 test đơn lẻ).
                </p>
              </div>
            </div>

            <div class="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
              ${tests
                .map((test) => {
                  const outcome: TestOutcome = rehab.screening.testResults[test.id] || 'untested';
                  const btnClass = (val: TestOutcome) => {
                    if (outcome !== val) {
                      return 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100';
                    }
                    if (val === 'positive') return 'bg-red-600 text-white shadow-sm';
                    if (val === 'painful') return 'bg-amber-500 text-zinc-950 shadow-sm';
                    if (val === 'negative') return 'bg-emerald-500 text-zinc-950 shadow-sm';
                    return 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-sm';
                  };

                  return `
                    <div class="p-4 bg-white dark:bg-zinc-900 space-y-2.5">
                      <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                        <div class="min-w-0 flex-1">
                          <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <h4 class="text-sm font-bold text-zinc-900 dark:text-zinc-50">${esc(test.name)}</h4>
                            <span class="text-xs text-zinc-500 dark:text-zinc-400">· ${esc(test.engName)}</span>
                            ${
                              test.isRedFlagTest
                                ? `<span class="text-xs font-semibold text-red-600 dark:text-red-400">· Test sàng lọc rủi ro cấu trúc</span>`
                                : ''
                            }
                          </div>
                          <p class="text-xs text-zinc-600 dark:text-zinc-400 mt-1">${esc(test.purpose)}</p>
                        </div>

                        <div class="inline-flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 shrink-0 self-start">
                          <button type="button" onclick="window.KNRehab.setTestOutcome('${test.id}', 'untested')" class="px-2.5 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${btnClass('untested')}">Chưa test</button>
                          <button type="button" onclick="window.KNRehab.setTestOutcome('${test.id}', 'negative')" class="px-2.5 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${btnClass('negative')}">Âm tính (-)</button>
                          <button type="button" onclick="window.KNRehab.setTestOutcome('${test.id}', 'painful')" class="px-2.5 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${btnClass('painful')}">Kích đau</button>
                          <button type="button" onclick="window.KNRehab.setTestOutcome('${test.id}', 'positive')" class="px-2.5 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${btnClass('positive')}">Dương tính (+)</button>
                        </div>
                      </div>

                      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
                        <div class="p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/70 dark:border-zinc-800/80">
                          <span class="font-semibold text-zinc-700 dark:text-zinc-300">Thao tác thực hiện:</span>
                          <p class="text-zinc-600 dark:text-zinc-400 mt-0.5 leading-relaxed">${esc(test.howTo)}</p>
                        </div>
                        <div class="p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/70 dark:border-zinc-800/80">
                          <span class="font-semibold text-zinc-700 dark:text-zinc-300">Dấu hiệu Dương tính (+):</span>
                          <p class="text-zinc-600 dark:text-zinc-400 mt-0.5 leading-relaxed">${esc(test.positiveSign)}</p>
                        </div>
                      </div>

                      ${
                        outcome === 'positive' && test.isRedFlagTest && test.redFlagWarning
                          ? `<p class="text-xs font-semibold text-red-600 dark:text-red-400 pt-1">Lưu ý an toàn: ${esc(test.redFlagWarning)}</p>`
                          : ''
                      }
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>

          <!-- LỚP 4: KẾT QUẢ ĐỐI KHỚP NHÓM VẤN ĐỀ NGHI NGỜ -->
          <div class="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <h3 class="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                05. Kết quả sàng lọc vận động & Nhóm vấn đề nghi ngờ
              </h3>
              <span class="text-xs text-zinc-500 dark:text-zinc-400">
                Định hướng chuyên môn tập luyện — không thay thế chẩn đoán y khoa
              </span>
            </div>

            ${
              topMatches.length === 0
                ? `
                <div class="p-4 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 text-xs text-zinc-500 dark:text-zinc-400">
                  Hãy tick ít nhất 1 triệu chứng hoặc kết quả test lâm sàng phía trên để hệ thống tự động đối khớp nhóm vấn đề nghi ngờ của vùng <strong>${esc(region.name)}</strong>.
                </div>`
                : `
                <div class="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                  ${topMatches
                    .map((match) => {
                      const isSelected = rehab.selectedPathologyIds.includes(match.pathology.id);
                      const levelLabel =
                        match.confidencePct >= 65
                          ? 'Độ khớp cao'
                          : match.confidencePct >= 35
                          ? 'Nghi ngờ trung bình'
                          : 'Theo dõi thêm';
                      const levelColor =
                        match.confidencePct >= 65
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : match.confidencePct >= 35
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-zinc-500 dark:text-zinc-400';

                      return `
                        <div class="p-4 bg-white dark:bg-zinc-900 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          <div class="min-w-0 flex-1 space-y-1.5">
                            <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <h4 class="text-sm font-bold text-zinc-900 dark:text-zinc-50">${esc(match.pathology.name)}</h4>
                              <span class="text-xs font-mono tabular-nums font-bold ${levelColor}">
                                · ${match.confidencePct}% (${levelLabel})
                              </span>
                              ${
                                match.referralAlert
                                  ? `<span class="text-xs font-semibold text-red-600 dark:text-red-400">· Nên phối hợp bác sĩ</span>`
                                  : ''
                              }
                            </div>
                            <p class="text-xs text-zinc-600 dark:text-zinc-400">${esc(match.pathology.shortSummary)}</p>
                            <div class="text-[11px] text-zinc-500 dark:text-zinc-400 pt-1">
                              <span class="font-semibold text-zinc-700 dark:text-zinc-300">Bằng chứng khớp:</span>
                              ${match.matchedEvidence.map((e) => esc(e)).join(' · ')}
                            </div>
                          </div>

                          <button
                            type="button"
                            onclick="window.KNRehab.togglePathology('${match.pathology.id}')"
                            class="h-9 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                              isSelected
                                ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-600'
                                : 'border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                            }"
                          >
                            ${isSelected ? 'Đã đưa vào Phác đồ' : 'Đưa vào Phác đồ'}
                          </button>
                        </div>
                      `;
                    })
                    .join('')}
                </div>`
            }
          </div>
        </section>
      </div>
    </div>
  `;
}

function renderDiagnosedBranch(rehab: ClientRehabState): string {
  const q = uiState.catalogSearch.trim().toLowerCase();
  const filtered = PATHOLOGY_CATALOG.filter((p) => {
    if (uiState.catalogRegionFilter !== 'all' && p.regionId !== uiState.catalogRegionFilter) {
      return false;
    }
    if (!q) return true;
    const regionName = REGION_MAP[p.regionId]?.name.toLowerCase() || '';
    return (
      p.name.toLowerCase().includes(q) ||
      p.engName.toLowerCase().includes(q) ||
      p.shortSummary.toLowerCase().includes(q) ||
      regionName.includes(q)
    );
  });

  return `
    <section class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-5">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h2 class="text-lg font-bold text-zinc-900 dark:text-zinc-50">
            Danh mục ${PATHOLOGY_CATALOG.length} Bệnh lý Cơ Xương Khớp theo 9 Vùng Giải phẫu
          </h2>
          <p class="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Chọn một hoặc nhiều bệnh lý khách đã có chẩn đoán (có thể chọn đa vùng cùng lúc — hệ thống sẽ tự lọc xung đột bài tập).
          </p>
        </div>
        <div class="w-full lg:w-80">
          <input
            type="search"
            value="${esc(uiState.catalogSearch)}"
            oninput="window.KNRehab.setCatalogSearch(this.value)"
            placeholder="Tìm bệnh lý (VD: thoát vị, cổ tay, bàn chân bẹt...)"
            class="w-full h-10 px-3.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100"
          />
        </div>
      </div>

      <!-- Bộ lọc tương tác 9 vùng -->
      <div class="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onclick="window.KNRehab.setCatalogRegion('all')"
          class="h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
            uiState.catalogRegionFilter === 'all'
              ? 'bg-emerald-500 text-zinc-950'
              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
          }"
        >
          Tất cả 9 vùng (${PATHOLOGY_CATALOG.length})
        </button>
        ${ANATOMICAL_REGIONS.map((r) => {
          const count = PATHOLOGY_CATALOG.filter((p) => p.regionId === r.id).length;
          const active = uiState.catalogRegionFilter === r.id;
          return `
            <button
              type="button"
              onclick="window.KNRehab.setCatalogRegion('${r.id}')"
              class="h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                active
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
              }"
            >
              ${esc(r.shortName)} (${count})
            </button>
          `;
        }).join('')}
      </div>

      ${
        filtered.length === 0
          ? `<div class="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400 border border-dashed border-zinc-300 dark:border-zinc-700 rounded-xl">Không tìm thấy bệnh lý phù hợp với từ khóa "${esc(uiState.catalogSearch)}".</div>`
          : `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${filtered
              .map((p) => {
                const isSelected = rehab.selectedPathologyIds.includes(p.id);
                const isPreviewOpen = uiState.expandedPathologyId === p.id;
                const regionName = REGION_MAP[p.regionId]?.name || p.regionId;
                const linkedExerciseCount =
                  p.recommendedExercises.inhibit.length +
                  p.recommendedExercises.lengthen.length +
                  p.recommendedExercises.activate.length +
                  p.recommendedExercises.integrate.length;
                const phaseLabels: Array<{ key: RehabPhase; label: string }> = [
                  { key: 'inhibit', label: '01 Giải tỏa' },
                  { key: 'lengthen', label: '02 Kéo giãn / Di động' },
                  { key: 'activate', label: '03 Kích hoạt / Sức mạnh' },
                  { key: 'integrate', label: '04 Tích hợp' },
                ];
                return `
                  <article class="p-4 rounded-xl border flex flex-col justify-between gap-3 transition-colors ${
                    isSelected
                      ? 'bg-emerald-500/8 border-emerald-500/60'
                      : 'bg-zinc-50/50 dark:bg-zinc-950/40 border-zinc-200 dark:border-zinc-800'
                  }">
                    <div class="space-y-2">
                      <div class="flex items-start justify-between gap-3">
                        <div class="min-w-0">
                          <p class="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                            ${esc(regionName)} · ${esc(p.engName)}
                            ${
                              p.requiresMedicalClearance
                                ? ' · <span class="text-amber-600 dark:text-amber-400 font-semibold">Cần lưu ý y khoa</span>'
                                : ''
                            }
                          </p>
                          <h3 class="text-sm font-bold text-zinc-900 dark:text-zinc-50 mt-0.5">${esc(p.name)}</h3>
                        </div>
                        <button
                          type="button"
                          onclick="window.KNRehab.togglePathology('${p.id}')"
                          class="h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-600'
                              : 'border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                          }"
                        >
                          ${isSelected ? 'Đã chọn' : 'Chọn'}
                        </button>
                      </div>
                      <p class="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">${esc(p.shortSummary)}</p>
                      <div class="pt-1 text-[11px] text-zinc-500 dark:text-zinc-400 space-y-0.5">
                        <p><strong class="text-zinc-700 dark:text-zinc-300">Cơ quá tải:</strong> ${esc(p.overactiveMuscles.join(', '))}</p>
                        <p><strong class="text-zinc-700 dark:text-zinc-300">Cơ cần kích hoạt:</strong> ${esc(p.underactiveMuscles.join(', '))}</p>
                      </div>
                      <div class="pt-1.5 flex items-center justify-between gap-2 border-t border-zinc-200/70 dark:border-zinc-800/70">
                        <span class="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                          Kho bài tập đặc hiệu: ${linkedExerciseCount} bài (4 pha CES)
                        </span>
                        <button
                          type="button"
                          onclick="window.KNRehab.togglePathologyPreview('${p.id}')"
                          class="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
                        >
                          ${isPreviewOpen ? 'Ẩn danh sách bài tập' : 'Xem bài tập'}
                        </button>
                      </div>
                      ${
                        isPreviewOpen
                          ? `
                          <div class="pt-2 space-y-1.5 text-[11px] text-zinc-600 dark:text-zinc-300 bg-white/80 dark:bg-zinc-900/70 rounded-lg p-2.5 border border-zinc-200 dark:border-zinc-800">
                            ${phaseLabels
                              .map((ph) => {
                                const names = p.recommendedExercises[ph.key]
                                  .map((id) => REHAB_EXERCISE_MAP[id]?.name || id)
                                  .filter(Boolean);
                                if (names.length === 0) return '';
                                return `<p><strong class="text-zinc-800 dark:text-zinc-100">${ph.label}:</strong> ${esc(names.join(' · '))}</p>`;
                              })
                              .join('')}
                          </div>`
                          : ''
                      }
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>`
      }
    </section>
  `;
}

function renderChronicBranch(client: KNHostClient, rehab: ClientRehabState): string {
  const chr = rehab.chronic;
  const summary = evaluateChronicModifiers(chr);
  const categories: ChronicCategory[] = ['cardiovascular', 'metabolic', 'respiratory'];
  const filtered = CHRONIC_CONDITIONS_CATALOG.filter(
    (c) => uiState.chronicCategoryFilter === 'all' || c.category === uiState.chronicCategoryFilter
  );

  return `
    <div class="space-y-6">
      <!-- LỚP 1: DANH MỤC BỆNH LÝ MẠN TÍNH TOÀN THÂN (ACSM / NASM SPECIAL POPULATIONS) -->
      <section class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-5">
        <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <div>
            <p class="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Lớp An toàn Toàn thân · Chuẩn ACSM & NASM Special Populations
            </p>
            <h2 class="text-lg font-bold text-zinc-900 dark:text-zinc-50 mt-0.5">
              01. Bệnh lý Mạn tính Toàn thân (Tim mạch · Huyết áp · Chuyển hóa · Hô hấp)
            </h2>
            <p class="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Chọn tình trạng nền của ${esc(client.name)} (có thể chọn kèm các bệnh xương khớp ở Nhánh A/B). Hệ thống sẽ tự động khóa trần RPE, thời gian nghỉ, khởi động–hạ nhiệt và lọc động tác cấm trên toàn giáo án.
            </p>
          </div>
          <div class="text-left lg:text-right shrink-0">
            <p class="text-xs font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
              Đang kích hoạt: ${chr.selectedConditionIds.length}/${CHRONIC_CONDITIONS_CATALOG.length} bệnh nền
            </p>
            ${
              summary
                ? `<p class="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400 mt-0.5">Trần RPE ≤ ${summary.fittVp.maxTargetRpe}/10 · Nghỉ ≥ ${summary.fittVp.minRestSeconds}s</p>`
                : `<p class="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">Chưa có giới hạn nội khoa toàn thân</p>`
            }
          </div>
        </div>

        <!-- Bộ lọc 3 nhóm bệnh mạn tính -->
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onclick="window.KNRehab.setChronicCategory('all')"
            class="h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              uiState.chronicCategoryFilter === 'all'
                ? 'bg-emerald-500 text-zinc-950'
                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
            }"
          >
            Tất cả 3 nhóm (${CHRONIC_CONDITIONS_CATALOG.length})
          </button>
          ${categories
            .map((cat) => {
              const meta = CHRONIC_CATEGORY_META[cat];
              const count = CHRONIC_CONDITIONS_CATALOG.filter((c) => c.category === cat).length;
              const active = uiState.chronicCategoryFilter === cat;
              return `
                <button
                  type="button"
                  onclick="window.KNRehab.setChronicCategory('${cat}')"
                  class="h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                  }"
                >
                  ${esc(meta.title)} (${count})
                </button>
              `;
            })
            .join('')}
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${filtered
            .map((cond) => {
              const isSelected = chr.selectedConditionIds.includes(cond.id);
              const catMeta = CHRONIC_CATEGORY_META[cond.category];
              return `
                <article class="p-4 rounded-xl border flex flex-col justify-between gap-3 transition-colors ${
                  isSelected
                    ? 'bg-emerald-500/8 border-emerald-500/60'
                    : 'bg-zinc-50/50 dark:bg-zinc-950/40 border-zinc-200 dark:border-zinc-800'
                }">
                  <div class="space-y-2">
                    <div class="flex items-start justify-between gap-3">
                      <div class="min-w-0">
                        <p class="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          ${esc(catMeta.title)} · ${esc(cond.engName)}
                          ${
                            cond.requiresMedicalClearance
                              ? ' · <span class="text-red-600 dark:text-red-400 font-semibold">Bắt buộc giấy Bác sĩ</span>'
                              : ''
                          }
                        </p>
                        <h3 class="text-sm font-bold text-zinc-900 dark:text-zinc-50 mt-0.5">${esc(cond.name)}</h3>
                      </div>
                      <button
                        type="button"
                        onclick="window.KNRehab.toggleChronicCondition('${cond.id}')"
                        class="h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-600'
                            : 'border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                        }"
                      >
                        ${isSelected ? 'Đã chọn' : 'Chọn'}
                      </button>
                    </div>
                    <p class="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">${esc(cond.shortSummary)}</p>
                    <div class="pt-1.5 border-t border-zinc-200/70 dark:border-zinc-800/70 text-[11px] font-mono tabular-nums text-zinc-600 dark:text-zinc-400 flex flex-wrap gap-x-3 gap-y-1">
                      <span>Trần RPE ≤ ${cond.fittVp.maxTargetRpe}/10</span>
                      <span>·</span>
                      <span>Nghỉ ≥ ${cond.fittVp.minRestSeconds}s</span>
                      <span>·</span>
                      <span>Warm-up ${cond.fittVp.warmupMinutes}' / Cool-down ${cond.fittVp.cooldownMinutes}'</span>
                    </div>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      </section>

      <!-- LỚP 2: CỔNG SÀNG LỌC Y KHOA & CHỈ SỐ SINH HIỆU ĐẦU BUỔI (PRE-SESSION GATE) -->
      <section class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-5">
        <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <div>
            <h2 class="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
              02. Cổng Sàng lọc Y khoa & Chỉ số Sinh hiệu đầu buổi (Pre-Session Gate)
            </h2>
            <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Kiểm tra giấy xác nhận bác sĩ, thuốc đang dùng, huyết áp và đường huyết trước khi bắt đầu buổi tập.
            </p>
          </div>
          ${
            summary
              ? `<span class="text-xs font-bold ${
                  summary.gateStatus === 'stop_hold'
                    ? 'text-red-600 dark:text-red-400'
                    : summary.gateStatus === 'caution'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }">
                  Trạng thái cổng an toàn: ${
                    summary.gateStatus === 'stop_hold'
                      ? 'TẠM HOÃN / CẦN BÁC SĨ'
                      : summary.gateStatus === 'caution'
                      ? 'CẦN LƯU Ý ĐIỀU CHỈNH'
                      : 'ĐẠT ĐIỀU KIỆN TẬP'
                  }
                </span>`
              : ''
          }
        </div>

        <!-- Nhập nhanh sinh hiệu trước buổi tập -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="space-y-1.5">
            <label class="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
              Huyết áp tâm thu trước tập (mmHg)
            </label>
            <input
              type="number"
              min="70"
              max="240"
              placeholder="VD: 128 (Hoãn nếu ≥ 180)"
              value="${chr.preBpSystolic ?? ''}"
              onchange="window.KNRehab.setChronicVital('preBpSystolic', this.value)"
              class="w-full h-10 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono tabular-nums text-sm"
            />
          </div>
          <div class="space-y-1.5">
            <label class="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
              Huyết áp tâm trương trước tập (mmHg)
            </label>
            <input
              type="number"
              min="40"
              max="150"
              placeholder="VD: 82 (Hoãn nếu ≥ 110)"
              value="${chr.preBpDiastolic ?? ''}"
              onchange="window.KNRehab.setChronicVital('preBpDiastolic', this.value)"
              class="w-full h-10 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono tabular-nums text-sm"
            />
          </div>
          <div class="space-y-1.5">
            <label class="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
              Đường huyết mao mạch trước tập (mg/dL)
            </label>
            <input
              type="number"
              min="40"
              max="450"
              placeholder="An toàn: 100 – 249 mg/dL"
              value="${chr.preBloodGlucose ?? ''}"
              onchange="window.KNRehab.setChronicVital('preBloodGlucose', this.value)"
              class="w-full h-10 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono tabular-nums text-sm"
            />
          </div>
        </div>

        <!-- 4 Checklist An toàn Nội khoa -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label class="flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
            chr.medicalClearanceConfirmed
              ? 'bg-emerald-500/10 border-emerald-500/50'
              : 'bg-zinc-50/50 dark:bg-zinc-950/30 border-zinc-200 dark:border-zinc-800'
          }">
            <input
              type="checkbox"
              ${chr.medicalClearanceConfirmed ? 'checked' : ''}
              onchange="window.KNRehab.toggleChronicFlag('medicalClearanceConfirmed')"
              class="mt-0.5 w-4 h-4 accent-emerald-500 rounded shrink-0"
            />
            <div class="text-xs leading-relaxed">
              <p class="font-semibold text-zinc-900 dark:text-zinc-100">Đã có giấy / xác nhận cho phép tập của Bác sĩ (Medical Clearance)</p>
              <p class="text-zinc-500 dark:text-zinc-400">Bắt buộc với Thiếu máu cơ tim, Hậu Nhồi máu cơ tim, Suy tim và COPD.</p>
            </div>
          </label>

          <label class="flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
            chr.takingBetaBlocker
              ? 'bg-amber-500/10 border-amber-500/50'
              : 'bg-zinc-50/50 dark:bg-zinc-950/30 border-zinc-200 dark:border-zinc-800'
          }">
            <input
              type="checkbox"
              ${chr.takingBetaBlocker ? 'checked' : ''}
              onchange="window.KNRehab.toggleChronicFlag('takingBetaBlocker')"
              class="mt-0.5 w-4 h-4 accent-amber-500 rounded shrink-0"
            />
            <div class="text-xs leading-relaxed">
              <p class="font-semibold text-zinc-900 dark:text-zinc-100">Đang dùng thuốc chẹn Beta (Beta-blocker)</p>
              <p class="text-zinc-500 dark:text-zinc-400">Hệ thống tự động bỏ qua %HRmax, điều khiển tải hoàn toàn theo RPE & Talk Test.</p>
            </div>
          </label>

          <label class="flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
            chr.hasInhalerReady
              ? 'bg-emerald-500/10 border-emerald-500/50'
              : 'bg-zinc-50/50 dark:bg-zinc-950/30 border-zinc-200 dark:border-zinc-800'
          }">
            <input
              type="checkbox"
              ${chr.hasInhalerReady ? 'checked' : ''}
              onchange="window.KNRehab.toggleChronicFlag('hasInhalerReady')"
              class="mt-0.5 w-4 h-4 accent-emerald-500 rounded shrink-0"
            />
            <div class="text-xs leading-relaxed">
              <p class="font-semibold text-zinc-900 dark:text-zinc-100">Đã mang sẵn ống xịt cắt cơn (Inhaler) ngay khu vực tập</p>
              <p class="text-zinc-500 dark:text-zinc-400">Kiểm tra bắt buộc trước buổi tập cho khách Hen suyễn / COPD.</p>
            </div>
          </label>

          <label class="flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
            chr.hasDiabeticNeuropathy
              ? 'bg-amber-500/10 border-amber-500/50'
              : 'bg-zinc-50/50 dark:bg-zinc-950/30 border-zinc-200 dark:border-zinc-800'
          }">
            <input
              type="checkbox"
              ${chr.hasDiabeticNeuropathy ? 'checked' : ''}
              onchange="window.KNRehab.toggleChronicFlag('hasDiabeticNeuropathy')"
              class="mt-0.5 w-4 h-4 accent-amber-500 rounded shrink-0"
            />
            <div class="text-xs leading-relaxed">
              <p class="font-semibold text-zinc-900 dark:text-zinc-100">Có tê bì / biến chứng thần kinh bàn chân (Tiểu đường)</p>
              <p class="text-zinc-500 dark:text-zinc-400">Tự động chặn bài bật nhảy & đi chân trần; ưu tiên tập ngồi/đạp xe bảo vệ bàn chân.</p>
            </div>
          </label>
        </div>

        ${
          summary && summary.gateAlerts.length > 0
            ? `
            <div class="p-4 rounded-lg border ${
              summary.gateStatus === 'stop_hold'
                ? 'bg-red-500/10 border-red-500/50 text-red-900 dark:text-red-200'
                : 'bg-amber-500/10 border-amber-500/50 text-amber-900 dark:text-amber-200'
            } space-y-1.5">
              <p class="text-xs font-bold">
                ${
                  summary.gateStatus === 'stop_hold'
                    ? 'CỔNG AN TOÀN ĐÃ CHẶN TẢI NẶNG — CẦN XỬ LÝ SINH HIỆU HOẶC XÁC NHẬN Y KHOA'
                    : 'LƯU Ý ĐẦU BUỔI TẬP (PRE-SESSION GATE)'
                }
              </p>
              <ul class="text-xs space-y-1 list-disc pl-4">
                ${summary.gateAlerts.map((a) => `<li>${esc(a)}</li>`).join('')}
              </ul>
            </div>`
            : ''
        }

        ${
          summary
            ? `
            <!-- LỚP 3: BẢNG THÔNG SỐ FITT-VP TỰ ĐỘNG & ÁP DỤNG VÀO GIÁO ÁN NASM OPT -->
            <div class="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 class="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    03. Thông số FITT-VP Tự động Áp dụng lên Giáo án NASM OPT
                  </h3>
                  <p class="text-xs text-zinc-500 dark:text-zinc-400">
                    Các giới hạn nghiêm ngặt nhất khi kết hợp ${summary.conditions.length} bệnh nền đã chọn.
                  </p>
                </div>
                <button
                  type="button"
                  onclick="window.KNRehab.applyChronicGuardrailsToProgram()"
                  class="h-9 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-zinc-950 text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
                >
                  Áp dụng Giới hạn lên Toàn bộ Giáo án NASM OPT
                </button>
              </div>

              <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums">
                <div class="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800">
                  <p class="text-[11px] font-sans text-zinc-500 dark:text-zinc-400">Trần cường độ RPE</p>
                  <p class="text-base font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">≤ ${summary.fittVp.maxTargetRpe}/10</p>
                </div>
                <div class="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800">
                  <p class="text-[11px] font-sans text-zinc-500 dark:text-zinc-400">Nghỉ tối thiểu giữa hiệp</p>
                  <p class="text-base font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">≥ ${summary.fittVp.minRestSeconds}s</p>
                </div>
                <div class="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800">
                  <p class="text-[11px] font-sans text-zinc-500 dark:text-zinc-400">Khởi động bắt buộc</p>
                  <p class="text-base font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">${summary.fittVp.warmupMinutes} phút</p>
                </div>
                <div class="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800">
                  <p class="text-[11px] font-sans text-zinc-500 dark:text-zinc-400">Hạ nhiệt bắt buộc</p>
                  <p class="text-base font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">${summary.fittVp.cooldownMinutes} phút</p>
                </div>
              </div>

              <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                <div class="p-3.5 rounded-lg bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200 dark:border-zinc-800 space-y-1.5">
                  <p class="font-bold text-zinc-900 dark:text-zinc-100">Định hướng Tải & Cardio điều trị (ACSM)</p>
                  <p class="text-zinc-600 dark:text-zinc-400"><strong>Đo cường độ:</strong> ${esc(summary.fittVp.intensityMethod)}</p>
                  <p class="text-zinc-600 dark:text-zinc-400"><strong>Kháng lực:</strong> ${esc(summary.fittVp.repRangeGuide)}</p>
                  <p class="text-zinc-600 dark:text-zinc-400"><strong>Cardio tuần:</strong> ${esc(summary.fittVp.cardioWeeklyTarget)}</p>
                  <p class="text-zinc-600 dark:text-zinc-400"><strong>Tần suất:</strong> ${esc(summary.fittVp.sessionFrequency)}</p>
                </div>
                <div class="p-3.5 rounded-lg bg-red-500/6 border border-red-500/35 space-y-1.5">
                  <p class="font-bold text-red-700 dark:text-red-400">04. Tiêu chuẩn Dừng tập Khẩn cấp (Tự đồng bộ sang Nhật ký buổi tập)</p>
                  <ul class="list-disc pl-4 space-y-1 text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    ${summary.stopCriteria.map((s) => `<li>${esc(s)}</li>`).join('')}
                  </ul>
                </div>
              </div>
            </div>`
            : ''
        }
      </section>
    </div>
  `;
}

function renderPersonalizationPanel(client: KNHostClient, rehab: ClientRehabState): string {
  const prof = rehab.profile;
  const vasLabel =
    prof.vasPain >= 7
      ? 'Đau nhiều — Ưu tiên giảm đau đẳng trường'
      : prof.vasPain >= 4
      ? 'Đau trung bình — Tập tải kiểm soát'
      : prof.vasPain >= 1
      ? 'Đau nhẹ / Mỏi — Tái lập sức bền mô'
      : 'Không đau — Phòng ngừa & Tối ưu vận động';

  const vasColor =
    prof.vasPain >= 7
      ? 'text-red-600 dark:text-red-400'
      : prof.vasPain >= 4
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-emerald-600 dark:text-emerald-400';

  const stages: Array<{ id: InjuryStage; label: string }> = [
    { id: 'acute', label: 'Cấp tính (Đau nhạy cảm)' },
    { id: 'subacute', label: 'Bán cấp (Giảm đau, còn cứng)' },
    { id: 'chronic', label: 'Mạn tính / Phục hồi chức năng' },
  ];

  const equipments: Array<{ id: EquipmentLevel; label: string }> = [
    { id: 'none', label: 'Tại nhà (Không dụng cụ)' },
    { id: 'band_ball', label: 'Dây kháng lực & Bóng / Ống lăn' },
    { id: 'gym', label: 'Đầy đủ phòng Gym' },
  ];

  return `
    <section class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-5">
      <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h2 class="text-lg font-bold text-zinc-900 dark:text-zinc-50">
            Hồ sơ Cá nhân hóa Phác đồ — ${esc(client.name)}
          </h2>
          <p class="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Hệ thống tự động tinh chỉnh bài tập, số hiệp, thời gian nghỉ và loại trừ rủi ro theo tuổi, giới tính, cấu trúc xương, thói quen sinh hoạt & thang đau VAS.
          </p>
        </div>
        <button
          type="button"
          onclick="window.KNRehab.syncFromClientProfile()"
          class="h-9 px-3.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-200 whitespace-nowrap shrink-0 transition-colors"
        >
          Đồng bộ Tuổi & OHSA học viên
        </button>
      </div>

      <!-- Hàng 1: Tuổi, Giới tính, Mức đau VAS, Giai đoạn, Dụng cụ -->
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div class="space-y-1.5">
          <label class="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">Độ tuổi (năm)</label>
          <input
            type="number"
            min="12"
            max="90"
            value="${prof.age}"
            onchange="window.KNRehab.updateProfileField('age', Number(this.value) || 30)"
            class="w-full h-10 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono tabular-nums text-sm"
          />
        </div>

        <div class="space-y-1.5">
          <label class="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">Giới tính sinh học</label>
          <div class="grid grid-cols-2 gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 h-10">
            <button
              type="button"
              onclick="window.KNRehab.updateProfileField('gender', 'male')"
              class="rounded-md text-xs font-semibold transition-colors ${
                prof.gender === 'male'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400'
              }"
            >Nam</button>
            <button
              type="button"
              onclick="window.KNRehab.updateProfileField('gender', 'female')"
              class="rounded-md text-xs font-semibold transition-colors ${
                prof.gender === 'female'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400'
              }"
            >Nữ</button>
          </div>
        </div>

        <div class="space-y-1.5">
          <label class="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">Giai đoạn tổn thương</label>
          <select
            onchange="window.KNRehab.updateProfileField('stage', this.value)"
            class="w-full h-10 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs sm:text-sm"
          >
            ${stages
              .map(
                (st) =>
                  `<option value="${st.id}" ${prof.stage === st.id ? 'selected' : ''}>${esc(st.label)}</option>`
              )
              .join('')}
          </select>
        </div>

        <div class="space-y-1.5">
          <label class="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">Dụng cụ sẵn có</label>
          <select
            onchange="window.KNRehab.updateProfileField('equipment', this.value)"
            class="w-full h-10 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs sm:text-sm"
          >
            ${equipments
              .map(
                (eq) =>
                  `<option value="${eq.id}" ${prof.equipment === eq.id ? 'selected' : ''}>${esc(eq.label)}</option>`
              )
              .join('')}
          </select>
        </div>
      </div>

      <!-- Thang đau VAS 0–10 -->
      <div class="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 space-y-2">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <label class="text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            Mức độ đau hiện tại (Thang điểm VAS 0–10)
          </label>
          <span class="text-xs sm:text-sm font-mono tabular-nums font-bold ${vasColor}">
            ${prof.vasPain}/10 · ${vasLabel}
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="10"
          step="1"
          value="${prof.vasPain}"
          oninput="window.KNRehab.updateProfileField('vasPain', Number(this.value))"
          class="w-full accent-emerald-500 cursor-pointer"
        />
        <div class="flex justify-between text-[11px] font-mono tabular-nums text-zinc-500">
          <span>0 (Không đau)</span>
          <span>3 (Ngưỡng tập êm)</span>
          <span>6 (Nhạy cảm)</span>
          <span>10 (Đau dữ dội)</span>
        </div>
      </div>

      <!-- Hàng 2: Cấu trúc xương & Tư thế + Thói quen sinh hoạt -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="space-y-2.5">
          <div class="flex items-baseline justify-between gap-2">
            <h3 class="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Cấu trúc xương & Tư thế (Đồng bộ OHSA)
            </h3>
            <span class="text-[11px] font-mono tabular-nums text-zinc-500">
              Đã chọn ${prof.skeletalStructures.length}
            </span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${SKELETAL_STRUCTURE_OPTIONS.map((opt) => {
              const active = prof.skeletalStructures.includes(opt.id);
              return `
                <button
                  type="button"
                  onclick="window.KNRehab.toggleProfileList('skeletalStructures', '${opt.id}')"
                  class="p-2.5 rounded-lg border text-left transition-colors ${
                    active
                      ? 'bg-emerald-500/12 border-emerald-500/60 text-zinc-900 dark:text-zinc-50'
                      : 'bg-zinc-50/50 dark:bg-zinc-950/30 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
                  }"
                >
                  <p class="text-xs font-semibold leading-snug">${esc(opt.label)}</p>
                  <p class="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 line-clamp-2">${esc(opt.desc)}</p>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <div class="space-y-2.5">
          <div class="flex items-baseline justify-between gap-2">
            <h3 class="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Thói quen sinh hoạt & Nghề nghiệp
            </h3>
            <span class="text-[11px] font-mono tabular-nums text-zinc-500">
              Đã chọn ${prof.lifestyleHabits.length}
            </span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${LIFESTYLE_HABIT_OPTIONS.map((opt) => {
              const active = prof.lifestyleHabits.includes(opt.id);
              return `
                <button
                  type="button"
                  onclick="window.KNRehab.toggleProfileList('lifestyleHabits', '${opt.id}')"
                  class="p-2.5 rounded-lg border text-left transition-colors ${
                    active
                      ? 'bg-emerald-500/12 border-emerald-500/60 text-zinc-900 dark:text-zinc-50'
                      : 'bg-zinc-50/50 dark:bg-zinc-950/30 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
                  }"
                >
                  <p class="text-xs font-semibold leading-snug">${esc(opt.label)}</p>
                  <p class="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 line-clamp-2">${esc(opt.desc)}</p>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderProtocolOutput(
  client: KNHostClient,
  rehab: ClientRehabState,
  protocol: GeneratedRehabProtocol,
  isClientRole: boolean
): string {
  const hasChronic = Boolean(protocol.chronicSummary && protocol.chronicSummary.conditions.length > 0);
  if (protocol.pathologies.length === 0 && !hasChronic) {
    return `
      <section class="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-8 text-center space-y-3">
        <h2 class="text-base font-bold text-zinc-900 dark:text-zinc-50">Chưa có bệnh lý nào được chọn để lập phác đồ</h2>
        <p class="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-xl mx-auto">
          Hãy thực hiện Test lâm sàng ở <strong>Nhánh B</strong>, chọn bệnh xương khớp ở <strong>Nhánh A (${PATHOLOGY_CATALOG.length} bệnh lý)</strong>, hoặc chọn <strong>Bệnh Mạn tính ACSM (${CHRONIC_CONDITIONS_CATALOG.length} nhóm bệnh)</strong> để hệ thống tự lập phác đồ.
        </p>
        ${
          !isClientRole
            ? `
            <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button type="button" onclick="window.KNRehab.setMode('diagnosed')" class="h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-zinc-950 text-xs font-bold whitespace-nowrap transition-colors">Mở Danh mục ${PATHOLOGY_CATALOG.length} Bệnh Xương khớp</button>
              <button type="button" onclick="window.KNRehab.setMode('chronic')" class="h-10 px-4 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-100 text-xs font-bold whitespace-nowrap transition-colors">Chọn Bệnh Mạn tính (ACSM)</button>
            </div>`
            : ''
        }
      </section>
    `;
  }

  const phasesOrder: RehabPhase[] = ['inhibit', 'lengthen', 'activate', 'integrate'];
  const cs = protocol.chronicSummary;

  return `
    <section id="rehab-protocol-output" class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-6">
      <!-- Đầu trang Phác đồ + Hành động chính -->
      <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-zinc-200 dark:border-zinc-800">
        <div class="space-y-1.5 min-w-0">
          <p class="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Phác đồ Phục hồi Cá nhân hóa chuẩn NASM CES${cs ? ' & ACSM Special Populations' : ''} · <span class="font-mono tabular-nums">${protocol.totalExercises} bài tập · ~${protocol.estimatedMinutes} phút/buổi${cs ? ` · Trần RPE ≤ ${cs.fittVp.maxTargetRpe}/10` : ''}</span>
          </p>
          <h2 class="text-xl font-bold text-zinc-900 dark:text-zinc-50">
            Phác đồ cho ${esc(client.name)}
          </h2>
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs">
            ${protocol.pathologies
              .map(
                (p) => `
                <span class="inline-flex items-center gap-1.5 text-zinc-800 dark:text-zinc-200 font-semibold">
                  ${esc(p.name)}
                  ${
                    !isClientRole
                      ? `<button type="button" onclick="window.KNRehab.togglePathology('${p.id}')" class="text-zinc-400 hover:text-red-500 font-bold" title="Bỏ bệnh lý này">×</button>`
                      : ''
                  }
                </span>`
              )
              .join('<span class="text-zinc-400">·</span>')}
            ${
              protocol.pathologies.length > 0 && cs
                ? '<span class="text-zinc-400">·</span>'
                : ''
            }
            ${
              cs
                ? cs.conditions
                    .map(
                      (c) => `
                      <span class="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-semibold">
                        [Mạn tính] ${esc(c.name)}
                        ${
                          !isClientRole
                            ? `<button type="button" onclick="window.KNRehab.toggleChronicCondition('${c.id}')" class="text-zinc-400 hover:text-red-500 font-bold" title="Bỏ bệnh nền này">×</button>`
                            : ''
                        }
                      </span>`
                    )
                    .join('<span class="text-zinc-400">·</span>')
                : ''
            }
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2 shrink-0">
          ${
            !isClientRole
              ? `
              <button
                type="button"
                onclick="window.KNRehab.pushToWorkoutProgram()"
                class="h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-zinc-950 text-xs font-bold whitespace-nowrap transition-colors"
              >
                Đẩy vào Giáo án NASM OPT
              </button>
              <button
                type="button"
                onclick="window.KNRehab.saveHistorySnapshot()"
                class="h-10 px-3.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-100 whitespace-nowrap transition-colors"
              >
                Lưu mốc Tái kiểm tra
              </button>`
              : ''
          }
          <button
            type="button"
            onclick="window.KNRehab.printProtocolPdf()"
            class="h-10 px-3.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-100 whitespace-nowrap transition-colors"
          >
            In / Xuất PDF A4
          </button>
        </div>
      </div>

      <!-- Banner An toàn nếu có Cờ đỏ / Lưu ý y khoa -->
      ${
        protocol.safetyMessages.length > 0
          ? `
          <div class="p-4 rounded-lg border ${
            protocol.safetyStatus === 'stop_refer'
              ? 'bg-red-500/10 border-red-500/50 text-red-900 dark:text-red-200'
              : 'bg-amber-500/10 border-amber-500/50 text-amber-900 dark:text-amber-200'
          } space-y-1.5">
            <p class="text-xs font-bold">
              ${
                protocol.safetyStatus === 'stop_refer'
                  ? 'CHẾ ĐỘ BẢO VỆ CỜ ĐỎ — Đã tự động khóa bài tập chịu tải nặng & tích hợp'
                  : 'LƯU Ý CHUYÊN MÔN & RANH GIỚI AN TOÀN'
              }
            </p>
            <ul class="text-xs space-y-1 list-disc pl-4">
              ${protocol.safetyMessages.map((m) => `<li>${esc(m)}</li>`).join('')}
            </ul>
          </div>`
          : ''
      }

      <!-- Khối Điều chỉnh Toàn thân & Cảnh báo Dừng tập Khẩn cấp cho Bệnh lý Mạn tính -->
      ${
        cs
          ? `
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div class="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 space-y-2 text-xs">
              <p class="font-bold text-zinc-900 dark:text-zinc-100">
                Thông số Toàn thân ACSM · <span class="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">RPE ≤ ${cs.fittVp.maxTargetRpe}/10 · Nghỉ ≥ ${cs.fittVp.minRestSeconds}s · Warm-up ${cs.fittVp.warmupMinutes}' / Cool-down ${cs.fittVp.cooldownMinutes}'</span>
              </p>
              <p class="text-zinc-600 dark:text-zinc-400"><strong>Kiểm soát cường độ:</strong> ${esc(cs.fittVp.intensityMethod)}</p>
              <p class="text-zinc-600 dark:text-zinc-400"><strong>Cardio điều trị:</strong> ${esc(cs.fittVp.cardioWeeklyTarget)}</p>
              <ul class="list-disc pl-4 space-y-1 text-zinc-600 dark:text-zinc-400 pt-1">
                ${cs.breathingRules.map((r) => `<li>${esc(r)}</li>`).join('')}
              </ul>
            </div>
            <div class="p-4 rounded-lg bg-red-500/8 border border-red-500/40 space-y-2 text-xs">
              <p class="font-bold text-red-700 dark:text-red-400">
                Tiêu chuẩn Dừng tập Khẩn cấp (Stop-Exercise Criteria)
              </p>
              <ul class="list-disc pl-4 space-y-1 text-zinc-800 dark:text-zinc-200 leading-relaxed">
                ${cs.stopCriteria.map((s) => `<li>${esc(s)}</li>`).join('')}
              </ul>
            </div>
          </div>`
          : ''
      }

      <!-- Tóm tắt lý do cá nhân hóa & xử lý xung đột -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200 dark:border-zinc-800 space-y-2">
          <h3 class="text-xs font-bold text-zinc-900 dark:text-zinc-100">
            Cơ sở cá nhân hóa cho học viên này
          </h3>
          <ul class="text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5 list-disc pl-4 leading-relaxed">
            ${protocol.personalizationReasons.map((r) => `<li>${esc(r)}</li>`).join('')}
          </ul>
        </div>
        <div class="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200 dark:border-zinc-800 space-y-2">
          <h3 class="text-xs font-bold text-zinc-900 dark:text-zinc-100">
            Kiểm soát chống chỉ định & Quy tắc an toàn khi tập
          </h3>
          <ul class="text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>Quy tắc đau cho phép: Cảm giác căng/đau nhẹ tối đa <strong>≤ 3/10</strong> trong buổi tập và phải dịu về mức ban đầu trong vòng 24 giờ.</li>
            ${
              protocol.excludedNotes.length > 0
                ? protocol.excludedNotes.map((n) => `<li class="text-amber-700 dark:text-amber-400">${esc(n)}</li>`).join('')
                : '<li>Không phát hiện xung đột chống chỉ định giữa các bài tập trong phác đồ hiện tại.</li>'
            }
          </ul>
        </div>
      </div>

      <!-- 4 BƯỚC PHÁC ĐỒ NASM CES -->
      <div class="space-y-6">
        ${phasesOrder
          .map((phaseKey) => {
            const items = protocol.phases[phaseKey];
            const meta = PHASE_META[phaseKey];
            if (items.length === 0) return '';

            return `
              <div class="space-y-2.5">
                <div class="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 class="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-50">
                      ${meta.order}. ${esc(meta.title)}
                      <span class="text-xs font-normal text-zinc-500 dark:text-zinc-400 ml-1">· ${esc(meta.eng)}</span>
                    </h3>
                    <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">${esc(meta.purpose)}</p>
                  </div>
                  <span class="text-xs font-mono tabular-nums text-zinc-500">${items.length} bài</span>
                </div>

                <div class="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                  ${items
                    .map((entry) => {
                      const ex = entry.exercise;
                      const done = uiState.clientDoneExercises.has(ex.id);
                      const isExpanded = uiState.expandedExerciseId === ex.id;
                      return `
                        <div class="p-4 bg-white dark:bg-zinc-900 space-y-2.5">
                          <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div class="flex items-start gap-3 min-w-0 flex-1">
                              ${
                                isClientRole
                                  ? `<input type="checkbox" ${done ? 'checked' : ''} onchange="window.KNRehab.toggleClientDone('${ex.id}')" class="mt-1 w-4 h-4 accent-emerald-500 rounded shrink-0" />`
                                  : ''
                              }
                              <div class="min-w-0 flex-1">
                                <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                  <h4 class="text-sm font-bold ${done ? 'line-through text-zinc-400' : 'text-zinc-900 dark:text-zinc-50'}">
                                    ${esc(ex.name)}
                                  </h4>
                                  <span class="text-xs text-zinc-500 dark:text-zinc-400">· ${esc(ex.engName)}</span>
                                </div>
                                <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                                  Nhóm cơ: ${esc(ex.targetMuscles)} · <span class="text-emerald-700 dark:text-emerald-400 font-medium">${esc(entry.sourceReason)}</span>
                                </p>
                              </div>
                            </div>

                            <div class="flex items-center gap-3 shrink-0">
                              <div class="text-left sm:text-right font-mono tabular-nums text-xs">
                                <p class="font-bold text-zinc-900 dark:text-zinc-100">
                                  ${entry.sets} hiệp × ${esc(entry.reps)}
                                </p>
                                <p class="text-[11px] text-zinc-500 dark:text-zinc-400">
                                  Nhịp ${esc(entry.tempo)} · Nghỉ ${entry.rest}s
                                </p>
                              </div>
                              <button
                                type="button"
                                onclick="window.KNRehab.toggleExerciseDetail('${ex.id}')"
                                class="h-8 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 whitespace-nowrap"
                              >
                                ${isExpanded ? 'Thu gọn' : 'Kỹ thuật'}
                              </button>
                            </div>
                          </div>

                          ${
                            entry.personalizationNote
                              ? `<p class="text-xs text-amber-700 dark:text-amber-300 font-medium">Điều chỉnh cá nhân: ${esc(entry.personalizationNote)}</p>`
                              : ''
                          }

                          ${
                            isExpanded
                              ? `
                              <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80 text-xs">
                                <div class="space-y-1.5">
                                  <p class="font-semibold text-emerald-700 dark:text-emerald-400">Điểm nhấn kỹ thuật (Coaching Cues)</p>
                                  <ul class="list-disc pl-4 space-y-1 text-zinc-600 dark:text-zinc-300">
                                    ${ex.cues.map((c) => `<li>${esc(c)}</li>`).join('')}
                                  </ul>
                                </div>
                                <div class="space-y-1.5">
                                  <p class="font-semibold text-red-600 dark:text-red-400">Lỗi sai cần tránh</p>
                                  <ul class="list-disc pl-4 space-y-1 text-zinc-600 dark:text-zinc-300">
                                    ${ex.faults.map((f) => `<li>${esc(f)}</li>`).join('')}
                                  </ul>
                                  <div class="pt-1 text-[11px] text-zinc-500 dark:text-zinc-400 space-y-0.5">
                                    <p><strong>Giảm khó (Regression):</strong> ${esc(ex.regression)}</p>
                                    <p><strong>Nâng cấp (Progression):</strong> ${esc(ex.progression)}</p>
                                  </div>
                                </div>
                              </div>`
                              : ''
                          }
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              </div>
            `;
          })
          .join('')}
      </div>

      <!-- Động tác kiêng & Điều chỉnh lối sống -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-4 border-t border-zinc-200 dark:border-zinc-800">
        <div class="space-y-2">
          <h3 class="text-sm font-bold text-red-600 dark:text-red-400">
            Động tác cần kiêng / Tạm tránh
          </h3>
          <ul class="text-xs text-zinc-700 dark:text-zinc-300 space-y-1.5 list-disc pl-4 leading-relaxed">
            ${protocol.avoidMovements.map((a) => `<li>${esc(a)}</li>`).join('')}
          </ul>
        </div>
        <div class="space-y-2">
          <h3 class="text-sm font-bold text-emerald-700 dark:text-emerald-400">
            Checklist điều chỉnh thói quen sinh hoạt & Công thái học
          </h3>
          <ul class="text-xs text-zinc-700 dark:text-zinc-300 space-y-1.5 list-disc pl-4 leading-relaxed">
            ${protocol.lifestyleChecklist.map((l) => `<li>${esc(l)}</li>`).join('')}
          </ul>
        </div>
      </div>

      ${
        !isClientRole
          ? `
          <div class="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <input
              type="text"
              value="${esc(uiState.retestNote)}"
              oninput="window.KNRehab.setRetestNote(this.value)"
              placeholder="Ghi chú buổi sàng lọc / mục tiêu tái kiểm tra sau 2 tuần..."
              class="flex-1 h-10 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs sm:text-sm"
            />
            <button
              type="button"
              onclick="window.KNRehab.saveHistorySnapshot()"
              class="h-10 px-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-bold whitespace-nowrap shrink-0"
            >
              Lưu vào Hồ sơ Re-test
            </button>
          </div>`
          : ''
      }
    </section>
  `;
}

function renderHistoryTab(client: KNHostClient, rehab: ClientRehabState): string {
  const records = [...rehab.history].sort((a, b) => (b.date > a.date ? 1 : -1));
  const latest = records[0];
  const oldest = records[records.length - 1];
  const vasDelta =
    records.length >= 2 ? oldest.vasPain - latest.vasPain : null;

  return `
    <section class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-5">
      <div class="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h2 class="text-lg font-bold text-zinc-900 dark:text-zinc-50">
            Lịch sử Sàng lọc & Tiến triển Tái kiểm tra (Re-test) — ${esc(client.name)}
          </h2>
          <p class="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Theo dõi mức độ giảm đau VAS và số test lâm sàng dương tính qua từng chu kỳ 2–4 tuần để chứng minh hiệu quả phục hồi.
          </p>
        </div>
        ${
          vasDelta !== null
            ? `
            <div class="text-right font-mono tabular-nums">
              <p class="text-[11px] text-zinc-500">Biến thiên đau VAS</p>
              <p class="text-base font-bold ${
                vasDelta > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : vasDelta < 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-zinc-600 dark:text-zinc-300'
              }">
                ${oldest.vasPain}/10 → ${latest.vasPain}/10 (${vasDelta > 0 ? `Giảm ${vasDelta} điểm` : vasDelta < 0 ? `Tăng ${Math.abs(vasDelta)}` : 'Ổn định'})
              </p>
            </div>`
            : ''
        }
      </div>

      ${
        records.length === 0
          ? `
          <div class="p-8 text-center border border-dashed border-zinc-300 dark:border-zinc-700 rounded-xl space-y-2">
            <p class="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Chưa có mốc lưu lịch sử tái kiểm tra</p>
            <p class="text-xs text-zinc-500">Hoàn tất sàng lọc hoặc chọn bệnh lý và nhấn "Lưu mốc Tái kiểm tra" để bắt đầu theo dõi.</p>
          </div>`
          : `
          <div class="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
            ${records
              .map(
                (rec) => `
                <div class="p-4 bg-white dark:bg-zinc-900 flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div class="space-y-1.5 min-w-0 flex-1">
                    <div class="flex flex-wrap items-baseline gap-x-2 text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                      <span class="font-bold text-zinc-900 dark:text-zinc-100">${esc(rec.date)}</span>
                      <span>·</span>
                      <span>${rec.mode === 'screened' ? 'Test lâm sàng' : 'Chẩn đoán có sẵn'}</span>
                      <span>·</span>
                      <span class="font-bold ${
                        rec.vasPain >= 7
                          ? 'text-red-600 dark:text-red-400'
                          : rec.vasPain >= 4
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }">VAS ${rec.vasPain}/10</span>
                      <span>·</span>
                      <span>${rec.exerciseCount} bài tập</span>
                    </div>
                    <h3 class="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                      ${esc(rec.pathologyNames.join(' · '))}
                    </h3>
                    ${
                      rec.positiveTests.length > 0
                        ? `<p class="text-xs text-zinc-600 dark:text-zinc-400"><strong>Test (+):</strong> ${esc(rec.positiveTests.join(', '))}</p>`
                        : ''
                    }
                    ${
                      rec.note
                        ? `<p class="text-xs text-zinc-500 dark:text-zinc-400 italic">${esc(rec.note)}</p>`
                        : ''
                    }
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onclick="window.KNRehab.loadFromHistory('${rec.id}')"
                      class="h-8 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold whitespace-nowrap"
                    >
                      Nạp để Re-test
                    </button>
                    <button
                      type="button"
                      onclick="window.KNRehab.deleteHistory('${rec.id}')"
                      class="h-8 px-2.5 rounded-lg text-xs font-semibold text-zinc-400 hover:text-red-600 whitespace-nowrap"
                    >
                      Xóa
                    </button>
                  </div>
                </div>`
              )
              .join('')}
          </div>`
      }
    </section>
  `;
}

export function renderRehabView(bridge: KNHostBridge): string {
  const client = bridge.getActiveClient();
  if (!client) {
    return `<div class="p-8 text-center text-sm text-zinc-500">Vui lòng chọn một học viên để sử dụng phân hệ Phục hồi & Test Lâm sàng.</div>`;
  }

  const isClientRole = bridge.getRole() === 'client';
  const rehab = ensureClientRehabState(client);
  const protocol = generatePersonalizedProtocol(
    rehab.selectedPathologyIds,
    rehab.profile,
    rehab.mode === 'screened' ? rehab.screening : undefined,
    rehab.chronic
  );
  rehab.lastProtocol = protocol;

  if (isClientRole) {
    return `
      <div class="max-w-4xl mx-auto space-y-6 view-enter">
        <div>
          <p class="text-xs text-zinc-500 dark:text-zinc-400">
            Phác đồ Phục hồi & An toàn Vận động Cá nhân · ${esc(client.name)}
          </p>
          <h1 class="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 mt-1">
            Lộ trình Phục hồi & Bảo vệ Sức khỏe
          </h1>
        </div>
        ${renderProtocolOutput(client, rehab, protocol, true)}
      </div>
    `;
  }

  const chronicCount = rehab.chronic.selectedConditionIds.length;

  return `
    <div class="max-w-[1360px] mx-auto space-y-6 view-enter">
      <!-- Đầu trang Phân hệ -->
      <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div class="space-y-1">
          <p class="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Phân hệ Phục hồi (NASM CES & ACSM) · <span class="font-mono tabular-nums">9 vùng xương khớp (${PATHOLOGY_CATALOG.length} bệnh) · ${getAllChronicConditionsCount()} bệnh mạn tính · ${CLINICAL_SPECIAL_TESTS.length} test · ${getAllExercisesCount()} bài tập</span>
          </p>
          <h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Sàng lọc Lâm sàng & Phác đồ Cá nhân hóa
          </h1>
        </div>

        <!-- Bộ chuyển đổi chế độ 3 nhánh + Lịch sử Re-test -->
        <div class="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shrink-0">
          <button
            type="button"
            onclick="window.KNRehab.setSubTabAndMode('workflow', 'screened')"
            class="px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              uiState.subTab === 'workflow' && rehab.mode === 'screened'
                ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
            }"
          >
            Nhánh B: Test Lâm sàng 4 lớp
          </button>
          <button
            type="button"
            onclick="window.KNRehab.setSubTabAndMode('workflow', 'diagnosed')"
            class="px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              uiState.subTab === 'workflow' && rehab.mode === 'diagnosed'
                ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
            }"
          >
            Nhánh A: Xương khớp (${PATHOLOGY_CATALOG.length})
          </button>
          <button
            type="button"
            onclick="window.KNRehab.setSubTabAndMode('workflow', 'chronic')"
            class="px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              uiState.subTab === 'workflow' && rehab.mode === 'chronic'
                ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
            }"
          >
            Bệnh Mạn tính · ACSM (${chronicCount}/${CHRONIC_CONDITIONS_CATALOG.length})
          </button>
          <button
            type="button"
            onclick="window.KNRehab.setSubTab('history')"
            class="px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              uiState.subTab === 'history'
                ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
            }"
          >
            Lịch sử Re-test (${rehab.history.length})
          </button>
        </div>
      </div>

      ${
        uiState.subTab === 'history'
          ? renderHistoryTab(client, rehab)
          : `
          ${
            rehab.mode === 'screened'
              ? renderScreeningBranch(client, rehab)
              : rehab.mode === 'chronic'
              ? renderChronicBranch(client, rehab)
              : renderDiagnosedBranch(rehab)
          }
          ${renderPersonalizationPanel(client, rehab)}
          ${renderProtocolOutput(client, rehab, protocol, false)}
        `
      }
    </div>
  `;
}

export function buildPrintableRehabReportHtml(
  bridge: KNHostBridge,
  client: KNHostClient,
  protocol: GeneratedRehabProtocol
): string {
  const cp = bridge.getCoachProfile();
  const phasesOrder: RehabPhase[] = ['inhibit', 'lengthen', 'activate', 'integrate'];
  const cs = protocol.chronicSummary;
  const allConditionLabels = [
    ...protocol.pathologies.map((p) => p.name),
    ...(cs ? cs.conditions.map((c) => `[Mạn tính] ${c.name}`) : []),
  ];

  return `
    <div class="p-6 max-w-[780px] mx-auto text-zinc-900 space-y-5 font-sans">
      <div class="flex items-center justify-between border-b-2 border-zinc-900 pb-4">
        <div class="flex items-center gap-3">
          ${
            cp.logoDataUrl
              ? `<img src="${cp.logoDataUrl}" alt="${esc(cp.brandName || 'KN Coach')}" class="w-12 h-12 object-contain rounded border border-zinc-200 p-1" />`
              : `<div class="w-12 h-12 rounded-lg bg-zinc-900 text-white flex items-center justify-center font-bold text-lg">KN</div>`
          }
          <div>
            <h1 class="text-lg font-extrabold">${esc(cp.brandName || 'KN Smart Coaching OS')}</h1>
            <p class="text-xs text-zinc-600">${esc(cp.coachName || 'HLV Cá nhân chuẩn NASM')} ${cp.phone ? `· ${esc(cp.phone)}` : ''}</p>
          </div>
        </div>
        <div class="text-right text-xs">
          <p class="font-bold uppercase tracking-wide">Phác đồ Phục hồi & An toàn Vận động</p>
          <p class="font-mono text-zinc-600">Ngày lập: ${esc(protocol.createdAt)}</p>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4 text-xs bg-zinc-50 border border-zinc-200 rounded-lg p-3.5">
        <div>
          <p><strong>Học viên:</strong> ${esc(client.name)}</p>
          <p><strong>Tuổi / Giới tính:</strong> ${protocol.profile.age} tuổi · ${protocol.profile.gender === 'female' ? 'Nữ' : 'Nam'}</p>
          <p><strong>Mức độ đau VAS:</strong> ${protocol.profile.vasPain}/10 (${protocol.profile.stage === 'acute' ? 'Cấp tính' : protocol.profile.stage === 'subacute' ? 'Bán cấp' : 'Mạn tính'})</p>
        </div>
        <div>
          <p><strong>Nhóm vấn đề áp dụng:</strong> ${esc(allConditionLabels.join('; '))}</p>
          <p><strong>Thời lượng dự kiến:</strong> ${protocol.totalExercises} bài · ~${protocol.estimatedMinutes} phút/buổi</p>
          ${
            cs
              ? `<p><strong>Giới hạn ACSM:</strong> RPE ≤ ${cs.fittVp.maxTargetRpe}/10 · Nghỉ ≥ ${cs.fittVp.minRestSeconds}s · Warm-up ${cs.fittVp.warmupMinutes}' / Cool-down ${cs.fittVp.cooldownMinutes}'</p>`
              : ''
          }
        </div>
      </div>

      ${
        protocol.safetyMessages.length > 0
          ? `<div class="p-3 rounded-lg border border-red-400 bg-red-50 text-xs text-red-900">
              <p class="font-bold">Lưu ý an toàn, Cổng sinh hiệu & Cờ đỏ:</p>
              <ul class="list-disc pl-4 mt-1 space-y-0.5">${protocol.safetyMessages.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
            </div>`
          : ''
      }

      ${
        cs
          ? `<div class="grid grid-cols-2 gap-3 text-xs border border-zinc-300 rounded-lg p-3 bg-zinc-50">
              <div>
                <p class="font-bold text-zinc-900 mb-1">Thông số Toàn thân (ACSM FITT-VP):</p>
                <p><strong>Cường độ:</strong> ${esc(cs.fittVp.intensityMethod)}</p>
                <p><strong>Kháng lực:</strong> ${esc(cs.fittVp.repRangeGuide)}</p>
                <p><strong>Cardio:</strong> ${esc(cs.fittVp.cardioWeeklyTarget)}</p>
              </div>
              <div>
                <p class="font-bold text-red-700 mb-1">Tiêu chuẩn Dừng tập Khẩn cấp:</p>
                <ul class="list-disc pl-4 space-y-0.5 text-zinc-800">${cs.stopCriteria.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
              </div>
            </div>`
          : ''
      }

      <div class="space-y-3">
        ${phasesOrder
          .map((key) => {
            const items = protocol.phases[key];
            if (items.length === 0) return '';
            const meta = PHASE_META[key];
            return `
              <div>
                <h2 class="text-xs font-bold uppercase tracking-wide text-zinc-800 border-b border-zinc-300 pb-1 mb-2">
                  ${meta.order}. ${esc(meta.title)} (${esc(meta.eng)})
                </h2>
                <table class="w-full text-xs border-collapse">
                  <thead>
                    <tr class="text-left text-zinc-500 border-b border-zinc-200">
                      <th class="py-1.5 pr-2">Bài tập & Lưu ý kỹ thuật</th>
                      <th class="py-1.5 px-2 whitespace-nowrap">Liều lượng</th>
                      <th class="py-1.5 pl-2 whitespace-nowrap">Nhịp / Nghỉ</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-zinc-200">
                    ${items
                      .map(
                        (entry) => `
                        <tr>
                          <td class="py-2 pr-2 align-top">
                            <p class="font-bold">${esc(entry.exercise.name)}</p>
                            <p class="text-[11px] text-zinc-600 mt-0.5">${esc(entry.exercise.cues[0] || '')}</p>
                            ${entry.personalizationNote ? `<p class="text-[11px] font-semibold text-amber-800 mt-0.5">Điều chỉnh: ${esc(entry.personalizationNote)}</p>` : ''}
                          </td>
                          <td class="py-2 px-2 align-top font-mono whitespace-nowrap">${entry.sets} × ${esc(entry.reps)}</td>
                          <td class="py-2 pl-2 align-top font-mono whitespace-nowrap">${esc(entry.tempo)} · ${entry.rest}s</td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            `;
          })
          .join('')}
      </div>

      <div class="grid grid-cols-2 gap-4 text-xs pt-2 border-t border-zinc-300">
        <div>
          <p class="font-bold text-red-700 mb-1">Động tác cần kiêng tạm thời:</p>
          <ul class="list-disc pl-4 space-y-1 text-zinc-700">${protocol.avoidMovements.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
        </div>
        <div>
          <p class="font-bold text-emerald-800 mb-1">Điều chỉnh thói quen sinh hoạt:</p>
          <ul class="list-disc pl-4 space-y-1 text-zinc-700">${protocol.lifestyleChecklist.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
        </div>
      </div>

      <p class="text-[10px] text-zinc-500 border-t border-zinc-200 pt-2">
        Tuyên bố ranh giới chuyên môn: Tài liệu này là kết quả sàng lọc vận động và phác đồ tập luyện hỗ trợ phục hồi theo chuẩn NASM CES, không thay thế chẩn đoán hoặc phác đồ điều trị y khoa của bác sĩ chuyên khoa. Dừng tập và thăm khám bác sĩ nếu đau tăng > 5/10 hoặc xuất hiện tê yếu lan rộng.
      </p>
    </div>
  `;
}

export function createRehabController(bridge: KNHostBridge) {
  const mutate = (fn: (client: KNHostClient, rehab: ClientRehabState) => void) => {
    const client = bridge.getActiveClient();
    if (!client) return;
    const rehab = ensureClientRehabState(client);
    fn(client, rehab);
    bridge.saveState();
    bridge.renderMainViewport();
  };

  return {
    renderView: () => renderRehabView(bridge),

    setSubTab: (tab: 'workflow' | 'history') => {
      uiState.subTab = tab;
      bridge.renderMainViewport();
    },

    setSubTabAndMode: (
      tab: 'workflow' | 'history',
      mode: 'screened' | 'diagnosed' | 'chronic'
    ) => {
      uiState.subTab = tab;
      mutate((_c, rehab) => {
        rehab.mode = mode;
      });
    },

    setMode: (mode: 'screened' | 'diagnosed' | 'chronic') => {
      uiState.subTab = 'workflow';
      mutate((_c, rehab) => {
        rehab.mode = mode;
      });
    },

    setChronicCategory: (category: 'all' | ChronicCategory) => {
      uiState.chronicCategoryFilter = category;
      bridge.renderMainViewport();
    },

    toggleChronicCondition: (conditionId: string) => {
      mutate((_c, rehab) => {
        const list = rehab.chronic.selectedConditionIds;
        const idx = list.indexOf(conditionId);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(conditionId);
      });
    },

    toggleChronicFlag: (
      flag: 'medicalClearanceConfirmed' | 'takingBetaBlocker' | 'hasInhalerReady' | 'hasDiabeticNeuropathy'
    ) => {
      mutate((_c, rehab) => {
        rehab.chronic[flag] = !rehab.chronic[flag];
      });
    },

    setChronicVital: (
      field: 'preBpSystolic' | 'preBpDiastolic' | 'preBloodGlucose',
      rawValue: string
    ) => {
      mutate((_c, rehab) => {
        const trimmed = String(rawValue ?? '').trim();
        if (!trimmed) {
          rehab.chronic[field] = null;
        } else {
          const parsed = Number(trimmed);
          rehab.chronic[field] = Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
        }
      });
    },

    openChronicTab: () => {
      const client = bridge.getActiveClient();
      if (client) {
        const rehab = ensureClientRehabState(client);
        rehab.mode = 'chronic';
        uiState.subTab = 'workflow';
        bridge.saveState();
      }
      bridge.setView('rehab');
    },

    applyChronicGuardrailsToProgram: () => {
      const client = bridge.getActiveClient();
      if (!client || !client.program) return;
      const rehab = ensureClientRehabState(client);
      const summary = evaluateChronicModifiers(rehab.chronic);
      if (!summary) {
        bridge.showToast('Học viên chưa có bệnh lý mạn tính nào được chọn.', 'warning');
        return;
      }

      let updatedItems = 0;
      for (const sess of client.program.sessions) {
        for (const item of sess.items) {
          let changed = false;
          if (item.targetRpe > summary.fittVp.maxTargetRpe) {
            item.targetRpe = summary.fittVp.maxTargetRpe;
            changed = true;
          }
          if (item.rest < summary.fittVp.minRestSeconds) {
            item.rest = summary.fittVp.minRestSeconds;
            changed = true;
          }
          if (changed) updatedItems += 1;
        }
      }

      bridge.saveState();
      bridge.renderMainViewport();
      bridge.showToast(
        updatedItems > 0
          ? `Đã khóa trần RPE ≤ ${summary.fittVp.maxTargetRpe} và nghỉ ≥ ${summary.fittVp.minRestSeconds}s cho ${updatedItems} bài trong Giáo án NASM OPT.`
          : `Toàn bộ giáo án hiện tại đã nằm trong ngưỡng an toàn (RPE ≤ ${summary.fittVp.maxTargetRpe}, nghỉ ≥ ${summary.fittVp.minRestSeconds}s).`
      );
    },

    renderGlobalChronicBanner: (context: 'builder' | 'logger'): string => {
      const client = bridge.getActiveClient();
      if (!client || !client.rehab?.chronic?.selectedConditionIds?.length) return '';
      const rehab = ensureClientRehabState(client);
      const summary = evaluateChronicModifiers(rehab.chronic);
      if (!summary) return '';

      const condLabels = summary.conditions.map((c) => c.name).join(' · ');
      const isHold = summary.gateStatus === 'stop_hold';
      const isCaution = summary.gateStatus === 'caution';

      if (context === 'builder') {
        return `
          <section class="p-4 rounded-xl border ${
            isHold
              ? 'border-red-500/50 bg-red-500/8'
              : 'border-amber-500/45 bg-amber-500/8'
          } space-y-3">
            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div class="space-y-1 min-w-0">
                <p class="text-xs font-bold ${isHold ? 'text-red-700 dark:text-red-400' : 'text-amber-800 dark:text-amber-300'}">
                  Lớp An toàn Bệnh lý Mạn tính đang kích hoạt · ${esc(condLabels)}
                </p>
                <p class="text-xs font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                  Trần RPE ≤ ${summary.fittVp.maxTargetRpe}/10 · Nghỉ ≥ ${summary.fittVp.minRestSeconds}s · Khởi động ${summary.fittVp.warmupMinutes}' · Hạ nhiệt ${summary.fittVp.cooldownMinutes}'
                  ${rehab.chronic.takingBetaBlocker ? ' · Dùng Beta-blocker (dùng RPE/Talk Test)' : ''}
                </p>
              </div>
              <div class="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onclick="window.KNRehab.applyChronicGuardrailsToProgram()"
                  class="h-9 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-zinc-950 text-xs font-bold whitespace-nowrap transition-colors"
                >
                  Khóa RPE & Nghỉ toàn giáo án
                </button>
                <button
                  type="button"
                  onclick="window.KNRehab.openChronicTab()"
                  class="h-9 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white/80 dark:bg-zinc-900 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  Cập nhật Sinh hiệu
                </button>
              </div>
            </div>
            ${
              summary.avoidMovements.length > 0
                ? `<p class="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed"><strong>Tránh trong giáo án:</strong> ${esc(summary.avoidMovements.slice(0, 3).join(' · '))}</p>`
                : ''
            }
          </section>
        `;
      }

      // Context: Workout Logger — Pre-Session Gate + Emergency Stop-Exercise Card
      const bpText =
        rehab.chronic.preBpSystolic && rehab.chronic.preBpDiastolic
          ? `HA ${rehab.chronic.preBpSystolic}/${rehab.chronic.preBpDiastolic} mmHg`
          : 'HA chưa đo';
      const bgText =
        rehab.chronic.preBloodGlucose !== null
          ? `Đường huyết ${rehab.chronic.preBloodGlucose} mg/dL`
          : '';

      return `
        <section class="p-4 rounded-xl border ${
          isHold
            ? 'border-red-500/60 bg-red-500/10'
            : isCaution
            ? 'border-amber-500/50 bg-amber-500/8'
            : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900'
        } space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div class="space-y-1 min-w-0">
              <p class="text-xs font-bold ${
                isHold
                  ? 'text-red-700 dark:text-red-400'
                  : isCaution
                  ? 'text-amber-800 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-400'
              }">
                ${
                  isHold
                    ? 'CẢNH BÁO TẠM HOÃN BUỔI TẬP (PRE-SESSION GATE)'
                    : 'GIÁM SÁT AN TOÀN BỆNH MẠN TÍNH TRONG BUỔI TẬP'
                } · ${esc(condLabels)}
              </p>
              <p class="text-xs font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                ${esc(bpText)}${bgText ? ` · ${esc(bgText)}` : ''} · Trần RPE ≤ ${summary.fittVp.maxTargetRpe}/10 · Warm-up ${summary.fittVp.warmupMinutes}' / Cool-down ${summary.fittVp.cooldownMinutes}'
              </p>
            </div>
            <button
              type="button"
              onclick="window.KNRehab.openChronicTab()"
              class="h-8 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              Nhập Sinh hiệu / Xác nhận
            </button>
          </div>
          ${
            summary.gateAlerts.length > 0
              ? `<ul class="text-xs font-medium ${isHold ? 'text-red-800 dark:text-red-200' : 'text-amber-900 dark:text-amber-200'} list-disc pl-4 space-y-0.5">
                  ${summary.gateAlerts.map((a) => `<li>${esc(a)}</li>`).join('')}
                </ul>`
              : ''
          }
          <div class="pt-2 border-t border-zinc-200/80 dark:border-zinc-800 text-xs">
            <p class="font-bold text-red-700 dark:text-red-400 mb-1">DỪNG TẬP NGAY LẬP TỨC nếu xuất hiện:</p>
            <ul class="list-disc pl-4 space-y-0.5 text-zinc-700 dark:text-zinc-300">
              ${summary.stopCriteria.slice(0, 4).map((s) => `<li>${esc(s)}</li>`).join('')}
            </ul>
          </div>
        </section>
      `;
    },

    selectRegion: (regionId: RegionId) => {
      mutate((_c, rehab) => {
        rehab.activeRegionId = regionId;
        if (rehab.screening.regionId !== regionId) {
          rehab.screening.regionId = regionId;
        }
      });
    },

    toggleRedFlag: (flagId: string) => {
      mutate((_c, rehab) => {
        const list = rehab.screening.redFlagsChecked;
        const idx = list.indexOf(flagId);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(flagId);
      });
    },

    toggleSymptom: (symId: string) => {
      mutate((_c, rehab) => {
        const list = rehab.screening.symptomsChecked;
        const idx = list.indexOf(symId);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(symId);
      });
    },

    setCyriax: (key: 'arom' | 'prom' | 'resisted', value: CyriaxState) => {
      mutate((_c, rehab) => {
        rehab.screening.cyriax[key] = value;
      });
    },

    setTestOutcome: (testId: string, outcome: TestOutcome) => {
      mutate((_c, rehab) => {
        rehab.screening.testResults[testId] = outcome;
      });
    },

    resetRegionScreening: () => {
      mutate((_c, rehab) => {
        const region = REGION_MAP[rehab.activeRegionId];
        if (!region) return;
        const rfIds = new Set(region.redFlags.map((r) => r.id));
        const symIds = new Set(region.symptoms.map((s) => s.id));
        const testIds = getTestsByRegion(region.id).map((t) => t.id);

        rehab.screening.redFlagsChecked = rehab.screening.redFlagsChecked.filter((id) => !rfIds.has(id));
        rehab.screening.symptomsChecked = rehab.screening.symptomsChecked.filter((id) => !symIds.has(id));
        rehab.screening.cyriax = { arom: 'none', prom: 'none', resisted: 'none' };
        testIds.forEach((tid) => {
          delete rehab.screening.testResults[tid];
        });
      });
      bridge.showToast('Đã làm mới phiếu test lâm sàng của vùng hiện tại.');
    },

    togglePathology: (pathologyId: string) => {
      mutate((_c, rehab) => {
        const idx = rehab.selectedPathologyIds.indexOf(pathologyId);
        if (idx >= 0) rehab.selectedPathologyIds.splice(idx, 1);
        else rehab.selectedPathologyIds.push(pathologyId);
      });
    },

    setCatalogSearch: (query: string) => {
      uiState.catalogSearch = query;
      bridge.renderMainViewport();
    },

    setCatalogRegion: (regionFilter: 'all' | RegionId) => {
      uiState.catalogRegionFilter = regionFilter;
      bridge.renderMainViewport();
    },

    updateProfileField: (field: keyof PersonalizationProfile, value: unknown) => {
      mutate((_c, rehab) => {
        (rehab.profile as unknown as Record<string, unknown>)[field] = value;
      });
    },

    toggleProfileList: (field: 'skeletalStructures' | 'lifestyleHabits', itemId: string) => {
      mutate((_c, rehab) => {
        const list = rehab.profile[field];
        const idx = list.indexOf(itemId);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(itemId);
      });
    },

    syncFromClientProfile: () => {
      mutate((client, rehab) => {
        if (client.age) rehab.profile.age = Number(client.age);
        if (client.gender === 'male' || client.gender === 'female') {
          rehab.profile.gender = client.gender;
        }
        const ohsa = client.assessment?.ohsaFlags || [];
        for (const opt of SKELETAL_STRUCTURE_OPTIONS) {
          if (opt.mappedOhsa && ohsa.includes(opt.mappedOhsa)) {
            if (!rehab.profile.skeletalStructures.includes(opt.id)) {
              rehab.profile.skeletalStructures.push(opt.id);
            }
          }
        }
      });
      bridge.showToast('Đã đồng bộ Tuổi, Giới tính và kết quả OHSA từ hồ sơ học viên.');
    },

    toggleExerciseDetail: (exId: string) => {
      uiState.expandedExerciseId = uiState.expandedExerciseId === exId ? '' : exId;
      bridge.renderMainViewport();
    },

    togglePathologyPreview: (pathologyId: string) => {
      uiState.expandedPathologyId =
        uiState.expandedPathologyId === pathologyId ? '' : pathologyId;
      bridge.renderMainViewport();
    },

    toggleClientDone: (exId: string) => {
      if (uiState.clientDoneExercises.has(exId)) uiState.clientDoneExercises.delete(exId);
      else uiState.clientDoneExercises.add(exId);
      bridge.renderMainViewport();
    },

    setRetestNote: (note: string) => {
      uiState.retestNote = note;
    },

    saveHistorySnapshot: () => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const rehab = ensureClientRehabState(client);
      const protocol = generatePersonalizedProtocol(
        rehab.selectedPathologyIds,
        rehab.profile,
        rehab.mode === 'screened' ? rehab.screening : undefined,
        rehab.chronic
      );
      if (protocol.pathologies.length === 0 && !protocol.chronicSummary) {
        bridge.showToast('Hãy chọn ít nhất 1 bệnh lý trước khi lưu mốc Re-test.', 'warning');
        return;
      }

      const positiveTests = CLINICAL_SPECIAL_TESTS.filter(
        (t) => rehab.screening.testResults[t.id] === 'positive'
      ).map((t) => t.name);

      const chronicNames = protocol.chronicSummary
        ? protocol.chronicSummary.conditions.map((c) => `[Mạn tính] ${c.name}`)
        : [];

      const rec: RehabHistoryRecord = {
        id: 'rh-' + Date.now(),
        date: new Date().toISOString().slice(0, 10),
        mode: rehab.mode === 'screened' ? 'screened' : 'diagnosed',
        regionIds: Array.from(new Set(protocol.pathologies.map((p) => p.regionId))),
        pathologyIds: protocol.pathologies.map((p) => p.id),
        pathologyNames: [...protocol.pathologies.map((p) => p.name), ...chronicNames],
        chronicConditionNames: chronicNames,
        vasPain: rehab.profile.vasPain,
        stage: rehab.profile.stage,
        positiveTests,
        safetyStatus: protocol.safetyStatus,
        protocolSummary: `Phác đồ ${protocol.totalExercises} bài (~${protocol.estimatedMinutes} phút)`,
        exerciseCount: protocol.totalExercises,
        note: uiState.retestNote.trim(),
      };

      rehab.history.unshift(rec);
      uiState.retestNote = '';
      bridge.saveState();
      bridge.renderMainViewport();
      bridge.showToast('Đã lưu mốc sàng lọc vào Hồ sơ Tái kiểm tra (Re-test).');
    },

    loadFromHistory: (recordId: string) => {
      mutate((_c, rehab) => {
        const rec = rehab.history.find((h) => h.id === recordId);
        if (!rec) return;
        rehab.selectedPathologyIds = [...rec.pathologyIds];
        rehab.profile.vasPain = rec.vasPain;
        rehab.profile.stage = rec.stage;
        if (rec.regionIds[0]) {
          rehab.activeRegionId = rec.regionIds[0];
          rehab.screening.regionId = rec.regionIds[0];
        }
        uiState.subTab = 'workflow';
      });
      bridge.showToast('Đã nạp lại bệnh lý & thông số từ mốc cũ — hãy cập nhật VAS và test mới để so sánh.');
    },

    deleteHistory: (recordId: string) => {
      mutate((_c, rehab) => {
        rehab.history = rehab.history.filter((h) => h.id !== recordId);
      });
      bridge.showToast('Đã xóa bản ghi khỏi lịch sử Re-test.');
    },

    pushToWorkoutProgram: () => {
      const client = bridge.getActiveClient();
      if (!client || !client.program) return;
      const rehab = ensureClientRehabState(client);
      const protocol = generatePersonalizedProtocol(
        rehab.selectedPathologyIds,
        rehab.profile,
        rehab.mode === 'screened' ? rehab.screening : undefined,
        rehab.chronic
      );
      if (protocol.totalExercises === 0) {
        bridge.showToast('Phác đồ chưa có bài tập nào để đẩy vào giáo án.', 'warning');
        return;
      }

      const exercises = bridge.getExercises();
      const existingIds = new Set(exercises.map((e) => String(e.id)));
      const rawEntries = [
        ...protocol.phases.inhibit,
        ...protocol.phases.lengthen,
        ...protocol.phases.activate,
        ...protocol.phases.integrate,
      ];

      // Keep progressive warm-up first and gradual cool-down last when pushing chronic protocols
      const warmupEntries = rawEntries.filter(
        (e) =>
          e.exercise.id === 'rx_chr_low_impact_warmup' ||
          e.exercise.id === 'rx_chr_pursed_lip_breath'
      );
      const cooldownEntries = rawEntries.filter(
        (e) => e.exercise.id === 'rx_chr_gradual_cooldown'
      );
      const middleEntries = rawEntries.filter(
        (e) =>
          e.exercise.id !== 'rx_chr_low_impact_warmup' &&
          e.exercise.id !== 'rx_chr_pursed_lip_breath' &&
          e.exercise.id !== 'rx_chr_gradual_cooldown'
      );
      const allEntries = [...warmupEntries, ...middleEntries, ...cooldownEntries];

      // Register any rehab exercises into the main KN exercise library so Builder & Logger render them seamlessly
      for (const entry of allEntries) {
        const ex = entry.exercise;
        if (!existingIds.has(ex.id)) {
          exercises.push({
            id: ex.id,
            name: ex.name,
            pattern: ex.phase === 'inhibit' || ex.phase === 'lengthen' ? 'mobility' : 'balance',
            level: ex.level,
            equipment:
              ex.equipment === 'none'
                ? 'bodyweight'
                : ex.equipment === 'band_ball'
                ? 'band'
                : 'dumbbell',
            primaryMuscle: `${ex.targetMuscles} (Phục hồi CES/ACSM)`,
            videoUrl: '',
            cues: ex.cues,
            faults: ex.faults,
          });
          existingIds.add(ex.id);
        }
      }

      const cs = protocol.chronicSummary;
      const baseRpe = protocol.profile.vasPain >= 6 ? 5 : 6.5;
      const safeRpe = cs ? Math.min(baseRpe, cs.fittVp.maxTargetRpe) : baseRpe;

      const sessionId = 'sess-rehab-ces';
      const regionNames = Array.from(
        new Set(protocol.pathologies.map((p) => REGION_MAP[p.regionId]?.shortName || p.regionId))
      ).join(' + ');
      const sessionTitleSuffix = regionNames
        ? cs
          ? `${regionNames} & An toàn Mạn tính`
          : regionNames
        : 'An toàn Bệnh lý Mạn tính (ACSM)';

      const focusNames = [
        ...protocol.pathologies.map((p) => p.name),
        ...(cs ? cs.conditions.map((c) => c.name) : []),
      ]
        .slice(0, 2)
        .join(' · ');

      const rehabSession = {
        id: sessionId,
        name: `Buổi Phục hồi — ${sessionTitleSuffix}`,
        focus: focusNames || 'Phục hồi & An toàn Vận động',
        items: allEntries.map((entry, idx) => ({
          uid: `rehab-${Date.now()}-${idx}`,
          exerciseId: entry.exercise.id,
          sets: entry.sets,
          reps: entry.reps,
          tempo: entry.tempo,
          rest: cs ? Math.max(entry.rest, cs.fittVp.minRestSeconds) : entry.rest,
          targetRpe: safeRpe,
        })),
      };

      const existingIdx = client.program.sessions.findIndex((s) => s.id === sessionId);
      if (existingIdx >= 0) {
        client.program.sessions[existingIdx] = rehabSession;
      } else {
        client.program.sessions.push(rehabSession);
      }

      bridge.saveState();
      bridge.showToast(
        cs
          ? `Đã đẩy ${allEntries.length} bài tập (khóa RPE ≤ ${safeRpe}, nghỉ ≥ ${cs.fittVp.minRestSeconds}s) vào Giáo án NASM OPT của ${client.name}.`
          : `Đã đẩy ${allEntries.length} bài tập Phục hồi vào Giáo án NASM OPT của ${client.name}.`
      );
    },

    printProtocolPdf: () => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const rehab = ensureClientRehabState(client);
      const protocol = generatePersonalizedProtocol(
        rehab.selectedPathologyIds,
        rehab.profile,
        rehab.mode === 'screened' ? rehab.screening : undefined,
        rehab.chronic
      );
      const sheet = document.getElementById('print-report-sheet');
      if (!sheet) {
        bridge.showToast('Không tìm thấy khung in A4 trên trang.', 'error');
        return;
      }
      sheet.innerHTML = buildPrintableRehabReportHtml(bridge, client, protocol);
      window.print();
    },
  };
}
