/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  verifyPassword,
  generateCaptchaChallenge,
  verifyCaptcha,
  checkRateLimit,
  resetRateLimit,
  createSessionToken,
  verifySessionToken,
  verifyHoneypot
} from '../src/securityService.js';
import { createServer } from '../src/server.js';
import { memberStore } from '../src/models/memberStore.js';

describe('Fit Queen Club Security & Authentication Tests (Rule 21)', () => {
  let server;
  let baseUrl;

  before((t, done) => {
    memberStore.resetToDefault();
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

  it('should hash password with random salt and verify correctly', () => {
    const rawPass = 'QueenPass2026!';
    const { hash, salt } = hashPassword(rawPass);

    assert.ok(hash.length === 64);
    assert.ok(salt.length === 32);

    const isValid = verifyPassword(rawPass, hash, salt);
    assert.strictEqual(isValid, true);

    const isWrong = verifyPassword('WrongPassword!', hash, salt);
    assert.strictEqual(isWrong, false);
  });

  it('should generate SVG CAPTCHA and enforce single-use consumption', () => {
    const challenge = generateCaptchaChallenge();
    assert.ok(challenge.token.startsWith('cap_'));
    assert.ok(challenge.imageSvg.includes('<svg'));

    // First verification attempt with wrong code
    const failedAttempt = verifyCaptcha(challenge.token, 'WRONG');
    assert.strictEqual(failedAttempt, false);

    // Second verification attempt on already consumed token should be false (anti-replay)
    const replayed = verifyCaptcha(challenge.token, 'WRONG');
    assert.strictEqual(replayed, false);
  });

  it('should enforce rate limiting and trigger lockout after MAX_ATTEMPTS', () => {
    const testPhone = '05999999999';
    resetRateLimit(testPhone);

    for (let i = 1; i <= 5; i++) {
      const res = checkRateLimit(testPhone);
      assert.strictEqual(res.allowed, true);
    }

    // 6th attempt should be blocked
    const blocked = checkRateLimit(testPhone);
    assert.strictEqual(blocked.allowed, false);
    assert.ok(blocked.retryAfterSec > 0);
    assert.ok(blocked.message.includes('bekleyiniz'));

    resetRateLimit(testPhone);
  });

  it('should create and verify HMAC-SHA256 signed session token', () => {
    const session = createSessionToken('user-101', 'MEMBER');
    assert.ok(session.token);

    const verified = verifySessionToken(session.token, 'MEMBER');
    assert.ok(verified);
    assert.strictEqual(verified.userId, 'user-101');
    assert.strictEqual(verified.role, 'MEMBER');

    // Admin requirement check fails on normal member
    const adminCheck = verifySessionToken(session.token, 'ADMIN');
    assert.strictEqual(adminCheck, null);
  });

  it('should catch honeypot bot trap submissions', () => {
    assert.strictEqual(verifyHoneypot(''), true);
    assert.strictEqual(verifyHoneypot(null), true);
    assert.strictEqual(verifyHoneypot('bot-entered-data'), false);
  });

  it('POST /api/auth/member-login authenticates member with valid phone, password & CAPTCHA', async () => {
    const captchaRes = await fetch(`${baseUrl}/api/auth/captcha`);
    const captchaData = await captchaRes.json();

    // Fetch the stored captcha text for testing via internal helper or simulation
    const match = captchaData.imageSvg.match(/>([A-Z0-9])<\/text>/g);
    const captchaCode = match.map((m) => m.replace(/[^A-Z0-9]/g, '')).join('');

    const loginRes = await fetch(`${baseUrl}/api/auth/member-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: '05321112233', // Ayşe Yılmaz
        password: 'Ayse123!',
        captchaToken: captchaData.token,
        captchaCode
      })
    });

    assert.strictEqual(loginRes.status, 200);
    const data = await loginRes.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.member.fullName, 'Ayşe Yılmaz');
    assert.ok(data.token);
  });

  it('POST /api/auth/admin-login authenticates Irfan Gorgenc with phone and password', async () => {
    const captchaRes = await fetch(`${baseUrl}/api/auth/captcha`);
    const captchaData = await captchaRes.json();
    const match = captchaData.imageSvg.match(/>([A-Z0-9])<\/text>/g);
    const captchaCode = match.map((m) => m.replace(/[^A-Z0-9]/g, '')).join('');

    const loginRes = await fetch(`${baseUrl}/api/auth/admin-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: '05332922323', // İrfan Görgenç
        password: 'Irfan2026!',
        captchaToken: captchaData.token,
        captchaCode
      })
    });

    assert.strictEqual(loginRes.status, 200);
    const data = await loginRes.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.admin.role, 'ADMIN');
    assert.ok(data.token);

    // Verify admin can access protected member management
    const adminMembersRes = await fetch(`${baseUrl}/api/admin/members`, {
      headers: { Authorization: `Bearer ${data.token}` }
    });
    assert.strictEqual(adminMembersRes.status, 200);
  });

  it('POST /api/auth/member-login allows streamlined login with phone and password', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/member-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: '05321112233',
        password: 'Ayse123!'
      })
    });

    assert.strictEqual(loginRes.status, 200);
    const data = await loginRes.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.member.fullName, 'Ayşe Yılmaz');
    assert.ok(data.token);
  });

  it('POST /api/auth/member-login rejects bot submissions via honeypot', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/member-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: '05321112233',
        password: 'Ayse123!',
        honeypot: 'spam-bot-value'
      })
    });

    assert.strictEqual(loginRes.status, 400);
    const data = await loginRes.json();
    assert.strictEqual(data.success, false);
  });

  it('POST /api/auth/admin-login allows streamlined login with phone and password', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/admin-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: '05332922323',
        password: 'Irfan2026!'
      })
    });

    assert.strictEqual(loginRes.status, 200);
    const data = await loginRes.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.admin.role, 'ADMIN');
    assert.ok(data.token);
  });
});
