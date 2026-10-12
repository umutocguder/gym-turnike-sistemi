/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { memberStore } from './models/memberStore.js';

/**
 * Access Decision Enums
 */
export const ACCESS_DECISION = {
  GRANTED: 'GRANTED',
  DENIED_UNPAID: 'DENIED_UNPAID',
  DENIED_EXPIRED: 'DENIED_EXPIRED',
  DENIED_NO_CREDITS: 'DENIED_NO_CREDITS',
  DENIED_UNKNOWN_MEMBER: 'DENIED_UNKNOWN_MEMBER',
  DENIED_RATE_LIMITED: 'DENIED_RATE_LIMITED'
};

/**
 * Validates member subscription, credits, and payment status.
 * @param {object} member
 * @param {number} [now]
 * @returns {{ decision: string, message: string, shouldTriggerRelay: boolean, deductedCredit: boolean }}
 */
export function evaluateAccessRequest(member, now = Date.now()) {
  if (!member) {
    return {
      decision: ACCESS_DECISION.DENIED_UNKNOWN_MEMBER,
      message: 'Unregistered guest — Directed to reception approval.',
      shouldTriggerRelay: false,
      deductedCredit: false
    };
  }

  // 1. Check payment and balance status
  if (member.hasUnpaidDebt || member.paymentStatus === 'OVERDUE') {
    return {
      decision: ACCESS_DECISION.DENIED_UNPAID,
      message: 'Payment overdue — Please contact reception.',
      shouldTriggerRelay: false,
      deductedCredit: false
    };
  }

  // 2. Check membership expiration date
  if (member.expiresAt && now > member.expiresAt) {
    return {
      decision: ACCESS_DECISION.DENIED_EXPIRED,
      message: 'Membership expired — Package renewal required.',
      shouldTriggerRelay: false,
      deductedCredit: false
    };
  }

  // 3. Check remaining lesson/session credits for credit-based packages
  if (member.packageType === 'CREDIT_BASED' && member.remainingCredits <= 0) {
    return {
      decision: ACCESS_DECISION.DENIED_NO_CREDITS,
      message: 'No remaining credits — Please top up at reception.',
      shouldTriggerRelay: false,
      deductedCredit: false
    };
  }

  // 4. Authorized active member
  return {
    decision: ACCESS_DECISION.GRANTED,
    message: `Welcome, ${member.fullName}! Enjoy your workout.`,
    shouldTriggerRelay: true,
    deductedCredit: member.packageType === 'CREDIT_BASED'
  };
}

/**
 * Simulates turnstile relay dry-contact pulse (500ms).
 * @param {string} turnstileId
 * @param {number} [durationMs]
 * @returns {Promise<{ success: boolean, turnstileId: string, durationMs: number, timestamp: number }>}
 */
export async function triggerTurnstileRelay(turnstileId = 'turnike-1', durationMs = 500) {
  const timestamp = Date.now();
  // Dry-contact (NO/COM) 500ms pulse simulation
  return {
    success: true,
    turnstileId,
    durationMs,
    timestamp
  };
}

/**
 * Comprehensive entry handler: evaluates, deducts credit, triggers relay, and logs.
 * @param {{ memberId: string, gateId?: string, method?: string }} params
 * @returns {Promise<{ success: boolean, decision: string, message: string, remainingCredits: number, relay: object|null, attendanceLog: object|null }>}
 */
export async function processTurnstileEntry({ memberId, gateId = 'turnike-1', method = 'QR_SCAN' }) {
  const member = memberStore.getMemberById(memberId);
  const evaluation = evaluateAccessRequest(member);

  if (evaluation.decision !== ACCESS_DECISION.GRANTED) {
    return {
      success: false,
      decision: evaluation.decision,
      message: evaluation.message,
      member: member || null,
      remainingCredits: member ? member.remainingCredits : 0,
      relay: null,
      attendanceLog: null
    };
  }

  // Deduct credit & record attendance in store
  const recordResult = memberStore.recordAttendance({ memberId, gateId, method });
  const relayResult = await triggerTurnstileRelay(gateId, 500);

  return {
    success: true,
    decision: ACCESS_DECISION.GRANTED,
    message: recordResult.message,
    member: recordResult.member,
    remainingCredits: recordResult.remainingCredits,
    relay: relayResult,
    attendanceLog: recordResult.attendanceLog
  };
}
