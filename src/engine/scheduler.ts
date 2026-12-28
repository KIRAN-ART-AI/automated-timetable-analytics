import {
  BenchmarkPoint,
  ClashIssue,
  DatasetState,
  EaseOfUpdateMetric,
  ScheduledSlot,
  Section,
  SolverResult,
  SolverTracePoint,
  Subject,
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
