"use client";

import { useMemo } from "react";
import { useStudyStore } from "@/store/study-store";
import { ParameterInput, ParameterSelect, ParameterToggle } from "@/components/ui/parameter-input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  PlotlyChart,
  createLineTrace,
  createHorizontalLine,
  chartColors,
} from "@/components/charts/PlotlyChart";
import {
  analyzeInterimDesign,
  generateAlphaInflationCurve,
  generateBoundaryData,
} from "@/lib/compute";
import { linspace, formatPercent, roundTo } from "@/lib/utils";

export function InterimModule() {
  const blueprint = useStudyStore((state) => state.blueprint);
  const updateBlueprint = useStudyStore((state) => state.updateBlueprint);
  const moduleParams = useStudyStore((state) => state.moduleParams.interim);
  const updateModuleParams = useStudyStore((state) => state.updateModuleParams);

  const numLooks = blueprint.number_of_interim_looks ?? 3;

  // Current analysis
  const analysis = useMemo(() => {
    return analyzeInterimDesign(
      numLooks,
      blueprint.alpha,
      moduleParams.spendingFunction,
      blueprint.n_per_group ? blueprint.n_per_group * 2 : blueprint.n_total,
      blueprint.effect_size,
      blueprint.sd
    );
  }, [numLooks, blueprint, moduleParams.spendingFunction]);

  // Alpha inflation curve
  const inflationData = useMemo(() => {
    const range = linspace(1, 20, 20).map(Math.round);
    return generateAlphaInflationCurve(range, blueprint.alpha);
  }, [blueprint.alpha]);

  // Boundary data
  const boundaryData = useMemo(() => {
    return generateBoundaryData(numLooks, blueprint.alpha);
  }, [numLooks, blueprint.alpha]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left Panel - Parameters */}
      <div className="lg:col-span-1 space-y-6">
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Interim Analysis Setup</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ParameterInput
              label="Number of looks"
              value={numLooks}
              onChange={(v) => updateBlueprint({ number_of_interim_looks: v })}
              min={1}
              max={20}
              step={1}
              tooltip="Number of times the data will be analyzed (including final)"
            />
            <ParameterInput
              label="Nominal alpha"
              value={blueprint.alpha}
              onChange={(v) => updateBlueprint({ alpha: v })}
              min={0.001}
              max={0.2}
              step={0.005}
              tooltip="Overall Type I error rate to control"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Alpha Spending</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ParameterSelect
              label="Spending function"
              value={moduleParams.spendingFunction}
              onChange={(v) =>
                updateModuleParams("interim", {
                  spendingFunction: v as "obf" | "pocock" | "naive",
                })
              }
              options={[
                { value: "obf", label: "O'Brien-Fleming" },
                { value: "pocock", label: "Pocock" },
                { value: "naive", label: "Naive (no adjustment)" },
              ]}
              tooltip="How to distribute alpha across interim looks"
            />
            <ParameterToggle
              label="Show boundaries"
              checked={moduleParams.showBoundaries}
              onChange={(v) =>
                updateModuleParams("interim", { showBoundaries: v })
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Method Descriptions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-slate-600 dark:text-slate-400">
            <div>
              <strong>O&apos;Brien-Fleming:</strong> Very stringent early boundaries, preserves most alpha
              for final analysis. Hard to stop early unless effect is very large.
            </div>
            <div>
              <strong>Pocock:</strong> Equal boundaries at each look. Easier to stop early but
              requires larger sample if study continues to end.
            </div>
            <div>
              <strong>Naive:</strong> Uses nominal alpha at each look. Inflates Type I error
              substantially with multiple looks.
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Right Panel - Results and Charts */}
      <div className="lg:col-span-2 space-y-6">
        {/* Results Summary */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Interim Analysis Results</CardTitle>
            <CardDescription>
              With {numLooks} looks using {moduleParams.spendingFunction.toUpperCase()} boundaries
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <div className="text-2xl font-bold text-red-600 dark:text-red-400">
                  {formatPercent(analysis.type1_error_naive)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Naive Type I Error</div>
                <div className="text-xs text-slate-500">Without adjustment</div>
              </div>
              <div className="text-center p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                  {formatPercent(analysis.alpha_inflation)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Alpha Inflation</div>
                <div className="text-xs text-slate-500">Excess error</div>
              </div>
              <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {roundTo(analysis.adjusted_thresholds[0], 3)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">First Boundary (Z)</div>
                <div className="text-xs text-slate-500">Adjusted threshold</div>
              </div>
              <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                  {roundTo(analysis.adjusted_thresholds[analysis.adjusted_thresholds.length - 1], 3)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Final Boundary (Z)</div>
                <div className="text-xs text-slate-500">Adjusted threshold</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Alpha Inflation Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Type I Error vs. Number of Looks</CardTitle>
            <CardDescription>
              How &quot;peeking&quot; at data inflates false positive rates
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PlotlyChart
              data={[
                createLineTrace(
                  inflationData.map((d) => d.looks),
                  inflationData.map((d) => d.naive_error),
                  "Naive (unadjusted)",
                  chartColors.tertiary
                ),
                createLineTrace(
                  inflationData.map((d) => d.looks),
                  inflationData.map((d) => d.controlled_error),
                  "Properly controlled",
                  chartColors.secondary
                ),
              ]}
              xTitle="Number of Interim Looks"
              yTitle="Type I Error Rate"
              height={300}
              shapes={[createHorizontalLine(blueprint.alpha, chartColors.gray, "dash")]}
              annotations={[
                {
                  x: 15,
                  y: blueprint.alpha + 0.02,
                  text: `Target α = ${blueprint.alpha}`,
                  showarrow: false,
                  font: { size: 10, color: chartColors.gray },
                },
              ]}
            />
          </CardContent>
        </Card>

        {/* Boundary Comparison Chart */}
        {moduleParams.showBoundaries && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Stopping Boundaries</CardTitle>
              <CardDescription>
                Z-score thresholds at each interim look
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PlotlyChart
                data={[
                  createLineTrace(
                    boundaryData.map((d) => d.look),
                    boundaryData.map((d) => d.obf),
                    "O'Brien-Fleming",
                    chartColors.primary,
                    { mode: "lines+markers" }
                  ),
                  createLineTrace(
                    boundaryData.map((d) => d.look),
                    boundaryData.map((d) => d.pocock),
                    "Pocock",
                    chartColors.secondary,
                    { mode: "lines+markers" }
                  ),
                  createLineTrace(
                    boundaryData.map((d) => d.look),
                    boundaryData.map((d) => d.naive),
                    "Naive (1.96)",
                    chartColors.tertiary,
                    { line: { dash: "dash" } }
                  ),
                ]}
                xTitle="Interim Look"
                yTitle="Z-Score Boundary"
                height={300}
              />
              <div className="text-xs text-slate-500 mt-2">
                Stop for efficacy if |Z| exceeds the boundary. Higher early boundaries prevent
                premature stopping due to random fluctuations.
              </div>
            </CardContent>
          </Card>
        )}

        {/* Warning */}
        <div className="text-sm text-slate-500 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-4 rounded-lg">
          <strong className="text-red-700 dark:text-red-400">Critical Warning:</strong>{" "}
          With {numLooks} unplanned &quot;peeks&quot; at data using α = {blueprint.alpha}, the actual
          Type I error rate is approximately <strong>{formatPercent(analysis.type1_error_naive)}</strong>,
          not {formatPercent(blueprint.alpha)}. This is why all interim analyses must be pre-specified
          with appropriate alpha spending, not conducted opportunistically.
        </div>
      </div>
    </div>
  );
}
