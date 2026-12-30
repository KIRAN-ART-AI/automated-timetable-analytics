import { DatasetState, SolverResult } from '../types/timetable';

function escapeCsv(val: string | number): string {
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function downloadTimetableCsv(
  dataset: DatasetState,
  result: SolverResult
): void {
  const sectionMap = new Map(dataset.sections.map((s) => [s.id, s.name]));
  const subjectMap = new Map(dataset.subjects.map((s) => [s.id, s]));
  const facultyMap = new Map(dataset.faculty.map((f) => [f.id, f.name]));
  const roomMap = new Map(dataset.rooms.map((r) => [r.id, r.name]));

  const headers = [
    'Day',
    'Period',
    'Time',
    'Section',
    'Subject Code',
    'Subject Name',
    'Type',
    'Faculty',
    'Room',
    'Status',
  ];

  const sorted = [...result.assignments].sort((a, b) => {
    if (a.dayIndex !== b.dayIndex) return a.dayIndex - b.dayIndex;
    if (a.period !== b.period) return a.period - b.period;
    return (sectionMap.get(a.sectionId) ?? '').localeCompare(
      sectionMap.get(b.sectionId) ?? ''
    );
  });

  const rows = sorted.map((slot) => {
    const sub = subjectMap.get(slot.subjectId);
    const time = dataset.config.periodLabels[slot.period] ?? `P${slot.period + 1}`;
    const status = slot.isUncovered
      ? `Uncovered (${slot.substituteNote ?? 'Faculty Absent'})`
      : slot.isSubstituted
      ? `Auto-Substituted (${slot.substituteNote ?? ''})`
      : 'Regular';
    return [
      slot.day,
      `P${slot.period + 1}`,
      time,
      sectionMap.get(slot.sectionId) ?? slot.sectionId,
      sub?.code ?? '',
      sub?.name ?? '',
      sub?.roomType === 'lab' ? 'Lab' : 'Lecture',
      facultyMap.get(slot.facultyId) ?? slot.facultyId,
      roomMap.get(slot.roomId) ?? slot.roomId,
      status,
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `timetable-schedule-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
