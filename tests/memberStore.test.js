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

  it('should allow admin to create a new member and assign initial package credits', () => {
    const newMember = memberStore.addMember({
      fullName: 'Seda Aksoy',
      phone: '05445556677',
      package: '12 Seans Reformer Pilates',
      packageType: 'CREDIT_BASED',
      totalCredits: 12,
      password: 'SedaPassword2026!'
    });

    assert.ok(newMember.id.startsWith('fqc-'));
    assert.strictEqual(newMember.fullName, 'Seda Aksoy');
    assert.strictEqual(newMember.remainingCredits, 12);
    assert.ok(newMember.qrCode.includes('SedaAksoy'));

    // Verify member can login with the initial password
    const login = memberStore.validateMemberCredentials('05445556677', 'SedaPassword2026!');
    assert.strictEqual(login.success, true);
    assert.strictEqual(login.member.id, newMember.id);
  });

  it('should allow admin to create duration-based (TIME_BASED) member with unlimited access during period', async () => {
    const timeMember = memberStore.addMember({
      fullName: 'Büşra Can',
      phone: '05459998877',
      packageType: 'TIME_BASED',
      durationDays: 30,
      password: 'Busra2026!'
    });

    assert.strictEqual(timeMember.packageType, 'TIME_BASED');
    assert.strictEqual(timeMember.package, '1 Aylık (30 Gün) Süreli Paket');
    assert.ok(timeMember.expiresAt > Date.now());

    // Check-in should grant access without decrementing credits
    const entryResult = await processTurnstileEntry({
      memberId: timeMember.id,
      gateId: 'turnike-1',
      method: 'QR_SCAN'
    });

    assert.strictEqual(entryResult.success, true);
    assert.strictEqual(entryResult.decision, ACCESS_DECISION.GRANTED);
    assert.strictEqual(entryResult.remainingCredits, 999);
    assert.strictEqual(entryResult.attendanceLog.deductedCredits, 0);

    // If membership expires, access is denied
    timeMember.expiresAt = Date.now() - 1000;
    const expiredEval = evaluateAccessRequest(timeMember);
    assert.strictEqual(expiredEval.decision, ACCESS_DECISION.DENIED_EXPIRED);
  });

  it('should prevent creating a new member with duplicate phone number', () => {
    assert.throws(
      () => {
        memberStore.addMember({
          fullName: 'Fake Duplicate',
          phone: '05321112233', // Ayşe Yılmaz's phone
          totalCredits: 5
        });
      },
      /zaten mevcut/
    );
  });

  it('should allow admin to reset a member password and verify new password works', () => {
    const reset = memberStore.resetPassword('fqc-101', 'AyseNewPass2026!');
    assert.strictEqual(reset.success, true);

    // Old password should fail
    const oldLogin = memberStore.validateMemberCredentials('05321112233', 'Ayse123!');
    assert.strictEqual(oldLogin.success, false);

    // New password should succeed
    const newLogin = memberStore.validateMemberCredentials('05321112233', 'AyseNewPass2026!');
    assert.strictEqual(newLogin.success, true);
  });

  it('should return Turkish error message when member has zero credits', () => {
    const depletedMember = memberStore.getMemberById('fqc-104');
    const result = evaluateAccessRequest(depletedMember);
    assert.strictEqual(result.decision, ACCESS_DECISION.DENIED_NO_CREDITS);
    assert.ok(result.message.includes('Kalan seans hakkınız tükenmiştir'));
  });

  it('should support future-dated start dates and deny entry before startsAt', async () => {
    const futureMember = memberStore.addMember({
      fullName: 'Hande Doğan',
      phone: '05551239988',
      packageType: 'TIME_BASED',
      durationDays: 30,
      startDate: new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0],
      password: 'Hande2026!'
    });

    assert.strictEqual(futureMember.status, 'SCHEDULED');
    assert.ok(futureMember.startsAt > Date.now());

    // Access before start date should be denied
    const evalBefore = evaluateAccessRequest(futureMember);
    assert.strictEqual(evalBefore.decision, ACCESS_DECISION.DENIED_NOT_STARTED);
    assert.ok(evalBefore.message.includes('Üyeliğiniz henüz başlamamıştır'));

    // Access on/after start date should be granted
    const evalAfter = evaluateAccessRequest(futureMember, futureMember.startsAt + 1000);
    assert.strictEqual(evalAfter.decision, ACCESS_DECISION.GRANTED);
  });

  it('should automatically extend time-based membership onto existing expiry date', () => {
    const timeMember = memberStore.getMemberById('fqc-105'); // Elif Arı
    const oldExpiresAt = timeMember.expiresAt;
    assert.ok(oldExpiresAt > Date.now());

    // Admin adds 30 days
    const result = memberStore.addCredits(timeMember.id, 30, '1 Aylık Uzatma', 'İrfan Görgenç');
    assert.strictEqual(result.isTimeBased, true);
    assert.strictEqual(result.addedDays, 30);
    assert.strictEqual(result.expiresAt, oldExpiresAt + 30 * 86400000);
    assert.strictEqual(timeMember.expiresAt, oldExpiresAt + 30 * 86400000);
    assert.strictEqual(result.logEntry.type, 'ADMIN_SUBSCRIPTION_EXTEND');
  });

  it('should display membership expiry date instead of remaining credits for time-based members', async () => {
    const timeMember = memberStore.getMemberById('fqc-105');
    const entryResult = await processTurnstileEntry({
      memberId: timeMember.id,
      gateId: 'turnike-1',
      method: 'QR_SCAN'
    });

    assert.strictEqual(entryResult.success, true);
    assert.ok(entryResult.message.includes('Üyelik Bitiş Tarihi:'));
    assert.ok(entryResult.attendanceLog.note.includes('Süreli Üyelik Girişi'));
    assert.strictEqual(entryResult.attendanceLog.deductedCredits, 0);
  });
});
