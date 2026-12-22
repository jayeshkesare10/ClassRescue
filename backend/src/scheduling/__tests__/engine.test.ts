import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { parseWithFallback } from '../../ai/fallbackParser.js';
import { LocalRepository } from '../../database/localRepository.js';
import { StaleProposalError } from '../../database/repository.js';
import { buildInitialSeedState } from '../../database/seedData.js';
import { planReschedule } from '../engine.js';
import { getTodayISODate, intervalsOverlap } from '../timeUtils.js';
import { validateTimetable } from '../validator.js';

describe('Time interval & Asia/Kolkata timezone utilities', () => {
  it('treats half-open adjacent intervals as non-overlapping', () => {
    assert.equal(intervalsOverlap('10:00', '11:00', '11:00', '12:00'), false);
    assert.equal(intervalsOverlap('11:00', '12:00', '12:00', '13:00'), false);
  });

  it('detects partial and complete overlaps accurately', () => {
    assert.equal(intervalsOverlap('10:30', '11:30', '11:00', '12:00'), true);
    assert.equal(intervalsOverlap('11:00', '13:00', '12:00', '12:30'), true);
    assert.equal(intervalsOverlap('11:00', '12:00', '11:00', '12:00'), true);
  });

  it('computes today ISO date in Asia/Kolkata (IST = UTC+5:30)', () => {
    // 2026-12-22 20:00 UTC is 2026-12-23 01:30 IST
    assert.equal(getTodayISODate(new Date('2026-12-22T20:00:00.000Z')), '2026-12-23');
    assert.equal(getTodayISODate(new Date('2026-12-22T10:00:00.000Z')), '2026-12-22');
  });
});

describe('ClassRescue Deterministic Scheduling Engine — Official AIgnite 2026 Acceptance Tests (1–7)', () => {
  it('TEST 1: "Patil sir is on leave after 11." replaces SY-B DSA 11–12 with Deshmukh in Room 302 and flags unverified expertise', () => {
    const state = buildInitialSeedState();
    // Seed must NOT invent faculty qualifications
    assert.ok(state.faculty.every((f) => f.qualifiedSubjects.length === 0));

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
    assert.equal(change.subjectExpertiseVerified, false);
    assert.match(change.reason, /subject expertise not verified/i);
    assert.match(change.noticeText, /SY-B DSA/);
    assert.match(change.noticeText, /Deshmukh/);

    // SY-A DSA 10–11 must remain unaffected
    const syaDsa = plan.proposedTimetable.find((e) => e.className === 'SY-A' && e.subjectName === 'DSA')!;
    assert.equal(syaDsa.facultyName, 'Patil');
    assert.equal(syaDsa.isModified, false);
  });

  it('TEST 2: "Room 302 is unavailable from 11 AM to 1 PM." moves both lectures cleanly to Room 303', () => {
    const state = buildInitialSeedState();
    const parsed = parseWithFallback('Room 302 is unavailable from 11 AM to 1 PM.', state.faculty, state.rooms);
    assert.equal(parsed.requiresClarification, false);
    assert.equal(parsed.resourceName, 'Room 302');
    assert.equal(parsed.unavailableFrom, '11:00');
    assert.equal(parsed.unavailableUntil, '13:00');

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
    assert.ok(plan.proposedChanges.every((c) => !c.changedFields.includes('time') && !c.changedFields.includes('faculty')));
  });

  it('TEST 3: "Lab 2 computers are not working today." moves DBMS Lab to Lab 1 at 12–13 with Kulkarni', () => {
    const state = buildInitialSeedState();
    const parsed = parseWithFallback('Lab 2 computers are not working today.', state.faculty, state.rooms);
    assert.equal(parsed.requiresClarification, false);
    assert.equal(parsed.resourceName, 'Lab 2');
    assert.equal(parsed.unavailableFrom, '10:00');
    assert.equal(parsed.unavailableUntil, '13:00');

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

  it('TEST 4: Apply Test 1 then Test 3 → both changes persist clash-free across restarts + undo reverses only latest', async () => {
    const tmpFile = path.join(os.tmpdir(), `classrescue-test4-${Date.now()}.json`);
    try {
      const repo = new LocalRepository(tmpFile);
      await repo.init();

      const faculty = await repo.getFaculty();
      const rooms = await repo.getRooms();
      const classes = await repo.getClasses();
      const availability = await repo.getAvailability();
      const patil = faculty.find((f) => f.name === 'Patil')!;
      const lab2 = rooms.find((r) => r.displayName === 'Lab 2')!;

      const v0 = await repo.getScheduleVersion();
      assert.equal(v0, 1);

      // Disruption 1: Patil leave after 11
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
        baseScheduleVersion: v0,
        proposedChanges: plan1.proposedChanges,
        unresolvableLectures: [],
        validationReport: plan1.validationReport,
        createdBy: 'Tester',
      });

      const applied1 = await repo.applyRescheduleBatch({
        disruptionId: d1.id,
        disruptionMessage: d1.message,
        performedBy: 'Tester',
        expectedScheduleVersion: v0,
        changes: plan1.proposedChanges,
        notices: [],
      });
      assert.equal(applied1.scheduleVersion, 2);

      // Simulate restart by creating a new repo instance reading the same persisted file
      const repo2 = new LocalRepository(tmpFile);
      await repo2.init();
      const v1 = await repo2.getScheduleVersion();
      assert.equal(v1, 2);
      const t1 = await repo2.getTimetable();
      const sybDsa = t1.find((e) => e.className === 'SY-B' && e.subjectName === 'DSA')!;
      assert.equal(sybDsa.facultyName, 'Deshmukh');
      assert.equal(sybDsa.isModified, true);

      // Disruption 2: Lab 2 computers down today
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

      const d2 = await repo2.createDisruption({
        message: 'Lab 2 computers are not working today.',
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
        baseScheduleVersion: v1,
        proposedChanges: plan2.proposedChanges,
        unresolvableLectures: [],
        validationReport: plan2.validationReport,
        createdBy: 'Tester',
      });

      const applied2 = await repo2.applyRescheduleBatch({
        disruptionId: d2.id,
        disruptionMessage: d2.message,
        performedBy: 'Tester',
        expectedScheduleVersion: v1,
        changes: plan2.proposedChanges,
        notices: [],
      });
      assert.equal(applied2.scheduleVersion, 3);

      const t2 = await repo2.getTimetable();
      assert.equal(t2.find((e) => e.className === 'SY-B' && e.subjectName === 'DSA')!.facultyName, 'Deshmukh');
      assert.equal(t2.find((e) => e.subjectName === 'DBMS Lab')!.roomName, 'Lab 1');
      assert.equal(t2.find((e) => e.subjectName === 'DBMS Lab')!.startTime, '12:00');

      // Undo reverses only the latest change (DBMS Lab) and keeps SY-B DSA with Deshmukh
      const undone = await repo2.undoLastBatch('Tester');
      assert.equal(undone.scheduleVersion, 4);
      const tUndo = await repo2.getTimetable();
      assert.equal(tUndo.find((e) => e.subjectName === 'DBMS Lab')!.roomName, 'Lab 2');
      assert.equal(tUndo.find((e) => e.subjectName === 'DBMS Lab')!.startTime, '11:00');
      assert.equal(tUndo.find((e) => e.className === 'SY-B' && e.subjectName === 'DSA')!.facultyName, 'Deshmukh');
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });

  it('TEST 5: "Lab 1 and Lab 2 are both down today." → clear no-solution for DBMS Lab; nothing changes', () => {
    const state = buildInitialSeedState();
    const parsed = parseWithFallback('Lab 1 and Lab 2 are both down today.', state.faculty, state.rooms);
    assert.equal(parsed.requiresClarification, false);
    assert.equal(parsed.resourceType, 'room');
    assert.equal(parsed.resourceName, 'Lab 1');
    assert.equal(parsed.additionalResources?.length, 1);
    assert.equal(parsed.additionalResources?.[0].resourceName, 'Lab 2');

    const lab1 = state.rooms.find((r) => r.displayName === 'Lab 1')!;
    const lab2 = state.rooms.find((r) => r.displayName === 'Lab 2')!;

    const plan = planReschedule({
      currentTimetable: state.timetable,
      faculty: state.faculty,
      rooms: state.rooms,
      classes: state.classes,
      availability: state.availability,
      existingActiveBlocks: [],
      newBlocks: [
        { resourceType: 'room', resourceId: lab1.id, resourceName: 'Lab 1', from: '10:00', until: '13:00', reason: parsed.reason },
        { resourceType: 'room', resourceId: lab2.id, resourceName: 'Lab 2', from: '10:00', until: '13:00', reason: parsed.reason },
      ],
    });

    assert.equal(plan.hasFullSolution, false);
    assert.equal(plan.proposedChanges.length, 0);
    assert.equal(plan.unresolvableLectures.length, 1);
    assert.equal(plan.unresolvableLectures[0].subjectName, 'DBMS Lab');
  });

  it('TEST 6: "Sir is not coming." → clarification question; nothing changes', () => {
    const state = buildInitialSeedState();
    const pExact = parseWithFallback('Sir is not coming.', state.faculty, state.rooms);
    assert.equal(pExact.requiresClarification, true);
    assert.equal(pExact.resourceType, 'faculty');
    assert.ok(pExact.clarificationQuestion);

    const pMissingTime = parseWithFallback('Patil sir is on leave', state.faculty, state.rooms);
    assert.equal(pMissingTime.requiresClarification, true);
    assert.ok(pMissingTime.clarificationQuestion);

    const pMissingLab = parseWithFallback('The lab has some issue today', state.faculty, state.rooms);
    assert.equal(pMissingLab.requiresClarification, true);
    assert.ok(pMissingLab.clarificationQuestion);
  });

  it('TEST 7: Confirming a stale proposal built on an older schedule version is rejected with StaleProposalError', async () => {
    const tmpFile = path.join(os.tmpdir(), `classrescue-test7-${Date.now()}.json`);
    try {
      const repo = new LocalRepository(tmpFile);
      await repo.init();

      const faculty = await repo.getFaculty();
      const rooms = await repo.getRooms();
      const classes = await repo.getClasses();
      const availability = await repo.getAvailability();
      const t0 = await repo.getTimetable();
      const patil = faculty.find((f) => f.name === 'Patil')!;
      const lab2 = rooms.find((r) => r.displayName === 'Lab 2')!;

      // Create TWO proposals both built against schedule version 1
      const planA = planReschedule({
        currentTimetable: t0,
        faculty,
        rooms,
        classes,
        availability,
        existingActiveBlocks: [],
        newBlock: { resourceType: 'faculty', resourceId: patil.id, resourceName: 'Patil', from: '11:00', until: '13:00', reason: 'Faculty leave' },
      });
      const planB = planReschedule({
        currentTimetable: t0,
        faculty,
        rooms,
        classes,
        availability,
        existingActiveBlocks: [],
        newBlock: { resourceType: 'room', resourceId: lab2.id, resourceName: 'Lab 2', from: '10:00', until: '13:00', reason: 'PCs down' },
      });

      const dA = await repo.createDisruption({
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
        affectedCount: 1,
        baseScheduleVersion: 1,
        proposedChanges: planA.proposedChanges,
        unresolvableLectures: [],
        validationReport: planA.validationReport,
        createdBy: 'Tester',
      });

      const dB = await repo.createDisruption({
        message: 'Lab 2 computers are not working today.',
        disruptionDate: t0[0].scheduleDate,
        resourceType: 'room',
        resourceName: 'Lab 2',
        facultyId: null,
        roomId: lab2.id,
        unavailableFrom: '10:00',
        unavailableUntil: '13:00',
        reason: 'PCs down',
        parserSource: 'fallback',
        requiresClarification: false,
        clarificationQuestion: null,
        status: 'proposed',
        affectedCount: 1,
        baseScheduleVersion: 1,
        proposedChanges: planB.proposedChanges,
        unresolvableLectures: [],
        validationReport: planB.validationReport,
        createdBy: 'Tester',
      });

      // Apply proposal A → schedule moves to version 2
      const appliedA = await repo.applyRescheduleBatch({
        disruptionId: dA.id,
        disruptionMessage: dA.message,
        performedBy: 'Tester',
        expectedScheduleVersion: 1,
        changes: planA.proposedChanges,
        notices: [],
      });
      assert.equal(appliedA.scheduleVersion, 2);

      // Now try to confirm stale proposal B (built on version 1) → MUST reject with StaleProposalError
      await assert.rejects(
        () =>
          repo.applyRescheduleBatch({
            disruptionId: dB.id,
            disruptionMessage: dB.message,
            performedBy: 'Tester',
            expectedScheduleVersion: 1,
            changes: planB.proposedChanges,
            notices: [],
          }),
        (err: unknown) => {
          assert.ok(err instanceof StaleProposalError);
          assert.equal(err.code, 'STALE_PROPOSAL');
          assert.equal(err.expectedVersion, 1);
          assert.equal(err.currentVersion, 2);
          return true;
        }
      );

      // Verify timetable still matches proposal A only (DBMS Lab untouched)
      const after = await repo.getTimetable();
      assert.equal(after.find((e) => e.subjectName === 'DBMS Lab')!.roomName, 'Lab 2');
      assert.equal(after.find((e) => e.className === 'SY-B' && e.subjectName === 'DSA')!.facultyName, 'Deshmukh');
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });

  it('Enforces qualifications ONLY when qualification data is explicitly added', () => {
    const state = buildInitialSeedState();
    // Explicitly mark ONLY Joshi as qualified for DSA
    state.faculty.find((f) => f.name === 'Joshi')!.qualifiedSubjects = ['DSA'];
    state.faculty.find((f) => f.name === 'Deshmukh')!.qualifiedSubjects = ['Maths'];

    const patil = state.faculty.find((f) => f.name === 'Patil')!;
    const plan = planReschedule({
      currentTimetable: state.timetable,
      faculty: state.faculty,
      rooms: state.rooms,
      classes: state.classes,
      availability: state.availability,
      existingActiveBlocks: [],
      newBlock: { resourceType: 'faculty', resourceId: patil.id, resourceName: 'Patil', from: '11:00', until: '13:00', reason: 'Faculty leave' },
    });

    assert.equal(plan.hasFullSolution, true);
    assert.equal(plan.proposedChanges[0].updated.facultyName, 'Joshi');
    assert.equal(plan.proposedChanges[0].subjectExpertiseVerified, true);
  });

  it('Validator catches faculty, class, room clashes and lab-in-classroom mismatch', () => {
    const state = buildInitialSeedState();
    const broken = structuredClone(state.timetable);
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
