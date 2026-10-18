/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { TelemetryLogger, scrubSensitiveData, toFirestoreFields } from '../src/telemetry/logger.js';
import { FIREBASE_ECOSYSTEM_CONFIG } from '../src/telemetry/firebaseConfig.js';

test('FIREBASE_ECOSYSTEM_CONFIG targets umutocgdr@gmail.com and hopem-software-cloud', () => {
  assert.equal(FIREBASE_ECOSYSTEM_CONFIG.account, 'umutocgdr@gmail.com');
  assert.equal(FIREBASE_ECOSYSTEM_CONFIG.projectId, 'hopem-software-cloud');
});

test('scrubSensitiveData redacts sensitive keys, TCKN and credit card numbers', () => {
  const sensitivePayload = {
    username: 'testuser',
    password: 'supersecretpassword123',
    token: 'jwt-token-xyz',
    userTckn: '12345678901',
    payment: {
      creditCard: '4543 1234 5678 9012',
      cvv: '123',
      description: 'Customer with TCKN 23456789012 visited'
    }
  };

  const scrubbed = scrubSensitiveData(sensitivePayload);
  assert.equal(scrubbed.username, 'testuser');
  assert.equal(scrubbed.password, '***REDACTED***');
  assert.equal(scrubbed.token, '***REDACTED***');
  assert.equal(scrubbed.payment.cvv, '***REDACTED***');
  assert.equal(scrubbed.payment.creditCard, '***REDACTED***');
  assert.equal(scrubbed.payment.description.includes('***TCKN_REDACTED***'), true);
});

test('toFirestoreFields correctly maps JavaScript types to Firestore REST types', () => {
  const sample = {
    title: 'Turnstile Pass Event',
    count: 42,
    rate: 98.6,
    active: true,
    nothing: null,
    details: { gate: 'North-1' }
  };

  const fields = toFirestoreFields(sample);
  assert.equal(fields.title.stringValue, 'Turnstile Pass Event');
  assert.equal(fields.count.integerValue, '42');
  assert.equal(fields.rate.doubleValue, 98.6);
  assert.equal(fields.active.booleanValue, true);
  assert.equal(fields.nothing.nullValue, null);
  assert.ok(fields.details.stringValue.includes('North-1'));
});

test('TelemetryLogger handles multi-level logging and buffer rolling', () => {
  const logger = new TelemetryLogger({ appName: 'turnike-test' });

  const infoLog = logger.info('Member entered gate', { memberId: 'mem-101' });
  assert.equal(infoLog.level, 'INFO');
  assert.equal(infoLog.targetCollection, 'app_logs');

  const secLog = logger.security('Unauthorized turnstile breach attempted', { ip: '192.168.1.50' });
  assert.equal(secLog.level, 'SECURITY');
  assert.equal(secLog.targetCollection, 'security_audit_logs');

  const crashLog = logger.crash('Relay pulse failed');
  assert.equal(crashLog.level, 'CRASH');
  assert.equal(crashLog.targetCollection, 'crash_logs');

  const teleLog = logger.telemetry('qr_scanned', { durationMs: 120 });
  assert.equal(teleLog.level, 'TELEMETRY');
  assert.equal(teleLog.targetCollection, 'telemetry_logs');

  const visLog = logger.visitor('dashboard_view', { role: 'reception' });
  assert.equal(visLog.level, 'VISITOR');
  assert.equal(visLog.targetCollection, 'visitor_logs');

  const perfLog = logger.performance('turnstile_auth_latency', 45);
  assert.equal(perfLog.level, 'PERF');

  assert.equal(logger.inMemoryBuffer.length, 6);
  assert.equal(logger.getRecentLogs(3).length, 3);

  logger.clearLogs();
  assert.equal(logger.inMemoryBuffer.length, 0);
});
