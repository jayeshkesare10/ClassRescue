import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { parseWithFallback } from '../../ai/fallbackParser.js';
import { LocalRepository } from '../../database/localRepository.js';
import { buildInitialSeedState } from '../../database/seedData.js';
import { planReschedule } from '../engine.js';
import { intervalsOverlap } from '../timeUtils.js';
import { validateTimetable } from '../validator.js';

describe('Time interval utilities', () => {
  it('treats half-open adjacent intervals as non-overlapping', () => {
    assert.equal(intervalsOverlap('10:00', '11:00', '11:00', '12:00'), false);
    assert.equal(intervalsOverlap('11:00', '12:00', '12:00', '13:00'), false);
  });

  it('detects partial and complete overlaps accurately', () => {
    assert.equal(intervalsOverlap('10:30', '11:30', '11:00', '12:00'), true);
    assert.equal(intervalsOverlap('11:00', '13:00', '12:00', '12:30'), true);
    assert.equal(intervalsOverlap('11:00', '12:00', '11:00', '12:00'), true);
  });
});

describe('ClassRescue Deterministic Scheduling Engine — Official AIgnite 2026 Scenarios', () => {
  it('TEST 1: "Patil sir is on leave after 11." replaces SY-B DSA 11–12 with Deshmukh in Room 302', () => {
    const state = buildInitialSeedState();
    const parsed = parseWithFallback('Patil sir is on leave after 11.', state.faculty, state.rooms);
    assert.equal(parsed.requiresClarification, false);
    assert.equal(parsed.resourceType, 'faculty');
    assert.equal(parsed.resourceName, 'Patil');
    assert.equal(parsed.unavailableFrom, '11:00');
    assert.equal(parsed.unavailableUntil, '13:00');

    const patil = state.faculty.find((f) => f.name === 'Patil')!;
    const plan = planReschedule({
      currentTimetable: state.timetable,
      faculty: state.faculty,
      rooms: state.rooms,
      classes: state.classes,
      availability: state.availability,
      existingActiveBlocks: [],
      newBlock: {
        resourceType: 'faculty',
        resourceId: patil.id,
        resourceName: 'Patil',
        from: '11:00',
        until: '13:00',
        reason: 'Faculty leave',
      },
    });

    assert.equal(plan.hasFullSolution, true);
    assert.equal(plan.affectedLectures.length, 1);
    assert.equal(plan.proposedChanges.length, 1);
    assert.equal(plan.validationReport.isValid, true);

    const change = plan.proposedChanges[0];
    assert.equal(change.className, 'SY-B');
    assert.equal(change.subjectName, 'DSA');
    assert.equal(change.updated.startTime, '11:00');
    assert.equal(change.updated.endTime, '12:00');
    assert.equal(change.updated.facultyName, 'Deshmukh');
    assert.equal(change.updated.roomName, 'Room 302');
    assert.match(change.noticeText, /SY-B DSA/);
    assert.match(change.noticeText, /Deshmukh/);
  });

  it('TEST 2: "Room 302 is unavailable from 11 AM to 1 PM." moves both lectures cleanly to Room 303', () => {
    const state = buildInitialSeedState();
    const room302 = state.rooms.find((r) => r.displayName === 'Room 302')!;

    const plan = planReschedule({
      currentTimetable: state.timetable,
      faculty: state.faculty,
      rooms: state.rooms,
      classes: state.classes,
      availability: state.availability,
      existingActiveBlocks: [],
      newBlock: {
        resourceType: 'room',
        resourceId: room302.id,
        resourceName: 'Room 302',
        from: '11:00',
        until: '13:00',
        reason: 'Room unavailable',
      },
    });

    assert.equal(plan.hasFullSolution, true);
    assert.equal(plan.affectedLectures.length, 2);
    assert.equal(plan.validationReport.isValid, true);
    assert.ok(plan.proposedChanges.every((c) => c.updated.roomName === 'Room 303'));
  });

  it('TEST 3: "Lab 2 computers are not working today." moves DBMS Lab to Lab 1 at 12–1 (NOT 11–12)', () => {
    const state = buildInitialSeedState();
    const lab2 = state.rooms.find((r) => r.displayName === 'Lab 2')!;

    const plan = planReschedule({
      currentTimetable: state.timetable,
      faculty: state.faculty,
      rooms: state.rooms,
      classes: state.classes,
      availability: state.availability,
      existingActiveBlocks: [],
      newBlock: {
        resourceType: 'room',
        resourceId: lab2.id,
        resourceName: 'Lab 2',
        from: '10:00',
        until: '13:00',
        reason: 'Computer laboratory malfunction',
      },
    });

    assert.equal(plan.hasFullSolution, true);
    assert.equal(plan.affectedLectures.length, 1);
    assert.equal(plan.validationReport.isValid, true);

    const change = plan.proposedChanges[0];
    assert.equal(change.className, 'SY-A');
    assert.equal(change.subjectName, 'DBMS Lab');
    assert.equal(change.updated.roomName, 'Lab 1');
    assert.equal(change.updated.startTime, '12:00');
    assert.equal(change.updated.endTime, '13:00');
    assert.equal(change.updated.facultyName, 'Kulkarni');
  });

  it('TEST 4: Multi-disruption preserves first confirmed change and persists across restarts + supports undo', async () => {
    const tmpFile = path.join(os.tmpdir(), `classrescue-test-${Date.now()}.json`);
    try {
      const repo = new LocalRepository(tmpFile);
      await repo.init();

      // Disruption 1: Patil leave after 11
      const faculty = await repo.getFaculty();
      const rooms = await repo.getRooms();
      const classes = await repo.getClasses();
      const availability = await repo.getAvailability();
      const patil = faculty.find((f) => f.name === 'Patil')!;
      const lab2 = rooms.find((r) => r.displayName === 'Lab 2')!;

      const t0 = await repo.getTimetable();
      const plan1 = planReschedule({
        currentTimetable: t0,
        faculty,
        rooms,
        classes,
        availability,
        existingActiveBlocks: [],
        newBlock: {
          resourceType: 'faculty',
          resourceId: patil.id,
          resourceName: 'Patil',
          from: '11:00',
          until: '13:00',
          reason: 'Faculty leave',
        },
      });
      assert.equal(plan1.hasFullSolution, true);

      const d1 = await repo.createDisruption({
        message: 'Patil sir is on leave after 11.',
        disruptionDate: t0[0].scheduleDate,
        resourceType: 'faculty',
        resourceName: 'Patil',
        facultyId: patil.id,
        roomId: null,
        unavailableFrom: '11:00',
        unavailableUntil: '13:00',
        reason: 'Faculty leave',
        parserSource: 'fallback',
        requiresClarification: false,
        clarificationQuestion: null,
        status: 'proposed',
        affectedCount: plan1.affectedLectures.length,
        proposedChanges: plan1.proposedChanges,
        unresolvableLectures: [],
        validationReport: plan1.validationReport,
        createdBy: 'Tester',
      });

      await repo.applyRescheduleBatch({
        disruptionId: d1.id,
        disruptionMessage: d1.message,
        performedBy: 'Tester',
        changes: plan1.proposedChanges,
        notices: [],
      });

      // Simulate restart by creating a new repo instance reading the same persisted file
      const repo2 = new LocalRepository(tmpFile);
      await repo2.init();
      const t1 = await repo2.getTimetable();
      const sybDsa = t1.find((e) => e.className === 'SY-B' && e.subjectName === 'DSA')!;
      assert.equal(sybDsa.facultyName, 'Deshmukh');
      assert.equal(sybDsa.isModified, true);

      // Disruption 2: Lab 2 PCs down today (must start from latest timetable t1!)
      const activeBlocks = await repo2.getActiveUnavailabilityBlocks();
      const plan2 = planReschedule({
        currentTimetable: t1,
        faculty,
        rooms,
        classes,
        availability,
        existingActiveBlocks: activeBlocks,
        newBlock: {
          resourceType: 'room',
          resourceId: lab2.id,
          resourceName: 'Lab 2',
          from: '10:00',
          until: '13:00',
          reason: 'Computer laboratory malfunction',
        },
      });
      assert.equal(plan2.hasFullSolution, true);
      assert.equal(plan2.validationReport.isValid, true);

      // Earlier change for SY-B DSA must stay Deshmukh!
      const sybAfter2 = plan2.proposedTimetable.find(
        (e) => e.className === 'SY-B' && e.subjectName === 'DSA'
      )!;
      assert.equal(sybAfter2.facultyName, 'Deshmukh');

      const d2 = await repo2.createDisruption({
        message: 'Lab 2 PCs are down today.',
        disruptionDate: t1[0].scheduleDate,
        resourceType: 'room',
        resourceName: 'Lab 2',
        facultyId: null,
        roomId: lab2.id,
        unavailableFrom: '10:00',
        unavailableUntil: '13:00',
        reason: 'Computer laboratory malfunction',
        parserSource: 'fallback',
        requiresClarification: false,
        clarificationQuestion: null,
        status: 'proposed',
        affectedCount: plan2.affectedLectures.length,
        proposedChanges: plan2.proposedChanges,
        unresolvableLectures: [],
        validationReport: plan2.validationReport,
        createdBy: 'Tester',
      });

      await repo2.applyRescheduleBatch({
        disruptionId: d2.id,
        disruptionMessage: d2.message,
        performedBy: 'Tester',
        changes: plan2.proposedChanges,
        notices: [],
      });

      // Undo last change should restore DBMS Lab back to Lab 2 (11–12) while keeping SY-B DSA with Deshmukh
      await repo2.undoLastBatch('Tester');
      const tUndo = await repo2.getTimetable();
      const dbmsUndo = tUndo.find((e) => e.subjectName === 'DBMS Lab')!;
      const dsaUndo = tUndo.find((e) => e.className === 'SY-B' && e.subjectName === 'DSA')!;
      assert.equal(dbmsUndo.roomName, 'Lab 2');
      assert.equal(dbmsUndo.startTime, '11:00');
      assert.equal(dsaUndo.facultyName, 'Deshmukh');
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });

  it('TEST 5: Reports no valid solution when all computer labs are unavailable', () => {
    const state = buildInitialSeedState();
    const lab1 = state.rooms.find((r) => r.displayName === 'Lab 1')!;
    const lab2 = state.rooms.find((r) => r.displayName === 'Lab 2')!;

    const plan = planReschedule({
      currentTimetable: state.timetable,
      faculty: state.faculty,
      rooms: state.rooms,
      classes: state.classes,
      availability: state.availability,
      existingActiveBlocks: [
        {
          resourceType: 'room',
          resourceId: lab1.id,
          resourceName: 'Lab 1',
          from: '10:00',
          until: '13:00',
          reason: 'Power outage',
        },
      ],
      newBlock: {
        resourceType: 'room',
        resourceId: lab2.id,
        resourceName: 'Lab 2',
        from: '10:00',
        until: '13:00',
        reason: 'PCs down',
      },
    });

    assert.equal(plan.hasFullSolution, false);
    assert.equal(plan.proposedChanges.length, 0);
    assert.equal(plan.unresolvableLectures.length, 1);
    assert.equal(plan.unresolvableLectures[0].subjectName, 'DBMS Lab');
  });

  it('TEST 6: Asks for clarification on ambiguous disruption messages', () => {
    const state = buildInitialSeedState();
    const p1 = parseWithFallback('Patil sir is on leave', state.faculty, state.rooms);
    assert.equal(p1.requiresClarification, true);
    assert.ok(p1.clarificationQuestion);

    const p2 = parseWithFallback('The lab has some issue today', state.faculty, state.rooms);
    assert.equal(p2.requiresClarification, true);
    assert.ok(p2.clarificationQuestion);

    const p3 = parseWithFallback('Someone is absent after 11', state.faculty, state.rooms);
    assert.equal(p3.requiresClarification, true);
  });

  it('Validator catches faculty, class, room clashes and lab-in-classroom mismatch', () => {
    const state = buildInitialSeedState();
    const broken = structuredClone(state.timetable);
    // Put DBMS Lab into classroom Room 303 and collide with SY-B DSA at 11–12
    const room303 = state.rooms.find((r) => r.displayName === 'Room 303')!;
    broken[1].roomId = room303.id;
    broken[1].roomName = room303.displayName;
    broken[1].roomType = 'classroom';
    broken[2].facultyId = broken[1].facultyId;
    broken[2].facultyName = broken[1].facultyName;
    broken[2].classId = broken[1].classId;
    broken[2].className = broken[1].className;
    broken[2].roomId = room303.id;
    broken[2].roomName = room303.displayName;

    const report = validateTimetable(broken, {
      faculty: state.faculty,
      rooms: state.rooms,
      availability: state.availability,
      activeBlocks: [],
    });

    assert.equal(report.isValid, false);
    const types = new Set(report.issues.map((i) => i.type));
    assert.ok(types.has('faculty_clash'));
    assert.ok(types.has('class_clash'));
    assert.ok(types.has('room_clash'));
    assert.ok(types.has('room_type_mismatch'));
  });
});
