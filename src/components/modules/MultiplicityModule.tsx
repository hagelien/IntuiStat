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
  generateFWERCurve,
  compareCorrections,
  analyzeMultiplicity,
} from "@/lib/compute";
import { linspace, formatPercent, roundTo } from "@/lib/utils";
import type { CorrectionMethod } from "@/types/study";

export function MultiplicityModule() {
  const blueprint = useStudyStore((state) => state.blueprint);
  const updateBlueprint = useStudyStore((state) => state.updateBlueprint);
  const moduleParams = useStudyStore((state) => state.moduleParams.multiplicity);
  const updateModuleParams = useStudyStore((state) => state.updateModuleParams);

  const numTests = blueprint.multiplicity_count ?? 5;
  const correlation = blueprint.test_correlation ?? 0;

  // Current analysis
  const analysis = useMemo(() => {
    return analyzeMultiplicity(
      blueprint.alpha,
      numTests,
      moduleParams.correctionMethod,
      correlation
    );
  }, [blueprint.alpha, numTests, moduleParams.correctionMethod, correlation]);

  // FWER comparison data
  const comparisonData = useMemo(() => {
    const testRange = linspace(1, Math.max(20, numTests * 2), 40).map(Math.round);
    return compareCorrections(testRange, blueprint.alpha, correlation);
  }, [blueprint.alpha, numTests, correlation]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left Panel - Parameters */}
      <div className="lg:col-span-1 space-y-6">
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Multiple Testing Setup</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ParameterInput
              label="Number of tests"
              value={numTests}
              onChange={(v) => updateBlueprint({ multiplicity_count: v })}
              min={1}
              max={100}
              step={1}
              tooltip="Total number of hypothesis tests being performed"
            />
            <ParameterInput
              label="Nominal alpha"
              value={blueprint.alpha}
              onChange={(v) => updateBlueprint({ alpha: v })}
              min={0.001}
              max={0.2}
              step={0.005}
              tooltip="Per-test significance level before correction"
            />
            <ParameterInput
              label="Test correlation"
              value={correlation}
              onChange={(v) => updateBlueprint({ test_correlation: v })}
              min={0}
              max={0.99}
              step={0.05}
              tooltip="Average correlation between test statistics (0 = independent)"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Correction Method</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ParameterSelect
              label="Method"
              value={moduleParams.correctionMethod}
              onChange={(v) =>
                updateModuleParams("multiplicity", {
                  correctionMethod: v as CorrectionMethod,
                })
              }
              options={[
                { value: "none", label: "None (uncorrected)" },
                { value: "bonferroni", label: "Bonferroni" },
                { value: "holm", label: "Holm-Bonferroni" },
                { value: "fdr", label: "FDR (Benjamini-Hochberg)" },
              ]}
              tooltip="Multiple comparison correction approach"
            />
            <ParameterToggle
              label="Show all methods"
              checked={moduleParams.showAllMethods}
              onChange={(v) =>
                updateModuleParams("multiplicity", { showAllMethods: v })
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
              <strong>None:</strong> Uses nominal alpha for each test. FWER increases rapidly with more tests.
            </div>
            <div>
              <strong>Bonferroni:</strong> Divides alpha by number of tests. Conservative but simple.
            </div>
            <div>
              <strong>Holm:</strong> Step-down procedure. Less conservative than Bonferroni while controlling FWER.
            </div>
            <div>
              <strong>FDR:</strong> Controls expected proportion of false discoveries. More powerful but allows some false positives.
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Right Panel - Results and Charts */}
      <div className="lg:col-span-2 space-y-6">
        {/* Results Summary */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Current Analysis Results</CardTitle>
            <CardDescription>
              With {numTests} tests at α = {blueprint.alpha}
              {moduleParams.correctionMethod !== "none" && ` using ${moduleParams.correctionMethod} correction`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <div className="text-2xl font-bold text-red-600 dark:text-red-400">
                  {formatPercent(analysis.fwer)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">FWER</div>
                <div className="text-xs text-slate-500">P(≥1 false positive)</div>
              </div>
              <div className="text-center p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                  {roundTo(analysis.expected_false_positives, 2)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Expected FP</div>
                <div className="text-xs text-slate-500">Under complete null</div>
              </div>
              <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {analysis.corrected_alpha
                    ? roundTo(analysis.corrected_alpha, 4)
                    : blueprint.alpha}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Effective α</div>
                <div className="text-xs text-slate-500">Per-test threshold</div>
              </div>
              <div className="text-center p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                  {roundTo(analysis.effective_tests ?? numTests, 1)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Effective Tests</div>
                <div className="text-xs text-slate-500">After correlation adj.</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* FWER Comparison Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">FWER vs. Number of Tests</CardTitle>
            <CardDescription>
              Probability of at least one false positive under complete null
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PlotlyChart
              data={
                moduleParams.showAllMethods
                  ? [
                      createLineTrace(
                        comparisonData.map((d) => d.tests),
                        comparisonData.map((d) => d.none),
                        "No correction",
                        chartColors.tertiary
                      ),
                      createLineTrace(
                        comparisonData.map((d) => d.tests),
                        comparisonData.map((d) => d.bonferroni),
                        "Bonferroni",
                        chartColors.primary
                      ),
                      createLineTrace(
                        comparisonData.map((d) => d.tests),
                        comparisonData.map((d) => d.holm),
                        "Holm",
                        chartColors.secondary
                      ),
                      createLineTrace(
                        comparisonData.map((d) => d.tests),
                        comparisonData.map((d) => d.fdr),
                        "FDR",
                        chartColors.quaternary
                      ),
                    ]
                  : [
                      createLineTrace(
                        comparisonData.map((d) => d.tests),
                        comparisonData.map(
                          (d) => d[moduleParams.correctionMethod as keyof typeof d] as number
                        ),
                        moduleParams.correctionMethod,
                        chartColors.primary
                      ),
                    ]
              }
              xTitle="Number of Tests"
              yTitle="FWER"
              height={350}
              shapes={[createHorizontalLine(blueprint.alpha, chartColors.gray, "dash")]}
              annotations={[
                {
                  x: comparisonData[comparisonData.length - 1]?.tests * 0.85,
                  y: blueprint.alpha + 0.03,
                  text: `Nominal α = ${blueprint.alpha}`,
                  showarrow: false,
                  font: { size: 10, color: chartColors.gray },
                },
              ]}
            />
          </CardContent>
        </Card>

        {/* Warning/Info Box */}
        <div className="text-sm text-slate-500 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-4 rounded-lg">
          <strong className="text-amber-700 dark:text-amber-400">Key Insight:</strong>{" "}
          With {numTests} uncorrected tests at α = {blueprint.alpha}, there is a{" "}
          <strong>{formatPercent(1 - Math.pow(1 - blueprint.alpha, numTests))}</strong> chance
          of at least one false positive even if all null hypotheses are true. This is the
          &quot;garden of forking paths&quot; problem that inflates false positive rates in
          exploratory analyses.
        </div>

        {/* Assumptions */}
        <div className="text-sm text-slate-500 bg-slate-50 dark:bg-slate-800 p-4 rounded-lg">
          <strong>Assumptions:</strong> FWER calculations assume independence between tests
          when correlation = 0. The effective number of tests approximation uses a simplified
          model; actual FWER depends on the full correlation structure. FDR methods control
          the expected false discovery proportion, not FWER.
        </div>
      </div>
    </div>
  );
}
