"use client";

import { useStudyStore } from "@/store/study-store";
import {
  PowerModule,
  MultiplicityModule,
  SubgroupModule,
  InterimModule,
  AttritionModule,
  MeasurementModule,
} from "@/components/modules";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  BarChart3,
  Layers,
  Users,
  Timer,
  TrendingDown,
  Ruler,
  RotateCcw,
  BookOpen,
} from "lucide-react";
import type { OutcomeType } from "@/types/study";

const modules = [
  {
    id: "power",
    name: "Power Analysis",
    description: "Sample size, power, and effect size calculations",
    icon: BarChart3,
    component: PowerModule,
  },
  {
    id: "multiplicity",
    name: "Multiple Comparisons",
    description: "FWER, FDR, and correction methods",
    icon: Layers,
    component: MultiplicityModule,
  },
  {
    id: "subgroups",
    name: "Subgroup Analysis",
    description: "Winner's curse and subgroup multiplicity",
    icon: Users,
    component: SubgroupModule,
  },
  {
    id: "interim",
    name: "Interim Analyses",
    description: "Optional stopping and alpha spending",
    icon: Timer,
    component: InterimModule,
  },
  {
    id: "attrition",
    name: "Missing Data",
    description: "Dropout sensitivity and tipping points",
    icon: TrendingDown,
    component: AttritionModule,
  },
  {
    id: "measurement",
    name: "Measurement Error",
    description: "Reliability and misclassification",
    icon: Ruler,
    component: MeasurementModule,
  },
];

export default function Home() {
  const activeModule = useStudyStore((state) => state.activeModule);
  const setActiveModule = useStudyStore((state) => state.setActiveModule);
  const blueprint = useStudyStore((state) => state.blueprint);
  const updateBlueprint = useStudyStore((state) => state.updateBlueprint);
  const presets = useStudyStore((state) => state.presets);
  const activePreset = useStudyStore((state) => state.activePreset);
  const applyPreset = useStudyStore((state) => state.applyPreset);
  const resetToDefaults = useStudyStore((state) => state.resetToDefaults);

  const ActiveComponent =
    modules.find((m) => m.id === activeModule)?.component ?? PowerModule;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      {/* Header */}
      <header className="bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo and Title */}
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                  IntuiStat
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
                  Study Design Sandbox
                </p>
              </div>
            </div>

            {/* Global Controls */}
            <div className="flex items-center gap-4">
              {/* Outcome Type Toggle */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Outcome:
                </span>
                <Select
                  value={blueprint.outcome_type}
                  onValueChange={(v) =>
                    updateBlueprint({ outcome_type: v as OutcomeType })
                  }
                >
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="continuous">Continuous</SelectItem>
                    <SelectItem value="binary">Binary</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Separator orientation="vertical" className="h-8" />

              {/* Presets */}
              <div className="flex items-center gap-2">
                <Select
                  value={activePreset ?? ""}
                  onValueChange={(v) => applyPreset(v)}
                >
                  <SelectTrigger className="w-44">
                    <SelectValue placeholder="Load preset..." />
                  </SelectTrigger>
                  <SelectContent>
                    {presets.map((preset) => (
                      <SelectItem key={preset.id} value={preset.id}>
                        {preset.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={resetToDefaults}
                  title="Reset to defaults"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Mission Statement Banner */}
      <div className="bg-blue-600 dark:bg-blue-700 text-white py-2 px-4 text-center text-sm">
        <BookOpen className="inline-block w-4 h-4 mr-2 -mt-0.5" />
        This tool is a visual sandbox for understanding how study design choices
        and analysis flexibility affect the reliability, uncertainty, and
        reproducibility of scientific results.
      </div>

      {/* Module Navigation */}
      <div className="bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Tabs value={activeModule} onValueChange={setActiveModule}>
            <TabsList className="h-auto p-0 bg-transparent flex flex-wrap gap-1 py-2">
              {modules.map((module) => {
                const Icon = module.icon;
                return (
                  <TabsTrigger
                    key={module.id}
                    value={module.id}
                    className="data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700 dark:data-[state=active]:bg-blue-900/30 dark:data-[state=active]:text-blue-400 px-3 py-2 rounded-md"
                  >
                    <Icon className="w-4 h-4 mr-2" />
                    <span className="hidden sm:inline">{module.name}</span>
                    <span className="sm:hidden">{module.name.split(" ")[0]}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>
        </div>
      </div>

      {/* Module Description */}
      <div className="bg-slate-100 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {modules.find((m) => m.id === activeModule)?.description}
          </p>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <ActiveComponent />
      </main>

      {/* Footer */}
      <footer className="bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="text-center text-sm text-slate-500 dark:text-slate-400">
            <p>
              IntuiStat helps researchers develop intuitive understanding of
              study design parameters and their effects on scientific reliability.
            </p>
            <p className="mt-2">
              All calculations are performed client-side. This tool is for
              educational purposes and should not replace consultation with a
              biostatistician for actual study planning.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
