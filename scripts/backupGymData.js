/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { createSnapshotBackup } from '../src/backupService.js';

console.log('📦 [Backup Engine]: Starting automated snapshot backup for Fit Queen Club...');
try {
  const result = createSnapshotBackup();
  console.log(`✅ [Backup Success]: Created snapshot -> ${result.backupFile}`);
  console.log(`🔒 [SHA-256]: ${result.sha256}`);
  console.log(`📊 [Stats]: Members: ${result.memberCount}, Attendance Logs: ${result.attendanceCount}`);
  process.exit(0);
} catch (err) {
  console.error(`❌ [Backup Failed]: ${err.message}`);
  process.exit(1);
}
