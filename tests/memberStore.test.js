/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { memberStore } from '../src/models/memberStore.js';
import {
  evaluateAccessRequest,
  processTurnstileEntry,
  ACCESS_DECISION
} from '../src/accessControlEngine.js';

describe('Fit Queen Club Member & Turnstile Credit Deduct Engine Tests', () => {
  beforeEach(() => {
    memberStore.resetToDefault();
  });

  it('should find member by phone number or QR token', () => {
    const memberByPhone = memberStore.getMemberByPhone('0532 111 22 33');
    assert.ok(memberByPhone);
    assert.strictEqual(memberByPhone.fullName, 'Ayşe Yılmaz');

    const memberByQr = memberStore.getMemberByQr('FQC-MEMBER-AyseYilmaz-101');
    assert.ok(memberByQr);
    assert.strictEqual(memberByQr.id, 'fqc-101');
  });

  it('should deduct 1 credit upon valid turnstile pass and create attendance log', async () => {
    const member = memberStore.getMemberById('fqc-101');
    const initialCredits = member.remainingCredits;

    const entryResult = await processTurnstileEntry({
      memberId: 'fqc-101',
      gateId: 'turnike-1',
      method: 'QR_SCAN'
    });

    assert.strictEqual(entryResult.success, true);
    assert.strictEqual(entryResult.decision, ACCESS_DECISION.GRANTED);
    assert.strictEqual(entryResult.remainingCredits, initialCredits - 1);
    assert.ok(entryResult.attendanceLog);
    assert.strictEqual(entryResult.attendanceLog.deductedCredits, 1);
    assert.strictEqual(entryResult.attendanceLog.remainingCredits, initialCredits - 1);

    // Verify history reflects new entry
    const history = memberStore.getAttendanceHistory('fqc-101');
    assert.ok(history.length > 0);
    assert.strictEqual(history[0].id, entryResult.attendanceLog.id);
  });

  it('should deny turnstile pass when member has zero credits left', async () => {
    const depletedMember = memberStore.getMemberById('fqc-104'); // Merve Demir, remainingCredits = 0
    assert.strictEqual(depletedMember.remainingCredits, 0);

    const evalResult = evaluateAccessRequest(depletedMember);
    assert.strictEqual(evalResult.decision, ACCESS_DECISION.DENIED_NO_CREDITS);
    assert.strictEqual(evalResult.shouldTriggerRelay, false);

    const entryResult = await processTurnstileEntry({
      memberId: 'fqc-104',
      gateId: 'turnike-1',
      method: 'QR_SCAN'
    });

    assert.strictEqual(entryResult.success, false);
    assert.strictEqual(entryResult.decision, ACCESS_DECISION.DENIED_NO_CREDITS);
    assert.strictEqual(entryResult.relay, null);
  });

  it('should allow admin (Irfan Gorgenc) to add extra credits to member', () => {
    const member = memberStore.getMemberById('fqc-104');
    assert.strictEqual(member.remainingCredits, 0);

    const topup = memberStore.addCredits('fqc-104', 5, '5 Seans Telafi Dersi', 'İrfan Görgenç');
    assert.strictEqual(topup.addedCredits, 5);
    assert.strictEqual(topup.remainingCredits, 5);
    assert.strictEqual(topup.member.status, 'ACTIVE');

    const updated = memberStore.getMemberById('fqc-104');
    assert.strictEqual(updated.remainingCredits, 5);
  });

  it('should allow unlimited VIP pass without reducing credit below zero', async () => {
    const unlimitedMember = memberStore.getMemberById('fqc-105'); // Elif Arı
    const initialCredits = unlimitedMember.remainingCredits;

    const entryResult = await processTurnstileEntry({
      memberId: 'fqc-105',
      gateId: 'turnike-1',
      method: 'QR_SCAN'
    });

    assert.strictEqual(entryResult.success, true);
    assert.strictEqual(entryResult.remainingCredits, initialCredits);
  });
});
