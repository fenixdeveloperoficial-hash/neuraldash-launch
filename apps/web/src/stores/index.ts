import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { Widget, Dashboard, CanvasConfig } from '@neuraldash/types';

// ─── UI Store ────────────────────────────────────────────────────────────────
interface UIState {
  sidebarCollapsed:   boolean;
  rightPanelOpen:     boolean;
  commandPaletteOpen: boolean;
  activeModal:        string | null;
  selectedWidgetId:   string | null;
  mobileDrawerOpen:   boolean;           // ← new: mobile slide-out nav drawer
  toggleSidebar:      () => void;
  openRightPanel:     () => void;
  closeRightPanel:    () => void;
  openCommandPalette: () => void;
  closeCommandPalette:() => void;
  openModal:          (id: string) => void;
  closeModal:         () => void;
  selectWidget:       (id: string | null) => void;
  openMobileDrawer:   () => void;        // ← new
  closeMobileDrawer:  () => void;        // ← new
}

export const useUIStore = create<UIState>()((set) => ({
  sidebarCollapsed:    false,
  rightPanelOpen:      false,
  commandPaletteOpen:  false,
  activeModal:         null,
  selectedWidgetId:    null,
  mobileDrawerOpen:    false,
  toggleSidebar:      () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  openRightPanel:     () => set({ rightPanelOpen: true }),
  closeRightPanel:    () => set({ rightPanelOpen: false, selectedWidgetId: null }),
  openCommandPalette: () => set({ commandPaletteOpen: true }),
  closeCommandPalette:() => set({ commandPaletteOpen: false }),
  openModal:          (id) => set({ activeModal: id }),
  closeModal:         () => set({ activeModal: null }),
  selectWidget:       (id) => set({ selectedWidgetId: id, rightPanelOpen: !!id }),
  openMobileDrawer:   () => set({ mobileDrawerOpen: true }),
  closeMobileDrawer:  () => set({ mobileDrawerOpen: false }),
}));

// ─── Dashboard Store ─────────────────────────────────────────────────────────
interface DashboardState {
  activeDashboard:  Dashboard | null;
  widgets:          Widget[];
  isDirty:          boolean;
  isSaving:         boolean;
  canvasConfig:     CanvasConfig;
  setActiveDashboard: (d: Dashboard) => void;
  setWidgets:       (widgets: Widget[]) => void;
  updateWidget:     (id: string, patch: Partial<Widget>) => void;
  removeWidget:     (id: string) => void;
  addWidget:        (w: Widget) => void;
  markDirty:        () => void;
  markSaved:        () => void;
  setCanvasConfig:  (patch: Partial<CanvasConfig>) => void;
}

const DEFAULT_CANVAS: CanvasConfig = {
  zoom:       1,
  offsetX:    0,
  offsetY:    0,
  snapGrid:   true,
  gridSize:   8,
  background: 'dots',
};

export const useDashboardStore = create<DashboardState>()(
  subscribeWithSelector((set) => ({
    activeDashboard: null,
    widgets:         [],
    isDirty:         false,
    isSaving:        false,
    canvasConfig:    DEFAULT_CANVAS,
    setActiveDashboard: (d) => set({ activeDashboard: d, widgets: d.widgets ?? [], isDirty: false }),
    setWidgets:      (widgets) => set({ widgets }),
    updateWidget:    (id, patch) =>
      set((s) => ({
        widgets: s.widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)),
        isDirty: true,
      })),
    removeWidget: (id) =>
      set((s) => ({ widgets: s.widgets.filter((w) => w.id !== id), isDirty: true })),
    addWidget:  (w) => set((s) => ({ widgets: [...s.widgets, w], isDirty: true })),
    markDirty:  () => set({ isDirty: true }),
    markSaved:  () => set({ isDirty: false, isSaving: false }),
    setCanvasConfig: (patch) =>
      set((s) => ({ canvasConfig: { ...s.canvasConfig, ...patch } })),
  }))
);

// ─── Dataset Store ────────────────────────────────────────────────────────────
interface DatasetState {
  activeDatasetId:  string | null;
  editQueue:        Record<string, unknown>[];
  selectedCells:    Array<{ row: number; col: string }>;
  setActiveDataset: (id: string | null) => void;
  queueEdit:        (edit: Record<string, unknown>) => void;
  flushQueue:       () => Record<string, unknown>[];
  setSelectedCells: (cells: Array<{ row: number; col: string }>) => void;
}

export const useDatasetStore = create<DatasetState>()((set, get) => ({
  activeDatasetId:  null,
  editQueue:        [],
  selectedCells:    [],
  setActiveDataset: (id) => set({ activeDatasetId: id }),
  queueEdit:        (edit) => set((s) => ({ editQueue: [...s.editQueue, edit] })),
  flushQueue: () => {
    const q = get().editQueue;
    set({ editQueue: [] });
    return q;
  },
  setSelectedCells: (cells) => set({ selectedCells: cells }),
}));
