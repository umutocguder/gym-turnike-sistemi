/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { memberStore } from './models/memberStore.js';
import { processTurnstileEntry, triggerTurnstileRelay } from './accessControlEngine.js';
import { socketService } from './socketService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1e6) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
  });
  res.end(JSON.stringify(data));
}

function serveStatic(req, res, filePath) {
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    sendJson(res, 404, { error: 'Not Found' });
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': 'no-cache'
  });
  fs.createReadStream(filePath).pipe(res);
}

export async function handleApiRequest(req, res) {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  // CORS pre-flight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    res.end();
    return;
  }

    try {
      // 1. SSE Real-Time Stream Endpoint
      if (pathname === '/api/reception/events' && req.method === 'GET') {
        socketService.registerClient(req, res);
        return;
      }

      // 2. Member Login Endpoint
      if (pathname === '/api/auth/member-login' && req.method === 'POST') {
        const body = await readBody(req);
        const query = (body.phone || body.code || '').trim();
        let member = memberStore.getMemberByPhone(query);
        if (!member) member = memberStore.getMemberByQr(query);
        if (!member) member = memberStore.getMemberById(query);

        if (!member) {
          sendJson(res, 404, {
            success: false,
            message: 'Bu telefon numarası veya QR kod ile kayıtlı üye bulunamadı.'
          });
          return;
        }

        const history = memberStore.getAttendanceHistory(member.id);
        sendJson(res, 200, {
          success: true,
          member,
          attendanceHistory: history
        });
        return;
      }

      // 3. Member Profile & History
      if (pathname.startsWith('/api/member/') && req.method === 'GET') {
        const memberId = pathname.replace('/api/member/', '').trim();
        const member = memberStore.getMemberById(memberId);
        if (!member) {
          sendJson(res, 404, { success: false, message: 'Üye bulunamadı.' });
          return;
        }
        const history = memberStore.getAttendanceHistory(memberId);
        sendJson(res, 200, { success: true, member, attendanceHistory: history });
        return;
      }

      // 4. Gate QR Scan Endpoint (Auto-deducts credit + logs + emits SSE)
      if (pathname === '/api/gate/scan' && req.method === 'POST') {
        const body = await readBody(req);
        const qrCode = (body.qrCode || '').trim();
        const gateId = body.gateId || 'turnike-1';

        let member = memberStore.getMemberByQr(qrCode);
        if (!member) member = memberStore.getMemberById(qrCode);
        if (!member) member = memberStore.getMemberByPhone(qrCode);

        if (!member) {
          const deniedPayload = {
            success: false,
            decision: 'DENIED_UNKNOWN_MEMBER',
            message: 'Kayıtsız misafir — Lütfen resepsiyona başvurunuz.',
            member: null,
            gateId
          };
          socketService.emitAccessDenied(deniedPayload);
          sendJson(res, 404, deniedPayload);
          return;
        }

        const result = await processTurnstileEntry({
          memberId: member.id,
          gateId,
          method: 'QR_SCAN'
        });

        if (result.success) {
          socketService.emitMemberEntry({
            member: result.member,
            remainingCredits: result.remainingCredits,
            gateId,
            attendanceLog: result.attendanceLog
          });
          sendJson(res, 200, result);
        } else {
          socketService.emitAccessDenied({
            member: result.member,
            reason: result.decision,
            message: result.message,
            gateId
          });
          sendJson(res, 403, result);
        }
        return;
      }

      // 5. Admin Members List
      if (pathname === '/api/admin/members' && req.method === 'GET') {
        const members = memberStore.getAllMembers();
        const recentLogs = memberStore.getRecentLogs(20);
        sendJson(res, 200, {
          success: true,
          members,
          recentLogs,
          activeCount: members.filter((m) => m.status === 'ACTIVE').length
        });
        return;
      }

      // 6. Admin Add Credits
      if (pathname === '/api/admin/add-credits' && req.method === 'POST') {
        const body = await readBody(req);
        const { memberId, count, note, adminName } = body;
        if (!memberId || !count) {
          sendJson(res, 400, { success: false, message: 'Üye ID ve eklenecek hak miktarı zorunludur.' });
          return;
        }

        try {
          const updateResult = memberStore.addCredits(
            memberId,
            count,
            note || 'Yönetici Ekstra Hak Tanımladı',
            adminName || 'İrfan Görgenç'
          );
          socketService.emitCreditUpdated({
            member: updateResult.member,
            addedCredits: updateResult.addedCredits,
            remainingCredits: updateResult.remainingCredits,
            logEntry: updateResult.logEntry
          });
          sendJson(res, 200, {
            success: true,
            member: updateResult.member,
            remainingCredits: updateResult.remainingCredits,
            message: `Sayın ${updateResult.member.fullName} için ${updateResult.addedCredits} ekstra hak başarıyla tanımlandı.`
          });
        } catch (err) {
          sendJson(res, 400, { success: false, message: err.message });
        }
        return;
      }

      // 7. Admin Trigger Relay (Manual Turnstile Open)
      if (pathname === '/api/admin/trigger-relay' && req.method === 'POST') {
        const body = await readBody(req);
        const gateId = body.gateId || 'turnike-1';
        const durationMs = body.durationMs || 500;
        const adminName = body.adminName || 'İrfan Görgenç';

        const relayRes = await triggerTurnstileRelay(gateId, durationMs);
        socketService.emitManualGateOpen({ gateId, durationMs, adminName });

        sendJson(res, 200, {
          success: true,
          message: `${gateId} turnikesi ${durationMs}ms süreyle başarıyla açıldı.`,
          relay: relayRes
        });
        return;
      }

      // 8. Visitor Lead Capture
      if (pathname === '/api/visitor/lead' && req.method === 'POST') {
        const body = await readBody(req);
        if (!body.fullName || !body.phone) {
          sendJson(res, 400, { success: false, message: 'Ad-Soyad ve Telefon zorunludur.' });
          return;
        }

        socketService.emitVisitorLead(body);
        sendJson(res, 200, {
          success: true,
          message: 'Talebiniz resepsiyon ekranımıza iletildi! Ekibimiz sizi kapıda karşılayacaktır.'
        });
        return;
      }

      // 9. Health & Status
      if (pathname === '/api/health' && req.method === 'GET') {
        sendJson(res, 200, {
          status: 'UP',
          club: 'Fit Queen Club (Ereğli / Konya)',
          owner: 'İrfan Görgenç (0533 292 23 23)',
          onlineReceptionClients: socketService.getClientCount(),
          timestamp: Date.now()
        });
        return;
      }

      // 10. Static File Routing
      let targetFile = path.join(ROOT_DIR, pathname);
      if (pathname === '/' || pathname === '/index.html') {
        targetFile = path.join(ROOT_DIR, 'index.html');
      } else if (pathname.startsWith('/public/')) {
        targetFile = path.join(ROOT_DIR, pathname);
      } else if (pathname.startsWith('/assets/')) {
        targetFile = path.join(ROOT_DIR, pathname);
      } else {
        const publicAttempt = path.join(ROOT_DIR, 'public', pathname);
        if (fs.existsSync(publicAttempt)) {
          targetFile = publicAttempt;
        }
      }

      serveStatic(req, res, targetFile);
    } catch (err) {
      console.error('[Server Error]:', err);
      sendJson(res, 500, { error: 'Internal Server Error', message: err.message });
    }
}

export function createServer() {
  return http.createServer(handleApiRequest);
}

export default handleApiRequest;

const PORT = process.env.PORT || (process.argv.includes('--start') ? 3000 : null);
if (PORT) {
  const srv = createServer();
  srv.listen(PORT, () => {
    console.log(`👑 Fit Queen Club Turnike & Web Platformu Yayında: http://localhost:${PORT}`);
  });
}
