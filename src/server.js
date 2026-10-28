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
import {
  generateCaptchaChallenge,
  verifyCaptcha,
  checkRateLimit,
  resetRateLimit,
  createSessionToken,
  verifySessionToken,
  revokeSessionToken,
  verifyHoneypot,
  logSecurityEvent,
  getSecurityAuditLedger,
  sanitizeInput
} from './securityService.js';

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

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export async function handleApiRequest(req, res) {
  let rawPath = req.headers['x-matched-path'] || req.headers['x-forwarded-uri'] || req.headers['x-original-url'] || req.url;
  if (!rawPath.includes('?') && req.url && req.url.includes('?')) {
    rawPath += req.url.slice(req.url.indexOf('?'));
  }
  const parsedUrl = new URL(rawPath, `http://${req.headers.host || 'localhost'}`);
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
    // 0. 11Hopem Brand Redirection
    if (pathname.toLowerCase() === '/11hopem' || pathname.toLowerCase() === '/11hopem.com') {
      res.writeHead(302, { Location: 'https://11hopem.com' });
      res.end();
      return;
    }

    // 1. CAPTCHA Challenge Endpoint
    if (pathname === '/api/auth/captcha' && req.method === 'GET') {
      const challenge = generateCaptchaChallenge();
      sendJson(res, 200, challenge);
      return;
    }

    // 2. Member Login Endpoint (Password + CAPTCHA + Rate Limit)
    if (pathname === '/api/auth/member-login' && req.method === 'POST') {
      const body = await readBody(req);
      const phone = sanitizeInput(body.phone || '');
      const password = body.password || '';
      const captchaToken = body.captchaToken || '';
      const captchaCode = (body.captchaCode || '').trim();
      const honeypot = body.honeypot || '';

      // 1. Anti-bot honeypot check
      if (!verifyHoneypot(honeypot)) {
        logSecurityEvent('BOT_HONEYPOT_TRIGGERED', 'WARN', { phone, ip: req.socket.remoteAddress });
        sendJson(res, 400, { success: false, message: 'İstek güvenlik denetiminden geçemedi.' });
        return;
      }

      // 2. Rate limiting check
      const rateLimit = checkRateLimit(phone || req.socket.remoteAddress);
      if (!rateLimit.allowed) {
        logSecurityEvent('RATE_LIMIT_EXCEEDED', 'WARN', { phone });
        sendJson(res, 429, {
          success: false,
          message: rateLimit.message,
          retryAfterSec: rateLimit.retryAfterSec
        });
        return;
      }

      // 3. CAPTCHA verification (enforced when captcha challenge is submitted)
      if (captchaToken || captchaCode) {
        const isCaptchaValid = verifyCaptcha(captchaToken, captchaCode);
        if (!isCaptchaValid) {
          logSecurityEvent('CAPTCHA_VERIFICATION_FAILED', 'INFO', { phone });
          sendJson(res, 400, {
            success: false,
            message: 'Güvenlik kodu (CAPTCHA) hatalı veya süresi doldu.',
            remainingAttempts: rateLimit.remainingAttempts
          });
          return;
        }
      }

      // 4. Validate credentials
      const authResult = memberStore.validateMemberCredentials(phone, password);
      if (!authResult.success) {
        logSecurityEvent('MEMBER_LOGIN_FAILED', 'WARN', { phone });
        sendJson(res, 401, {
          success: false,
          message: authResult.message,
          remainingAttempts: rateLimit.remainingAttempts
        });
        return;
      }

      // Reset rate limit on success
      resetRateLimit(phone);
      const session = createSessionToken(authResult.member.id, 'MEMBER');
      logSecurityEvent('MEMBER_LOGIN_SUCCESS', 'INFO', { memberId: authResult.member.id });

      const history = memberStore.getAttendanceHistory(authResult.member.id);
      sendJson(res, 200, {
        success: true,
        member: authResult.member,
        attendanceHistory: history,
        token: session.token,
        expiresAt: session.expiresAt
      });
      return;
    }

    // 3. Admin Login Endpoint (İrfan Görgenç: Phone + Password + CAPTCHA)
    if (pathname === '/api/auth/admin-login' && req.method === 'POST') {
      const body = await readBody(req);
      const phone = sanitizeInput(body.phone || '');
      const password = body.password || '';
      const captchaToken = body.captchaToken || '';
      const captchaCode = (body.captchaCode || '').trim();
      const honeypot = body.honeypot || '';

      // 1. Anti-bot honeypot
      if (!verifyHoneypot(honeypot)) {
        sendJson(res, 400, { success: false, message: 'İstek güvenlik kuralını ihlal etti.' });
        return;
      }

      // 2. Rate limiting check
      const rateLimit = checkRateLimit(`admin_${phone}`);
      if (!rateLimit.allowed) {
        logSecurityEvent('ADMIN_RATE_LIMIT_EXCEEDED', 'CRITICAL', { phone });
        sendJson(res, 429, {
          success: false,
          message: rateLimit.message,
          retryAfterSec: rateLimit.retryAfterSec
        });
        return;
      }

      // 3. CAPTCHA verification (enforced when captcha challenge is submitted)
      if (captchaToken || captchaCode) {
        const isCaptchaValid = verifyCaptcha(captchaToken, captchaCode);
        if (!isCaptchaValid) {
          sendJson(res, 400, {
            success: false,
            message: 'Güvenlik kodu (CAPTCHA) hatalı veya süresi doldu.'
          });
          return;
        }
      }

      // 4. Validate admin credentials
      const adminResult = memberStore.validateAdminCredentials(phone, password);
      if (!adminResult.success) {
        logSecurityEvent('ADMIN_LOGIN_FAILED', 'WARN', { phone });
        sendJson(res, 401, {
          success: false,
          message: adminResult.message,
          remainingAttempts: rateLimit.remainingAttempts
        });
        return;
      }

      resetRateLimit(`admin_${phone}`);
      const session = createSessionToken('admin-irfan', 'ADMIN');
      logSecurityEvent('ADMIN_LOGIN_SUCCESS', 'INFO', { phone });

      sendJson(res, 200, {
        success: true,
        admin: {
          fullName: adminResult.admin.fullName,
          phone: adminResult.admin.phone,
          role: 'ADMIN'
        },
        token: session.token,
        expiresAt: session.expiresAt
      });
      return;
    }

    // 4. Logout Endpoint
    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      const token = extractToken(req);
      if (token) revokeSessionToken(token);
      sendJson(res, 200, { success: true, message: 'Oturum sonlandırıldı.' });
      return;
    }

    // 5. SSE Real-Time Stream Endpoint
    if (pathname === '/api/reception/events' && req.method === 'GET') {
      socketService.registerClient(req, res);
      return;
    }

    // 6. Member Profile & History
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

    // 7. Gate QR Scan Endpoint (Auto-deducts credit + logs + emits SSE)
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

    // 7b. Member Scan Stationary Club QR Endpoint (Deducts 1 Credit & Emits Live Alert)
    if (pathname === '/api/member/scan-club-qr' && req.method === 'POST') {
      const token = extractToken(req);
      const session = verifySessionToken(token, 'MEMBER') || verifySessionToken(token, 'ADMIN');
      const body = await readBody(req);
      const memberId = session ? session.userId : body.memberId;

      if (!memberId) {
        sendJson(res, 401, { success: false, message: 'Giriş yapmak için lütfen önce oturum açınız.' });
        return;
      }

      const member = memberStore.getMemberById(memberId) || memberStore.getMemberByPhone(memberId);
      if (!member) {
        sendJson(res, 404, { success: false, message: 'Üye kaydı bulunamadı.' });
        return;
      }

      const gateId = body.gateId || 'kulup-masa-qr';
      const result = await processTurnstileEntry({
        memberId: member.id,
        gateId,
        method: 'MEMBER_SCANNED_STATIONARY_QR'
      });

      if (result.success) {
        socketService.emitMemberEntry({
          member: result.member,
          remainingCredits: result.remainingCredits,
          gateId,
          attendanceLog: result.attendanceLog
        });
        const isTime = result.member.packageType === 'TIME_BASED' || result.member.packageType === 'UNLIMITED';
        const msg = isTime
          ? 'Giriş onaylandı! İyi antrenmanlar dileriz.'
          : `Giriş onaylandı! 1 Seans hakkınız düşüldü. (Kalan: ${result.remainingCredits} Seans)`;
        sendJson(res, 200, {
          success: true,
          member: result.member,
          remainingCredits: result.remainingCredits,
          attendanceLog: result.attendanceLog,
          message: msg
        });
      } else {
        socketService.emitAccessDenied({
          member: result.member,
          reason: result.decision,
          message: result.message,
          gateId
        });
        sendJson(res, 403, {
          success: false,
          decision: result.decision,
          message: result.message,
          member: result.member
        });
      }
      return;
    }

    // 8. Admin Members List (Protected with Admin Session Token)
    if (pathname === '/api/admin/members' && req.method === 'GET') {
      const token = extractToken(req) || parsedUrl.searchParams.get('token');
      const session = verifySessionToken(token, 'ADMIN');
      if (!session) {
        sendJson(res, 401, { success: false, message: 'Yönetici oturumu gereklidir.' });
        return;
      }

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

    // 9. Admin Add Credits (Protected with Admin Session Token)
    if (pathname === '/api/admin/add-credits' && req.method === 'POST') {
      const token = extractToken(req);
      const session = verifySessionToken(token, 'ADMIN');
      if (!session) {
        sendJson(res, 401, { success: false, message: 'Yönetici oturumu gereklidir.' });
        return;
      }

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
        const isTime = updateResult.member.packageType === 'TIME_BASED' || updateResult.member.packageType === 'UNLIMITED';
        const expiryFormatted = updateResult.member.expiresAt ? new Date(updateResult.member.expiresAt).toLocaleDateString('tr-TR') : '';
        const msg = isTime
          ? `Sayın ${updateResult.member.fullName} için üyelik süresi ${updateResult.addedDays || updateResult.addedCredits} gün uzatıldı. Yeni Bitiş Tarihi: ${expiryFormatted}`
          : `Sayın ${updateResult.member.fullName} için ${updateResult.addedCredits} ekstra hak başarıyla tanımlandı.`;

        sendJson(res, 200, {
          success: true,
          member: updateResult.member,
          remainingCredits: updateResult.remainingCredits,
          expiresAt: updateResult.member.expiresAt,
          message: msg
        });
      } catch (err) {
        sendJson(res, 400, { success: false, message: err.message });
      }
      return;
    }

    // 9b. Admin Create Member (Protected with Admin Session Token)
    if (pathname === '/api/admin/create-member' && req.method === 'POST') {
      const token = extractToken(req);
      const session = verifySessionToken(token, 'ADMIN');
      if (!session) {
        sendJson(res, 401, { success: false, message: 'Yönetici oturumu gereklidir.' });
        return;
      }

      const body = await readBody(req);
      const fullName = sanitizeInput(body.fullName || '');
      const phone = sanitizeInput(body.phone || '');
      const isTimeBased = body.packageType === 'TIME_BASED' || body.packageType === 'UNLIMITED';
      const packageType = isTimeBased ? 'TIME_BASED' : 'CREDIT_BASED';
      const durationDays = Number(body.durationDays || (isTimeBased ? 30 : 365));
      const totalCredits = isTimeBased ? 999 : Number(body.totalCredits || 12);
      const startDate = body.startDate || null;
      const password = body.password || 'FitQueen2026!';

      let pkg = sanitizeInput(body.package || '');
      if (!pkg) {
        if (packageType === 'TIME_BASED') {
          if (durationDays >= 365) pkg = '1 Yıllık Süreli Paket';
          else if (durationDays >= 180) pkg = '6 Aylık Süreli Paket';
          else if (durationDays >= 90) pkg = '3 Aylık Süreli Paket';
          else if (durationDays >= 30) pkg = '1 Aylık (30 Gün) Süreli Paket';
          else pkg = `${durationDays} Günlük Süreli Paket`;
        } else {
          pkg = `${totalCredits} Seanslık Paket`;
        }
      }

      if (!fullName || !phone) {
        sendJson(res, 400, { success: false, message: 'Üye Adı-Soyadı ve Telefon Numarası zorunludur.' });
        return;
      }

      try {
        const newMember = memberStore.addMember({
          fullName,
          phone,
          package: pkg,
          packageType,
          totalCredits,
          durationDays,
          startDate,
          password
        });

        logSecurityEvent('ADMIN_CREATED_MEMBER', 'INFO', { newMemberId: newMember.id, phone: newMember.phone });

        sendJson(res, 201, {
          success: true,
          member: newMember,
          message: `${newMember.fullName} başarıyla kulübe kaydedildi.`
        });
      } catch (err) {
        sendJson(res, 400, { success: false, message: err.message });
      }
      return;
    }

    // 9c. Admin Reset Member Password (Protected with Admin Session Token)
    if (pathname === '/api/admin/reset-password' && req.method === 'POST') {
      const token = extractToken(req);
      const session = verifySessionToken(token, 'ADMIN');
      if (!session) {
        sendJson(res, 401, { success: false, message: 'Yönetici oturumu gereklidir.' });
        return;
      }

      const body = await readBody(req);
      const memberId = body.memberId;
      const newPassword = body.newPassword || 'FitQueen2026!';

      if (!memberId) {
        sendJson(res, 400, { success: false, message: 'Üye ID veya telefon numarası zorunludur.' });
        return;
      }

      try {
        const result = memberStore.resetPassword(memberId, newPassword);
        logSecurityEvent('ADMIN_RESET_PASSWORD', 'WARN', { memberId: result.member.id, phone: result.member.phone });

        sendJson(res, 200, {
          success: true,
          memberId: result.member.id,
          memberName: result.member.fullName,
          message: `${result.member.fullName} için yeni şifre tanımlandı: ${newPassword}`
        });
      } catch (err) {
        sendJson(res, 400, { success: false, message: err.message });
      }
      return;
    }

    // 10. Admin Trigger Relay (Protected with Admin Session Token)
    if (pathname === '/api/admin/trigger-relay' && req.method === 'POST') {
      const token = extractToken(req);
      const session = verifySessionToken(token, 'ADMIN');
      if (!session) {
        sendJson(res, 401, { success: false, message: 'Yönetici oturumu gereklidir.' });
        return;
      }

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

    // 11. Security Audit Ledger Endpoint
    if (pathname === '/api/security/audit' && req.method === 'GET') {
      const token = extractToken(req) || parsedUrl.searchParams.get('token');
      const session = verifySessionToken(token, 'ADMIN');
      if (!session) {
        sendJson(res, 401, { success: false, message: 'Yönetici yetkisi gereklidir.' });
        return;
      }
      sendJson(res, 200, {
        success: true,
        ledger: getSecurityAuditLedger()
      });
      return;
    }

    // 12. Visitor Lead Capture (with Honeypot protection)
    if (pathname === '/api/visitor/lead' && req.method === 'POST') {
      const body = await readBody(req);
      if (!verifyHoneypot(body.honeypot || '')) {
        sendJson(res, 400, { success: false, message: 'Güvenlik denetimi geçersiz.' });
        return;
      }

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

    // 13. Health & Status
    if (pathname === '/api/health' && req.method === 'GET') {
      sendJson(res, 200, {
        status: 'UP',
        club: 'Fit Queen Club (Ereğli / Konya)',
        owner: 'İrfan Görgenç (0533 292 23 23)',
        onlineReceptionClients: socketService.getClientCount(),
        security: {
          rateLimiting: 'ACTIVE',
          captcha: 'ENABLED',
          tokenAuth: 'HMAC-SHA256'
        },
        timestamp: Date.now()
      });
      return;
    }

    // 14. Static File Routing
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
