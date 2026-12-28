export type RoomType = 'lecture' | 'lab';

export interface Faculty {
  id: string;
  name: string;
  shortName: string;
  department: string;
  maxPeriodsPerWeek: number;
}

export interface Section {
  id: string;
  name: string;
  semester: number;
  studentCount: number;
}

export interface Room {
  id: string;
  name: string;
  type: RoomType;
  capacity: number;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  sectionId: string;
  facultyId: string;
  periodsPerWeek: number;
  roomType: RoomType;
}

export interface ScheduleConfig {
  workingDays: string[];
  periodsPerDay: number;
  periodLabels: string[];
}

export interface DatasetState {
  faculty: Faculty[];
  sections: Section[];
  rooms: Room[];
  subjects: Subject[];
  config: ScheduleConfig;
}

export interface ScheduledSlot {
  id: string;
  day: string;
  dayIndex: number;
  period: number; // 0-indexed
  sectionId: string;
  subjectId: string;
  facultyId: string;
  roomId: string;
  isManualOverride?: boolean;
}

export type ClashType = 'faculty' | 'room' | 'section';

export interface ClashIssue {
  id: string;
  type: ClashType;
  day: string;
  period: number;
  entityId: string;
  entityName: string;
  slotIds: string[];
  description: string;
}

export interface UnplacedClass {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  sectionId: string;
  sectionName: string;
  facultyId: string;
  facultyName: string;
  roomType: RoomType;
  requiredPeriods: number;
  placedPeriods: number;
  reason: string;
}

export interface SolverTracePoint {
  step: number;
  placed: number;
  backtracks: number;
  checks: number;
}

export interface SolverResult {
  assignments: ScheduledSlot[];
  clashes: ClashIssue[];
  unplaced: UnplacedClass[];
  totalRequiredPeriods: number;
  totalPlacedPeriods: number;
  completenessPct: number;
  durationMs: number;
  constraintChecks: number;
  backtracks: number;
  trace: SolverTracePoint[];
  timestamp: string;
  mode: 'backtracking' | 'greedy-demo' | 'manual-clash-test';
}

export interface BenchmarkPoint {
  label: string;
  sections: number;
  totalPeriods: number;
  solverMs: number;
  manualEstMinutes: number;
  backtracks: number;
  checks: number;
  completenessPct: number;
  clashes: number;
}

export interface EaseOfUpdateMetric {
  scenario: string;
  affectedSlots: number;
  reSolveMs: number;
  completenessBefore: number;
  completenessAfter: number;
  unplacedAfter: number;
  clashesAfter: number;
}

export interface LiteratureEntry {
  id: number;
  authors: string;
  year: number;
  title: string;
  venue: string;
  focus: string;
  projectLink: string;
  isBasePaper?: boolean;
}

export type ActiveTab =
  | 'overview'
  | 'timetable'
  | 'heatmap'
  | 'data'
  | 'benchmark';
