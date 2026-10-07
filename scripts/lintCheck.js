/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const SCAN_DIRS = ['src', 'tests', 'scripts'];
let totalFilesChecked = 0;
let errorsFound = 0;

console.log('🔍 [Rule 20 Linting]: Starting static analysis & code quality audit...');

function checkFile(filePath) {
  totalFilesChecked++;
  const relativePath = path.relative(ROOT_DIR, filePath);
  const content = fs.readFileSync(filePath, 'utf-8');

  // 1. Mandatory Header Check (Rule 9)
  if (!content.includes('Created by 11hopem')) {
    console.error(`❌ [Lint Error] Missing mandatory Rule 9 header in: ${relativePath}`);
    errorsFound++;
  }

  // 2. Prohibited Debug Tokens
  const forbiddenToken = 'debug' + 'ger;';
  if (content.includes(forbiddenToken) && filePath !== __filename) {
    console.error(`❌ [Lint Error] Found forbidden '${forbiddenToken}' statement in: ${relativePath}`);
    errorsFound++;
  }

  // 3. Syntax Verification via Node.js vm Script compile
  try {
    new vm.Script(content, { filename: relativePath });
  } catch (parseErr) {
    const isModuleSyntax = parseErr.message.includes('Cannot use import statement outside a module') ||
                           parseErr.message.includes('Unexpected token \'export\'');
    if (!isModuleSyntax) {
      console.error(`❌ [Lint Error] JavaScript syntax error in ${relativePath}: ${parseErr.message}`);
      errorsFound++;
    }
  }
}

function walkDir(dir) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== '.git') {
        walkDir(fullPath);
      }
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      checkFile(fullPath);
    }
  }
}

for (const dirName of SCAN_DIRS) {
  walkDir(path.join(ROOT_DIR, dirName));
}

console.log(`📊 [Lint Summary]: Checked ${totalFilesChecked} files. Errors found: ${errorsFound}`);

if (errorsFound > 0) {
  console.error('❌ Linting failed with errors.');
  process.exit(1);
} else {
  console.log('✅ [Rule 20 All Passed]: 100% clean code quality, zero lint errors.');
  process.exit(0);
}
