/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from 'node:crypto';

// In-Memory Security State
const activeCaptchas = new Map();
const rateLimitStore = new Map();
const activeSessions = new Map();
const securityAuditLedger = [];

export const CAPTCHA_TTL_MS = 3 * 60 * 1000; // 3 minutes
export const MAX_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 60 * 1000; // 60 seconds
export const SESSION_TTL_MS = 60 * 60 * 1000; // 60 minutes
const SERVER_SECRET = process.env.SESSION_SECRET || 'fqc-fitqueen-super-secret-salt-2026-hopem';

/**
 * 1. Cryptographically Salted Password Hashing & Constant-time verification
 */
export function hashPassword(password, salt = null) {
  const effectiveSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, effectiveSalt, 10000, 32, 'sha256').toString('hex');
  return { hash, salt: effectiveSalt };
}

export function verifyPassword(password, storedHash, salt) {
  if (!password || !storedHash || !salt) return false;
  try {
    const computedHash = crypto.pbkdf2Sync(password, salt, 10000, 32, 'sha256').toString('hex');
    const a = Buffer.from(computedHash, 'hex');
    const b = Buffer.from(storedHash, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * 2. Visual Distortion CAPTCHA Challenge Generator
 */
export function generateCaptchaChallenge() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let text = '';
  for (let i = 0; i < 5; i++) {
    text += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  const token = `cap_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const expiresAt = Date.now() + CAPTCHA_TTL_MS;

  activeCaptchas.set(token, {
    text: text.toUpperCase(),
    expiresAt
  });

  // Prune expired captchas
  const now = Date.now();
  for (const [key, val] of activeCaptchas.entries()) {
    if (now > val.expiresAt) {
      activeCaptchas.delete(key);
    }
  }

  // Generate SVG with angle slants, lines, and royal rose-gold palette
  const lettersSvg = text.split('').map((char, index) => {
    const x = 18 + index * 26;
    const y = 30 + (Math.random() * 8 - 4);
    const rotate = Math.floor(Math.random() * 28 - 14);
    const colors = ['#ff4d8d', '#f59e0b', '#ffffff', '#ff758c', '#fbbf24'];
    const fill = colors[index % colors.length];
    return `<text x="${x}" y="${y}" font-family="'Courier New', monospace" font-size="24" font-weight="900" fill="${fill}" transform="rotate(${rotate} ${x} ${y})">${char}</text>`;
  }).join('');

  const noiseLines = Array.from({ length: 4 }).map(() => {
    const x1 = Math.floor(Math.random() * 160);
    const y1 = Math.floor(Math.random() * 45);
    const x2 = Math.floor(Math.random() * 160);
    const y2 = Math.floor(Math.random() * 45);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#7928ca" stroke-width="1.5" stroke-dasharray="3,3" opacity="0.6"/>`;
  }).join('');

  const imageSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="45" viewBox="0 0 160 45">
    <rect width="160" height="45" rx="8" fill="#180b22" stroke="#3b1d4a" stroke-width="1"/>
    ${noiseLines}
    ${lettersSvg}
  </svg>`;

  return { token, imageSvg, svg: imageSvg, expiresAt };
}

export function verifyCaptcha(token, userInput) {
  if (!token || !userInput) return false;
  const stored = activeCaptchas.get(token);
  if (!stored) return false;

  activeCaptchas.delete(token); // Single-use consumption
  if (Date.now() > stored.expiresAt) return false;

  return stored.text === userInput.trim().toUpperCase();
}

/**
 * 3. Rate Limiting Protection & Lockout
 */
export function checkRateLimit(identifier) {
  const now = Date.now();
  const key = identifier ? identifier.replace(/\D/g, '') || identifier : 'anonymous';
  const entry = rateLimitStore.get(key) || { count: 0, resetAt: now + LOCKOUT_DURATION_MS };

  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + LOCKOUT_DURATION_MS;
  }

  if (entry.count >= MAX_ATTEMPTS) {
    const retryAfterSec = Math.ceil((entry.resetAt - now) / 1000);
    return {
      allowed: false,
      remainingAttempts: 0,
      retryAfterSec,
      message: `Çok fazla hatalı deneme! Lütfen ${retryAfterSec} saniye bekleyiniz.`
    };
  }

  entry.count++;
  rateLimitStore.set(key, entry);

  return {
    allowed: true,
    remainingAttempts: MAX_ATTEMPTS - entry.count,
    retryAfterSec: 0,
    message: null
  };
}

export function resetRateLimit(identifier) {
  const key = identifier ? identifier.replace(/\D/g, '') || identifier : 'anonymous';
  rateLimitStore.delete(key);
}

/**
 * 4. Token & Session Management (HMAC-SHA256)
 */
export function createSessionToken(userId, role = 'MEMBER') {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = `${userId}:${role}:${expiresAt}`;
  const signature = crypto.createHmac('sha256', SERVER_SECRET).update(payload).digest('hex');
  const token = Buffer.from(`${payload}:${signature}`).toString('base64');

  activeSessions.set(token, {
    userId,
    role,
    expiresAt
  });

  return { token, expiresAt };
}

export function verifySessionToken(token, requiredRole = null) {
  if (!token) return null;
  const stored = activeSessions.get(token);
  if (!stored) {
    // Attempt stateless token signature decode
    try {
      const decoded = Buffer.from(token, 'base64').toString('utf-8');
      const parts = decoded.split(':');
      if (parts.length !== 4) return null;
      const [userId, role, expiresAtStr, sig] = parts;
      const expiresAt = parseInt(expiresAtStr, 10);
      if (Date.now() > expiresAt) return null;

      const payload = `${userId}:${role}:${expiresAtStr}`;
      const expectedSig = crypto.createHmac('sha256', SERVER_SECRET).update(payload).digest('hex');
      if (sig !== expectedSig) return null;

      if (requiredRole && role !== requiredRole && role !== 'ADMIN') {
        return null;
      }
      return { userId, role, expiresAt };
    } catch {
      return null;
    }
  }

  if (Date.now() > stored.expiresAt) {
    activeSessions.delete(token);
    return null;
  }

  if (requiredRole && stored.role !== requiredRole && stored.role !== 'ADMIN') {
    return null;
  }

  return stored;
}

export function revokeSessionToken(token) {
  if (token) {
    activeSessions.delete(token);
  }
}

/**
 * 5. Input Sanitization & Anti-XSS
 */
export function sanitizeInput(input) {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[^\x20-\x7E\xA0-\xFF\u0100-\u017F\u0180-\u024F\u1E00-\u1EFF\n\r\t]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;')
    .replace(/`/g, '&#x60;')
    .replace(/javascript:/gi, '')
    .replace(/vbscript:/gi, '')
    .replace(/data:text\/html/gi, '')
    .trim();
}

/**
 * 6. Anti-Bot Honeypot
 */
export function verifyHoneypot(honeypotValue) {
  return !honeypotValue || honeypotValue.trim() === '';
}

/**
 * 7. Security Event Ledger
 */
export function logSecurityEvent(eventName, severity = 'INFO', details = {}) {
  const entry = {
    id: `SEC_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    event: eventName,
    severity,
    timestamp: new Date().toISOString(),
    details
  };

  securityAuditLedger.unshift(entry);
  if (securityAuditLedger.length > 150) {
    securityAuditLedger.pop();
  }

  return entry;
}

export function getSecurityAuditLedger() {
  return [...securityAuditLedger];
}
