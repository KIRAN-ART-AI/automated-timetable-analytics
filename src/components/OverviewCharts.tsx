import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  ActiveTab,
  BenchmarkPoint,
  DatasetState,
  SolverResult,
} from '../types/timetable';

interface OverviewChartsProps {
  dataset: DatasetState;
  result: SolverResult;
  benchmarks: BenchmarkPoint[];
  onNavigate: (tab: ActiveTab) => void;
  onInjectClashes: () => void;
  onRegenerate: () => void;
}

const CHART_COLORS = {
  cobalt: '#1d4ed8',
  cerulean: '#0284c7',
  teal: '#0d9488',
  slate: '#94a3b8',
  green: '#16a34a',
  amber: '#d97706',
  crimson: '#dc2626',
  grid: '#e2e8f0',
  tick: '#475569',
};

interface TooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
}

function CustomChartTooltip({
  active,
  payload,
  label,
  unit = '',
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  unit?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
      {label && (
        <p className="mb-1.5 text-xs font-semibold text-slate-900">{label}</p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div
            key={`${entry.name}-${idx}`}
            className="flex items-center justify-between gap-4 text-xs"
          >
            <span className="flex items-center gap-1.5 text-slate-600">
              <span
                className="inline-block h-2 w-2 rounded-xs"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-medium text-slate-900 tabular-nums">
              {entry.value}
              {unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OverviewCharts({
  dataset,
  result,
  benchmarks,
  onNavigate,
  onInjectClashes,
  onRegenerate,
}: OverviewChartsProps) {
  const subjectMap = useMemo(
    () => new Map(dataset.subjects.map((s) => [s.id, s])),
    [dataset.subjects]
  );

  // 1. Faculty Workload Distribution (Stacked: Lecture vs Lab vs Free Capacity)
  const facultyWorkloadData = useMemo(() => {
    return dataset.faculty.map((fac) => {
      let lecture = 0;
      let lab = 0;
      for (const slot of result.assignments) {
        if (slot.facultyId !== fac.id) continue;
        const sub = subjectMap.get(slot.subjectId);
        if (sub?.roomType === 'lab') lab++;
        else lecture++;
      }
      const total = lecture + lab;
      const free = Math.max(0, fac.maxPeriodsPerWeek - total);
      return {
        name: fac.shortName,
        Lecture: lecture,
        Lab: lab,
        'Remaining Capacity': free,
        total,
        max: fac.maxPeriodsPerWeek,
      };
    });
  }, [dataset.faculty, result.assignments, subjectMap]);

  // 2. Room & Lab Utilization
  const totalSlotsPerRoom =
    dataset.config.workingDays.length * dataset.config.periodsPerDay;

  const roomUtilizationData = useMemo(() => {
    return dataset.rooms.map((rm) => {
      const used = result.assignments.filter((s) => s.roomId === rm.id).length;
      const pct =
        totalSlotsPerRoom > 0 ? Number(((used / totalSlotsPerRoom) * 100).toFixed(1)) : 0;
      return {
        name: rm.name,
        type: rm.type === 'lab' ? 'Lab' : 'Lecture',
        Occupied: used,
        Available: Math.max(0, totalSlotsPerRoom - used),
        utilizationPct: pct,
      };
    });
  }, [dataset.rooms, result.assignments, totalSlotsPerRoom]);

  // 3. Daily Theory vs Lab Load
  const dailyDistributionData = useMemo(() => {
    return dataset.config.workingDays.map((day) => {
      let lecture = 0;
      let lab = 0;
      for (const slot of result.assignments) {
        if (slot.day !== day) continue;
        const sub = subjectMap.get(slot.subjectId);
        if (sub?.roomType === 'lab') lab++;
        else lecture++;
      }
      return {
        day,
        Lecture: lecture,
        Lab: lab,
        total: lecture + lab,
      };
    });
  }, [dataset.config.workingDays, result.assignments, subjectMap]);

  // 4. Constraint Completeness Breakdown (Donut)
  const completenessData = useMemo(() => {
    let lecturePlaced = 0;
    let labPlaced = 0;
    for (const slot of result.assignments) {
      const sub = subjectMap.get(slot.subjectId);
      if (sub?.roomType === 'lab') labPlaced++;
      else lecturePlaced++;
    }
    const unplacedCount = Math.max(
      0,
      result.totalRequiredPeriods - result.totalPlacedPeriods
    );
    const series = [
      { name: 'Lecture Periods', value: lecturePlaced, color: CHART_COLORS.cobalt },
      { name: 'Lab Periods', value: labPlaced, color: CHART_COLORS.teal },
    ];
    if (unplacedCount > 0) {
      series.push({
        name: 'Unplaced Periods',
        value: unplacedCount,
        color: CHART_COLORS.crimson,
      });
    }
    if (result.clashes.length > 0) {
      series.push({
        name: 'Detected Clashes',
        value: result.clashes.length,
        color: CHART_COLORS.amber,
      });
    }
    return series.filter((s) => s.value > 0);
  }, [result, subjectMap]);

  // 5. Section Fulfillment Bar Data
  const sectionData = useMemo(() => {
    return dataset.sections.map((sec) => {
      const required = dataset.subjects
        .filter((s) => s.sectionId === sec.id)
        .reduce((acc, s) => acc + s.periodsPerWeek, 0);
      const placed = result.assignments.filter((a) => a.sectionId === sec.id).length;
      const pct = required > 0 ? Number(((placed / required) * 100).toFixed(1)) : 100;
      return {
        name: sec.name,
        Placed: placed,
        Unplaced: Math.max(0, required - placed),
        pct,
      };
    });
  }, [dataset.sections, dataset.subjects, result.assignments]);

  const unplacedTotal = result.unplaced.reduce(
    (acc, u) => acc + (u.requiredPeriods - u.placedPeriods),
    0
  );

  const avgRoomUtil =
    roomUtilizationData.length > 0
      ? (
          roomUtilizationData.reduce((acc, r) => acc + r.utilizationPct, 0) /
          roomUtilizationData.length
        ).toFixed(1)
      : '0.0';

  const clashFree = result.clashes.length === 0 && unplacedTotal === 0;

  return (
    <div className="space-y-6">
      {/* Contextual project intro + quick verification bar */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-slate-500">
            Automated Timetable Generation System · Constraint-Based Backtracking
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Scheduling & Resource Visualization
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Live metrics from the departmental solver mapping{' '}
            <span className="font-mono text-slate-900 tabular-nums">
              {dataset.faculty.length}
            </span>{' '}
            faculty,{' '}
            <span className="font-mono text-slate-900 tabular-nums">
              {dataset.subjects.length}
            </span>{' '}
            subject allocations,{' '}
            <span className="font-mono text-slate-900 tabular-nums">
              {dataset.sections.length}
            </span>{' '}
            sections, and{' '}
            <span className="font-mono text-slate-900 tabular-nums">
              {dataset.rooms.length}
            </span>{' '}
            rooms across{' '}
            <span className="font-mono text-slate-900 tabular-nums">
              {dataset.config.workingDays.length}
            </span>{' '}
            days ({totalSlotsPerRoom} weekly slots/room).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {result.mode === 'manual-clash-test' ? (
            <button
              type="button"
              onClick={onRegenerate}
              className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Resolve Clashes
            </button>
          ) : (
            <button
              type="button"
              onClick={onInjectClashes}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Simulate Clash Test
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('timetable')}
            className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-100 whitespace-nowrap shrink-0"
          >
            Mark Faculty Absent
          </button>
          <button
            type="button"
            onClick={() => onNavigate('timetable')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Inspect Grid
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Active auto-substitutions notice (shown only when faculty are marked absent) */}
      {result.substitutions.length > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-slate-800">
            <span className="font-semibold text-amber-950">
              Automatic substitution active
            </span>{' '}
            ·{' '}
            <span className="font-mono font-medium tabular-nums">
              {result.substitutions.filter((s) => s.strategy !== 'uncovered').length}
            </span>{' '}
            class(es) replaced with available subjects
            {result.substitutions.some((s) => s.strategy === 'uncovered') && (
              <>
                {' '}
                ·{' '}
                <span className="font-mono font-medium text-red-700 tabular-nums">
                  {result.substitutions.filter((s) => s.strategy === 'uncovered').length} uncovered
                </span>
              </>
            )}
            . Charts below reflect the updated faculty workload.
          </div>
          <button
            type="button"
            onClick={() => onNavigate('timetable')}
            className="inline-flex items-center gap-1 text-xs font-medium text-amber-900 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            View Substitution Log
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Primary KPI row — Observation metrics from Slide 17 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Completeness</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {result.completenessPct}%
            </span>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {result.totalPlacedPeriods}/{result.totalRequiredPeriods} periods
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            {unplacedTotal === 0
              ? 'All required weekly periods placed'
              : `${unplacedTotal} period(s) reported unplaceable`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Generation Time</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {result.durationMs}
              <span className="ml-0.5 text-base font-normal text-slate-500">ms</span>
            </span>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {result.constraintChecks} checks
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Backtracks performed:{' '}
            <span className="font-mono font-medium text-slate-800 tabular-nums">
              {result.backtracks}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Clash Count</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span
              className={`font-mono text-3xl font-semibold tracking-tight tabular-nums ${
                result.clashes.length > 0 ? 'text-red-600' : 'text-emerald-700'
              }`}
            >
              {result.clashes.length}
            </span>
            <span className="flex items-center gap-1 text-xs font-medium text-slate-700">
              {clashFree ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Verified
                </>
              ) : (
                <>
                  <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                  Needs review
                </>
              )}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            {result.clashes.length === 0
              ? 'Zero faculty, room, or section overlaps'
              : 'Overlapping slots flagged in validator'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Mean Room Utilization</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {avgRoomUtil}%
            </span>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {dataset.rooms.length} rooms
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            {dataset.rooms.filter((r) => r.type === 'lecture').length} lecture halls ·{' '}
            {dataset.rooms.filter((r) => r.type === 'lab').length} computer labs
          </p>
        </div>
      </div>

      {/* Row 1: Generation Time vs Manual Estimate + Completeness Donut */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Solver Time vs Estimated Manual Preparation
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Measured backtracking runtime (ms) compared against estimated spreadsheet scheduling (min) across 1–6 sections
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500">
              Dual axis · Live benchmark
            </span>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={benchmarks}
                margin={{ top: 10, right: 16, bottom: 0, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: CHART_COLORS.tick, fontSize: 12 }}
                  axisLine={{ stroke: CHART_COLORS.grid }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: CHART_COLORS.tick, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Manual (min)',
                    angle: -90,
                    position: 'insideLeft',
                    style: { fill: '#64748b', fontSize: 11 },
                  }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: CHART_COLORS.cobalt, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Solver (ms)',
                    angle: 90,
                    position: 'insideRight',
                    style: { fill: CHART_COLORS.cobalt, fontSize: 11 },
                  }}
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                <Bar
                  yAxisId="left"
                  dataKey="manualEstMinutes"
                  name="Est. Manual (min)"
                  fill="#cbd5e1"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={44}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="solverMs"
                  name="Backtracking Solver (ms)"
                  stroke={CHART_COLORS.cobalt}
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: CHART_COLORS.cobalt, strokeWidth: 0 }}
                  activeDot={{ r: 6 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <div className="mb-2">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Schedule Composition
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Placed lecture, lab, unplaced, and clash counts
            </p>
          </div>
          <div className="relative h-[220px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={completenessData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={90}
                  paddingAngle={2}
                  stroke="none"
                >
                  {completenessData.map((entry, idx) => (
                    <Cell key={`cell-${idx}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<CustomChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {result.completenessPct}%
              </span>
              <span className="text-[11px] text-slate-500">Placed</span>
            </div>
          </div>
          <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
            {completenessData.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between text-xs"
              >
                <span className="flex items-center gap-2 text-slate-600">
                  <span
                    className="h-2.5 w-2.5 rounded-xs"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name}
                </span>
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Row 2: Faculty Workload Stacked Bar + Backtracking Execution Trace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Faculty Workload Distribution
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Weekly assigned lecture and lab periods against each faculty member&apos;s capacity limit
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500">Periods / week</span>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={facultyWorkloadData}
                margin={{ top: 10, right: 12, bottom: 16, left: -12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: CHART_COLORS.tick, fontSize: 11 }}
                  axisLine={{ stroke: CHART_COLORS.grid }}
                  tickLine={false}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  height={48}
                />
                <YAxis
                  tick={{ fill: CHART_COLORS.tick, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomChartTooltip unit=" periods" />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Lecture" stackId="a" fill={CHART_COLORS.cobalt} maxBarSize={42} />
                <Bar dataKey="Lab" stackId="a" fill={CHART_COLORS.teal} maxBarSize={42} />
                <Bar
                  dataKey="Remaining Capacity"
                  stackId="a"
                  fill="#e2e8f0"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={42}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Backtracking Solver Trace
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Real-time placed classes vs cumulative backtracks across solver steps
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {result.trace.length} samples
            </span>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={result.trace}
                margin={{ top: 10, right: 12, bottom: 0, left: -12 }}
              >
                <defs>
                  <linearGradient id="placedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={CHART_COLORS.cobalt} stopOpacity={0.22} />
                    <stop offset="95%" stopColor={CHART_COLORS.cobalt} stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="backtrackFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={CHART_COLORS.amber} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={CHART_COLORS.amber} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
                <XAxis
                  dataKey="step"
                  tick={{ fill: CHART_COLORS.tick, fontSize: 11 }}
                  axisLine={{ stroke: CHART_COLORS.grid }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: CHART_COLORS.tick, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="placed"
                  name="Assigned Classes"
                  stroke={CHART_COLORS.cobalt}
                  strokeWidth={2}
                  fill="url(#placedFill)"
                />
                <Area
                  type="monotone"
                  dataKey="backtracks"
                  name="Cumulative Backtracks"
                  stroke={CHART_COLORS.amber}
                  strokeWidth={2}
                  fill="url(#backtrackFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Row 3: Room Utilization Horizontal Bar + Daily Load + Section Completion */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Classroom & Lab Utilization
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Occupied vs free weekly slots per room ({totalSlotsPerRoom} max slots)
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={roomUtilizationData}
                layout="vertical"
                margin={{ top: 4, right: 16, bottom: 0, left: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, totalSlotsPerRoom]}
                  tick={{ fill: CHART_COLORS.tick, fontSize: 11 }}
                  axisLine={{ stroke: CHART_COLORS.grid }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={76}
                  tick={{ fill: CHART_COLORS.tick, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomChartTooltip unit=" slots" />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Occupied" stackId="rm" fill={CHART_COLORS.cerulean} barSize={18} />
                <Bar
                  dataKey="Available"
                  stackId="rm"
                  fill="#e2e8f0"
                  radius={[0, 4, 4, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Daily Period Load
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Distribution of lecture and lab sessions across working days
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dailyDistributionData}
                margin={{ top: 4, right: 8, bottom: 0, left: -16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
                <XAxis
                  dataKey="day"
                  tick={{ fill: CHART_COLORS.tick, fontSize: 12 }}
                  axisLine={{ stroke: CHART_COLORS.grid }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: CHART_COLORS.tick, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomChartTooltip unit=" classes" />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Lecture" stackId="d" fill={CHART_COLORS.cobalt} maxBarSize={36} />
                <Bar
                  dataKey="Lab"
                  stackId="d"
                  fill={CHART_COLORS.teal}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-3">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Section Fulfillment
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Required periods scheduled per class section
            </p>
          </div>
          <div className="space-y-4 pt-1">
            {sectionData.map((sec) => (
              <div key={sec.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">{sec.name}</span>
                  <span className="font-mono text-slate-600 tabular-nums">
                    {sec.Placed}/{sec.Placed + sec.Unplaced} ({sec.pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full transition-all duration-300 ${
                      sec.Unplaced > 0 ? 'bg-amber-500' : 'bg-blue-700'
                    }`}
                    style={{ width: `${Math.min(100, sec.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 border-t border-slate-100 pt-3 text-xs text-slate-500">
            Slide 5 constraint: every section receives its exact required weekly periods with zero overlap.
          </div>
        </section>
      </div>
    </div>
  );
}
