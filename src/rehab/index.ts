import { createRehabController, type KNHostBridge, type KNHostClient } from './rehabView';
import { createConditioningController } from '../conditioning/conditioningView';
import { createNutritionController } from '../nutrition/nutritionView';
import { createRoadmapController } from '../roadmap/roadmapView';
import { createBodyProgressController } from '../body/bodyView';
import { createCheckinController } from '../checkin/checkinView';

declare global {
  interface Window {
    KNRehab?: ReturnType<typeof createRehabController>;
    KNConditioning?: ReturnType<typeof createConditioningController>;
    KNNutrition?: ReturnType<typeof createNutritionController>;
    KNRoadmap?: ReturnType<typeof createRoadmapController>;
    KNBody?: ReturnType<typeof createBodyProgressController>;
    KNCheckin?: ReturnType<typeof createCheckinController>;
    __KN_HOST_BRIDGE__?: KNHostBridge;
  }
}

export function initKNRehabModule(bridge: KNHostBridge) {
  window.KNRehab = createRehabController(bridge);
  window.KNConditioning = createConditioningController(bridge);
  window.KNNutrition = createNutritionController(bridge);
  window.KNRoadmap = createRoadmapController(bridge);
  window.KNBody = createBodyProgressController(bridge);
  window.KNCheckin = createCheckinController(bridge);
  if (document.readyState !== 'loading') {
    const vp = document.getElementById('main-viewport');
    if (
      vp &&
      vp.textContent &&
      (vp.textContent.includes('Đang khởi tạo phân hệ Sàng lọc Lâm sàng') ||
        vp.textContent.includes('Đang khởi tạo phân hệ Thể thao Đặc thù') ||
        vp.textContent.includes('Đang khởi tạo phân hệ Lộ trình') ||
        vp.textContent.includes('Đang khởi tạo phân hệ Hình thể') ||
        vp.textContent.includes('Đang khởi tạo phân hệ Check-in') ||
        vp.textContent.includes('Quản lý Dinh dưỡng Linh hoạt'))
    ) {
      bridge.renderMainViewport();
    }
  }
  return window.KNRehab;
}

// Auto-wire when loaded as an ES module alongside index.html's inline KN Smart Coaching OS
function bootstrapFromGlobalHost() {
  if (window.__KN_HOST_BRIDGE__) {
    initKNRehabModule(window.__KN_HOST_BRIDGE__);
    return;
  }

  // Fallback bridge reading global functions exposed on window by index.html
  const g = window as unknown as Record<string, unknown>;
  if (typeof g.getActiveClient === 'function' && typeof g.renderMainViewport === 'function') {
    const bridge: KNHostBridge = {
      getActiveClient: () => (g.getActiveClient as () => KNHostClient | null)(),
      getRole: () => {
        const st = g.appState as { role?: 'coach' | 'client' } | undefined;
        return st?.role === 'client' ? 'client' : 'coach';
      },
      getCoachProfile: () => {
        const st = g.appState as { coachProfile?: Record<string, string> } | undefined;
        return st?.coachProfile || {};
      },
      getExercises: () => {
        const st = g.appState as { exercises?: Array<Record<string, unknown>> } | undefined;
        return st?.exercises || [];
      },
      saveState: () => {
        if (typeof g.saveState === 'function') (g.saveState as () => void)();
      },
      renderMainViewport: () => {
        if (typeof g.renderMainViewport === 'function') (g.renderMainViewport as () => void)();
      },
      showToast: (msg, type) => {
        if (typeof g.showToast === 'function') {
          (g.showToast as (m: string, t?: string) => void)(msg, type);
        }
      },
      setView: (viewId) => {
        if (typeof g.setView === 'function') (g.setView as (v: string) => void)(viewId);
      },
    };
    initKNRehabModule(bridge);
  }
}

bootstrapFromGlobalHost();
document.addEventListener('DOMContentLoaded', () => {
  if (!window.KNRehab) {
    bootstrapFromGlobalHost();
  }
});
