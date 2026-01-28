"use client";

import { useMemo, useCallback } from "react";
import { useStudyStore } from "@/store/study-store";
import { ParameterInput, ParameterSelect, ParameterToggle } from "@/components/ui/parameter-input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import {
  PlotlyChart,
  createLineTrace,
  createHorizontalLine,
  createVerticalLine,
  chartColors,
} from "@/components/charts/PlotlyChart";
import {
  generatePowerCurve,
  generateMDECurve,
  generateCIWidthCurve,
  powerAnalysisContinuous,
  powerAnalysisBinary,
  solveForSampleSize,
} from "@/lib/compute";
import { linspace, formatPercent, roundTo } from "@/lib/utils";
import type { Sidedness, OutcomeType } from "@/types/study";

export function PowerModule() {
  const blueprint = useStudyStore((state) => state.blueprint);
  const updateBlueprint = useStudyStore((state) => state.updateBlueprint);
  const moduleParams = useStudyStore((state) => state.moduleParams.power);
  const updateModuleParams = useStudyStore((state) => state.updateModuleParams);

  const isContinuous = blueprint.outcome_type === "continuous";

  // Compute current power analysis
  const analysis = useMemo(() => {
    const n = blueprint.n_per_group ?? blueprint.n_total / 2;

    if (isContinuous) {
      return powerAnalysisContinuous(
        n,
        blueprint.effect_size ?? 0.5,
        blueprint.sd ?? 1,
        blueprint.alpha,
        blueprint.sidedness,
        blueprint.allocation_ratio,
        blueprint.cluster_size,
        blueprint.icc
      );
    } else {
      return powerAnalysisBinary(
        n,
        blueprint.baseline_event_rate ?? 0.2,
        blueprint.treatment_event_rate ?? 0.1,
        blueprint.alpha,
        blueprint.sidedness,
        blueprint.allocation_ratio,
        blueprint.cluster_size,
        blueprint.icc
      );
    }
  }, [blueprint, isContinuous]);

  // Generate power curve data
  const powerCurveData = useMemo(() => {
    const maxN = Math.max(500, (blueprint.n_per_group ?? 100) * 3);
    const nRange = linspace(10, maxN, 100);

    return generatePowerCurve(
      nRange,
      blueprint.effect_size ?? 0.5,
      blueprint.sd ?? 1,
      blueprint.alpha,
      blueprint.sidedness,
      blueprint.outcome_type,
      blueprint.allocation_ratio,
      blueprint.baseline_event_rate,
      blueprint.treatment_event_rate
    );
  }, [blueprint]);

  // Generate MDE curve data
  const mdeCurveData = useMemo(() => {
    const maxN = Math.max(500, (blueprint.n_per_group ?? 100) * 3);
    const nRange = linspace(10, maxN, 100);

    return generateMDECurve(
      nRange,
      0.8,
      blueprint.alpha,
      blueprint.sidedness,
      blueprint.allocation_ratio
    );
  }, [blueprint.alpha, blueprint.sidedness, blueprint.allocation_ratio, blueprint.n_per_group]);

  // Generate CI width curve data
  const ciCurveData = useMemo(() => {
    const maxN = Math.max(500, (blueprint.n_per_group ?? 100) * 3);
    const nRange = linspace(10, maxN, 100);

    return generateCIWidthCurve(
      nRange,
      blueprint.sd ?? 1,
      blueprint.alpha,
      blueprint.allocation_ratio
    );
  }, [blueprint.sd, blueprint.alpha, blueprint.allocation_ratio, blueprint.n_per_group]);

  // Solve for sample size
  const handleSolveForN = useCallback(() => {
    const targetPower = moduleParams.targetPower;
    const requiredN = solveForSampleSize(
      targetPower,
      blueprint.effect_size ?? 0.5,
      blueprint.sd ?? 1,
      blueprint.alpha,
      blueprint.sidedness,
      blueprint.outcome_type,
      blueprint.allocation_ratio,
      blueprint.baseline_event_rate,
      blueprint.treatment_event_rate
    );

    if (isFinite(requiredN)) {
      updateBlueprint({
        n_per_group: requiredN,
        n_total: requiredN * (1 + blueprint.allocation_ratio),
      });
    }
  }, [blueprint, moduleParams.targetPower, updateBlueprint]);

  const currentN = blueprint.n_per_group ?? blueprint.n_total / 2;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left Panel - Parameters */}
      <div className="lg:col-span-1 space-y-6">
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Sample Size</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ParameterInput
              label="N per group"
              value={currentN}
              onChange={(v) =>
                updateBlueprint({
                  n_per_group: v,
                  n_total: v * (1 + blueprint.allocation_ratio),
                })
              }
              min={5}
              max={10000}
              step={5}
              tooltip="Sample size per treatment group"
            />
            <ParameterInput
              label="Allocation ratio"
              value={blueprint.allocation_ratio}
              onChange={(v) => updateBlueprint({ allocation_ratio: v })}
              min={0.5}
              max={3}
              step={0.1}
              tooltip="Ratio of treatment to control group size (1 = equal allocation)"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Effect Size</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {isContinuous ? (
              <>
                <ParameterInput
                  label="Effect size (raw)"
                  value={blueprint.effect_size ?? 0.5}
                  onChange={(v) => updateBlueprint({ effect_size: v })}
                  min={0}
                  max={3}
                  step={0.05}
                  tooltip="Expected difference between groups (in original units)"
                />
                <ParameterInput
                  label="Standard deviation"
                  value={blueprint.sd ?? 1}
                  onChange={(v) => updateBlueprint({ sd: v })}
                  min={0.1}
                  max={10}
                  step={0.1}
                  tooltip="Expected population standard deviation"
                />
                <div className="text-sm text-slate-500 bg-slate-50 dark:bg-slate-800 p-3 rounded-md">
                  Cohen&apos;s d = {roundTo((blueprint.effect_size ?? 0.5) / (blueprint.sd ?? 1), 2)}
                  <span className="ml-2 text-xs">
                    ({(blueprint.effect_size ?? 0.5) / (blueprint.sd ?? 1) < 0.2 ? "small" :
                      (blueprint.effect_size ?? 0.5) / (blueprint.sd ?? 1) < 0.5 ? "small-medium" :
                      (blueprint.effect_size ?? 0.5) / (blueprint.sd ?? 1) < 0.8 ? "medium" : "large"})
                  </span>
                </div>
              </>
            ) : (
              <>
                <ParameterInput
                  label="Baseline event rate"
                  value={(blueprint.baseline_event_rate ?? 0.2) * 100}
                  onChange={(v) => updateBlueprint({ baseline_event_rate: v / 100 })}
                  min={1}
                  max={99}
                  step={1}
                  unit="%"
                  tooltip="Expected event rate in control group"
                />
                <ParameterInput
                  label="Treatment event rate"
                  value={(blueprint.treatment_event_rate ?? 0.1) * 100}
                  onChange={(v) => updateBlueprint({ treatment_event_rate: v / 100 })}
                  min={1}
                  max={99}
                  step={1}
                  unit="%"
                  tooltip="Expected event rate in treatment group"
                />
                <div className="text-sm text-slate-500 bg-slate-50 dark:bg-slate-800 p-3 rounded-md">
                  Risk difference = {roundTo(
                    ((blueprint.treatment_event_rate ?? 0.1) - (blueprint.baseline_event_rate ?? 0.2)) * 100,
                    1
                  )}%
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Statistical Parameters</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ParameterInput
              label="Alpha (Type I error)"
              value={blueprint.alpha}
              onChange={(v) => updateBlueprint({ alpha: v })}
              min={0.001}
              max={0.2}
              step={0.005}
              tooltip="Significance level (probability of false positive)"
            />
            <ParameterSelect
              label="Sidedness"
              value={blueprint.sidedness}
              onChange={(v) => updateBlueprint({ sidedness: v as Sidedness })}
              options={[
                { value: "two_sided", label: "Two-sided" },
                { value: "one_sided", label: "One-sided" },
              ]}
              tooltip="Whether to test for effects in one or both directions"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Solve For...</CardTitle>
            <CardDescription>Find required sample size for target power</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ParameterInput
              label="Target power"
              value={moduleParams.targetPower}
              onChange={(v) => updateModuleParams("power", { targetPower: v })}
              min={0.5}
              max={0.99}
              step={0.01}
              tooltip="Desired statistical power"
            />
            <Button onClick={handleSolveForN} className="w-full">
              Calculate Required N
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Right Panel - Charts and Results */}
      <div className="lg:col-span-2 space-y-6">
        {/* Results Summary */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Current Analysis Results</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {formatPercent(analysis.power)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Power</div>
              </div>
              <div className="text-center p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <div className="text-2xl font-bold text-red-600 dark:text-red-400">
                  {formatPercent(analysis.beta)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Type II Error (β)</div>
              </div>
              <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                  {roundTo(analysis.mde, 3)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">MDE (80% power)</div>
              </div>
              <div className="text-center p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                  {roundTo(analysis.ci_width, 3)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Expected CI Width</div>
              </div>
            </div>
            {analysis.design_effect && (
              <div className="mt-4 text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 p-3 rounded-md">
                Design effect from clustering: {roundTo(analysis.design_effect, 2)} (effective N = {roundTo(analysis.effective_n ?? currentN, 0)})
              </div>
            )}
          </CardContent>
        </Card>

        {/* Power vs N Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Power vs. Sample Size</CardTitle>
            <CardDescription>
              How statistical power changes with sample size
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PlotlyChart
              data={[
                createLineTrace(
                  powerCurveData.map((d) => d.n),
                  powerCurveData.map((d) => d.power),
                  "Power",
                  chartColors.primary
                ),
              ]}
              xTitle="Sample Size per Group"
              yTitle="Power"
              height={300}
              shapes={[
                createHorizontalLine(0.8, chartColors.secondary, "dash"),
                createVerticalLine(currentN, chartColors.tertiary, "dot"),
              ]}
              annotations={[
                {
                  x: powerCurveData[powerCurveData.length - 1]?.n * 0.9,
                  y: 0.82,
                  text: "80% power",
                  showarrow: false,
                  font: { size: 10, color: chartColors.secondary },
                },
              ]}
            />
          </CardContent>
        </Card>

        {/* MDE and CI Width Charts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {moduleParams.showMDECurve && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">MDE vs. Sample Size</CardTitle>
                <CardDescription>
                  Minimum detectable effect at 80% power
                </CardDescription>
              </CardHeader>
              <CardContent>
                <PlotlyChart
                  data={[
                    createLineTrace(
                      mdeCurveData.map((d) => d.n),
                      mdeCurveData.map((d) => d.mde),
                      "MDE (Cohen's d)",
                      chartColors.secondary
                    ),
                  ]}
                  xTitle="Sample Size per Group"
                  yTitle="Minimum Detectable Effect"
                  height={280}
                  showLegend={false}
                  shapes={[createVerticalLine(currentN, chartColors.tertiary, "dot")]}
                />
              </CardContent>
            </Card>
          )}

          {moduleParams.showCIWidthCurve && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">CI Width vs. Sample Size</CardTitle>
                <CardDescription>
                  Expected confidence interval width
                </CardDescription>
              </CardHeader>
              <CardContent>
                <PlotlyChart
                  data={[
                    createLineTrace(
                      ciCurveData.map((d) => d.n),
                      ciCurveData.map((d) => d.ci_width),
                      "CI Width",
                      chartColors.quaternary
                    ),
                  ]}
                  xTitle="Sample Size per Group"
                  yTitle="95% CI Width"
                  height={280}
                  showLegend={false}
                  shapes={[createVerticalLine(currentN, chartColors.tertiary, "dot")]}
                />
              </CardContent>
            </Card>
          )}
        </div>

        {/* Assumptions Note */}
        <div className="text-sm text-slate-500 bg-slate-50 dark:bg-slate-800 p-4 rounded-lg">
          <strong>Assumptions:</strong> These calculations use normal approximations which are accurate
          for reasonably large samples (n &gt; 30 per group). For binary outcomes, the approximation
          works best when np(1-p) &gt; 5. More complex designs (e.g., clustered, repeated measures)
          require additional adjustments.
        </div>
      </div>
    </div>
  );
}
