/**
 * Core type definitions for the Study Blueprint and related parameters.
 * These types form the foundation of the study design visualization tool.
 */

// Design types supported by the application
export type DesignType = 'parallel_rct' | 'cluster_rct' | 'crossover' | 'observational';

// Outcome types for the study
export type OutcomeType = 'continuous' | 'binary';

// Test sidedness
export type Sidedness = 'one_sided' | 'two_sided';

// Correction methods for multiple comparisons
export type CorrectionMethod = 'none' | 'bonferroni' | 'holm' | 'fdr';

// Effect metric for binary outcomes
export type BinaryEffectMetric = 'risk_difference' | 'relative_risk' | 'odds_ratio';

/**
 * Core Study Blueprint interface
 * This is the shared object that defines all parameters for a study design
 */
export interface StudyBlueprint {
  // Study design configuration
  design_type: DesignType;
  outcome_type: OutcomeType;

  // Sample size parameters
  n_total: number;
  n_per_group?: number;
  allocation_ratio: number; // n_treatment / n_control

  // Statistical parameters
  alpha: number;
  sidedness: Sidedness;

  // Effect size parameters (continuous outcomes)
  effect_size?: number; // Cohen's d or raw difference
  sd?: number; // Standard deviation

  // Effect size parameters (binary outcomes)
  baseline_event_rate?: number;
  effect_metric?: BinaryEffectMetric;
  treatment_event_rate?: number;

  // Optional parameters for extended analyses
  dropout_rate?: number;
  dropout_rate_control?: number;
  dropout_rate_treatment?: number;
  adherence?: number;
  contamination?: number;

  // Cluster trial parameters
  icc?: number; // Intraclass correlation coefficient
  cluster_size?: number;
  n_clusters?: number;

  // Repeated measures / correlation
  correlation?: number;

  // Interim analysis parameters
  number_of_interim_looks?: number;

  // Multiplicity parameters
  multiplicity_count?: number;
  test_correlation?: number;

  // Measurement error parameters
  reliability?: number; // ICC-like reliability measure
  sensitivity?: number; // For binary classification
  specificity?: number;
}

/**
 * Module input specification - declares what a module needs
 */
export interface ModuleInputSpec {
  required: (keyof StudyBlueprint)[];
  optional: (keyof StudyBlueprint)[];
}

/**
 * Computed outputs that modules can produce
 */
export interface PowerAnalysisOutputs {
  power: number;
  beta: number; // Type II error rate
  mde: number; // Minimum detectable effect
  ci_width: number; // Expected CI width
  effective_n?: number;
  design_effect?: number;
}

export interface MultiplicityOutputs {
  fwer: number; // Family-wise error rate
  expected_false_positives: number;
  fdr_approx: number; // Approximate false discovery rate
  corrected_alpha?: number;
  effective_tests?: number;
}

export interface SubgroupOutputs {
  p_any_significant: number;
  p_correct_sign: number;
  expected_exaggeration: number;
  winners_curse_factor: number;
}

export interface InterimAnalysisOutputs {
  alpha_inflation: number;
  adjusted_thresholds: number[];
  expected_sample_size: number;
  type1_error_naive: number;
}

export interface AttritionOutputs {
  bias_magnitude: number;
  bias_direction: 'toward_null' | 'away_from_null' | 'unknown';
  power_loss: number;
  tipping_point: number;
  adjusted_power: number;
}

export interface MeasurementErrorOutputs {
  observed_effect: number;
  attenuation_factor: number;
  power_with_error: number;
  required_n_adjusted: number;
}

/**
 * Preset configuration for demonstration scenarios
 */
export interface Preset {
  id: string;
  name: string;
  description: string;
  category: string;
  blueprint: Partial<StudyBlueprint>;
  moduleId?: string;
}

/**
 * Solve target specification for reverse calculations
 */
export type SolveTarget =
  | { type: 'power'; value: number }
  | { type: 'sample_size'; value: number }
  | { type: 'mde'; value: number }
  | { type: 'fwer'; value: number }
  | { type: 'alpha'; value: number };

/**
 * Module definition interface
 */
export interface ModuleDefinition {
  id: string;
  name: string;
  description: string;
  inputSpec: ModuleInputSpec;
  outputKeys: string[];
  solveTargets: SolveTarget['type'][];
}
