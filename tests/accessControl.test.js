/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateAccessRequest,
  triggerTurnstileRelay,
  ACCESS_DECISION
} from '../src/accessControlEngine.js';

describe('FitPass Smart Access Control Engine Tests', () => {
  it('should grant access and trigger relay for active paid members', () => {
    const member = {
      id: 'MEM-001',
      fullName: 'Deniz Kaya',
      hasUnpaidDebt: false,
      paymentStatus: 'PAID',
      expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000 // 30 days later
    };

    const result = evaluateAccessRequest(member);
    assert.strictEqual(result.decision, ACCESS_DECISION.GRANTED);
    assert.strictEqual(result.shouldTriggerRelay, true);
    assert.ok(result.message.includes('Deniz Kaya'));
  });

  it('should deny access and keep relay locked if member has unpaid debt', () => {
    const member = {
      id: 'MEM-002',
      fullName: 'Caner Demir',
      hasUnpaidDebt: true,
      paymentStatus: 'OVERDUE',
      expiresAt: Date.now() + 10 * 24 * 60 * 60 * 1000
    };

    const result = evaluateAccessRequest(member);
    assert.strictEqual(result.decision, ACCESS_DECISION.DENIED_UNPAID);
    assert.strictEqual(result.shouldTriggerRelay, false);
    assert.ok(result.message.includes('Ödeme gecikmesi'));
  });

  it('should deny access if membership has expired', () => {
    const member = {
      id: 'MEM-003',
      fullName: 'Burak Şahin',
      hasUnpaidDebt: false,
      paymentStatus: 'PAID',
      expiresAt: Date.now() - 24 * 60 * 60 * 1000 // Yesterday
    };

    const result = evaluateAccessRequest(member);
    assert.strictEqual(result.decision, ACCESS_DECISION.DENIED_EXPIRED);
    assert.strictEqual(result.shouldTriggerRelay, false);
    assert.ok(result.message.includes('Üyelik süresi dolmuş'));
  });

  it('should route unknown / unregistered visitors to reception and keep relay locked', () => {
    const result = evaluateAccessRequest(null);
    assert.strictEqual(result.decision, ACCESS_DECISION.DENIED_UNKNOWN_MEMBER);
    assert.strictEqual(result.shouldTriggerRelay, false);
    assert.ok(result.message.includes('Kayıtsız misafir'));
  });

  it('should simulate turnstile relay pulse with 500ms duration', async () => {
    const pulse = await triggerTurnstileRelay('gate-north', 500);
    assert.strictEqual(pulse.success, true);
    assert.strictEqual(pulse.turnstileId, 'gate-north');
    assert.strictEqual(pulse.durationMs, 500);
    assert.ok(pulse.timestamp > 0);
  });
});
