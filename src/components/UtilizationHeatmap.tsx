import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DatasetState, ScheduledSlot, SolverResult } from '../types/timetable';

interface UtilizationHeatmapProps {
  dataset: DatasetState;
  result: SolverResult;
}

export function UtilizationHeatmap({
  dataset,
  result,
}: UtilizationHeatmapProps) {
  const [scope, setScope] = useState<'all' | 'lecture' | 'lab'>('all');
  const [hoveredCell, setHoveredCell] = useState<{
    day: string;
    period: number;
    slots: ScheduledSlot[];
  } | null>(null);

  const subjectMap = useMemo(
    () => new Map(dataset.subjects.map((s) => [s.id, s])),
    [dataset.subjects]
  );
  const facultyMap = useMemo(
    () => new Map(dataset.faculty.map((f) => [f.id, f])),
    [dataset.faculty]
  );
  const roomMap = useMemo(
    () => new Map(dataset.rooms.map((r) => [r.id, r])),
    [dataset.rooms]
  );
  const sectionMap = useMemo(
    () => new Map(dataset.sections.map((s) => [s.id, s])),
    [dataset.sections]
  );

  const maxCapacityPerSlot = useMemo(() => {
    if (scope === 'lecture') {
      return Math.max(1, dataset.rooms.filter((r) => r.type === 'lecture').length);
    }
    if (scope === 'lab') {
      return Math.max(1, dataset.rooms.filter((r) => r.type === 'lab').length);
    }
    return Math.max(1, dataset.rooms.length);
  }, [dataset.rooms, scope]);

  const filteredAssignments = useMemo(() => {
    if (scope === 'all') return result.assignments;
    return result.assignments.filter((slot) => {
      const sub = subjectMap.get(slot.subjectId);
      return sub?.roomType === scope;
    });
  }, [result.assignments, scope, subjectMap]);

  const matrix = useMemo(() => {
    const map = new Map<string, ScheduledSlot[]>();
    for (const slot of filteredAssignments) {
      const key = `${slot.dayIndex}|${slot.period}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(slot);
    }
    return map;
  }, [filteredAssignments]);

  const periodLoadData = useMemo(() => {
    return Array.from({ length: dataset.config.periodsPerDay }, (_, p) => {
      let lecture = 0;
      let lab = 0;
      for (const slot of result.assignments) {
        if (slot.period !== p) continue;
        const sub = subjectMap.get(slot.subjectId);
        if (sub?.roomType === 'lab') lab++;
        else lecture++;
      }
      return {
        period: `P${p + 1}`,
        time: dataset.config.periodLabels[p] ?? '',
        Lecture: lecture,
        Lab: lab,
        total: lecture + lab,
      };
    });
  }, [dataset.config.periodsPerDay, dataset.config.periodLabels, result.assignments, subjectMap]);

  const getHeatBg = (count: number) => {
    const ratio = count / maxCapacityPerSlot;
    if (count === 0) return 'bg-slate-50 text-slate-400 border-slate-200';
    if (ratio <= 0.25) return 'bg-blue-100 text-blue-900 border-blue-200';
    if (ratio <= 0.5) return 'bg-blue-200 text-blue-950 border-blue-300';
    if (ratio <= 0.75) return 'bg-blue-500 text-white border-blue-600';
    if (ratio <= 1.0) return 'bg-blue-700 text-white border-blue-800';
    return 'bg-red-600 text-white border-red-700';
  };

  const periods = Array.from({ length: dataset.config.periodsPerDay }, (_, i) => i);

  // Compute peak slot
  const peakInfo = useMemo(() => {
    let best = { day: '-', period: 0, count: 0 };
    dataset.config.workingDays.forEach((day, dIdx) => {
      periods.forEach((p) => {
        const len = matrix.get(`${dIdx}|${p}`)?.length ?? 0;
        if (len > best.count) {
          best = { day, period: p, count: len };
        }
      });
    });
    return best;
  }, [dataset.config.workingDays, periods, matrix]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Slot Density Analysis · Day × Period Matrix
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Room & Time-Slot Occupancy Heatmap
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Identifies peak congestion hours and idle slots across all working days. Hover or click any cell to inspect simultaneous sessions.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0">
          {(
            [
              { id: 'all', label: 'All Rooms' },
              { id: 'lecture', label: 'Lecture Halls' },
              { id: 'lab', label: 'Labs Only' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setScope(item.id);
                setHoveredCell(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                scope === item.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Heatmap + Inspector split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Concurrent Classes per Time Slot
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Capacity ceiling: <span className="font-mono tabular-nums">{maxCapacityPerSlot}</span>{' '}
                {scope === 'all' ? 'rooms' : scope === 'lab' ? 'labs' : 'lecture halls'} per slot · Peak:{' '}
                <span className="font-mono tabular-nums">
                  {peakInfo.day} P{peakInfo.period + 1} ({peakInfo.count})
                </span>
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <span>Low</span>
              <span className="h-3 w-3 rounded-xs border border-slate-200 bg-slate-50" />
              <span className="h-3 w-3 rounded-xs bg-blue-100" />
              <span className="h-3 w-3 rounded-xs bg-blue-200" />
              <span className="h-3 w-3 rounded-xs bg-blue-500" />
              <span className="h-3 w-3 rounded-xs bg-blue-700" />
              <span>Full</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[560px]">
              {/* Column Headers */}
              <div
                className="mb-2 grid gap-2"
                style={{ gridTemplateColumns: `72px repeat(${periods.length}, minmax(0, 1fr))` }}
              >
                <div />
                {periods.map((p) => (
                  <div key={p} className="text-center">
                    <p className="font-mono text-xs font-semibold text-slate-800">
                      P{p + 1}
                    </p>
                    <p className="font-mono text-[10px] text-slate-500 tabular-nums">
                      {dataset.config.periodLabels[p]?.split('–')[0] ?? ''}
                    </p>
                  </div>
                ))}
              </div>

              {/* Matrix Rows */}
              <div className="space-y-2">
                {dataset.config.workingDays.map((day, dIdx) => (
                  <div
                    key={day}
                    className="grid items-center gap-2"
                    style={{ gridTemplateColumns: `72px repeat(${periods.length}, minmax(0, 1fr))` }}
                  >
                    <div className="pr-2 font-display text-sm font-semibold text-slate-800">
                      {day}
                    </div>
                    {periods.map((p) => {
                      const slots = matrix.get(`${dIdx}|${p}`) ?? [];
                      const isSelected =
                        hoveredCell?.day === day && hoveredCell?.period === p;
                      const pct = Math.round((slots.length / maxCapacityPerSlot) * 100);
                      return (
                        <button
                          key={p}
                          type="button"
                          onMouseEnter={() => setHoveredCell({ day, period: p, slots })}
                          onClick={() => setHoveredCell({ day, period: p, slots })}
                          className={`flex h-16 flex-col items-center justify-center rounded-lg border transition-transform duration-150 ${getHeatBg(
                            slots.length
                          )} ${isSelected ? 'ring-2 ring-slate-900 ring-offset-1' : 'hover:scale-[1.02]'}`}
                        >
                          <span className="font-mono text-base font-bold tabular-nums">
                            {slots.length}/{maxCapacityPerSlot}
                          </span>
                          <span className="font-mono text-[10px] opacity-85 tabular-nums">
                            {pct}%
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Slot Inspector panel */}
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 xl:col-span-4">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Slot Details
          </h3>
          {!hoveredCell ? (
            <p className="mt-4 text-sm text-slate-500">
              Hover or click any cell in the occupancy matrix to inspect which sections, faculty, and rooms occupy that time slot.
            </p>
          ) : (
            <div className="mt-3 flex-1 space-y-3">
              <div className="border-b border-slate-100 pb-3">
                <p className="font-display text-lg font-semibold text-slate-900">
                  {hoveredCell.day} · Period {hoveredCell.period + 1}
                </p>
                <p className="font-mono text-xs text-slate-500 tabular-nums">
                  {dataset.config.periodLabels[hoveredCell.period] ?? ''} ·{' '}
                  {hoveredCell.slots.length} of {maxCapacityPerSlot} rooms active
                </p>
              </div>
              {hoveredCell.slots.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No classes scheduled in this slot for the selected filter.
                </p>
              ) : (
                <ul className="space-y-2">
                  {hoveredCell.slots.map((slot) => {
                    const sub = subjectMap.get(slot.subjectId);
                    const fac = facultyMap.get(slot.facultyId);
                    const rm = roomMap.get(slot.roomId);
                    const sec = sectionMap.get(slot.sectionId);
                    return (
                      <li
                        key={slot.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {sec?.name} · {sub?.code}
                          </span>
                          <span className="font-mono text-[11px] text-slate-600">
                            {rm?.name}
                          </span>
                        </div>
                        <p className="mt-0.5 text-slate-600">
                          {sub?.name} · {fac?.shortName}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Period-of-Day Peak Load Chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Aggregate Load by Period of Day
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Total scheduled sessions across all working days grouped by period slot (P1–P{dataset.config.periodsPerDay})
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500">Across {dataset.config.workingDays.length} days</span>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={periodLoadData} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="period"
                tick={{ fill: '#475569', fontSize: 12 }}
                axisLine={{ stroke: '#e2e8f0' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#475569', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#fff',
                  borderColor: '#e2e8f0',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Lecture" stackId="p" fill="#1d4ed8" maxBarSize={52} />
              <Bar
                dataKey="Lab"
                stackId="p"
                fill="#0d9488"
                radius={[4, 4, 0, 0]}
                maxBarSize={52}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
