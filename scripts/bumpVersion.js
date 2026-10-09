/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PACKAGE_PATH = path.join(ROOT_DIR, 'package.json');

export function bumpVersion(bumpType = 'patch') {
  if (!fs.existsSync(PACKAGE_PATH)) {
    throw new Error('package.json not found');
  }

  const pkg = JSON.parse(fs.readFileSync(PACKAGE_PATH, 'utf8'));
  const currentVersion = pkg.version || '1.0.0';
  const parts = currentVersion.split('.').map(n => parseInt(n, 10));

  if (bumpType === 'major') {
    parts[0] += 1;
    parts[1] = 0;
    parts[2] = 0;
  } else if (bumpType === 'minor') {
    parts[1] += 1;
    parts[2] = 0;
  } else {
    parts[2] += 1;
  }

  const nextVersion = parts.join('.');
  pkg.version = nextVersion;

  fs.writeFileSync(PACKAGE_PATH, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
  console.log(`[DevOps Version Bump]: ${currentVersion} -> ${nextVersion} (${bumpType})`);

  return { previousVersion: currentVersion, newVersion: nextVersion };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const argType = process.argv[2] || 'patch';
  try {
    const result = bumpVersion(argType);
    console.log(`✅ Version successfully updated to v${result.newVersion}`);
  } catch (err) {
    console.error(`❌ Version bump failed:`, err.message);
    process.exit(1);
  }
}
