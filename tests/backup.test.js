/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSnapshotBackup, verifyBackupIntegrity } from '../src/backupService.js';

describe('Fit Queen Club Backup & Integrity Tests (Rule 17)', () => {
  it('should create a valid snapshot backup with SHA-256 hash', () => {
    const backup = createSnapshotBackup();
    assert.ok(backup.backupFile.startsWith('gym_backup_'));
    assert.strictEqual(backup.sha256.length, 64); // SHA-256 hex length
    assert.ok(backup.memberCount > 0);
  });

  it('should verify integrity of the generated backup', () => {
    const backup = createSnapshotBackup();
    const isValid = verifyBackupIntegrity(backup.backupFile);
    assert.strictEqual(isValid, true);
  });
});
