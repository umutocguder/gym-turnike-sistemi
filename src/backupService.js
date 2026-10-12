/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { memberStore } from './models/memberStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const BACKUP_DIR = path.join(ROOT_DIR, 'data', 'backups');
const CHECKSUM_FILE = path.join(BACKUP_DIR, 'gym_checksums.json');

export function createSnapshotBackup() {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFileName = `gym_backup_${timestamp}.json`;
  const backupPath = path.join(BACKUP_DIR, backupFileName);

  const snapshotData = {
    version: '1.1.0',
    timestamp: Date.now(),
    club: 'Fit Queen Club (Ereğli / Konya)',
    members: memberStore.getAllMembers(),
    attendanceLogs: memberStore.getRecentLogs(1000)
  };

  const payload = JSON.stringify(snapshotData, null, 2);
  fs.writeFileSync(backupPath, payload, 'utf-8');

  // Compute SHA-256
  const sha256 = crypto.createHash('sha256').update(payload).digest('hex');

  // Update Checksums register
  let checksums = {};
  if (fs.existsSync(CHECKSUM_FILE)) {
    try {
      checksums = JSON.parse(fs.readFileSync(CHECKSUM_FILE, 'utf-8'));
    } catch {
      checksums = {};
    }
  }

  checksums[backupFileName] = {
    sha256,
    sizeBytes: Buffer.byteLength(payload),
    createdAt: new Date().toISOString()
  };

  fs.writeFileSync(CHECKSUM_FILE, JSON.stringify(checksums, null, 2), 'utf-8');

  return {
    backupFile: backupFileName,
    sha256,
    memberCount: snapshotData.members.length,
    attendanceCount: snapshotData.attendanceLogs.length
  };
}

export function verifyBackupIntegrity(backupFileName) {
  const backupPath = path.join(BACKUP_DIR, backupFileName);
  if (!fs.existsSync(backupPath) || !fs.existsSync(CHECKSUM_FILE)) {
    return false;
  }

  const content = fs.readFileSync(backupPath, 'utf-8');
  const currentHash = crypto.createHash('sha256').update(content).digest('hex');

  const checksums = JSON.parse(fs.readFileSync(CHECKSUM_FILE, 'utf-8'));
  const recorded = checksums[backupFileName];

  return recorded && recorded.sha256 === currentHash;
}
