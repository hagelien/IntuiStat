"use client";

import { useMemo } from "react";
import { useStudyStore } from "@/store/study-store";
import { ParameterInput, ParameterToggle } from "@/components/ui/parameter-input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  PlotlyChart,
  createLineTrace,
  createHorizontalLine,
  createVerticalLine,
  chartColors,
} from "@/components/charts/PlotlyChart";
import {
  analyzeMeasurementError,
  generateAttenuationCurve,
  generatePowerReliabilityCurve,
  generateSampleSizeReliabilityCurve,
  generateMisclassificationCurve,
} from "@/lib/compute";
import { linspace, formatPercent, roundTo } from "@/lib/utils";

export function MeasurementModule() {
  const blueprint = useStudyStore((state) => state.blueprint);
  const updateBlueprint = useStudyStore((state) => state.updateBlueprint);
  const moduleParams = useStudyStore((state) => state.moduleParams.measurement);
  const updateModuleParams = useStudyStore((state) => state.updateModuleParams);

  const isContinuous = blueprint.outcome_type === "continuous";
  const reliability = blueprint.reliability ?? 0.8;
  const sensitivity = blueprint.sensitivity ?? 0.9;
  const specificity = blueprint.specificity ?? 0.9;
  const nPerGroup = blueprint.n_per_group ?? blueprint.n_total / 2;

  // Current analysis
  const analysis = useMemo(() => {
    return analyzeMeasurementError(
      nPerGroup,
      blueprint.effect_size ?? 0.5,
      blueprint.sd ?? 1,
      blueprint.alpha,
      blueprint.sidedness,
      blueprint.outcome_type,
      reliability,
      sensitivity,
      specificity,
      blueprint.baseline_event_rate,
      blueprint.treatment_event_rate
    );
  }, [nPerGroup, blueprint, reliability, sensitivity, specificity]);

  // Attenuation curve (continuous)
  const attenuationData = useMemo(() => {
    if (!isContinuous) return [];
    const range = linspace(0.1, 1, 50);
    return generateAttenuationCurve(range, blueprint.effect_size ?? 0.5);
  }, [blueprint.effect_size, isContinuous]);

  // Power vs reliability curve (continuous)
  const powerReliabilityData = useMemo(() => {
    if (!isContinuous) return [];
    const range = linspace(0.2, 1, 50);
    return generatePowerReliabilityCurve(
      range,
      nPerGroup,
      blueprint.effect_size ?? 0.5,
      blueprint.sd ?? 1,
      blueprint.alpha,
      blueprint.sidedness
    );
  }, [nPerGroup, blueprint, isContinuous]);

  // Sample size vs reliability curve
  const sampleSizeData = useMemo(() => {
    if (!isContinuous) return [];
    const range = linspace(0.3, 1, 50);
    return generateSampleSizeReliabilityCurve(
      range,
      0.8,
      blueprint.effect_size ?? 0.5,
      blueprint.sd ?? 1,
      blueprint.alpha,
      blueprint.sidedness
    );
  }, [blueprint, isContinuous]);

  // Misclassification curve (binary)
  const misclassificationData = useMemo(() => {
    if (isContinuous) return [];
    const range = linspace(0.5, 1, 50);
    return generateMisclassificationCurve(
      range,
      blueprint.baseline_event_rate ?? 0.2,
      blueprint.treatment_event_rate ?? 0.1,
      "specificity",
      sensitivity
    );
  }, [blueprint.baseline_event_rate, blueprint.treatment_event_rate, sensitivity, isContinuous]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left Panel - Parameters */}
      <div className="lg:col-span-1 space-y-6">
        {isContinuous ? (
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg">Measurement Reliability</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <ParameterInput
                label="Reliability (ICC)"
                value={reliability}
                onChange={(v) => updateBlueprint({ reliability: v })}
                min={0.1}
                max={1}
                step={0.05}
                tooltip="Test-retest reliability or ICC. 1.0 = perfect reliability, lower values indicate measurement error."
              />
              <div className="text-sm p-3 bg-slate-50 dark:bg-slate-800 rounded-md space-y-1">
                <div>0.9+ : Excellent</div>
                <div>0.7-0.9 : Good</div>
                <div>0.5-0.7 : Moderate</div>
                <div>&lt;0.5 : Poor</div>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg">Classification Accuracy</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <ParameterInput
                label="Sensitivity"
                value={sensitivity * 100}
                onChange={(v) => updateBlueprint({ sensitivity: v / 100 })}
                min={50}
                max={100}
                step={1}
                unit="%"
                tooltip="True positive rate: P(test+ | disease+)"
              />
              <ParameterInput
                label="Specificity"
                value={specificity * 100}
                onChange={(v) => updateBlueprint({ specificity: v / 100 })}
                min={50}
                max={100}
                step={1}
                unit="%"
                tooltip="True negative rate: P(test- | disease-)"
              />
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Study Parameters</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ParameterInput
              label="N per group"
              value={nPerGroup}
              onChange={(v) =>
                updateBlueprint({ n_per_group: v, n_total: v * 2 })
              }
              min={10}
              max={1000}
              step={10}
            />
            {isContinuous ? (
              <>
                <ParameterInput
                  label="True effect size"
                  value={blueprint.effect_size ?? 0.5}
                  onChange={(v) => updateBlueprint({ effect_size: v })}
                  min={0}
                  max={2}
                  step={0.05}
                  tooltip="True difference between groups (before attenuation)"
                />
                <ParameterInput
                  label="SD"
                  value={blueprint.sd ?? 1}
                  onChange={(v) => updateBlueprint({ sd: v })}
                  min={0.1}
                  max={5}
                  step={0.1}
                />
              </>
            ) : (
              <>
                <ParameterInput
                  label="Baseline rate"
                  value={(blueprint.baseline_event_rate ?? 0.2) * 100}
                  onChange={(v) => updateBlueprint({ baseline_event_rate: v / 100 })}
                  min={1}
                  max={99}
                  step={1}
                  unit="%"
                />
                <ParameterInput
                  label="Treatment rate"
                  value={(blueprint.treatment_event_rate ?? 0.1) * 100}
                  onChange={(v) => updateBlueprint({ treatment_event_rate: v / 100 })}
                  min={1}
                  max={99}
                  step={1}
                  unit="%"
                />
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Display Options</CardTitle>
          </CardHeader>
          <CardContent>
            <ParameterToggle
              label="Show sample size adjustment"
              checked={moduleParams.showSampleSizeAdjustment}
              onChange={(v) =>
                updateModuleParams("measurement", { showSampleSizeAdjustment: v })
              }
            />
          </CardContent>
        </Card>
      </div>

      {/* Right Panel - Results and Charts */}
      <div className="lg:col-span-2 space-y-6">
        {/* Results Summary */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Measurement Error Impact</CardTitle>
            <CardDescription>
              {isContinuous
                ? `With reliability = ${reliability}`
                : `With sensitivity = ${formatPercent(sensitivity)}, specificity = ${formatPercent(specificity)}`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                  {roundTo(analysis.attenuation_factor, 2)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Attenuation Factor</div>
                <div className="text-xs text-slate-500">Effect multiplier</div>
              </div>
              <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {roundTo(analysis.observed_effect, 3)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Observed Effect</div>
                <div className="text-xs text-slate-500">After attenuation</div>
              </div>
              <div className="text-center p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <div className="text-2xl font-bold text-red-600 dark:text-red-400">
                  {formatPercent(analysis.power_with_error)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Power</div>
                <div className="text-xs text-slate-500">With measurement error</div>
              </div>
              <div className="text-center p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                  {isFinite(analysis.required_n_adjusted) && analysis.required_n_adjusted < 10000
                    ? Math.round(analysis.required_n_adjusted)
                    : ">10k"}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Required N</div>
                <div className="text-xs text-slate-500">For 80% power</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {isContinuous ? (
          <>
            {/* Attenuation Chart */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Effect Attenuation</CardTitle>
                <CardDescription>
                  How measurement error reduces observed effect size
                </CardDescription>
              </CardHeader>
              <CardContent>
                <PlotlyChart
                  data={[
                    createLineTrace(
                      attenuationData.map((d) => d.reliability),
                      attenuationData.map((d) => d.observed_effect),
                      "Observed Effect",
                      chartColors.primary
                    ),
                    createLineTrace(
                      attenuationData.map((d) => d.reliability),
                      attenuationData.map(() => blueprint.effect_size ?? 0.5),
                      "True Effect",
                      chartColors.gray,
                      { line: { dash: "dash" } }
                    ),
                  ]}
                  xTitle="Reliability (ICC)"
                  yTitle="Effect Size"
                  height={280}
                  shapes={[createVerticalLine(reliability, chartColors.tertiary, "dot")]}
                />
              </CardContent>
            </Card>

            {/* Power vs Reliability Chart */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Power vs. Reliability</CardTitle>
                <CardDescription>
                  How measurement quality affects statistical power
                </CardDescription>
              </CardHeader>
              <CardContent>
                <PlotlyChart
                  data={[
                    createLineTrace(
                      powerReliabilityData.map((d) => d.reliability),
                      powerReliabilityData.map((d) => d.power),
                      "Power",
                      chartColors.secondary
                    ),
                  ]}
                  xTitle="Reliability (ICC)"
                  yTitle="Power"
                  height={280}
                  shapes={[
                    createHorizontalLine(0.8, chartColors.gray, "dash"),
                    createVerticalLine(reliability, chartColors.tertiary, "dot"),
                  ]}
                />
              </CardContent>
            </Card>

            {/* Sample Size vs Reliability Chart */}
            {moduleParams.showSampleSizeAdjustment && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">Required N vs. Reliability</CardTitle>
                  <CardDescription>
                    Sample size needed to achieve 80% power
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <PlotlyChart
                    data={[
                      createLineTrace(
                        sampleSizeData.map((d) => d.reliability),
                        sampleSizeData.map((d) => d.sample_size),
                        "Required N",
                        chartColors.quaternary
                      ),
                    ]}
                    xTitle="Reliability (ICC)"
                    yTitle="N per Group"
                    height={280}
                    showLegend={false}
                    shapes={[createVerticalLine(reliability, chartColors.tertiary, "dot")]}
                  />
                </CardContent>
              </Card>
            )}
          </>
        ) : (
          <>
            {/* Misclassification Impact Chart */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Misclassification Impact</CardTitle>
                <CardDescription>
                  How sensitivity/specificity affects observed risk difference
                </CardDescription>
              </CardHeader>
              <CardContent>
                <PlotlyChart
                  data={[
                    createLineTrace(
                      misclassificationData.map((d) => d.param * 100),
                      misclassificationData.map((d) => d.observed_rd * 100),
                      "Observed RD (%)",
                      chartColors.primary
                    ),
                  ]}
                  xTitle="Sensitivity (%)"
                  yTitle="Observed Risk Difference (%)"
                  height={300}
                  shapes={[
                    createHorizontalLine(
                      ((blueprint.treatment_event_rate ?? 0.1) - (blueprint.baseline_event_rate ?? 0.2)) * 100,
                      chartColors.gray,
                      "dash"
                    ),
                  ]}
                  annotations={[
                    {
                      x: 95,
                      y: ((blueprint.treatment_event_rate ?? 0.1) - (blueprint.baseline_event_rate ?? 0.2)) * 100 + 1,
                      text: "True RD",
                      showarrow: false,
                      font: { size: 10, color: chartColors.gray },
                    },
                  ]}
                />
              </CardContent>
            </Card>
          </>
        )}

        {/* Explanation */}
        <div className="text-sm text-slate-500 bg-slate-50 dark:bg-slate-800 p-4 rounded-lg">
          <strong>Key Insight:</strong>{" "}
          {isContinuous
            ? `Measurement error attenuates observed effects toward zero. With reliability = ${reliability},
               you observe only ${formatPercent(Math.sqrt(reliability))} of the true effect. This "regression
               dilution bias" means you need ${roundTo(1 / reliability, 1)}x the sample size to achieve the
               same power as with perfect measurement.`
            : `Non-differential misclassification (same errors in both groups) typically biases associations
               toward the null. With sensitivity + specificity = ${formatPercent(sensitivity + specificity - 1)},
               the observed association is reduced by this factor.`}
        </div>
      </div>
    </div>
  );
}
