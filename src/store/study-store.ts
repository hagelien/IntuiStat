/**
 * Zustand store for global study design state management.
 * Manages the shared StudyBlueprint and module-specific parameters.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  StudyBlueprint,
  DesignType,
  OutcomeType,
  Sidedness,
  CorrectionMethod,
  Preset,
} from '@/types/study';

/**
 * Default values for the study blueprint
 */
const defaultBlueprint: StudyBlueprint = {
  design_type: 'parallel_rct',
  outcome_type: 'continuous',
  n_total: 200,
  n_per_group: 100,
  allocation_ratio: 1,
  alpha: 0.05,
  sidedness: 'two_sided',
  effect_size: 0.5, // Cohen's d = 0.5 (medium effect)
  sd: 1,
  baseline_event_rate: 0.2,
  treatment_event_rate: 0.1,
  dropout_rate: 0.1,
  dropout_rate_control: 0.1,
  dropout_rate_treatment: 0.1,
  icc: 0.05,
  cluster_size: 20,
  n_clusters: 10,
  correlation: 0,
  number_of_interim_looks: 3,
  multiplicity_count: 5,
  test_correlation: 0,
  reliability: 0.8,
  sensitivity: 0.9,
  specificity: 0.9,
};

/**
 * Module-specific parameters that extend the global blueprint
 */
interface ModuleParams {
  // Power module
  power: {
    showMDECurve: boolean;
    showCIWidthCurve: boolean;
    solveFor: 'power' | 'sample_size' | 'mde' | null;
    targetPower: number;
  };

  // Multiplicity module
  multiplicity: {
    correctionMethod: CorrectionMethod;
    showAllMethods: boolean;
  };

  // Subgroup module
  subgroups: {
    numSubgroups: number;
    interactionSD: number;
    correctionMethod: CorrectionMethod;
    runSimulation: boolean;
  };

  // Interim module
  interim: {
    spendingFunction: 'obf' | 'pocock' | 'naive';
    showBoundaries: boolean;
  };

  // Attrition module
  attrition: {
    sensitivityShift: number;
    showTippingPoint: boolean;
  };

  // Measurement module
  measurement: {
    showSampleSizeAdjustment: boolean;
  };
}

/**
 * Store state interface
 */
interface StudyState {
  // Core blueprint
  blueprint: StudyBlueprint;

  // Active module
  activeModule: string;

  // Module-specific parameters
  moduleParams: ModuleParams;

  // Presets
  presets: Preset[];
  activePreset: string | null;

  // Actions
  updateBlueprint: (updates: Partial<StudyBlueprint>) => void;
  setOutcomeType: (type: OutcomeType) => void;
  setDesignType: (type: DesignType) => void;
  setActiveModule: (moduleId: string) => void;
  updateModuleParams: <K extends keyof ModuleParams>(
    module: K,
    updates: Partial<ModuleParams[K]>
  ) => void;
  applyPreset: (presetId: string) => void;
  resetToDefaults: () => void;

  // Computed sample sizes
  getNPerGroup: () => number;
}

/**
 * Default module parameters
 */
const defaultModuleParams: ModuleParams = {
  power: {
    showMDECurve: true,
    showCIWidthCurve: true,
    solveFor: null,
    targetPower: 0.8,
  },
  multiplicity: {
    correctionMethod: 'none',
    showAllMethods: true,
  },
  subgroups: {
    numSubgroups: 5,
    interactionSD: 0.1,
    correctionMethod: 'none',
    runSimulation: false,
  },
  interim: {
    spendingFunction: 'obf',
    showBoundaries: true,
  },
  attrition: {
    sensitivityShift: 0.2,
    showTippingPoint: true,
  },
  measurement: {
    showSampleSizeAdjustment: true,
  },
};

/**
 * Preset configurations for demonstration
 */
const defaultPresets: Preset[] = [
  {
    id: 'underpowered',
    name: 'Underpowered Study',
    description: 'A typical underpowered study with n=30 per group trying to detect a small effect',
    category: 'power',
    moduleId: 'power',
    blueprint: {
      n_total: 60,
      n_per_group: 30,
      effect_size: 0.3,
      sd: 1,
      alpha: 0.05,
    },
  },
  {
    id: 'too-many-subgroups',
    name: 'Too Many Subgroups',
    description: 'Exploratory subgroup analysis with 10 subgroups and no correction',
    category: 'multiplicity',
    moduleId: 'subgroups',
    blueprint: {
      n_total: 400,
      n_per_group: 200,
      effect_size: 0.3,
      multiplicity_count: 10,
    },
  },
  {
    id: 'peeking-inflation',
    name: 'Peeking Inflation',
    description: 'Monthly peeking at data (12 looks) with no alpha adjustment',
    category: 'interim',
    moduleId: 'interim',
    blueprint: {
      n_total: 200,
      n_per_group: 100,
      number_of_interim_looks: 12,
      alpha: 0.05,
    },
  },
  {
    id: 'high-dropout',
    name: 'High Dropout',
    description: 'Study with 30% dropout in treatment arm vs 10% in control',
    category: 'attrition',
    moduleId: 'attrition',
    blueprint: {
      n_total: 200,
      n_per_group: 100,
      dropout_rate_control: 0.1,
      dropout_rate_treatment: 0.3,
      effect_size: 0.5,
    },
  },
  {
    id: 'low-reliability',
    name: 'Low Measurement Reliability',
    description: 'Study with unreliable outcome measure (reliability = 0.5)',
    category: 'measurement',
    moduleId: 'measurement',
    blueprint: {
      n_total: 200,
      n_per_group: 100,
      reliability: 0.5,
      effect_size: 0.5,
    },
  },
  {
    id: 'well-designed',
    name: 'Well-Designed RCT',
    description: 'Properly powered study with conservative alpha and pre-specified analysis',
    category: 'power',
    moduleId: 'power',
    blueprint: {
      n_total: 400,
      n_per_group: 200,
      effect_size: 0.4,
      sd: 1,
      alpha: 0.05,
      dropout_rate: 0.05,
      reliability: 0.9,
    },
  },
];

/**
 * Create the Zustand store
 */
export const useStudyStore = create<StudyState>()(
  persist(
    (set, get) => ({
      blueprint: defaultBlueprint,
      activeModule: 'power',
      moduleParams: defaultModuleParams,
      presets: defaultPresets,
      activePreset: null,

      updateBlueprint: (updates) =>
        set((state) => ({
          blueprint: { ...state.blueprint, ...updates },
          activePreset: null, // Clear preset when manually editing
        })),

      setOutcomeType: (type) =>
        set((state) => ({
          blueprint: { ...state.blueprint, outcome_type: type },
          activePreset: null,
        })),

      setDesignType: (type) =>
        set((state) => ({
          blueprint: { ...state.blueprint, design_type: type },
          activePreset: null,
        })),

      setActiveModule: (moduleId) =>
        set({ activeModule: moduleId }),

      updateModuleParams: (module, updates) =>
        set((state) => ({
          moduleParams: {
            ...state.moduleParams,
            [module]: { ...state.moduleParams[module], ...updates },
          },
        })),

      applyPreset: (presetId) => {
        const preset = get().presets.find((p) => p.id === presetId);
        if (preset) {
          set((state) => ({
            blueprint: { ...state.blueprint, ...preset.blueprint },
            activePreset: presetId,
            activeModule: preset.moduleId ?? state.activeModule,
          }));
        }
      },

      resetToDefaults: () =>
        set({
          blueprint: defaultBlueprint,
          moduleParams: defaultModuleParams,
          activePreset: null,
        }),

      getNPerGroup: () => {
        const { blueprint } = get();
        if (blueprint.n_per_group) {
          return blueprint.n_per_group;
        }
        // Calculate from total and allocation ratio
        const r = blueprint.allocation_ratio;
        return Math.floor(blueprint.n_total / (1 + r));
      },
    }),
    {
      name: 'intuistat-study-store',
      partialize: (state) => ({
        blueprint: state.blueprint,
        activeModule: state.activeModule,
        activePreset: state.activePreset,
      }),
    }
  )
);

/**
 * Hook to get computed values from the store
 */
export function useComputedBlueprint() {
  const blueprint = useStudyStore((state) => state.blueprint);
  const getNPerGroup = useStudyStore((state) => state.getNPerGroup);

  return {
    ...blueprint,
    n_per_group_computed: getNPerGroup(),
  };
}
