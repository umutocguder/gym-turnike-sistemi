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
});
