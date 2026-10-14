/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../src/server.js';
import { memberStore } from '../src/models/memberStore.js';
import { createSessionToken, generateCaptchaChallenge } from '../src/securityService.js';

describe('Fit Queen Club Server & REST API Tests', () => {
  let server;
  let baseUrl;
  let adminToken;

  before((t, done) => {
    memberStore.resetToDefault();
    const session = createSessionToken('admin-irfan', 'ADMIN');
    adminToken = session.token;

    server = createServer();
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      done();
    });
  });

  after((t, done) => {
    server.close(done);
  });

  it('GET /api/health returns club metadata and online status', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.status, 'UP');
    assert.ok(data.club.includes('Fit Queen Club'));
  });

  it('POST /api/auth/member-login with valid password & CAPTCHA logs in member', async () => {
    const captcha = generateCaptchaChallenge();
    const match = captcha.imageSvg.match(/>([A-Z0-9])<\/text>/g);
    const captchaCode = match.map((m) => m.replace(/[^A-Z0-9]/g, '')).join('');

    const res = await fetch(`${baseUrl}/api/auth/member-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: '05321112233',
        password: 'Ayse123!',
        captchaToken: captcha.token,
        captchaCode
      })
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.member.fullName, 'Ayşe Yılmaz');
    assert.ok(Array.isArray(data.attendanceHistory));
    assert.ok(data.token);
  });

  it('POST /api/gate/scan deducts credit and triggers relay', async () => {
    const member = memberStore.getMemberById('fqc-102');
    const prevCredits = member.remainingCredits;

    const res = await fetch(`${baseUrl}/api/gate/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ qrCode: member.qrCode, gateId: 'turnike-1' })
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.remainingCredits, prevCredits - 1);
    assert.strictEqual(data.relay.success, true);
  });

  it('POST /api/admin/add-credits increases member credit count with admin token', async () => {
    const member = memberStore.getMemberById('fqc-103');
    const prevCredits = member.remainingCredits;

    const res = await fetch(`${baseUrl}/api/admin/add-credits`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        memberId: 'fqc-103',
        count: 3,
        note: 'Kampanya Bonusu'
      })
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.remainingCredits, prevCredits + 3);
  });

  it('POST /api/admin/trigger-relay simulates 500ms dry contact pulse with admin token', async () => {
    const res = await fetch(`${baseUrl}/api/admin/trigger-relay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ gateId: 'turnike-1', durationMs: 500 })
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.relay.durationMs, 500);
  });

  it('POST /api/member/scan-club-qr deducts 1 credit and creates attendance log', async () => {
    const member = memberStore.getMemberById('fqc-101');
    const initialCredits = member.remainingCredits;
    const session = createSessionToken('fqc-101', 'MEMBER');

    const res = await fetch(`${baseUrl}/api/member/scan-club-qr`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`
      },
      body: JSON.stringify({ gateId: 'kulup-masa-qr' })
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.remainingCredits, initialCredits - 1);
    assert.ok(data.attendanceLog);
    assert.strictEqual(data.attendanceLog.gateId, 'kulup-masa-qr');
  });

  it('POST /api/gate/scan allows reception to check-in member by phone number', async () => {
    const member = memberStore.getMemberById('fqc-102');
    const initialCredits = member.remainingCredits;

    const res = await fetch(`${baseUrl}/api/gate/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ qrCode: '0533 444 55 66', gateId: 'resepsiyon-masasi' })
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.member.id, 'fqc-102');
    assert.strictEqual(data.remainingCredits, initialCredits - 1);
  });

  it('POST /api/admin/create-member allows admin to register new member with package', async () => {
    const res = await fetch(`${baseUrl}/api/admin/create-member`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        fullName: 'Deniz Yener',
        phone: '05312345678',
        package: '8 Seans Mat Pilates',
        totalCredits: 8,
        password: 'DenizPass2026!'
      })
    });

    assert.strictEqual(res.status, 201);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.member.fullName, 'Deniz Yener');
    assert.strictEqual(data.member.remainingCredits, 8);
  });

  it('POST /api/admin/create-member creates time-based (duration) subscription member', async () => {
    const res = await fetch(`${baseUrl}/api/admin/create-member`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        fullName: 'Selin Yıldız',
        phone: '05398765432',
        packageType: 'TIME_BASED',
        durationDays: 30,
        password: 'SelinPass2026!'
      })
    });

    assert.strictEqual(res.status, 201);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.member.packageType, 'TIME_BASED');
    assert.strictEqual(data.member.package, '1 Aylık (30 Gün) Süreli Paket');
    assert.strictEqual(data.member.remainingCredits, 999);
  });

  it('POST /api/admin/reset-password allows admin to reset member password', async () => {
    const res = await fetch(`${baseUrl}/api/admin/reset-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        memberId: 'fqc-101',
        newPassword: 'BrandNewPassword2026!'
      })
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.ok(data.message.includes('BrandNewPassword2026!'));
  });

  it('GET /11hopem redirects to https://11hopem.com with 302', async () => {
    const res = await fetch(`${baseUrl}/11hopem`, { redirect: 'manual' });
    assert.strictEqual(res.status, 302);
    assert.strictEqual(res.headers.get('location'), 'https://11hopem.com');
  });
});
