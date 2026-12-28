import { useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { ALL_WEEK_DAYS, DEFAULT_PERIOD_LABELS } from '../data/defaultDataset';
import {
  DatasetState,
  RoomType,
} from '../types/timetable';

interface DataManagerProps {
  dataset: DatasetState;
  onChangeDataset: (next: DatasetState) => void;
  onResetDataset: () => void;
}

type EntityTab = 'subjects' | 'faculty' | 'rooms' | 'sections' | 'settings';

export function DataManager({
  dataset,
  onChangeDataset,
  onResetDataset,
}: DataManagerProps) {
  const [tab, setTab] = useState<EntityTab>('subjects');

  // Form states
  const [newFacName, setNewFacName] = useState('');
  const [newFacMax, setNewFacMax] = useState(18);

  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomType, setNewRoomType] = useState<RoomType>('lecture');
  const [newRoomCap, setNewRoomCap] = useState(60);

  const [newSecName, setNewSecName] = useState('');
  const [newSecSem, setNewSecSem] = useState(5);
  const [newSecCount, setNewSecCount] = useState(60);

  const [newSubCode, setNewSubCode] = useState('');
  const [newSubName, setNewSubName] = useState('');
  const [newSubSec, setNewSubSec] = useState(dataset.sections[0]?.id ?? '');
  const [newSubFac, setNewSubFac] = useState(dataset.faculty[0]?.id ?? '');
  const [newSubPeriods, setNewSubPeriods] = useState(3);
  const [newSubRoomType, setNewSubRoomType] = useState<RoomType>('lecture');

  const [formError, setFormError] = useState('');

  const sectionMap = new Map(dataset.sections.map((s) => [s.id, s.name]));
  const facultyMap = new Map(dataset.faculty.map((f) => [f.id, f.name]));

  const addFaculty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFacName.trim()) {
      setFormError('Enter a faculty member name.');
      return;
    }
    setFormError('');
    const clean = newFacName.trim();
    const parts = clean.split(' ');
    const shortName = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]}` : clean;
    onChangeDataset({
      ...dataset,
      faculty: [
        ...dataset.faculty,
        {
          id: `fac-${Date.now()}`,
          name: clean,
          shortName,
          department: 'CSE',
          maxPeriodsPerWeek: Math.max(4, Math.min(36, newFacMax)),
        },
      ],
    });
    setNewFacName('');
  };

  const addRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim()) {
      setFormError('Enter a room or laboratory name.');
      return;
    }
    setFormError('');
    onChangeDataset({
      ...dataset,
      rooms: [
        ...dataset.rooms,
        {
          id: `rm-${Date.now()}`,
          name: newRoomName.trim(),
          type: newRoomType,
          capacity: Math.max(10, Math.min(200, newRoomCap)),
        },
      ],
    });
    setNewRoomName('');
  };

  const addSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSecName.trim()) {
      setFormError('Enter a section label (e.g. CSE-E).');
      return;
    }
    setFormError('');
    onChangeDataset({
      ...dataset,
      sections: [
        ...dataset.sections,
        {
          id: `sec-${Date.now()}`,
          name: newSecName.trim(),
          semester: Math.max(1, Math.min(8, newSecSem)),
          studentCount: Math.max(10, Math.min(120, newSecCount)),
        },
      ],
    });
    setNewSecName('');
  };

  const addSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const secId = newSubSec || dataset.sections[0]?.id;
    const facId = newSubFac || dataset.faculty[0]?.id;
    if (!newSubCode.trim() || !newSubName.trim() || !secId || !facId) {
      setFormError('Provide subject code, name, section, and faculty.');
      return;
    }
    setFormError('');
    onChangeDataset({
      ...dataset,
      subjects: [
        ...dataset.subjects,
        {
          id: `sub-${Date.now()}`,
          code: newSubCode.trim().toUpperCase(),
          name: newSubName.trim(),
          sectionId: secId,
          facultyId: facId,
          periodsPerWeek: Math.max(1, Math.min(10, newSubPeriods)),
          roomType: newSubRoomType,
        },
      ],
    });
    setNewSubCode('');
    setNewSubName('');
  };

  const toggleDay = (day: string) => {
    const exists = dataset.config.workingDays.includes(day);
    let nextDays: string[];
    if (exists) {
      if (dataset.config.workingDays.length <= 3) return;
      nextDays = dataset.config.workingDays.filter((d) => d !== day);
    } else {
      nextDays = ALL_WEEK_DAYS.filter(
        (d) => d === day || dataset.config.workingDays.includes(d)
      );
    }
    onChangeDataset({
      ...dataset,
      config: { ...dataset.config, workingDays: nextDays },
    });
  };

  const setPeriodsPerDay = (count: number) => {
    const safe = Math.max(3, Math.min(8, count));
    onChangeDataset({
      ...dataset,
      config: {
        ...dataset.config,
        periodsPerDay: safe,
        periodLabels: DEFAULT_PERIOD_LABELS.slice(0, safe),
      },
    });
  };

  const tabs: Array<{ id: EntityTab; label: string; count?: number }> = [
    { id: 'subjects', label: 'Subjects', count: dataset.subjects.length },
    { id: 'faculty', label: 'Faculty', count: dataset.faculty.length },
    { id: 'rooms', label: 'Rooms & Labs', count: dataset.rooms.length },
    { id: 'sections', label: 'Sections', count: dataset.sections.length },
    { id: 'settings', label: 'Schedule Grid' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Module 2 · Central Institutional Repository
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Departmental Data Management
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Every change saves locally and immediately re-runs the backtracking scheduler to refresh all charts and timetables.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDataset}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Sample Dataset
        </button>
      </div>

      {/* Segmented entity tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setFormError('');
            }}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === t.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
            {typeof t.count === 'number' && (
              <span className="ml-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {formError && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700">
          {formError}
        </p>
      )}

      {/* Subjects */}
      {tab === 'subjects' && (
        <div className="space-y-4">
          <form
            onSubmit={addSubject}
            className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-7"
          >
            <input
              type="text"
              placeholder="Code (CS601)"
              value={newSubCode}
              onChange={(e) => setNewSubCode(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
            <input
              type="text"
              placeholder="Subject name"
              value={newSubName}
              onChange={(e) => setNewSubName(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 lg:col-span-2"
            />
            <select
              value={newSubSec}
              onChange={(e) => setNewSubSec(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
            >
              {dataset.sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={newSubFac}
              onChange={(e) => setNewSubFac(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
            >
              {dataset.faculty.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.shortName}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                max={10}
                value={newSubPeriods}
                onChange={(e) => setNewSubPeriods(Number(e.target.value))}
                className="w-16 rounded-lg border border-slate-300 px-2 py-2 font-mono text-xs text-slate-900 tabular-nums"
                aria-label="Periods per week"
              />
              <select
                value={newSubRoomType}
                onChange={(e) => setNewSubRoomType(e.target.value as RoomType)}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900"
              >
                <option value="lecture">Lec</option>
                <option value="lab">Lab</option>
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Subject
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Section</th>
                    <th className="px-4 py-3">Faculty</th>
                    <th className="px-4 py-3">Room Type</th>
                    <th className="px-4 py-3 text-right">Periods/Wk</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dataset.subjects.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono text-xs font-medium text-slate-800 tabular-nums">
                        {sub.code}
                      </td>
                      <td className="px-4 py-2.5 text-slate-900">{sub.name}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">
                        {sectionMap.get(sub.sectionId) ?? sub.sectionId}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">
                        {facultyMap.get(sub.facultyId) ?? sub.facultyId}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">
                        {sub.roomType === 'lab' ? 'Laboratory' : 'Lecture'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-900 tabular-nums">
                        {sub.periodsPerWeek}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onChangeDataset({
                              ...dataset,
                              subjects: dataset.subjects.filter((s) => s.id !== sub.id),
                            })
                          }
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Remove ${sub.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Faculty */}
      {tab === 'faculty' && (
        <div className="space-y-4">
          <form
            onSubmit={addFaculty}
            className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
          >
            <input
              type="text"
              placeholder="Faculty full name (e.g. Dr. A. Kumar)"
              value={newFacName}
              onChange={(e) => setNewFacName(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
            <label className="flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap">
              Max periods/wk
              <input
                type="number"
                min={4}
                max={36}
                value={newFacMax}
                onChange={(e) => setNewFacMax(Number(e.target.value))}
                className="w-16 rounded-lg border border-slate-300 px-2 py-2 font-mono text-xs text-slate-900 tabular-nums"
              />
            </label>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Faculty
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3 text-right">Assigned Subjects</th>
                  <th className="px-4 py-3 text-right">Max Load/Wk</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.faculty.map((fac) => {
                  const assignedCount = dataset.subjects.filter(
                    (s) => s.facultyId === fac.id
                  ).length;
                  return (
                    <tr key={fac.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium text-slate-900">{fac.name}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">{fac.department}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {assignedCount}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-900 tabular-nums">
                        {fac.maxPeriodsPerWeek}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onChangeDataset({
                              ...dataset,
                              faculty: dataset.faculty.filter((f) => f.id !== fac.id),
                            })
                          }
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Remove ${fac.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Rooms */}
      {tab === 'rooms' && (
        <div className="space-y-4">
          <form
            onSubmit={addRoom}
            className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
          >
            <input
              type="text"
              placeholder="Room name (e.g. Room 305 or AI Lab)"
              value={newRoomName}
              onChange={(e) => setNewRoomName(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
            <select
              value={newRoomType}
              onChange={(e) => setNewRoomType(e.target.value as RoomType)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            >
              <option value="lecture">Lecture Hall</option>
              <option value="lab">Laboratory</option>
            </select>
            <label className="flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap">
              Capacity
              <input
                type="number"
                min={10}
                max={200}
                value={newRoomCap}
                onChange={(e) => setNewRoomCap(Number(e.target.value))}
                className="w-16 rounded-lg border border-slate-300 px-2 py-2 font-mono text-xs text-slate-900 tabular-nums"
              />
            </label>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Room
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Room / Lab</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Seating Capacity</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.rooms.map((rm) => (
                  <tr key={rm.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{rm.name}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">
                      {rm.type === 'lab' ? 'Laboratory' : 'Lecture Hall'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-900 tabular-nums">
                      {rm.capacity}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeDataset({
                            ...dataset,
                            rooms: dataset.rooms.filter((r) => r.id !== rm.id),
                          })
                        }
                        className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Remove ${rm.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sections */}
      {tab === 'sections' && (
        <div className="space-y-4">
          <form
            onSubmit={addSection}
            className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
          >
            <input
              type="text"
              placeholder="Section name (e.g. CSE-E)"
              value={newSecName}
              onChange={(e) => setNewSecName(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
            <label className="flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap">
              Semester
              <input
                type="number"
                min={1}
                max={8}
                value={newSecSem}
                onChange={(e) => setNewSecSem(Number(e.target.value))}
                className="w-16 rounded-lg border border-slate-300 px-2 py-2 font-mono text-xs text-slate-900 tabular-nums"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap">
              Students
              <input
                type="number"
                min={10}
                max={120}
                value={newSecCount}
                onChange={(e) => setNewSecCount(Number(e.target.value))}
                className="w-16 rounded-lg border border-slate-300 px-2 py-2 font-mono text-xs text-slate-900 tabular-nums"
              />
            </label>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Section
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Section</th>
                  <th className="px-4 py-3 text-right">Semester</th>
                  <th className="px-4 py-3 text-right">Students</th>
                  <th className="px-4 py-3 text-right">Weekly Periods</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.sections.map((sec) => {
                  const totalPeriods = dataset.subjects
                    .filter((s) => s.sectionId === sec.id)
                    .reduce((acc, s) => acc + s.periodsPerWeek, 0);
                  return (
                    <tr key={sec.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium text-slate-900">{sec.name}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {sec.semester}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {sec.studentCount}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-900 tabular-nums">
                        {totalPeriods}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onChangeDataset({
                              ...dataset,
                              sections: dataset.sections.filter((s) => s.id !== sec.id),
                            })
                          }
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Remove ${sec.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Schedule Grid Settings */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Working Days
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Select active teaching days (minimum 3 days). Removing a day immediately compresses slots and surfaces any unplaceable classes.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {ALL_WEEK_DAYS.map((day) => {
                const active = dataset.config.workingDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`rounded-lg border px-4 py-2 text-xs font-medium transition-colors ${
                      active
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Periods per Day
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Adjust daily period count (3–8) to observe how slot capacity affects backtracking and utilization charts.
            </p>
            <div className="mt-4 flex items-center gap-4">
              <input
                type="range"
                min={3}
                max={8}
                step={1}
                value={dataset.config.periodsPerDay}
                onChange={(e) => setPeriodsPerDay(Number(e.target.value))}
                className="flex-1 accent-blue-700"
              />
              <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {dataset.config.periodsPerDay}
              </span>
            </div>
            <p className="mt-3 font-mono text-xs text-slate-500 tabular-nums">
              Weekly capacity per room:{' '}
              {dataset.config.workingDays.length * dataset.config.periodsPerDay} slots
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
