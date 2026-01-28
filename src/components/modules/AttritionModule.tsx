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
  analyzeAttrition,
  generateTippingPointCurve,
  generateBiasCurve,
  generatePowerDropoutCurve,
} from "@/lib/compute";
import { linspace, formatPercent, roundTo } from "@/lib/utils";

export function AttritionModule() {
  const blueprint = useStudyStore((state) => state.blueprint);
  const updateBlueprint = useStudyStore((state) => state.updateBlueprint);
  const moduleParams = useStudyStore((state) => state.moduleParams.attrition);
  const updateModuleParams = useStudyStore((state) => state.updateModuleParams);

  const dropoutControl = blueprint.dropout_rate_control ?? 0.1;
  const dropoutTreatment = blueprint.dropout_rate_treatment ?? 0.1;
  const sensitivityShift = moduleParams.sensitivityShift;
  const nPerGroup = blueprint.n_per_group ?? blueprint.n_total / 2;

  // Current analysis
  const analysis = useMemo(() => {
    return analyzeAttrition(
      nPerGroup,
      blueprint.effect_size ?? 0.5,
      blueprint.sd ?? 1,
      blueprint.alpha,
      blueprint.sidedness,
      dropoutControl,
      dropoutTreatment,
      sensitivityShift
    );
  }, [nPerGroup, blueprint, dropoutControl, dropoutTreatment, sensitivityShift]);

  // Power vs dropout curve
  const powerDropoutData = useMemo(() => {
    const range = linspace(0, 0.5, 50);
    return generatePowerDropoutCurve(
      range,
      nPerGroup,
      blueprint.effect_size ?? 0.5,
      blueprint.sd ?? 1,
      blueprint.alpha,
      blueprint.sidedness
    );
  }, [nPerGroup, blueprint]);

  // Bias vs shift curve
  const biasCurveData = useMemo(() => {
    const range = linspace(-1, 1, 50);
    return generateBiasCurve(range, dropoutControl, dropoutTreatment);
  }, [dropoutControl, dropoutTreatment]);

  // Tipping point curve
  const tippingPointData = useMemo(() => {
    const range = linspace(0.05, 0.4, 30);
    return generateTippingPointCurve(
      range,
      blueprint.effect_size ?? 0.5,
      dropoutTreatment / Math.max(dropoutControl, 0.01)
    );
  }, [blueprint.effect_size, dropoutControl, dropoutTreatment]);

  const avgDropout = (dropoutControl + dropoutTreatment) / 2;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left Panel - Parameters */}
      <div className="lg:col-span-1 space-y-6">
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Dropout Rates</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ParameterInput
              label="Control arm dropout"
              value={dropoutControl * 100}
              onChange={(v) => updateBlueprint({ dropout_rate_control: v / 100 })}
              min={0}
              max={50}
              step={1}
              unit="%"
              tooltip="Proportion lost to follow-up in control arm"
            />
            <ParameterInput
              label="Treatment arm dropout"
              value={dropoutTreatment * 100}
              onChange={(v) => updateBlueprint({ dropout_rate_treatment: v / 100 })}
              min={0}
              max={50}
              step={1}
              unit="%"
              tooltip="Proportion lost to follow-up in treatment arm"
            />
            {Math.abs(dropoutTreatment - dropoutControl) > 0.05 && (
              <div className="text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 p-2 rounded">
                Differential dropout ({formatPercent(Math.abs(dropoutTreatment - dropoutControl))} difference)
                may indicate informative missingness.
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Sensitivity Analysis</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ParameterInput
              label="Outcome shift (MNAR)"
              value={sensitivityShift}
              onChange={(v) =>
                updateModuleParams("attrition", { sensitivityShift: v })
              }
              min={-2}
              max={2}
              step={0.1}
              tooltip="How much worse (positive) or better (negative) outcomes are among dropouts vs. completers (in SD units)"
            />
            <ParameterToggle
              label="Show tipping point analysis"
              checked={moduleParams.showTippingPoint}
              onChange={(v) =>
                updateModuleParams("attrition", { showTippingPoint: v })
              }
            />
            <div className="text-xs text-slate-500 p-2 bg-slate-50 dark:bg-slate-800 rounded">
              Sensitivity parameter: Positive values assume dropouts would have had
              worse outcomes. This is common when dropout is related to treatment
              tolerability or disease progression.
            </div>
          </CardContent>
        </Card>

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
            <ParameterInput
              label="Effect size"
              value={blueprint.effect_size ?? 0.5}
              onChange={(v) => updateBlueprint({ effect_size: v })}
              min={0}
              max={2}
              step={0.05}
            />
          </CardContent>
        </Card>
      </div>

      {/* Right Panel - Results and Charts */}
      <div className="lg:col-span-2 space-y-6">
        {/* Results Summary */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Attrition Impact Analysis</CardTitle>
            <CardDescription>
              With {formatPercent(avgDropout)} average dropout (sensitivity shift = {sensitivityShift})
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <div className="text-2xl font-bold text-red-600 dark:text-red-400">
                  {roundTo(analysis.bias_magnitude, 3)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Bias Magnitude</div>
                <div className="text-xs text-slate-500 capitalize">{analysis.bias_direction.replace("_", " ")}</div>
              </div>
              <div className="text-center p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                  {formatPercent(analysis.power_loss)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Power Loss</div>
                <div className="text-xs text-slate-500">From dropout</div>
              </div>
              <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {formatPercent(analysis.adjusted_power)}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Adjusted Power</div>
                <div className="text-xs text-slate-500">After dropout</div>
              </div>
              <div className="text-center p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                  {isFinite(analysis.tipping_point) && Math.abs(analysis.tipping_point) < 10
                    ? roundTo(analysis.tipping_point, 2)
                    : "N/A"}
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Tipping Point</div>
                <div className="text-xs text-slate-500">Shift to nullify effect</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Power vs Dropout Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Power vs. Dropout Rate</CardTitle>
            <CardDescription>
              How increasing dropout reduces statistical power
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PlotlyChart
              data={[
                createLineTrace(
                  powerDropoutData.map((d) => d.dropout * 100),
                  powerDropoutData.map((d) => d.power),
                  "Power",
                  chartColors.primary
                ),
              ]}
              xTitle="Dropout Rate (%)"
              yTitle="Power"
              height={280}
              shapes={[
                createHorizontalLine(0.8, chartColors.gray, "dash"),
                createVerticalLine(avgDropout * 100, chartColors.tertiary, "dot"),
              ]}
            />
          </CardContent>
        </Card>

        {/* Bias vs Shift and Tipping Point Charts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Bias vs. Sensitivity Parameter</CardTitle>
              <CardDescription>
                How MNAR assumptions affect bias
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PlotlyChart
                data={[
                  createLineTrace(
                    biasCurveData.map((d) => d.shift),
                    biasCurveData.map((d) => d.bias),
                    "Bias",
                    chartColors.tertiary
                  ),
                ]}
                xTitle="Outcome Shift (MNAR parameter)"
                yTitle="Bias in Treatment Effect"
                height={250}
                showLegend={false}
                shapes={[
                  createHorizontalLine(0, chartColors.gray, "dash"),
                  createVerticalLine(sensitivityShift, chartColors.primary, "dot"),
                ]}
              />
            </CardContent>
          </Card>

          {moduleParams.showTippingPoint && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Tipping Point Analysis</CardTitle>
                <CardDescription>
                  Shift needed to nullify the effect
                </CardDescription>
              </CardHeader>
              <CardContent>
                <PlotlyChart
                  data={[
                    createLineTrace(
                      tippingPointData.map((d) => d.dropout * 100),
                      tippingPointData.map((d) => d.tipping_point),
                      "Tipping Point",
                      chartColors.quaternary
                    ),
                  ]}
                  xTitle="Dropout Rate (%)"
                  yTitle="Tipping Point (shift value)"
                  height={250}
                  showLegend={false}
                />
                <div className="text-xs text-slate-500 mt-2">
                  Lower values mean the result is more sensitive to MNAR assumptions.
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Explanation */}
        <div className="text-sm text-slate-500 bg-slate-50 dark:bg-slate-800 p-4 rounded-lg">
          <strong>Interpretation:</strong> The tipping point analysis shows how robust your
          conclusions are to missing data assumptions. If the tipping point is small (e.g., &lt; 0.5 SD),
          plausible departures from Missing at Random (MAR) could change your conclusions.
          Differential dropout between arms is particularly concerning as it suggests
          informative missingness.
        </div>
      </div>
    </div>
  );
}
