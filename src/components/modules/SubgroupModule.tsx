"use client";

import { useMemo, useState } from "react";
import { useStudyStore } from "@/store/study-store";
import { ParameterInput, ParameterSelect } from "@/components/ui/parameter-input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  PlotlyChart,
  createLineTrace,
  createBarTrace,
  createScatterTrace,
  chartColors,
} from "@/components/charts/PlotlyChart";
import {
  simulateSubgroupAnalysis,
  generateSubgroupCurve,
  simulateSubgroupDistribution,
  pAnySignificantNull,
} from "@/lib/compute";
import { linspace, formatPercent, roundTo } from "@/lib/utils";
import type { CorrectionMethod } from "@/types/study";

export function SubgroupModule() {
  const blueprint = useStudyStore((state) => state.blueprint);
  const updateBlueprint = useStudyStore((state) => state.updateBlueprint);
  const moduleParams = useStudyStore((state) => state.moduleParams.subgroups);
  const updateModuleParams = useStudyStore((state) => state.updateModuleParams);

  const [simResults, setSimResults] = useState<ReturnType<typeof simulateSubgroupAnalysis> | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  const numSubgroups = moduleParams.numSubgroups;
  const nPerSubgroup = Math.floor((blueprint.n_per_group ?? 100) / numSubgroups);
  const trueEffect = (blueprint.effect_size ?? 0.5) / (blueprint.sd ?? 1); // Cohen's d
  const interactionSD = moduleParams.interactionSD;

  // Run simulation
  const runSimulation = () => {
    setIsSimulating(true);
    // Small delay to allow UI update
    setTimeout(() => {
      const results = simulateSubgroupAnalysis(
        numSubgroups,
        nPerSubgroup,
        trueEffect,
        interactionSD,
        blueprint.alpha,
        moduleParams.correctionMethod,
        5000
      );
      setSimResults(results);
      setIsSimulating(false);
    }, 50);
  };

  // Generate subgroup curve data
  const subgroupCurveData = useMemo(() => {
    const range = linspace(2, 20, 19).map(Math.round);
    return generateSubgroupCurve(
      range,
      nPerSubgroup,
      trueEffect,
      interactionSD,
      blueprint.alpha,
      moduleParams.correctionMethod
    );
  }, [nPerSubgroup, trueEffect, interactionSD, blueprint.alpha, moduleParams.correctionMethod]);

  // Generate distribution visualization
  const distributionData = useMemo(() => {
    return simulateSubgroupDistribution(
      numSubgroups,
      nPerSubgroup,
      trueEffect,
      interactionSD,
      blueprint.alpha
    );
  }, [numSubgroups, nPerSubgroup, trueEffect, interactionSD, blueprint.alpha]);

  // Analytical P(any significant) under null
  const pAnyNullAnalytic = pAnySignificantNull(
    numSubgroups,
    blueprint.alpha,
    moduleParams.correctionMethod
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left Panel - Parameters */}
      <div className="lg:col-span-1 space-y-6">
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Subgroup Setup</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ParameterInput
              label="Number of subgroups"
              value={numSubgroups}
              onChange={(v) => updateModuleParams("subgroups", { numSubgroups: v })}
              min={2}
              max={20}
              step={1}
              tooltip="Number of subgroups to test for differential effects"
            />
            <ParameterInput
              label="N per subgroup"
              value={nPerSubgroup}
              onChange={(v) =>
                updateBlueprint({ n_per_group: v * numSubgroups })
              }
              min={10}
              max={1000}
              step={10}
              tooltip="Sample size per subgroup"
            />
            <ParameterInput
              label="Interaction SD"
              value={interactionSD}
              onChange={(v) => updateModuleParams("subgroups", { interactionSD: v })}
              min={0}
              max={1}
              step={0.05}
              tooltip="Standard deviation of true subgroup effects around overall effect (0 = homogeneous)"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Effect Heterogeneity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ParameterInput
              label="Overall effect (Cohen's d)"
              value={trueEffect}
              onChange={(v) =>
                updateBlueprint({ effect_size: v * (blueprint.sd ?? 1) })
              }
              min={0}
              max={1}
              step={0.05}
              tooltip="True average effect across all subgroups"
            />
            <ParameterSelect
              label="Correction method"
              value={moduleParams.correctionMethod}
              onChange={(v) =>
                updateModuleParams("subgroups", {
                  correctionMethod: v as CorrectionMethod,
                })
              }
              options={[
                { value: "none", label: "None" },
                { value: "bonferroni", label: "Bonferroni" },
                { value: "holm", label: "Holm" },
                { value: "fdr", label: "FDR" },
              ]}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Simulation</CardTitle>
            <CardDescription>
              Run Monte Carlo simulation for accurate estimates
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              onClick={runSimulation}
              disabled={isSimulating}
              className="w-full"
            >
              {isSimulating ? "Simulating..." : "Run Simulation (5000 iterations)"}
            </Button>
            {simResults && (
              <div className="text-sm space-y-2 p-3 bg-slate-50 dark:bg-slate-800 rounded-md">
                <div>P(any significant): {formatPercent(simResults.p_any_significant)}</div>
                <div>P(correct sign | significant): {formatPercent(simResults.p_correct_sign)}</div>
                <div>Expected exaggeration: {formatPercent(simResults.expected_exaggeration)}</div>
                <div>Winner&apos;s curse factor: {roundTo(simResults.winners_curse_factor, 2)}x</div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Right Panel - Results and Charts */}
      <div className="lg:col-span-2 space-y-6">
        {/* Results Summary */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Subgroup Analysis Risks</CardTitle>
            <CardDescription>
              With {numSubgroups} subgroups at α = {blueprint.alpha}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <div className="text-2xl font-bold text-red-600 dark:text-red-400">
                  {formatPercent(pAnyNullAnalytic)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">P(any sig.) null</div>
                <div className="text-xs text-slate-500">Under no true effect</div>
              </div>
              <div className="text-center p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                  {simResults ? formatPercent(simResults.expected_exaggeration) : "—"}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Exaggeration</div>
                <div className="text-xs text-slate-500">Run simulation</div>
              </div>
              <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {simResults ? roundTo(simResults.winners_curse_factor, 2) + "x" : "—"}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Winner&apos;s Curse</div>
                <div className="text-xs text-slate-500">Effect inflation</div>
              </div>
              <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                  {simResults ? formatPercent(simResults.p_correct_sign) : "—"}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Correct Sign</div>
                <div className="text-xs text-slate-500">If significant</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Subgroup Distribution Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Subgroup Effect Distribution</CardTitle>
            <CardDescription>
              One simulation: observed estimates vs. true effects
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PlotlyChart
              data={[
                createBarTrace(
                  distributionData.estimates.map((_, i) => `Subgroup ${i + 1}`),
                  distributionData.estimates,
                  "Observed",
                  distributionData.estimates.map((_, i) =>
                    i === distributionData.best_idx ? chartColors.tertiary :
                    distributionData.significant[i] ? chartColors.primary : chartColors.gray
                  ) as unknown as string
                ),
                createScatterTrace(
                  distributionData.estimates.map((_, i) => i),
                  distributionData.true_effects,
                  "True Effect",
                  chartColors.secondary,
                  { marker: { symbol: "diamond", size: 12 } }
                ),
              ]}
              xTitle="Subgroup"
              yTitle="Effect Size (Cohen's d)"
              height={300}
              annotations={[
                {
                  x: distributionData.best_idx,
                  y: distributionData.estimates[distributionData.best_idx] + 0.15,
                  text: "Winner",
                  showarrow: true,
                  arrowhead: 2,
                  font: { size: 10, color: chartColors.tertiary },
                },
              ]}
            />
            <div className="text-xs text-slate-500 mt-2">
              Red = &quot;winning&quot; subgroup (most extreme), Blue = significant, Gray = not significant,
              Diamonds = true effects
            </div>
          </CardContent>
        </Card>

        {/* P(any significant) vs Subgroups Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">False Positive Risk vs. Number of Subgroups</CardTitle>
            <CardDescription>
              P(at least one significant) under the null hypothesis
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PlotlyChart
              data={[
                createLineTrace(
                  subgroupCurveData.map((d) => d.subgroups),
                  subgroupCurveData.map((d) => d.p_significant),
                  "P(any significant)",
                  chartColors.tertiary
                ),
              ]}
              xTitle="Number of Subgroups"
              yTitle="P(at least one false positive)"
              height={280}
            />
          </CardContent>
        </Card>

        {/* Winner's Curse Explanation */}
        <div className="text-sm text-slate-500 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-4 rounded-lg">
          <strong className="text-amber-700 dark:text-amber-400">Winner&apos;s Curse:</strong>{" "}
          When selecting the &quot;best-performing&quot; subgroup from multiple comparisons, the observed
          effect is systematically inflated. This happens because subgroups that happen to have
          positive sampling error are more likely to be &quot;winners.&quot; The selected effect is biased
          upward even if all subgroups have the same true effect. This is why pre-specification
          of subgroup analyses is crucial.
        </div>
      </div>
    </div>
  );
}
