/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

/**
 * Access Decision Enums
 */
export const ACCESS_DECISION = {
  GRANTED: 'GRANTED',
  DENIED_UNPAID: 'DENIED_UNPAID',
  DENIED_EXPIRED: 'DENIED_EXPIRED',
  DENIED_UNKNOWN_MEMBER: 'DENIED_UNKNOWN_MEMBER',
  DENIED_RATE_LIMITED: 'DENIED_RATE_LIMITED'
};

/**
 * Validates member subscription and payment status.
 * @param {object} member
 * @param {number} [now]
 * @returns {{ decision: string, message: string, shouldTriggerRelay: boolean }}
 */
export function evaluateAccessRequest(member, now = Date.now()) {
  if (!member) {
    return {
      decision: ACCESS_DECISION.DENIED_UNKNOWN_MEMBER,
      message: 'Unregistered guest — Directed to reception approval.',
      shouldTriggerRelay: false
    };
  }

  // 1. Check payment and balance status
  if (member.hasUnpaidDebt || member.paymentStatus === 'OVERDUE') {
    return {
      decision: ACCESS_DECISION.DENIED_UNPAID,
      message: 'Payment overdue — Please contact reception.',
      shouldTriggerRelay: false
    };
  }

  // 2. Check membership expiration date
  if (member.expiresAt && now > member.expiresAt) {
    return {
      decision: ACCESS_DECISION.DENIED_EXPIRED,
      message: 'Membership expired — Package renewal required.',
      shouldTriggerRelay: false
    };
  }

  // 3. Authorized active member
  return {
    decision: ACCESS_DECISION.GRANTED,
    message: `Welcome, ${member.fullName}! Enjoy your workout.`,
    shouldTriggerRelay: true
  };
}

/**
 * Simulates turnstile relay dry-contact pulse (500ms).
 * @param {string} turnstileId
 * @param {number} [durationMs]
 * @returns {Promise<{ success: boolean, turnstileId: string, durationMs: number, timestamp: number }>}
 */
export async function triggerTurnstileRelay(turnstileId = 'gate-1', durationMs = 500) {
  const timestamp = Date.now();
  // Dry-contact (NO/COM) 500ms pulse simulation
  return {
    success: true,
    turnstileId,
    durationMs,
    timestamp
  };
}
