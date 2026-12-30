import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Printer,
  RefreshCw,
  RotateCcw,
  UserX,
  X,
} from 'lucide-react';
import {
  DatasetState,
  FacultyAbsence,
  ScheduledSlot,
  SolverResult,
} from '../types/timetable';

interface TimetableViewProps {
  dataset: DatasetState;
  result: SolverResult;
  absences: FacultyAbsence[];
  onAddAbsence: (facultyId: string, day: string) => void;
  onRemoveAbsence: (absenceId: string) => void;
  onClearAbsences: () => void;
  onRegenerate: () => void;
  onInjectClashes: () => void;
  onUpdateSlot: (
    slotId: string,
    updates: { dayIndex: number; period: number; roomId: string }
  ) => void;
}

type ViewMode = 'section' | 'faculty' | 'room';

export function TimetableView({
  dataset,
  result,
  absences,
  onAddAbsence,
  onRemoveAbsence,
  onClearAbsences,
  onRegenerate,
  onInjectClashes,
  onUpdateSlot,
}: TimetableViewProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('section');
  const [selectedEntityId, setSelectedEntityId] = useState<string>(
    dataset.sections[0]?.id ?? ''
  );
  const [absentFacultyId, setAbsentFacultyId] = useState<string>(
    dataset.faculty[0]?.id ?? ''
  );
  const [absentDay, setAbsentDay] = useState<string>('ALL');
  const [editingSlot, setEditingSlot] = useState<ScheduledSlot | null>(null);
  const [editDayIdx, setEditDayIdx] = useState(0);
  const [editPeriod, setEditPeriod] = useState(0);
  const [editRoomId, setEditRoomId] = useState('');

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

  const entityOptions = useMemo(() => {
    if (viewMode === 'section') {
      return dataset.sections.map((s) => ({ id: s.id, label: s.name }));
    }
    if (viewMode === 'faculty') {
      return dataset.faculty.map((f) => ({ id: f.id, label: f.name }));
    }
    return dataset.rooms.map((r) => ({
      id: r.id,
      label: `${r.name} (${r.type === 'lab' ? 'Lab' : 'Lecture'})`,
    }));
  }, [viewMode, dataset]);

  const effectiveEntityId = useMemo(() => {
    if (entityOptions.some((o) => o.id === selectedEntityId)) {
      return selectedEntityId;
    }
    return entityOptions[0]?.id ?? '';
  }, [entityOptions, selectedEntityId]);

  const handleModeChange = (mode: ViewMode) => {
    setViewMode(mode);
    if (mode === 'section') setSelectedEntityId(dataset.sections[0]?.id ?? '');
    if (mode === 'faculty') setSelectedEntityId(dataset.faculty[0]?.id ?? '');
    if (mode === 'room') setSelectedEntityId(dataset.rooms[0]?.id ?? '');
  };

  // Map slotIds that participate in any clash
  const clashingSlotIds = useMemo(() => {
    const ids = new Set<string>();
    for (const c of result.clashes) {
      for (const sid of c.slotIds) ids.add(sid);
    }
    return ids;
  }, [result.clashes]);

  // Filter assignments for the selected entity
  const filteredSlots = useMemo(() => {
    return result.assignments.filter((slot) => {
      if (viewMode === 'section') return slot.sectionId === effectiveEntityId;
      if (viewMode === 'faculty') return slot.facultyId === effectiveEntityId;
      return slot.roomId === effectiveEntityId;
    });
  }, [result.assignments, viewMode, effectiveEntityId]);

  const openEditor = (slot: ScheduledSlot) => {
    setEditingSlot(slot);
    setEditDayIdx(slot.dayIndex);
    setEditPeriod(slot.period);
    setEditRoomId(slot.roomId);
  };

  const handleSaveEdit = () => {
    if (!editingSlot) return;
    onUpdateSlot(editingSlot.id, {
      dayIndex: editDayIdx,
      period: editPeriod,
      roomId: editRoomId,
    });
    setEditingSlot(null);
  };

  const effectiveAbsentFacultyId = useMemo(() => {
    if (dataset.faculty.some((f) => f.id === absentFacultyId)) {
      return absentFacultyId;
    }
    return dataset.faculty[0]?.id ?? '';
  }, [dataset.faculty, absentFacultyId]);

  const handleMarkAbsent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveAbsentFacultyId) return;
    onAddAbsence(effectiveAbsentFacultyId, absentDay);
  };

  const substitutedCount = result.substitutions.filter(
    (s) => s.strategy !== 'uncovered'
  ).length;
  const uncoveredCount = result.substitutions.filter(
    (s) => s.strategy === 'uncovered'
  ).length;

  const periods = Array.from({ length: dataset.config.periodsPerDay }, (_, i) => i);

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Module 3 & 4 · Generated Weekly Schedule & Clash Detector
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Interactive Timetable Matrix
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Switch between section, faculty, and room views. Click any scheduled class to move it and test live clash detection.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          <button
            type="button"
            onClick={result.mode === 'manual-clash-test' ? onRegenerate : onInjectClashes}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              result.mode === 'manual-clash-test'
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {result.mode === 'manual-clash-test' ? 'Auto-Resolve Clashes' : 'Inject Clash Test'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" />
            Print View
          </button>
        </div>
      </div>

      {/* Validation summary strip */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div
          className={`rounded-xl border p-4 ${
            result.clashes.length === 0
              ? 'border-emerald-200 bg-emerald-50/50'
              : 'border-red-200 bg-red-50/60'
          }`}
        >
          <div className="flex items-start gap-3">
            {result.clashes.length === 0 ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900">
                {result.clashes.length === 0
                  ? 'No Clashes Detected'
                  : `${result.clashes.length} Active Clash${result.clashes.length > 1 ? 'es' : ''} Flagged`}
              </p>
              {result.clashes.length === 0 ? (
                <p className="mt-0.5 text-xs text-slate-600">
                  Every faculty member, classroom, and section satisfies hard scheduling constraints.
                </p>
              ) : (
                <ul className="mt-2 space-y-1 text-xs text-red-800">
                  {result.clashes.map((c) => (
                    <li key={c.id} className="font-medium">
                      <span className="font-mono text-[11px] uppercase">{c.type}</span> · {c.description}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div
          className={`rounded-xl border p-4 ${
            result.unplaced.length === 0
              ? 'border-slate-200 bg-white'
              : 'border-amber-200 bg-amber-50/60'
          }`}
        >
          <div className="flex items-start gap-3">
            {result.unplaced.length === 0 ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
            ) : (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900">
                {result.unplaced.length === 0
                  ? 'All Required Periods Placed'
                  : `${result.unplaced.length} Subject${result.unplaced.length > 1 ? 's' : ''} Partially Unplaced`}
              </p>
              {result.unplaced.length === 0 ? (
                <p className="mt-0.5 text-xs text-slate-600">
                  {result.totalPlacedPeriods} of {result.totalRequiredPeriods} weekly classes assigned cleanly in{' '}
                  <span className="font-mono tabular-nums">{result.durationMs}ms</span>.
                </p>
              ) : (
                <ul className="mt-2 space-y-1 text-xs text-amber-900">
                  {result.unplaced.map((u) => (
                    <li key={u.subjectId}>
                      <span className="font-mono font-medium">
                        {u.subjectCode} ({u.sectionName})
                      </span>
                      : {u.placedPeriods}/{u.requiredPeriods} placed — {u.reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Faculty Absence & Auto-Substitution Panel */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 no-print">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-xl">
            <div className="flex items-center gap-2">
              <UserX className="h-4 w-4 text-amber-700" />
              <h3 className="font-display text-base font-semibold text-slate-900">
                Faculty Absence & Automatic Subject Replacement
              </h3>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Mark any faculty member absent for a single day or the entire week. The scheduler automatically replaces their periods with another free subject for that section while preventing double-booking clashes and balancing workloads.
            </p>
          </div>

          <form
            onSubmit={handleMarkAbsent}
            className="flex flex-wrap items-center gap-2 shrink-0"
          >
            <select
              value={effectiveAbsentFacultyId}
              onChange={(e) => setAbsentFacultyId(e.target.value)}
              aria-label="Select faculty member to mark absent"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600"
            >
              {dataset.faculty.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <select
              value={absentDay}
              onChange={(e) => setAbsentDay(e.target.value)}
              aria-label="Select absent day"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600"
            >
              <option value="ALL">All Days</option>
              {dataset.config.workingDays.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-amber-700 whitespace-nowrap shrink-0"
            >
              Mark Absent
            </button>
          </form>
        </div>

        {absences.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-700">
                Active Absences ({absences.length}) ·{' '}
                <span className="font-mono text-amber-800 tabular-nums">
                  {substitutedCount} replaced
                </span>
                {uncoveredCount > 0 && (
                  <>
                    {' '}
                    ·{' '}
                    <span className="font-mono text-red-700 tabular-nums">
                      {uncoveredCount} uncovered
                    </span>
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={onClearAbsences}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <RotateCcw className="h-3 w-3" />
                Restore Original Schedule
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {absences.map((a) => {
                const fac = facultyMap.get(a.facultyId);
                return (
                  <div
                    key={a.id}
                    className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-xs text-slate-800"
                  >
                    <span className="font-medium">{fac?.name ?? a.facultyId}</span>
                    <span aria-hidden="true" className="text-amber-400">
                      ·
                    </span>
                    <span className="font-mono text-[11px] text-amber-900">
                      {a.day === 'ALL' ? 'All Days' : a.day}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveAbsence(a.id)}
                      className="rounded p-0.5 text-amber-800 hover:bg-amber-200/60 hover:text-slate-900"
                      aria-label={`Restore ${fac?.name ?? 'faculty'}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Filter toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between no-print">
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'section', label: 'Class-wise' },
              { id: 'faculty', label: 'Faculty-wise' },
              { id: 'room', label: 'Room-wise' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleModeChange(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="entity-select" className="text-xs font-medium text-slate-600 whitespace-nowrap">
            Select {viewMode === 'section' ? 'Section' : viewMode === 'faculty' ? 'Faculty' : 'Room'}:
          </label>
          <select
            id="entity-select"
            value={effectiveEntityId}
            onChange={(e) => setSelectedEntityId(e.target.value)}
            className="min-w-[180px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-blue-600"
          >
            {entityOptions.map((opt) => {
              const isAbsentFac =
                viewMode === 'faculty' &&
                absences.some((a) => a.facultyId === opt.id);
              return (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                  {isAbsentFac ? ' (Absent)' : ''}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* Helpful notice when viewing an absent faculty member in Faculty-wise mode */}
      {viewMode === 'faculty' &&
        result.substitutions.some((s) => s.absentFacultyId === effectiveEntityId) && (
          <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <p>
              <span className="font-semibold text-amber-950">
                {facultyMap.get(effectiveEntityId)?.name}
              </span>{' '}
              has{' '}
              <span className="font-mono font-semibold tabular-nums">
                {
                  result.substitutions.filter(
                    (s) => s.absentFacultyId === effectiveEntityId
                  ).length
                }
              </span>{' '}
              period(s) automatically replaced while absent. See the Substitution Log below or switch to Class-wise view to inspect the replacement subjects.
            </p>
            <button
              type="button"
              onClick={() => handleModeChange('section')}
              className="font-medium text-amber-900 hover:text-slate-900 whitespace-nowrap shrink-0 text-left sm:text-right"
            >
              Switch to Class-wise
            </button>
          </div>
        )}

      {/* Timetable grid */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="w-24 border-r border-slate-200 px-4 py-3 text-xs font-semibold text-slate-600">
                  Day / Period
                </th>
                {periods.map((p) => (
                  <th
                    key={p}
                    className="border-r border-slate-200 px-3 py-3 text-center last:border-r-0"
                  >
                    <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      P{p + 1}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] font-normal text-slate-500 tabular-nums">
                      {dataset.config.periodLabels[p] ?? `Slot ${p + 1}`}
                    </p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dataset.config.workingDays.map((day, dIdx) => (
                <tr
                  key={day}
                  className="border-b border-slate-200 last:border-b-0"
                >
                  <td className="border-r border-slate-200 bg-slate-50/70 px-4 py-4 font-display text-sm font-semibold text-slate-900">
                    {day}
                  </td>
                  {periods.map((p) => {
                    const cellSlots = filteredSlots.filter(
                      (s) => s.dayIndex === dIdx && s.period === p
                    );
                    const hasClash = cellSlots.some((s) =>
                      clashingSlotIds.has(s.id)
                    );
                    return (
                      <td
                        key={p}
                        className={`h-24 border-r border-slate-200 p-2 align-top last:border-r-0 ${
                          hasClash ? 'bg-red-50/70' : ''
                        }`}
                      >
                        {cellSlots.length === 0 ? (
                          <div className="flex h-full items-center justify-center text-xs text-slate-300">
                            —
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {cellSlots.map((slot) => {
                              const sub = subjectMap.get(slot.subjectId);
                              const fac = facultyMap.get(slot.facultyId);
                              const rm = roomMap.get(slot.roomId);
                              const sec = sectionMap.get(slot.sectionId);
                              const isLab = sub?.roomType === 'lab';
                              const isClashing = clashingSlotIds.has(slot.id);
                              const isSub = Boolean(slot.isSubstituted);
                              const isUncovered = Boolean(slot.isUncovered);
                              const origSub = slot.originalSubjectId
                                ? subjectMap.get(slot.originalSubjectId)
                                : undefined;
                              const origFac = slot.originalFacultyId
                                ? facultyMap.get(slot.originalFacultyId)
                                : undefined;

                              const statusLabel = isClashing
                                ? 'Clash'
                                : isUncovered
                                ? 'Uncovered'
                                : isSub
                                ? 'Replaced'
                                : isLab
                                ? 'Lab'
                                : 'Lec';

                              return (
                                <button
                                  key={slot.id}
                                  type="button"
                                  onClick={() => openEditor(slot)}
                                  className={`w-full rounded-md border p-2 text-left transition-colors ${
                                    isClashing || isUncovered
                                      ? 'border-red-300 bg-red-100/70 text-red-950 hover:bg-red-100'
                                      : isSub
                                      ? 'border-amber-300 bg-amber-50/80 text-slate-900 hover:bg-amber-50'
                                      : isLab
                                      ? 'border-teal-200 bg-teal-50/70 text-slate-900 hover:bg-teal-50'
                                      : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-blue-300 hover:bg-blue-50/60'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="font-mono text-[11px] font-semibold tabular-nums">
                                      {sub?.code ?? slot.subjectId}
                                    </span>
                                    <span
                                      className={`text-[10px] font-medium ${
                                        isClashing || isUncovered
                                          ? 'text-red-700'
                                          : isSub
                                          ? 'text-amber-800'
                                          : 'text-slate-500'
                                      }`}
                                    >
                                      {statusLabel}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 truncate text-xs font-medium text-slate-900">
                                    {isUncovered
                                      ? `Absent: ${origFac?.shortName ?? 'Faculty'}`
                                      : sub?.name ?? 'Unknown'}
                                  </p>
                                  <p className="mt-1 truncate text-[11px] text-slate-600">
                                    {viewMode === 'section'
                                      ? `${fac?.shortName ?? ''} · ${rm?.name ?? ''}`
                                      : viewMode === 'faculty'
                                      ? `${sec?.name ?? ''} · ${rm?.name ?? ''}`
                                      : `${sec?.name ?? ''} · ${fac?.shortName ?? ''}`}
                                  </p>
                                  {isSub && origSub && (
                                    <p className="mt-0.5 truncate font-mono text-[10px] text-amber-900/90">
                                      was {origSub.code} ({origFac?.shortName ?? 'absent'})
                                    </p>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline legend */}
      <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-xs border border-slate-200 bg-slate-50" />
          Lecture period
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-xs border border-teal-200 bg-teal-50" />
          Laboratory period
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-xs border border-amber-300 bg-amber-50" />
          Auto-replaced subject
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-xs border border-red-300 bg-red-100" />
          Clash / uncovered slot
        </span>
        <span className="ml-auto inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
          <RefreshCw className="h-3 w-3" />
          Generated {result.timestamp}
        </span>
      </div>

      {/* Automatic Substitution Log Table */}
      {result.substitutions.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Automatic Substitution Log
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Every affected class reassigned automatically to keep sections active with zero faculty clashes
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Slot</th>
                  <th className="px-4 py-3">Section · Room</th>
                  <th className="px-4 py-3">Original Class (Absent)</th>
                  <th className="px-4 py-3">Replaced With</th>
                  <th className="px-4 py-3">Rule Used</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.substitutions.map((sub) => (
                  <tr key={sub.slotId} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-slate-800 tabular-nums whitespace-nowrap">
                      {sub.day} · P{sub.period + 1}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                      <span className="font-medium text-slate-900">{sub.sectionName}</span> · {sub.roomName}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      <span className="font-mono text-[11px] font-medium text-slate-900">
                        {sub.originalSubjectCode}
                      </span>{' '}
                      {sub.originalSubjectName}
                      <span className="block text-[11px] text-slate-500">
                        {sub.absentFacultyName}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      {sub.strategy === 'uncovered' ? (
                        <span className="font-medium text-red-700">
                          No free faculty available
                        </span>
                      ) : (
                        <>
                          <span className="font-mono text-[11px] font-semibold text-amber-900">
                            {sub.replacementSubjectCode}
                          </span>{' '}
                          <span className="text-slate-900">{sub.replacementSubjectName}</span>
                          <span className="block text-[11px] text-slate-600">
                            {sub.replacementFacultyName}
                          </span>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                      {sub.strategy === 'same-section'
                        ? 'Same-section subject'
                        : sub.strategy === 'dept-cover'
                        ? 'Department cover'
                        : 'Uncovered'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Slot edit drawer/modal */}
      {editingSlot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-slot-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 id="edit-slot-title" className="font-display text-lg font-semibold text-slate-900">
                  Move Scheduled Class
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {subjectMap.get(editingSlot.subjectId)?.code} ·{' '}
                  {subjectMap.get(editingSlot.subjectId)?.name} (
                  {sectionMap.get(editingSlot.sectionId)?.name})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Working Day
                </label>
                <select
                  value={editDayIdx}
                  onChange={(e) => setEditDayIdx(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {dataset.config.workingDays.map((day, idx) => (
                    <option key={day} value={idx}>
                      {day}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Period Slot
                </label>
                <select
                  value={editPeriod}
                  onChange={(e) => setEditPeriod(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {periods.map((p) => (
                    <option key={p} value={p}>
                      P{p + 1} ({dataset.config.periodLabels[p] ?? ''})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Assigned Room
                </label>
                <select
                  value={editRoomId}
                  onChange={(e) => setEditRoomId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {dataset.rooms.map((rm) => (
                    <option key={rm.id} value={rm.id}>
                      {rm.name} ({rm.type === 'lab' ? 'Lab' : 'Lecture'} · Cap {rm.capacity})
                    </option>
                  ))}
                </select>
              </div>

              <p className="text-xs text-slate-500">
                Faculty: {facultyMap.get(editingSlot.facultyId)?.name}. Moving into an occupied slot immediately flags the conflict in the validator and overview charts.
              </p>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
              >
                Apply Move & Validate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
