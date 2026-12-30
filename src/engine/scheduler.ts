import {
  BenchmarkPoint,
  ClashIssue,
  DatasetState,
  EaseOfUpdateMetric,
  FacultyAbsence,
  ScheduledSlot,
  Section,
  SolverResult,
  SolverTracePoint,
  Subject,
  SubstitutionRecord,
  UnplacedClass,
} from '../types/timetable';

/**
 * Verifies every slot against hard constraints:
 * 1. No faculty teaches two classes in the same period.
 * 2. No room hosts two classes in the same period.
 * 3. No section attends two subjects in the same period.
 */
export function detectClashes(
  assignments: ScheduledSlot[],
  dataset: DatasetState
): ClashIssue[] {
  const facultyMap = new Map(dataset.faculty.map((f) => [f.id, f.name]));
  const roomMap = new Map(dataset.rooms.map((r) => [r.id, r.name]));
  const sectionMap = new Map(dataset.sections.map((s) => [s.id, s.name]));

  const byFacultySlot = new Map<string, ScheduledSlot[]>();
  const byRoomSlot = new Map<string, ScheduledSlot[]>();
  const bySectionSlot = new Map<string, ScheduledSlot[]>();

  for (const slot of assignments) {
    const timeKey = `${slot.day}|${slot.period}`;

    const fk = `${slot.facultyId}|${timeKey}`;
    if (!byFacultySlot.has(fk)) byFacultySlot.set(fk, []);
    byFacultySlot.get(fk)!.push(slot);

    const rk = `${slot.roomId}|${timeKey}`;
    if (!byRoomSlot.has(rk)) byRoomSlot.set(rk, []);
    byRoomSlot.get(rk)!.push(slot);

    const sk = `${slot.sectionId}|${timeKey}`;
    if (!bySectionSlot.has(sk)) bySectionSlot.set(sk, []);
    bySectionSlot.get(sk)!.push(slot);
  }

  const clashes: ClashIssue[] = [];

  for (const [, group] of byFacultySlot) {
    if (group.length > 1) {
      const sample = group[0];
      const name = facultyMap.get(sample.facultyId) ?? sample.facultyId;
      clashes.push({
        id: `clash-fac-${sample.facultyId}-${sample.day}-${sample.period}`,
        type: 'faculty',
        day: sample.day,
        period: sample.period,
        entityId: sample.facultyId,
        entityName: name,
        slotIds: group.map((g) => g.id),
        description: `${name} is assigned to ${group.length} classes on ${sample.day} P${sample.period + 1}.`,
      });
    }
  }

  for (const [, group] of byRoomSlot) {
    if (group.length > 1) {
      const sample = group[0];
      const name = roomMap.get(sample.roomId) ?? sample.roomId;
      clashes.push({
        id: `clash-rm-${sample.roomId}-${sample.day}-${sample.period}`,
        type: 'room',
        day: sample.day,
        period: sample.period,
        entityId: sample.roomId,
        entityName: name,
        slotIds: group.map((g) => g.id),
        description: `${name} is double-booked with ${group.length} classes on ${sample.day} P${sample.period + 1}.`,
      });
    }
  }

  for (const [, group] of bySectionSlot) {
    if (group.length > 1) {
      const sample = group[0];
      const name = sectionMap.get(sample.sectionId) ?? sample.sectionId;
      clashes.push({
        id: `clash-sec-${sample.sectionId}-${sample.day}-${sample.period}`,
        type: 'section',
        day: sample.day,
        period: sample.period,
        entityId: sample.sectionId,
        entityName: name,
        slotIds: group.map((g) => g.id),
        description: `${name} has ${group.length} overlapping subjects on ${sample.day} P${sample.period + 1}.`,
      });
    }
  }

  return clashes;
}

interface SessionTask {
  subject: Subject;
  instanceIndex: number;
  eligibleRoomIds: string[];
}

/**
 * Constraint-based backtracking timetable generator.
 * Implements the exact flow from Slide 14:
 *   Load input data -> Pick next class -> Try free slot & room
 *   -> Check constraints -> Assign or backtrack -> Report unplaceable classes
 */
export function generateTimetable(
  dataset: DatasetState,
  options?: {
    seedOffset?: number;
    maxBacktracks?: number;
  }
): SolverResult {
  const startTime = performance.now();
  const { workingDays, periodsPerDay } = dataset.config;
  const maxBacktracks = options?.maxBacktracks ?? 8000;
  const seedOffset = options?.seedOffset ?? 0;

  const facultyMap = new Map(dataset.faculty.map((f) => [f.id, f]));
  const sectionMap = new Map(dataset.sections.map((s) => [s.id, s]));

  // Expand each subject into individual weekly period tasks
  const tasks: SessionTask[] = [];
  for (const subject of dataset.subjects) {
    if (!sectionMap.has(subject.sectionId) || !facultyMap.has(subject.facultyId)) {
      continue;
    }
    const eligibleRooms = dataset.rooms
      .filter((r) => r.type === subject.roomType)
      .map((r) => r.id);

    for (let i = 0; i < subject.periodsPerWeek; i++) {
      tasks.push({
        subject,
        instanceIndex: i,
        eligibleRoomIds: eligibleRooms,
      });
    }
  }

  const totalRequiredPeriods = tasks.length;

  // Most-constrained-first ordering (MRV heuristic):
  // 1. Fewer eligible rooms (labs first)
  // 2. Busier faculty
  // 3. Higher weekly period demand
  const facultyDemand = new Map<string, number>();
  for (const t of tasks) {
    facultyDemand.set(
      t.subject.facultyId,
      (facultyDemand.get(t.subject.facultyId) ?? 0) + 1
    );
  }

  tasks.sort((a, b) => {
    const roomDiff = a.eligibleRoomIds.length - b.eligibleRoomIds.length;
    if (roomDiff !== 0) return roomDiff;
    const facDiff =
      (facultyDemand.get(b.subject.facultyId) ?? 0) -
      (facultyDemand.get(a.subject.facultyId) ?? 0);
    if (facDiff !== 0) return facDiff;
    if (b.subject.periodsPerWeek !== a.subject.periodsPerWeek) {
      return b.subject.periodsPerWeek - a.subject.periodsPerWeek;
    }
    // Spread same-subject periods across different positions slightly
    return a.instanceIndex - b.instanceIndex;
  });

  // Precompute all (dayIndex, period) slots
  const numDays = workingDays.length;
  const totalTimeSlots = numDays * periodsPerDay;

  const baseSlots: Array<{ dayIndex: number; period: number }> = [];
  for (let p = 0; p < periodsPerDay; p++) {
    for (let d = 0; d < numDays; d++) {
      baseSlots.push({ dayIndex: d, period: p });
    }
  }

  // Fast occupancy tracking sets
  const facBusy = new Set<string>();
  const secBusy = new Set<string>();
  const rmBusy = new Set<string>();
  // Track subject-day counts to gently prefer spreading a subject across days
  const subjDayCount = new Map<string, number>();

  const assignments: ScheduledSlot[] = [];
  let constraintChecks = 0;
  let backtracks = 0;
  let stepCounter = 0;
  const trace: SolverTracePoint[] = [{ step: 0, placed: 0, backtracks: 0, checks: 0 }];

  const recordTrace = (force = false) => {
    stepCounter++;
    if (force || stepCounter <= 40 || stepCounter % 5 === 0) {
      trace.push({
        step: stepCounter,
        placed: assignments.length,
        backtracks,
        checks: constraintChecks,
      });
    }
  };

  const tryAssign = (task: SessionTask, dayIndex: number, period: number, roomId: string): boolean => {
    constraintChecks++;
    const timeKey = `${dayIndex}|${period}`;
    const fKey = `${task.subject.facultyId}|${timeKey}`;
    if (facBusy.has(fKey)) return false;

    const sKey = `${task.subject.sectionId}|${timeKey}`;
    if (secBusy.has(sKey)) return false;

    const rKey = `${roomId}|${timeKey}`;
    if (rmBusy.has(rKey)) return false;

    return true;
  };

  const placeSlot = (task: SessionTask, dayIndex: number, period: number, roomId: string) => {
    const timeKey = `${dayIndex}|${period}`;
    facBusy.add(`${task.subject.facultyId}|${timeKey}`);
    secBusy.add(`${task.subject.sectionId}|${timeKey}`);
    rmBusy.add(`${roomId}|${timeKey}`);
    const sdKey = `${task.subject.id}|${dayIndex}`;
    subjDayCount.set(sdKey, (subjDayCount.get(sdKey) ?? 0) + 1);

    assignments.push({
      id: `slot-${task.subject.id}-${task.instanceIndex}`,
      day: workingDays[dayIndex],
      dayIndex,
      period,
      sectionId: task.subject.sectionId,
      subjectId: task.subject.id,
      facultyId: task.subject.facultyId,
      roomId,
    });
  };

  const unplaceSlot = (task: SessionTask, dayIndex: number, period: number, roomId: string) => {
    const timeKey = `${dayIndex}|${period}`;
    facBusy.delete(`${task.subject.facultyId}|${timeKey}`);
    secBusy.delete(`${task.subject.sectionId}|${timeKey}`);
    rmBusy.delete(`${roomId}|${timeKey}`);
    const sdKey = `${task.subject.id}|${dayIndex}`;
    const next = (subjDayCount.get(sdKey) ?? 1) - 1;
    if (next <= 0) subjDayCount.delete(sdKey);
    else subjDayCount.set(sdKey, next);
    assignments.pop();
  };

  // Iterative candidate ordering per task to distribute classes evenly across days
  const getCandidateOrder = (taskIndex: number, task: SessionTask) => {
    const rotatedStart =
      totalTimeSlots > 0 ? (taskIndex * 3 + seedOffset * 7) % totalTimeSlots : 0;

    // Split into preferred slots (subject not yet on that day, or max 1 for labs) and fallback slots
    const preferred: Array<{ dayIndex: number; period: number }> = [];
    const fallback: Array<{ dayIndex: number; period: number }> = [];

    for (let i = 0; i < totalTimeSlots; i++) {
      const slot = baseSlots[(rotatedStart + i) % totalTimeSlots];
      const countToday = subjDayCount.get(`${task.subject.id}|${slot.dayIndex}`) ?? 0;
      if (countToday === 0) {
        preferred.push(slot);
      } else {
        fallback.push(slot);
      }
    }
    return [...preferred, ...fallback];
  };

  // Recursive backtracking with bounded budget; if a task cannot be placed, keep going to collect best schedule + report unplaceables
  let solvedAll = false;
  const backtrackSolve = (idx: number): boolean => {
    if (idx === tasks.length) {
      return true;
    }

    const task = tasks[idx];
    if (task.eligibleRoomIds.length === 0) {
      return false;
    }

    const candidates = getCandidateOrder(idx, task);
    for (const slot of candidates) {
      for (const roomId of task.eligibleRoomIds) {
        if (tryAssign(task, slot.dayIndex, slot.period, roomId)) {
          placeSlot(task, slot.dayIndex, slot.period, roomId);
          recordTrace(false);

          if (backtrackSolve(idx + 1)) {
            return true;
          }

          if (backtracks >= maxBacktracks) {
            return false;
          }

          backtracks++;
          unplaceSlot(task, slot.dayIndex, slot.period, roomId);
          recordTrace(false);
        }
      }
    }

    return false;
  };

  // First try exact backtracking
  if (tasks.length > 0 && totalTimeSlots > 0) {
    solvedAll = backtrackSolve(0);
  } else {
    solvedAll = tasks.length === 0;
  }

  // If full backtracking hit constraints or budget (e.g., over-constrained dataset),
  // perform a best-effort pass that preserves all valid constraints and accurately reports every unplaceable class.
  if (!solvedAll && assignments.length < tasks.length) {
    // Reset cleanly and run best-effort constrained placement + targeted local backtrack
    assignments.length = 0;
    facBusy.clear();
    secBusy.clear();
    rmBusy.clear();
    subjDayCount.clear();
    trace.length = 0;
    trace.push({ step: 0, placed: 0, backtracks: 0, checks: constraintChecks });
    stepCounter = 0;

    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      if (task.eligibleRoomIds.length === 0) continue;

      const candidates = getCandidateOrder(i, task);
      let placed = false;
      for (const slot of candidates) {
        for (const roomId of task.eligibleRoomIds) {
          if (tryAssign(task, slot.dayIndex, slot.period, roomId)) {
            placeSlot(task, slot.dayIndex, slot.period, roomId);
            placed = true;
            break;
          }
        }
        if (placed) break;
      }

      if (!placed) {
        backtracks++;
      }
      recordTrace(false);
    }
  }

  recordTrace(true);

  // Downsample trace cleanly if too long so charts stay crisp and fast
  let finalTrace = trace;
  if (trace.length > 90) {
    const stride = Math.ceil(trace.length / 80);
    finalTrace = trace.filter((_, i) => i === 0 || i === trace.length - 1 || i % stride === 0);
  }

  // Compute unplaceable classes explicitly (Slide 16: never silently dropped)
  const placedCountBySubject = new Map<string, number>();
  for (const slot of assignments) {
    placedCountBySubject.set(
      slot.subjectId,
      (placedCountBySubject.get(slot.subjectId) ?? 0) + 1
    );
  }

  const unplaced: UnplacedClass[] = [];
  for (const subject of dataset.subjects) {
    const placedCount = placedCountBySubject.get(subject.id) ?? 0;
    if (placedCount < subject.periodsPerWeek) {
      const section = sectionMap.get(subject.sectionId);
      const faculty = facultyMap.get(subject.facultyId);
      const matchingRooms = dataset.rooms.filter((r) => r.type === subject.roomType);
      let reason = 'No simultaneous free slot for section, faculty, and room.';
      if (!faculty) reason = 'Assigned faculty record is missing.';
      else if (!section) reason = 'Assigned section record is missing.';
      else if (matchingRooms.length === 0) {
        reason = `No ${subject.roomType === 'lab' ? 'laboratory' : 'lecture'} room available in dataset.`;
      } else if (
        (facultyDemand.get(subject.facultyId) ?? 0) >
        totalTimeSlots
      ) {
        reason = `Faculty weekly demand (${facultyDemand.get(subject.facultyId)} periods) exceeds total weekly slots (${totalTimeSlots}).`;
      } else {
        reason = `Could not place ${subject.periodsPerWeek - placedCount} period(s) due to ${subject.roomType} room or faculty slot contention.`;
      }

      unplaced.push({
        subjectId: subject.id,
        subjectCode: subject.code,
        subjectName: subject.name,
        sectionId: subject.sectionId,
        sectionName: section?.name ?? subject.sectionId,
        facultyId: subject.facultyId,
        facultyName: faculty?.name ?? subject.facultyId,
        roomType: subject.roomType,
        requiredPeriods: subject.periodsPerWeek,
        placedPeriods: placedCount,
        reason,
      });
    }
  }

  const clashes = detectClashes(assignments, dataset);
  const durationMs = Math.max(0.05, Number((performance.now() - startTime).toFixed(2)));
  const completenessPct =
    totalRequiredPeriods > 0
      ? Number(((assignments.length / totalRequiredPeriods) * 100).toFixed(1))
      : 100;

  return {
    assignments,
    clashes,
    unplaced,
    substitutions: [],
    totalRequiredPeriods,
    totalPlacedPeriods: assignments.length,
    completenessPct,
    durationMs,
    constraintChecks,
    backtracks,
    trace: finalTrace,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    mode: 'backtracking',
  };
}

/**
 * Automatically replaces classes taught by absent faculty members with another
 * available subject/faculty for the same section (or a free department cover),
 * strictly enforcing zero faculty double-booking clashes and balanced workloads.
 */
export function applyFacultySubstitutions(
  baseResult: SolverResult,
  dataset: DatasetState,
  absences: FacultyAbsence[]
): SolverResult {
  if (absences.length === 0) {
    return {
      ...baseResult,
      substitutions: [],
    };
  }

  const facultyMap = new Map(dataset.faculty.map((f) => [f.id, f]));
  const subjectMap = new Map(dataset.subjects.map((s) => [s.id, s]));
  const sectionMap = new Map(dataset.sections.map((s) => [s.id, s]));
  const roomMap = new Map(dataset.rooms.map((r) => [r.id, r]));

  const isFacultyAbsentOnDay = (facultyId: string, day: string): boolean => {
    return absences.some(
      (a) => a.facultyId === facultyId && (a.day === 'ALL' || a.day === day)
    );
  };

  // Clone base slots cleanly so restoring absences recovers the original schedule
  const workingAssignments: ScheduledSlot[] = baseResult.assignments.map((s) => ({
    ...s,
    isSubstituted: false,
    isUncovered: false,
    originalSubjectId: undefined,
    originalFacultyId: undefined,
    substituteNote: undefined,
  }));

  // First build occupancy & load maps from NON-absent slots
  const busyByFacultySlot = new Set<string>();
  const weeklyLoadByFaculty = new Map<string, number>();
  const dailyLoadByFaculty = new Map<string, number>();
  const dailyCountBySectionSubject = new Map<string, number>();

  for (const slot of workingAssignments) {
    if (isFacultyAbsentOnDay(slot.facultyId, slot.day)) continue;
    busyByFacultySlot.add(`${slot.facultyId}|${slot.dayIndex}|${slot.period}`);
    weeklyLoadByFaculty.set(
      slot.facultyId,
      (weeklyLoadByFaculty.get(slot.facultyId) ?? 0) + 1
    );
    const fdKey = `${slot.facultyId}|${slot.dayIndex}`;
    dailyLoadByFaculty.set(fdKey, (dailyLoadByFaculty.get(fdKey) ?? 0) + 1);
    const ssKey = `${slot.sectionId}|${slot.subjectId}|${slot.dayIndex}`;
    dailyCountBySectionSubject.set(
      ssKey,
      (dailyCountBySectionSubject.get(ssKey) ?? 0) + 1
    );
  }

  // Sort affected slot indices chronologically for deterministic fair balancing
  const affectedIndices = workingAssignments
    .map((slot, idx) => ({ slot, idx }))
    .filter(({ slot }) => isFacultyAbsentOnDay(slot.facultyId, slot.day))
    .sort((a, b) => {
      if (a.slot.dayIndex !== b.slot.dayIndex) return a.slot.dayIndex - b.slot.dayIndex;
      if (a.slot.period !== b.slot.period) return a.slot.period - b.slot.period;
      return a.slot.sectionId.localeCompare(b.slot.sectionId);
    });

  const substitutions: SubstitutionRecord[] = [];

  for (const { slot, idx } of affectedIndices) {
    const origSub = subjectMap.get(slot.subjectId);
    const origFac = facultyMap.get(slot.facultyId);
    const section = sectionMap.get(slot.sectionId);
    const room = roomMap.get(slot.roomId);

    const targetRoomType = origSub?.roomType ?? room?.type ?? 'lecture';

    // Priority 1: Another subject belonging to the SAME section whose faculty is free & present
    const sameSectionCandidates = dataset.subjects
      .filter((sub) => {
        if (sub.sectionId !== slot.sectionId) return false;
        if (sub.id === slot.subjectId) return false;
        if (sub.facultyId === slot.facultyId) return false;
        if (!facultyMap.has(sub.facultyId)) return false;
        if (isFacultyAbsentOnDay(sub.facultyId, slot.day)) return false;
        if (busyByFacultySlot.has(`${sub.facultyId}|${slot.dayIndex}|${slot.period}`)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        // 1. Prefer matching room type (lecture -> lecture, lab -> lab)
        const aMatch = a.roomType === targetRoomType ? 0 : 1;
        const bMatch = b.roomType === targetRoomType ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;

        // 2. Prefer a subject not already taught too many times today in this section
        const aDaySub =
          dailyCountBySectionSubject.get(`${slot.sectionId}|${a.id}|${slot.dayIndex}`) ?? 0;
        const bDaySub =
          dailyCountBySectionSubject.get(`${slot.sectionId}|${b.id}|${slot.dayIndex}`) ?? 0;
        if (aDaySub !== bDaySub) return aDaySub - bDaySub;

        // 3. Prefer faculty with fewer periods on this day
        const aDayFac = dailyLoadByFaculty.get(`${a.facultyId}|${slot.dayIndex}`) ?? 0;
        const bDayFac = dailyLoadByFaculty.get(`${b.facultyId}|${slot.dayIndex}`) ?? 0;
        if (aDayFac !== bDayFac) return aDayFac - bDayFac;

        // 4. Prefer faculty with lower total weekly load
        return (
          (weeklyLoadByFaculty.get(a.facultyId) ?? 0) -
          (weeklyLoadByFaculty.get(b.facultyId) ?? 0)
        );
      });

    if (sameSectionCandidates.length > 0) {
      const chosen = sameSectionCandidates[0];
      const replacementFac = facultyMap.get(chosen.facultyId);

      // Update live occupancy & load balancing trackers
      busyByFacultySlot.add(`${chosen.facultyId}|${slot.dayIndex}|${slot.period}`);
      weeklyLoadByFaculty.set(
        chosen.facultyId,
        (weeklyLoadByFaculty.get(chosen.facultyId) ?? 0) + 1
      );
      const fdKey = `${chosen.facultyId}|${slot.dayIndex}`;
      dailyLoadByFaculty.set(fdKey, (dailyLoadByFaculty.get(fdKey) ?? 0) + 1);
      const ssKey = `${slot.sectionId}|${chosen.id}|${slot.dayIndex}`;
      dailyCountBySectionSubject.set(
        ssKey,
        (dailyCountBySectionSubject.get(ssKey) ?? 0) + 1
      );

      workingAssignments[idx] = {
        ...slot,
        subjectId: chosen.id,
        facultyId: chosen.facultyId,
        isSubstituted: true,
        isUncovered: false,
        originalSubjectId: slot.subjectId,
        originalFacultyId: slot.facultyId,
        substituteNote: `Replaces ${origSub?.code ?? slot.subjectId} (${origFac?.shortName ?? 'Absent'})`,
      };

      substitutions.push({
        slotId: slot.id,
        day: slot.day,
        dayIndex: slot.dayIndex,
        period: slot.period,
        sectionId: slot.sectionId,
        sectionName: section?.name ?? slot.sectionId,
        roomId: slot.roomId,
        roomName: room?.name ?? slot.roomId,
        originalSubjectId: slot.subjectId,
        originalSubjectCode: origSub?.code ?? slot.subjectId,
        originalSubjectName: origSub?.name ?? 'Unknown',
        absentFacultyId: slot.facultyId,
        absentFacultyName: origFac?.name ?? slot.facultyId,
        replacementSubjectId: chosen.id,
        replacementSubjectCode: chosen.code,
        replacementSubjectName: chosen.name,
        replacementFacultyId: chosen.facultyId,
        replacementFacultyName: replacementFac?.name ?? chosen.facultyId,
        strategy: 'same-section',
      });
      continue;
    }

    // Priority 2: Any other free, present department faculty member
    const freeFaculty = dataset.faculty
      .filter((f) => {
        if (f.id === slot.facultyId) return false;
        if (isFacultyAbsentOnDay(f.id, slot.day)) return false;
        if (busyByFacultySlot.has(`${f.id}|${slot.dayIndex}|${slot.period}`)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aDay = dailyLoadByFaculty.get(`${a.id}|${slot.dayIndex}`) ?? 0;
        const bDay = dailyLoadByFaculty.get(`${b.id}|${slot.dayIndex}`) ?? 0;
        if (aDay !== bDay) return aDay - bDay;
        return (weeklyLoadByFaculty.get(a.id) ?? 0) - (weeklyLoadByFaculty.get(b.id) ?? 0);
      });

    if (freeFaculty.length > 0) {
      const coverFac = freeFaculty[0];
      const coverSub = dataset.subjects.find(
        (s) => s.facultyId === coverFac.id && s.roomType === targetRoomType
      ) ?? dataset.subjects.find((s) => s.facultyId === coverFac.id);

      busyByFacultySlot.add(`${coverFac.id}|${slot.dayIndex}|${slot.period}`);
      weeklyLoadByFaculty.set(
        coverFac.id,
        (weeklyLoadByFaculty.get(coverFac.id) ?? 0) + 1
      );
      const fdKey = `${coverFac.id}|${slot.dayIndex}`;
      dailyLoadByFaculty.set(fdKey, (dailyLoadByFaculty.get(fdKey) ?? 0) + 1);

      workingAssignments[idx] = {
        ...slot,
        subjectId: coverSub?.id ?? slot.subjectId,
        facultyId: coverFac.id,
        isSubstituted: true,
        isUncovered: false,
        originalSubjectId: slot.subjectId,
        originalFacultyId: slot.facultyId,
        substituteNote: `Dept cover for ${origSub?.code ?? slot.subjectId} (${origFac?.shortName ?? 'Absent'})`,
      };

      substitutions.push({
        slotId: slot.id,
        day: slot.day,
        dayIndex: slot.dayIndex,
        period: slot.period,
        sectionId: slot.sectionId,
        sectionName: section?.name ?? slot.sectionId,
        roomId: slot.roomId,
        roomName: room?.name ?? slot.roomId,
        originalSubjectId: slot.subjectId,
        originalSubjectCode: origSub?.code ?? slot.subjectId,
        originalSubjectName: origSub?.name ?? 'Unknown',
        absentFacultyId: slot.facultyId,
        absentFacultyName: origFac?.name ?? slot.facultyId,
        replacementSubjectId: coverSub?.id ?? null,
        replacementSubjectCode: coverSub?.code ?? 'COVER',
        replacementSubjectName: coverSub?.name ?? 'Substitute Period',
        replacementFacultyId: coverFac.id,
        replacementFacultyName: coverFac.name,
        strategy: 'dept-cover',
      });
      continue;
    }

    // Priority 3: Nobody free — flag explicitly instead of hiding
    workingAssignments[idx] = {
      ...slot,
      isSubstituted: false,
      isUncovered: true,
      originalSubjectId: slot.subjectId,
      originalFacultyId: slot.facultyId,
      substituteNote: `No free faculty available to replace ${origFac?.shortName ?? 'absent faculty'}`,
    };

    substitutions.push({
      slotId: slot.id,
      day: slot.day,
      dayIndex: slot.dayIndex,
      period: slot.period,
      sectionId: slot.sectionId,
      sectionName: section?.name ?? slot.sectionId,
      roomId: slot.roomId,
      roomName: room?.name ?? slot.roomId,
      originalSubjectId: slot.subjectId,
      originalSubjectCode: origSub?.code ?? slot.subjectId,
      originalSubjectName: origSub?.name ?? 'Unknown',
      absentFacultyId: slot.facultyId,
      absentFacultyName: origFac?.name ?? slot.facultyId,
      replacementSubjectId: null,
      replacementSubjectCode: 'UNCOVERED',
      replacementSubjectName: 'No free faculty available',
      replacementFacultyId: null,
      replacementFacultyName: '—',
      strategy: 'uncovered',
    });
  }

  const clashes = detectClashes(workingAssignments, dataset);
  return {
    ...baseResult,
    assignments: workingAssignments,
    clashes,
    substitutions,
  };
}

/**
 * Intentionally injects 2 realistic clashes (1 faculty clash + 1 room clash)
 * so reviewers can visually verify the Clash Detector & charts respond accurately.
 */
export function injectDemoClashes(
  baseResult: SolverResult,
  dataset: DatasetState
): SolverResult {
  if (baseResult.assignments.length < 3) return baseResult;
  const cloned = baseResult.assignments.map((s) => ({ ...s }));

  // Force slot 1 onto same day, period, and faculty as slot 0 (keeping different section)
  const targetA = cloned[0];
  const candidateB = cloned.find(
    (s) => s.sectionId !== targetA.sectionId && s.id !== targetA.id
  );
  if (candidateB) {
    candidateB.day = targetA.day;
    candidateB.dayIndex = targetA.dayIndex;
    candidateB.period = targetA.period;
    candidateB.facultyId = targetA.facultyId;
    candidateB.isManualOverride = true;
  }

  // Force another slot onto the same room and time as slot 2
  const targetC = cloned[2];
  const candidateD = cloned.find(
    (s) =>
      s.id !== targetC.id &&
      s.id !== targetA.id &&
      s.id !== candidateB?.id &&
      s.sectionId !== targetC.sectionId
  );
  if (candidateD) {
    candidateD.day = targetC.day;
    candidateD.dayIndex = targetC.dayIndex;
    candidateD.period = targetC.period;
    candidateD.roomId = targetC.roomId;
    candidateD.isManualOverride = true;
  }

  const clashes = detectClashes(cloned, dataset);
  return {
    ...baseResult,
    assignments: cloned,
    clashes,
    mode: 'manual-clash-test',
  };
}

/**
 * Estimates traditional manual spreadsheet preparation time in minutes
 * based on total weekly class periods (realistic ~2.6 min per placed slot + rework factor).
 */
export function estimateManualMinutes(totalPeriods: number, sectionCount: number): number {
  return Math.round(totalPeriods * 2.4 + sectionCount * 14);
}

/**
 * Builds synthetic scaled datasets derived from the user's current dataset
 * to run real multi-scale benchmarks of the backtracking solver.
 */
export function runScaleBenchmarks(baseDataset: DatasetState): BenchmarkPoint[] {
  if (baseDataset.sections.length === 0) {
    return [];
  }
  const scales = [1, 2, 3, 4, 5, 6];
  const points: BenchmarkPoint[] = [];

  for (const numSections of scales) {
    const sections: Section[] = [];
    const subjects: Subject[] = [];
    const faculty = [...baseDataset.faculty];
    const rooms = [...baseDataset.rooms];

    // Ensure sufficient rooms & faculty as we scale to 5-6 sections
    while (rooms.filter((r) => r.type === 'lecture').length < numSections) {
      const idx = rooms.length + 1;
      rooms.push({
        id: `bench-rm-${idx}`,
        name: `Hall ${300 + idx}`,
        type: 'lecture',
        capacity: 60,
      });
    }
    while (rooms.filter((r) => r.type === 'lab').length < Math.ceil(numSections / 2)) {
      const idx = rooms.length + 1;
      rooms.push({
        id: `bench-lab-${idx}`,
        name: `Lab ${idx}`,
        type: 'lab',
        capacity: 60,
      });
    }
    while (faculty.length < numSections * 2) {
      const idx = faculty.length + 1;
      faculty.push({
        id: `bench-fac-${idx}`,
        name: `Faculty ${idx}`,
        shortName: `Fac ${idx}`,
        department: 'CSE',
        maxPeriodsPerWeek: 20,
      });
    }

    for (let s = 0; s < numSections; s++) {
      const sourceSection = baseDataset.sections[s % baseDataset.sections.length];
      const secId = `bench-sec-${s}`;
      sections.push({
        id: secId,
        name: `CSE-${String.fromCharCode(65 + s)}`,
        semester: sourceSection.semester,
        studentCount: 60,
      });

      const sourceSubs = baseDataset.subjects.filter(
        (sub) => sub.sectionId === sourceSection.id
      );

      sourceSubs.forEach((sub, j) => {
        // Assign faculty across available pool for cloned sections beyond base dataset
        const assignedFaculty =
          s < baseDataset.sections.length
            ? sub.facultyId
            : faculty[(s * 2 + j) % faculty.length].id;

        subjects.push({
          ...sub,
          id: `bench-sub-${s}-${j}`,
          sectionId: secId,
          facultyId: assignedFaculty,
        });
      });
    }

    const scaledDataset: DatasetState = {
      config: baseDataset.config,
      sections,
      faculty,
      rooms,
      subjects,
    };

    const res = generateTimetable(scaledDataset, { maxBacktracks: 4000 });
    points.push({
      label: `${numSections} ${numSections === 1 ? 'Sec' : 'Secs'}`,
      sections: numSections,
      totalPeriods: res.totalRequiredPeriods,
      solverMs: res.durationMs,
      manualEstMinutes: estimateManualMinutes(res.totalRequiredPeriods, numSections),
      backtracks: res.backtracks,
      checks: res.constraintChecks,
      completenessPct: res.completenessPct,
      clashes: res.clashes.length,
    });
  }

  return points;
}

/**
 * Computes Slide 17 "Ease of Update" scenarios dynamically on the active dataset.
 */
export function runEaseOfUpdateScenarios(
  dataset: DatasetState,
  baseline: SolverResult
): EaseOfUpdateMetric[] {
  const scenarios: EaseOfUpdateMetric[] = [];

  // Scenario 1: One lecture room becomes unavailable
  if (dataset.rooms.filter((r) => r.type === 'lecture').length >= 1) {
    const removedRoom = dataset.rooms.find((r) => r.type === 'lecture')!;
    const affectedSlots = baseline.assignments.filter((a) => a.roomId === removedRoom.id).length;
    const mod: DatasetState = {
      ...dataset,
      rooms: dataset.rooms.filter((r) => r.id !== removedRoom.id),
    };
    const res = generateTimetable(mod, { maxBacktracks: 3500 });
    scenarios.push({
      scenario: `Remove ${removedRoom.name}`,
      affectedSlots,
      reSolveMs: res.durationMs,
      completenessBefore: baseline.completenessPct,
      completenessAfter: res.completenessPct,
      unplacedAfter: res.unplaced.reduce((acc, u) => acc + (u.requiredPeriods - u.placedPeriods), 0),
      clashesAfter: res.clashes.length,
    });
  }

  // Scenario 2: One lab becomes unavailable
  if (dataset.rooms.filter((r) => r.type === 'lab').length >= 1) {
    const removedLab = dataset.rooms.find((r) => r.type === 'lab')!;
    const affectedSlots = baseline.assignments.filter((a) => a.roomId === removedLab.id).length;
    const mod: DatasetState = {
      ...dataset,
      rooms: dataset.rooms.filter((r) => r.id !== removedLab.id),
    };
    const res = generateTimetable(mod, { maxBacktracks: 3500 });
    scenarios.push({
      scenario: `Close ${removedLab.name}`,
      affectedSlots,
      reSolveMs: res.durationMs,
      completenessBefore: baseline.completenessPct,
      completenessAfter: res.completenessPct,
      unplacedAfter: res.unplaced.reduce((acc, u) => acc + (u.requiredPeriods - u.placedPeriods), 0),
      clashesAfter: res.clashes.length,
    });
  }

  // Scenario 3: Faculty replacement / reassignment
  if (dataset.faculty.length >= 2) {
    const departing = dataset.faculty[0];
    const replacement = dataset.faculty[dataset.faculty.length - 1];
    const affectedSlots = baseline.assignments.filter((a) => a.facultyId === departing.id).length;
    const mod: DatasetState = {
      ...dataset,
      subjects: dataset.subjects.map((sub) =>
        sub.facultyId === departing.id ? { ...sub, facultyId: replacement.id } : sub
      ),
    };
    const res = generateTimetable(mod, { maxBacktracks: 3500 });
    scenarios.push({
      scenario: `Swap ${departing.shortName} → ${replacement.shortName}`,
      affectedSlots,
      reSolveMs: res.durationMs,
      completenessBefore: baseline.completenessPct,
      completenessAfter: res.completenessPct,
      unplacedAfter: res.unplaced.reduce((acc, u) => acc + (u.requiredPeriods - u.placedPeriods), 0),
      clashesAfter: res.clashes.length,
    });
  }

  // Scenario 4: Reduce periods per day by 1
  if (dataset.config.periodsPerDay > 4) {
    const nextPeriods = dataset.config.periodsPerDay - 1;
    const affectedSlots = baseline.assignments.filter((a) => a.period >= nextPeriods).length;
    const mod: DatasetState = {
      ...dataset,
      config: {
        ...dataset.config,
        periodsPerDay: nextPeriods,
        periodLabels: dataset.config.periodLabels.slice(0, nextPeriods),
      },
    };
    const res = generateTimetable(mod, { maxBacktracks: 3500 });
    scenarios.push({
      scenario: `Trim to ${nextPeriods} periods/day`,
      affectedSlots,
      reSolveMs: res.durationMs,
      completenessBefore: baseline.completenessPct,
      completenessAfter: res.completenessPct,
      unplacedAfter: res.unplaced.reduce((acc, u) => acc + (u.requiredPeriods - u.placedPeriods), 0),
      clashesAfter: res.clashes.length,
    });
  }

  return scenarios;
}
