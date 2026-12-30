import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Menu, RefreshCw } from 'lucide-react';
import { BenchmarkAndRefs } from './components/BenchmarkAndRefs';
import { DataManager } from './components/DataManager';
import { OverviewCharts } from './components/OverviewCharts';
import { Sidebar } from './components/Sidebar';
import { TimetableView } from './components/TimetableView';
import { UtilizationHeatmap } from './components/UtilizationHeatmap';
import { DEFAULT_DATASET } from './data/defaultDataset';
import {
  applyFacultySubstitutions,
  detectClashes,
  generateTimetable,
  injectDemoClashes,
  runScaleBenchmarks,
} from './engine/scheduler';
import {
  ActiveTab,
  DatasetState,
  FacultyAbsence,
  SolverResult,
} from './types/timetable';
import { downloadTimetableCsv } from './utils/exportCsv';

const STORAGE_KEY = 'rce_timetable_analytics_dataset_v1';
const ABSENCES_STORAGE_KEY = 'rce_timetable_analytics_absences_v1';

const TAB_TITLES: Record<ActiveTab, string> = {
  overview: 'Overview Charts',
  timetable: 'Timetable View',
  heatmap: 'Occupancy Heatmap',
  data: 'Data Management',
  benchmark: 'Benchmarks & Refs',
};

function loadInitialDataset(): DatasetState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DATASET;
    const parsed = JSON.parse(raw) as DatasetState;
    if (
      parsed &&
      Array.isArray(parsed.faculty) &&
      Array.isArray(parsed.sections) &&
      Array.isArray(parsed.rooms) &&
      Array.isArray(parsed.subjects) &&
      parsed.config &&
      Array.isArray(parsed.config.workingDays)
    ) {
      return parsed;
    }
    return DEFAULT_DATASET;
  } catch {
    return DEFAULT_DATASET;
  }
}

function loadInitialAbsences(): FacultyAbsence[] {
  try {
    const raw = localStorage.getItem(ABSENCES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as FacultyAbsence[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dataset, setDataset] = useState<DatasetState>(loadInitialDataset);
  const [absences, setAbsences] = useState<FacultyAbsence[]>(loadInitialAbsences);
  const [seedOffset, setSeedOffset] = useState(0);
  const [benchmarkNonce, setBenchmarkNonce] = useState(0);

  const [baseSolverResult, setBaseSolverResult] = useState<SolverResult>(() =>
    generateTimetable(loadInitialDataset(), { seedOffset: 0 })
  );

  // Derive the active schedule with automatic absence substitutions applied
  const solverResult = useMemo(
    () => applyFacultySubstitutions(baseSolverResult, dataset, absences),
    [baseSolverResult, dataset, absences]
  );

  // Persist custom edits locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dataset));
    } catch {
      // Ignore storage quota issues
    }
  }, [dataset]);

  useEffect(() => {
    try {
      localStorage.setItem(ABSENCES_STORAGE_KEY, JSON.stringify(absences));
    } catch {
      // Ignore storage quota issues
    }
  }, [absences]);

  const benchmarks = useMemo(
    () => runScaleBenchmarks(dataset),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dataset, benchmarkNonce]
  );

  const handleChangeDataset = useCallback((next: DatasetState) => {
    setDataset(next);
    setBaseSolverResult(generateTimetable(next, { seedOffset: 0 }));
    setSeedOffset(0);
    setAbsences((prev) =>
      prev.filter((a) => next.faculty.some((f) => f.id === a.facultyId))
    );
  }, []);

  const handleResetDataset = useCallback(() => {
    setDataset(DEFAULT_DATASET);
    setBaseSolverResult(generateTimetable(DEFAULT_DATASET, { seedOffset: 0 }));
    setSeedOffset(0);
    setAbsences([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(ABSENCES_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const handleRegenerate = useCallback(() => {
    const nextSeed = seedOffset + 1;
    setSeedOffset(nextSeed);
    setBaseSolverResult(generateTimetable(dataset, { seedOffset: nextSeed }));
  }, [dataset, seedOffset]);

  const handleInjectClashes = useCallback(() => {
    setBaseSolverResult((prev) => injectDemoClashes(prev, dataset));
  }, [dataset]);

  const handleAddAbsence = useCallback((facultyId: string, day: string) => {
    setAbsences((prev) => {
      // Avoid duplicates; if marking ALL days, replace single-day entries for that faculty
      if (day === 'ALL') {
        const withoutFac = prev.filter((a) => a.facultyId !== facultyId);
        return [...withoutFac, { id: `abs-${facultyId}-ALL`, facultyId, day: 'ALL' }];
      }
      if (
        prev.some(
          (a) => a.facultyId === facultyId && (a.day === 'ALL' || a.day === day)
        )
      ) {
        return prev;
      }
      return [...prev, { id: `abs-${facultyId}-${day}`, facultyId, day }];
    });
  }, []);

  const handleRemoveAbsence = useCallback((absenceId: string) => {
    setAbsences((prev) => prev.filter((a) => a.id !== absenceId));
  }, []);

  const handleClearAbsences = useCallback(() => {
    setAbsences([]);
  }, []);

  const handleUpdateSlot = useCallback(
    (
      slotId: string,
      updates: { dayIndex: number; period: number; roomId: string }
    ) => {
      setBaseSolverResult((prev) => {
        const nextAssignments = prev.assignments.map((slot) => {
          if (slot.id !== slotId) return slot;
          return {
            ...slot,
            dayIndex: updates.dayIndex,
            day: dataset.config.workingDays[updates.dayIndex] ?? slot.day,
            period: updates.period,
            roomId: updates.roomId,
            isManualOverride: true,
          };
        });
        const nextClashes = detectClashes(nextAssignments, dataset);
        return {
          ...prev,
          assignments: nextAssignments,
          clashes: nextClashes,
          mode: nextClashes.length > 0 ? 'manual-clash-test' : prev.mode,
        };
      });
    },
    [dataset]
  );

  const handleExportCsv = useCallback(() => {
    downloadTimetableCsv(dataset, solverResult);
  }, [dataset, solverResult]);

  const unplacedCount = solverResult.unplaced.reduce(
    (acc, u) => acc + (u.requiredPeriods - u.placedPeriods),
    0
  );
  const uncoveredCount = solverResult.substitutions.filter(
    (s) => s.strategy === 'uncovered'
  ).length;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        clashCount={solverResult.clashes.length}
        unplacedCount={unplacedCount + uncoveredCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline whitespace-nowrap">
                Workspace
              </span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-display text-sm font-semibold text-slate-900 sm:text-base whitespace-nowrap">
                {TAB_TITLES[activeTab]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleRegenerate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeTab === 'overview' && (
            <OverviewCharts
              dataset={dataset}
              result={solverResult}
              benchmarks={benchmarks}
              onNavigate={setActiveTab}
              onInjectClashes={handleInjectClashes}
              onRegenerate={handleRegenerate}
            />
          )}

          {activeTab === 'timetable' && (
            <TimetableView
              dataset={dataset}
              result={solverResult}
              absences={absences}
              onAddAbsence={handleAddAbsence}
              onRemoveAbsence={handleRemoveAbsence}
              onClearAbsences={handleClearAbsences}
              onRegenerate={handleRegenerate}
              onInjectClashes={handleInjectClashes}
              onUpdateSlot={handleUpdateSlot}
            />
          )}

          {activeTab === 'heatmap' && (
            <UtilizationHeatmap dataset={dataset} result={solverResult} />
          )}

          {activeTab === 'data' && (
            <DataManager
              dataset={dataset}
              onChangeDataset={handleChangeDataset}
              onResetDataset={handleResetDataset}
            />
          )}

          {activeTab === 'benchmark' && (
            <BenchmarkAndRefs
              dataset={dataset}
              result={solverResult}
              benchmarks={benchmarks}
              onRerunBenchmarks={() => setBenchmarkNonce((n) => n + 1)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
