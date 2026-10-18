/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

// Audio Synthesizer for Real-Time Chime (Zero External Asset)
class AudioNotifier {
  constructor() {
    this.ctx = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.ctx = new AudioContext();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playSuccessChime() {
    try {
      this.ensureContext();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';

      osc1.frequency.setValueAtTime(587.33, now); // D5
      osc1.frequency.exponentialRampToValueAtTime(880, now + 0.15); // A5

      osc2.frequency.setValueAtTime(880, now + 0.15);
      osc2.frequency.exponentialRampToValueAtTime(1174.66, now + 0.35); // D6

      gainNode.gain.setValueAtTime(0.3, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc1.start(now);
      osc2.start(now + 0.15);
      osc1.stop(now + 0.4);
      osc2.stop(now + 0.8);
    } catch (e) {
      console.warn('Audio chime skipped:', e);
    }
  }

  playWarningChime() {
    try {
      this.ensureContext();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(329.63, now); // E4
      osc.frequency.setValueAtTime(261.63, now + 0.2); // C4

      gainNode.gain.setValueAtTime(0.3, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.6);
    } catch (e) {
      console.warn('Audio warning skipped:', e);
    }
  }
}

const audioNotifier = new AudioNotifier();

// Global App State with Token Custody
const state = {
  activeTab: 'vitrin',
  currentMember: null,
  memberToken: null,
  adminToken: null,
  memberCaptchaToken: null,
  adminCaptchaToken: null,
  sseSource: null,
  adminMembers: [],
  selectedMemberForTopup: null,
  selectedMemberForReset: null,
  cameraStream: null,
  barcodeDetectorInterval: null,
  memberCameraStream: null,
  memberBarcodeInterval: null,
  pendingDeskCheckin: false
};

// Simple Vector SVG QR Generator
function generateSvgQr(contentString) {
  const hash = Math.abs(
    contentString.split('').reduce((acc, char) => (acc << 5) - acc + char.charCodeAt(0), 0)
  );
  const size = 21;
  const rects = [];

  // Corner finders
  function addFinder(x, y) {
    rects.push(`<rect x="${x}" y="${y}" width="7" height="7" fill="#000" rx="1.5" />`);
    rects.push(`<rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff" rx="1" />`);
    rects.push(`<rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="#000" rx="0.5" />`);
  }

  addFinder(1, 1);
  addFinder(13, 1);
  addFinder(1, 13);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if ((r < 8 && c < 8) || (r < 8 && c >= 13) || (r >= 13 && c < 8)) {
        continue;
      }
      const val = (hash * (r + 1) * (c + 1) + (r ^ c)) % 7;
      if (val === 1 || val === 3 || val === 5) {
        rects.push(`<rect x="${c}" y="${r}" width="0.9" height="0.9" fill="#0f0717" rx="0.2"/>`);
      }
    }
  }

  return `
    <svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">
      <rect width="${size}" height="${size}" fill="#ffffff"/>
      ${rects.join('')}
    </svg>
  `;
}

// Toast helper
function showToast(title, desc = '', isSuccess = true) {
  const toast = document.getElementById('toastNotice');
  if (!toast) return;
  const icon = isSuccess ? '✅' : '⚠️';
  toast.innerHTML = `
    <span style="font-size: 1.4rem;">${icon}</span>
    <div>
      <h5 style="font-size: 0.95rem; font-weight: 800; color: #fff;">${title}</h5>
      <p style="font-size: 0.8rem; color: #cbd5e1;">${desc}</p>
    </div>
  `;
  toast.classList.add('show');
  setTimeout(() => {
    toast.classList.remove('show');
  }, 3800);
}

// Date formatter
function formatDateTime(timestamp) {
  const d = new Date(timestamp);
  return d.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

// Tab Switching
function switchTab(tabId) {
  state.activeTab = tabId;
  document.querySelectorAll('.tab-pane').forEach((pane) => {
    pane.classList.remove('active');
  });
  document.querySelectorAll('.nav-tab-btn').forEach((btn) => {
    btn.classList.remove('active');
  });

  const activePane = document.getElementById(`pane-${tabId}`);
  if (activePane) activePane.classList.add('active');

  const activeBtn = document.querySelector(`[data-tab="${tabId}"]`);
  if (activeBtn) activeBtn.classList.add('active');

  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (tabId === 'portal') {
    if (!state.currentMember) {
      loadMemberCaptcha();
    }
  } else if (tabId === 'admin') {
    if (state.adminToken) {
      showAdminDashboard();
      loadAdminMembers();
    } else {
      showAdminGatekeeper();
      loadAdminCaptcha();
    }
  }
}

// ==========================================
// CAPTCHA Challenge Loaders
// ==========================================
async function loadMemberCaptcha() {
  const container = document.getElementById('memberCaptchaImage');
  const tokenInput = document.getElementById('loginCaptchaToken');
  const codeInput = document.getElementById('loginCaptchaInput');
  if (!container) return;

  try {
    container.innerHTML = '<span style="font-size: 0.75rem; color: #94a3b8;">Yükleniyor...</span>';
    const res = await fetch('/api/auth/captcha');
    const data = await res.json();
    if (data.token && data.svg) {
      state.memberCaptchaToken = data.token;
      if (tokenInput) tokenInput.value = data.token;
      container.innerHTML = data.svg;
      if (codeInput) codeInput.value = '';
    }
  } catch (err) {
    container.innerHTML = '<span style="color:#f43f5e; font-size:0.75rem;">Yüklenemedi</span>';
  }
}

async function loadAdminCaptcha() {
  const container = document.getElementById('adminCaptchaImage');
  const tokenInput = document.getElementById('adminCaptchaToken');
  const codeInput = document.getElementById('adminCaptchaInput');
  if (!container) return;

  try {
    container.innerHTML = '<span style="font-size: 0.75rem; color: #94a3b8;">Yükleniyor...</span>';
    const res = await fetch('/api/auth/captcha');
    const data = await res.json();
    if (data.token && data.svg) {
      state.adminCaptchaToken = data.token;
      if (tokenInput) tokenInput.value = data.token;
      container.innerHTML = data.svg;
      if (codeInput) codeInput.value = '';
    }
  } catch (err) {
    container.innerHTML = '<span style="color:#f43f5e; font-size:0.75rem;">Yüklenemedi</span>';
  }
}

// ==========================================
// Member Authentication & Portal
// ==========================================
async function submitMemberLogin(phone, password, captchaCode = '') {
  const honeypot = (document.getElementById('loginMemberHoneypot')?.value || '').trim();
  const noticeBox = document.getElementById('memberLockoutNotice');
  if (noticeBox) noticeBox.style.display = 'none';

  try {
    const payload = {
      phone,
      password,
      honeypot
    };
    if (state.memberCaptchaToken && captchaCode) {
      payload.captchaToken = state.memberCaptchaToken;
      payload.captchaCode = captchaCode;
    }

    const res = await fetch('/api/auth/member-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (res.status === 429) {
      if (noticeBox) {
        noticeBox.textContent = `🛑 ${data.message}`;
        noticeBox.style.display = 'block';
      }
      showToast('Giriş Sınırı Aşıldı', data.message, false);
      loadMemberCaptcha();
      return;
    }

    if (!data.success) {
      if (noticeBox && data.remainingAttempts !== undefined) {
        noticeBox.textContent = `⚠️ ${data.message} (Kalan hak: ${data.remainingAttempts})`;
        noticeBox.style.display = 'block';
      }
      showToast('Giriş Başarısız', data.message || 'Bilgiler uyuşmuyor.', false);
      loadMemberCaptcha();
      return;
    }

    // Success
    state.currentMember = data.member;
    state.memberToken = data.token;
    renderMemberPortal(data.member, data.attendanceHistory);
    switchTab('portal');
    showToast('Hoş Geldiniz', `${data.member.fullName} oturumu açıldı.`);

    // If arrived via stationary QR scan from phone camera
    if (state.pendingDeskCheckin) {
      state.pendingDeskCheckin = false;
      const deskPrompt = document.getElementById('memberDeskScanPrompt');
      if (deskPrompt) deskPrompt.style.display = 'block';
      showToast('Masadaki QR Tespit Edildi 📍', 'Salona girişinizi onaylamak için lütfen butona basınız.');
    }
  } catch (err) {
    showToast('Hata', 'Giriş yapılamadı: ' + err.message, false);
    loadMemberCaptcha();
  }
}

function logoutMember() {
  if (state.memberToken) {
    fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${state.memberToken}` }
    }).catch(() => {});
  }

  state.currentMember = null;
  state.memberToken = null;

  const loginBox = document.getElementById('memberLoginBox');
  const portalContent = document.getElementById('memberPortalContent');
  if (loginBox) loginBox.style.display = 'block';
  if (portalContent) portalContent.style.display = 'none';

  loadMemberCaptcha();
  showToast('Oturum Kapatıldı', 'Üye portalından güvenli çıkış yapıldı.');
}

// Render Member Portal View
function renderMemberPortal(member, attendanceHistory = []) {
  const portalContainer = document.getElementById('memberPortalContent');
  const loginBox = document.getElementById('memberLoginBox');
  if (loginBox) loginBox.style.display = 'none';
  if (portalContainer) portalContainer.style.display = 'block';

  document.getElementById('portalMemberName').textContent = member.fullName;
  document.getElementById('portalMemberPhone').textContent = member.phone;

  const statusPill = document.getElementById('portalMemberStatus');
  const creditNumber = document.getElementById('portalCreditNumber');
  const creditLabel = document.getElementById('portalCreditLabel');
  const isTime = member.packageType === 'TIME_BASED' || member.packageType === 'UNLIMITED';
  const now = Date.now();
  const isNotStarted = Boolean(member.startsAt && now < member.startsAt);
  const isExpired = Boolean(member.expiresAt && now > member.expiresAt);
  const isDepleted = !isTime && member.remainingCredits <= 0;

  if (isNotStarted) {
    statusPill.className = 'status-pill pending';
    statusPill.textContent = `İleri Tarihli (${new Date(member.startsAt).toLocaleDateString('tr-TR')})`;
  } else if (isExpired) {
    statusPill.className = 'status-pill depleted';
    statusPill.textContent = 'Süresi Doldu';
  } else if (isDepleted) {
    statusPill.className = 'status-pill depleted';
    statusPill.textContent = 'Hakkı Bitti';
  } else {
    statusPill.className = 'status-pill active';
    statusPill.textContent = isTime ? 'Aktif Süreli Üye' : 'Aktif Üye';
  }

  // Credit Number & Label
  if (isTime) {
    if (member.expiresAt) {
      const msLeft = member.expiresAt - now;
      const daysLeft = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));
      const expiryFormatted = new Date(member.expiresAt).toLocaleDateString('tr-TR');
      creditNumber.textContent = expiryFormatted;
      creditNumber.style.fontSize = '2.3rem';
      if (creditLabel) {
        creditLabel.textContent = daysLeft > 0 ? `Üyelik Bitiş Tarihi (${daysLeft} Gün Kaldı)` : 'Üyelik Süresi Doldu';
      }
    } else {
      creditNumber.textContent = 'VIP Süresiz';
      creditNumber.style.fontSize = '2.2rem';
      if (creditLabel) creditLabel.textContent = 'Üyelik Durumu';
    }
  } else {
    creditNumber.textContent = member.remainingCredits;
    creditNumber.style.fontSize = '3.5rem';
    if (creditLabel) creditLabel.textContent = 'Kalan Seans / Ders Hakkınız';
  }

  const deskSimBtn = document.getElementById('btnSimulateDeskScan');
  if (deskSimBtn) {
    deskSimBtn.textContent = isTime ? "✅ Masadaki QR'ı Okuttum (Giriş Yap)" : "✅ Masadaki QR'ı Okuttum (-1 Hak)";
  }

  document.getElementById('portalPackageName').textContent = member.package;
  document.getElementById('portalExpiresAt').textContent = new Date(member.expiresAt).toLocaleDateString('tr-TR');

  // QR Box
  const qrBox = document.getElementById('portalQrCodeBox');
  qrBox.innerHTML = generateSvgQr(member.qrCode);

  // Attendance History
  renderAttendanceHistory(attendanceHistory);
}

// Render Attendance List
function renderAttendanceHistory(history) {
  const listContainer = document.getElementById('portalAttendanceList');
  if (!listContainer) return;

  if (!history || history.length === 0) {
    listContainer.innerHTML = `
      <div style="text-align: center; padding: 2rem; color: #94a3b8;">
        Henüz kayıtlı bir yoklama / geçiş kaydınız bulunmuyor.
      </div>
    `;
    return;
  }

  listContainer.innerHTML = history
    .map(
      (item) => `
    <div class="attendance-item">
      <div class="item-left">
        <div class="item-icon">📍</div>
        <div class="item-desc">
          <h4>${formatDateTime(item.timestamp)}</h4>
          <p>${item.note || 'Salona Giriş Yapıldı'} (${item.gateId})</p>
        </div>
      </div>
      <div class="item-right">
        <span class="badge-deduct">-${item.deductedCredits} Hak</span>
        <div class="remain-info">Kalan: ${item.remainingCredits} Hak</div>
      </div>
    </div>
  `
    )
    .join('');
}

// Member Checkin via Stationary Desk QR
async function memberCheckinDeskQr() {
  if (!state.currentMember) {
    showToast('Oturum Gerekli', 'Lütfen önce telefon numaranızla giriş yapınız.', false);
    switchTab('portal');
    return;
  }

  try {
    const res = await fetch('/api/member/scan-club-qr', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: state.memberToken ? `Bearer ${state.memberToken}` : undefined
      },
      body: JSON.stringify({
        memberId: state.currentMember.id,
        gateId: 'kulup-masa-qr'
      })
    });

    const data = await res.json();

    if (data.success) {
      audioNotifier.playSuccessChime();
      const isTime = state.currentMember && (state.currentMember.packageType === 'TIME_BASED' || state.currentMember.packageType === 'UNLIMITED');

      const promptBox = document.getElementById('memberDeskScanPrompt');
      if (promptBox) promptBox.style.display = 'none';
      closeMemberScanner();

      if (isTime) {
        const expiryFormatted = state.currentMember.expiresAt ? new Date(state.currentMember.expiresAt).toLocaleDateString('tr-TR') : 'Süresiz';
        showToast('Giriş Onaylandı! 🎉', `Hoş geldiniz! Üyelik Bitiş Tarihi: ${expiryFormatted}`);
      } else {
        state.currentMember.remainingCredits = data.remainingCredits;
        const creditNum = document.getElementById('portalCreditNumber');
        if (creditNum) creditNum.textContent = data.remainingCredits;
        showToast('Giriş Onaylandı! 🎉', `1 Seans hakkınız düşüldü. Kalan: ${data.remainingCredits} Seans`);
      }

      // Refresh attendance history
      const histRes = await fetch(`/api/member/${state.currentMember.id}`);
      const histData = await histRes.json();
      if (histData.success && histData.attendanceHistory) {
        renderAttendanceHistory(histData.attendanceHistory);
      }
    } else {
      audioNotifier.playWarningChime();
      showToast('Geçiş Verilemedi! 🚨', data.message || 'Giriş izni bulunmamaktadır.', false);
    }
  } catch (err) {
    showToast('Hata', err.message, false);
  }
}
window.memberCheckinDeskQr = memberCheckinDeskQr;

// Member In-App Camera Scanner
async function openMemberScanner() {
  if (!state.currentMember) {
    showToast('Oturum Gerekli', 'Lütfen önce giriş yapınız.', false);
    return;
  }

  const modal = document.getElementById('memberQrScannerModalOverlay');
  if (modal) modal.classList.add('active');

  const video = document.getElementById('memberScannerVideo');
  if (!video || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return;
  }

  try {
    state.memberCameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' }
    });
    video.srcObject = state.memberCameraStream;

    if ('BarcodeDetector' in window) {
      const barcodeDetector = new window.BarcodeDetector({ formats: ['qr_code'] });
      state.memberBarcodeInterval = setInterval(async () => {
        try {
          if (video.readyState >= 2) {
            const barcodes = await barcodeDetector.detect(video);
            if (barcodes.length > 0) {
              const rawVal = barcodes[0].rawValue || '';
              if (rawVal.includes('fitqueen') || rawVal.includes('FQC') || rawVal.includes('club-checkin')) {
                closeMemberScanner();
                memberCheckinDeskQr();
              }
            }
          }
        } catch {}
      }, 500);
    }
  } catch (err) {
    console.warn('Member camera access error:', err);
  }
}

function closeMemberScanner() {
  const modal = document.getElementById('memberQrScannerModalOverlay');
  if (modal) modal.classList.remove('active');

  if (state.memberBarcodeInterval) {
    clearInterval(state.memberBarcodeInterval);
    state.memberBarcodeInterval = null;
  }

  if (state.memberCameraStream) {
    state.memberCameraStream.getTracks().forEach((t) => t.stop());
    state.memberCameraStream = null;
  }
}

// ==========================================
// Admin Authentication & Views
// ==========================================
function showAdminGatekeeper() {
  const authBox = document.getElementById('adminAuthBox');
  const dashView = document.getElementById('adminDashboardView');
  if (authBox) authBox.style.display = 'block';
  if (dashView) dashView.style.display = 'none';
}

function showAdminDashboard() {
  const authBox = document.getElementById('adminAuthBox');
  const dashView = document.getElementById('adminDashboardView');
  if (authBox) authBox.style.display = 'none';
  if (dashView) dashView.style.display = 'block';
}

async function submitAdminLogin(phone, password, captchaCode = '') {
  const honeypot = (document.getElementById('adminHoneypot')?.value || '').trim();
  const noticeBox = document.getElementById('adminLockoutNotice');
  if (noticeBox) noticeBox.style.display = 'none';

  try {
    const payload = {
      phone,
      password,
      honeypot
    };
    if (state.adminCaptchaToken && captchaCode) {
      payload.captchaToken = state.adminCaptchaToken;
      payload.captchaCode = captchaCode;
    }

    const res = await fetch('/api/auth/admin-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (res.status === 429) {
      if (noticeBox) {
        noticeBox.textContent = `🛑 ${data.message}`;
        noticeBox.style.display = 'block';
      }
      showToast('Yönetici Kilidi Devrede', data.message, false);
      loadAdminCaptcha();
      return;
    }

    if (!data.success) {
      if (noticeBox && data.remainingAttempts !== undefined) {
        noticeBox.textContent = `⚠️ ${data.message} (Kalan hak: ${data.remainingAttempts})`;
        noticeBox.style.display = 'block';
      }
      showToast('Yönetici Girişi Başarısız', data.message || 'Yetki doğrulanamadı.', false);
      loadAdminCaptcha();
      return;
    }

    // Success
    state.adminToken = data.token;
    showAdminDashboard();
    loadAdminMembers();
    showToast('Yönetici Doğrulandı 👑', `Sayın ${data.admin.fullName}, hoş geldiniz.`);
  } catch (err) {
    showToast('Hata', 'Yönetici girişi yapılamadı: ' + err.message, false);
    loadAdminCaptcha();
  }
}

function logoutAdmin() {
  if (state.adminToken) {
    fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${state.adminToken}` }
    }).catch(() => {});
  }

  stopAdminCamera();
  state.adminToken = null;
  showAdminGatekeeper();
  loadAdminCaptcha();
  showToast('Yönetici Çıkışı', 'Yönetici oturumu güvenle kapatıldı.');
}

// ==========================================
// Admin Reception QR Scanner & Check-in Engine
// ==========================================
async function adminCheckinMember(query) {
  if (!query) {
    showToast('Uyarı', 'Lütfen üye QR kodunu veya telefon numarasını giriniz.', false);
    return;
  }

  try {
    const res = await fetch('/api/gate/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        qrCode: query.trim(),
        gateId: 'resepsiyon-masasi'
      })
    });

    const data = await res.json();

    if (data.success) {
      audioNotifier.playSuccessChime();
      const isTime = data.member && (data.member.packageType === 'TIME_BASED' || data.member.packageType === 'UNLIMITED');
      if (isTime) {
        const expiryFormatted = data.member.expiresAt ? new Date(data.member.expiresAt).toLocaleDateString('tr-TR') : 'Süresiz';
        showToast(
          'Giriş Onaylandı! ✅',
          `${data.member.fullName} — Süreli Üyelik Girişi. (Bitiş Tarihi: ${expiryFormatted})`
        );
      } else {
        showToast(
          'Giriş Onaylandı! ✅',
          `${data.member.fullName} — 1 Hak Düşüldü. (Kalan: ${data.remainingCredits} Seans)`
        );
      }
      // Reload admin members table & pills
      loadAdminMembers();
    } else {
      audioNotifier.playWarningChime();
      const memberName = data.member ? data.member.fullName : 'Bilinmeyen Üye';
      showToast('Geçiş Verilemedi! 🚨', `${memberName}: ${data.message || 'Giriş izni bulunamadı.'}`, false);
    }
  } catch (err) {
    showToast('Hata', 'Giriş işlemi gerçekleştirilemedi: ' + err.message, false);
  }
}
window.adminCheckinMember = adminCheckinMember;

// Admin Camera Controller
async function toggleAdminCamera() {
  if (state.cameraStream) {
    stopAdminCamera();
  } else {
    await startAdminCamera();
  }
}

async function startAdminCamera() {
  const wrapper = document.getElementById('adminCameraWrapper');
  const video = document.getElementById('adminCameraVideo');
  const toggleBtn = document.getElementById('btnToggleAdminCamera');

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('Kamera Desteklenmiyor', 'Tarayıcınız kamera erişimini desteklemiyor.', false);
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' }
    });

    state.cameraStream = stream;
    if (video) {
      video.srcObject = stream;
      await video.play();
    }

    if (wrapper) wrapper.style.display = 'block';
    if (toggleBtn) toggleBtn.textContent = '⏹️ Kamerayı Kapat';

    // Start auto BarcodeDetector if available in browser
    if ('BarcodeDetector' in window) {
      const barcodeDetector = new window.BarcodeDetector({ formats: ['qr_code'] });
      state.barcodeDetectorInterval = setInterval(async () => {
        if (!state.cameraStream || !video) return;
        try {
          const barcodes = await barcodeDetector.detect(video);
          if (barcodes.length > 0) {
            const qrText = barcodes[0].rawValue;
            stopAdminCamera();
            adminCheckinMember(qrText);
          }
        } catch (e) {
          // ignore detection frames
        }
      }, 350);
    }
  } catch (err) {
    showToast('Kamera Hatası', 'Kamera izni verilmedi veya açılamadı: ' + err.message, false);
  }
}

function stopAdminCamera() {
  const wrapper = document.getElementById('adminCameraWrapper');
  const video = document.getElementById('adminCameraVideo');
  const toggleBtn = document.getElementById('btnToggleAdminCamera');

  if (state.barcodeDetectorInterval) {
    clearInterval(state.barcodeDetectorInterval);
    state.barcodeDetectorInterval = null;
  }

  if (state.cameraStream) {
    state.cameraStream.getTracks().forEach((track) => track.stop());
    state.cameraStream = null;
  }

  if (video) video.srcObject = null;
  if (wrapper) wrapper.style.display = 'none';
  if (toggleBtn) toggleBtn.textContent = '📷 Kamerayı Aç (QR Tara)';
}

// Load Members into Admin Table (Protected)
async function loadAdminMembers() {
  if (!state.adminToken) {
    showAdminGatekeeper();
    loadAdminCaptcha();
    return;
  }

  try {
    const res = await fetch('/api/admin/members', {
      headers: { Authorization: `Bearer ${state.adminToken}` }
    });

    if (res.status === 401) {
      logoutAdmin();
      showToast('Oturum Süresi Doldu', 'Lütfen tekrar yönetici girişi yapınız.', false);
      return;
    }

    const data = await res.json();
    if (!data.success) return;

    state.adminMembers = data.members;
    const countElem = document.getElementById('activeMemberCount');
    if (countElem) countElem.textContent = data.activeCount;

    // Populate quick checkin pills above the table
    const pillsContainer = document.getElementById('quickCheckinPills');
    if (pillsContainer) {
      pillsContainer.innerHTML = data.members
        .filter((m) => m.role === 'MEMBER')
        .map((m) => {
          const isTime = m.packageType === 'TIME_BASED' || m.packageType === 'UNLIMITED';
          let badgeText;
          if (isTime) {
            if (m.startsAt && Date.now() < m.startsAt) {
              badgeText = `Başlangıç: ${new Date(m.startsAt).toLocaleDateString('tr-TR')}`;
            } else if (m.expiresAt) {
              badgeText = `Bitiş: ${new Date(m.expiresAt).toLocaleDateString('tr-TR')}`;
            } else {
              badgeText = 'Süreli';
            }
          } else {
            badgeText = `${m.remainingCredits} Hak`;
          }
          return `
            <button type="button" class="action-btn-sm" onclick="adminCheckinMember('${m.phone}')" style="padding: 7px 12px; font-size: 0.82rem; background: rgba(255, 75, 139, 0.15); border-color: rgba(255, 75, 139, 0.35); color: #fff; cursor: pointer;">
              👤 ${m.fullName} (${badgeText})
            </button>
          `;
        })
        .join('');
    }

    const tbody = document.getElementById('adminMembersTbody');
    if (!tbody) return;

    tbody.innerHTML = data.members
      .map((m) => {
        const isTime = m.packageType === 'TIME_BASED' || m.packageType === 'UNLIMITED';
        let remainingDisplay;

        if (isTime) {
          if (m.startsAt && Date.now() < m.startsAt) {
            const startFormatted = new Date(m.startsAt).toLocaleDateString('tr-TR');
            const expiryFormatted = new Date(m.expiresAt).toLocaleDateString('tr-TR');
            remainingDisplay = `<strong style="font-size: 0.92rem; color: #38bdf8;">🗓️ ${startFormatted} Başlayacak</strong><br><small style="color: #94a3b8;">Bitiş: ${expiryFormatted}</small>`;
          } else if (m.expiresAt) {
            const daysLeft = Math.ceil((m.expiresAt - Date.now()) / (86400000));
            const expiryFormatted = new Date(m.expiresAt).toLocaleDateString('tr-TR');
            if (daysLeft > 0) {
              remainingDisplay = `<strong style="font-size: 0.95rem; color: #10b981;">⏳ Bitiş: ${expiryFormatted}</strong><br><small style="color: #6ee7b7;">(${daysLeft} Gün Kaldı)</small>`;
            } else {
              remainingDisplay = `<strong style="font-size: 0.9rem; color: #f43f5e;">Süre Doldu (${expiryFormatted})</strong>`;
            }
          } else {
            remainingDisplay = `<strong style="font-size: 1rem; color: #10b981;">Süresiz VIP</strong>`;
          }
        } else {
          const isAvailable = m.remainingCredits > 0;
          remainingDisplay = `<strong style="font-size: 1.1rem; color: ${isAvailable ? '#10b981' : '#f43f5e'};">
            ${m.remainingCredits} Seans
          </strong>`;
        }

        const checkinBtnLabel = isTime ? '✅ Giriş Ver' : '✅ Giriş (-1)';
        const checkinBtnTitle = isTime ? 'Giriş Onayla' : 'Giriş Yap & 1 Hak Düş';
        const topupBtnLabel = isTime ? '+ Süre Uzat' : '+ Hak Ekle';
        const topupBtnTitle = isTime ? 'Üyelik Bitiş Tarihine Gün Ekle' : 'Ekstra Seans Tanımla';

        return `
      <tr>
        <td>
          <strong style="color: #fff;">${m.fullName}</strong><br>
          <small style="color: #94a3b8;">${m.phone}</small>
        </td>
        <td>
          <span style="font-size: 0.82rem; color: #ff758c; font-weight: 600;">${m.package}</span>
        </td>
        <td>
          ${remainingDisplay}
        </td>
        <td>
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
            <button class="action-btn-sm" onclick="adminCheckinMember('${m.phone}')" style="background: rgba(16, 185, 129, 0.2); border-color: rgba(16, 185, 129, 0.4); color: #34d399;" title="${checkinBtnTitle}">
              ${checkinBtnLabel}
            </button>
            <button class="action-btn-sm" onclick="openTopupModal('${m.id}')" title="${topupBtnTitle}">
              ${topupBtnLabel}
            </button>
            <button class="action-btn-sm" onclick="openResetPasswordModal('${m.id}')" style="background: rgba(245, 158, 11, 0.15); border-color: rgba(245, 158, 11, 0.3); color: #fbbf24;" title="Şifre Sıfırla">
              🔑 Şifre
            </button>
          </div>
        </td>
      </tr>
    `;
      })
      .join('');
  } catch (err) {
    console.error('Failed to load admin members:', err);
  }
}

// Topup Modal Operations (Protected)
window.openTopupModal = function (memberId) {
  const member = state.adminMembers.find((m) => m.id === memberId);
  if (!member) return;
  state.selectedMemberForTopup = member;

  const isTime = member.packageType === 'TIME_BASED' || member.packageType === 'UNLIMITED';
  const countInput = document.getElementById('topupCountInput');
  const countLabel = document.getElementById('topupCountLabel');
  const previewDiv = document.getElementById('topupPreviewExpiry');
  const quickRow = document.getElementById('topupQuickButtonsRow');
  const submitBtn = document.getElementById('btnSubmitTopup');

  function updateExpiryPreview() {
    if (!isTime || !previewDiv) return;
    const addedDays = parseInt(countInput.value, 10) || 0;
    const now = Date.now();
    const baseTime = (member.expiresAt && member.expiresAt > now) ? member.expiresAt : now;
    const newExpiresAt = baseTime + addedDays * 86400000;
    previewDiv.style.display = 'block';
    previewDiv.textContent = `✨ Yeni Bitiş Tarihi: ${new Date(newExpiresAt).toLocaleDateString('tr-TR')} (Mevcut bitiş tarihinin üzerine eklenir)`;
  }

  if (isTime) {
    document.getElementById('topupMemberTitle').textContent = `${member.fullName} İçin Süre Uzat (Gün Ekle)`;
    const expiryFormatted = member.expiresAt ? new Date(member.expiresAt).toLocaleDateString('tr-TR') : 'Bugün';
    const daysLeft = member.expiresAt ? Math.max(0, Math.ceil((member.expiresAt - Date.now()) / (86400000))) : 0;
    document.getElementById('topupMemberCurrent').textContent = `Mevcut Bitiş Tarihi: ${expiryFormatted} (${daysLeft} Gün Kaldı)`;
    if (countLabel) countLabel.textContent = 'Eklenecek Gün Sayısı (Mevcut Bitişin Üzerine Eklenir):';
    if (countInput) countInput.value = '30';
    if (quickRow) {
      quickRow.innerHTML = `
        <button type="button" class="action-btn-sm quick-count-btn" data-add="15">+15 Gün</button>
        <button type="button" class="action-btn-sm quick-count-btn" data-add="30">+30 Gün (1 Ay)</button>
        <button type="button" class="action-btn-sm quick-count-btn" data-add="90">+90 Gün (3 Ay)</button>
        <button type="button" class="action-btn-sm quick-count-btn" data-add="180">+180 Gün (6 Ay)</button>
        <button type="button" class="action-btn-sm quick-count-btn" data-add="365">+365 Gün (1 Yıl)</button>
      `;
    }
    document.getElementById('topupNoteInput').value = 'Yönetici Üyelik Süresini Uzattı';
    if (submitBtn) submitBtn.innerHTML = 'Süreyi Uzat &amp; Kaydet ⏳';
    updateExpiryPreview();
  } else {
    document.getElementById('topupMemberTitle').textContent = `${member.fullName} İçin Ekstra Hak Tanımla`;
    document.getElementById('topupMemberCurrent').textContent = `Mevcut Kalan: ${member.remainingCredits} Seans`;
    if (countLabel) countLabel.textContent = 'Tanımlanacak Seans / Ders Sayısı:';
    if (countInput) countInput.value = '5';
    if (previewDiv) previewDiv.style.display = 'none';
    if (quickRow) {
      quickRow.innerHTML = `
        <button type="button" class="action-btn-sm quick-count-btn" data-add="1">+1 Hak</button>
        <button type="button" class="action-btn-sm quick-count-btn" data-add="3">+3 Hak</button>
        <button type="button" class="action-btn-sm quick-count-btn" data-add="5">+5 Hak</button>
        <button type="button" class="action-btn-sm quick-count-btn" data-add="10">+10 Hak</button>
      `;
    }
    document.getElementById('topupNoteInput').value = 'Yönetici Ekstra Hak Tanımladı';
    if (submitBtn) submitBtn.innerHTML = 'Hakları Tanımla &amp; Kaydet 💎';
  }

  // Bind quick count button clicks
  if (quickRow) {
    quickRow.querySelectorAll('.quick-count-btn').forEach((btn) => {
      btn.onclick = () => {
        const add = parseInt(btn.dataset.add, 10);
        if (countInput) {
          countInput.value = add;
          if (isTime) updateExpiryPreview();
        }
      };
    });
  }

  if (countInput) {
    countInput.oninput = () => {
      if (isTime) updateExpiryPreview();
    };
  }

  document.getElementById('topupModalOverlay').classList.add('active');
};

function closeTopupModal() {
  document.getElementById('topupModalOverlay').classList.remove('active');
  state.selectedMemberForTopup = null;
}

async function submitTopup() {
  if (!state.selectedMemberForTopup) return;
  if (!state.adminToken) {
    showToast('Yetkisiz İşlem', 'Yönetici oturumu gereklidir.', false);
    return;
  }

  const count = parseInt(document.getElementById('topupCountInput').value, 10);
  const note = document.getElementById('topupNoteInput').value || 'Yönetici Süre / Hak Güncellemesi';

  if (!count || count <= 0) {
    alert('Lütfen geçerli bir miktar giriniz.');
    return;
  }

  try {
    const res = await fetch('/api/admin/add-credits', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${state.adminToken}`
      },
      body: JSON.stringify({
        memberId: state.selectedMemberForTopup.id,
        count,
        note,
        adminName: 'İrfan Görgenç'
      })
    });

    if (res.status === 401) {
      logoutAdmin();
      showToast('Oturum Süresi Doldu', 'Lütfen tekrar yönetici girişi yapınız.', false);
      return;
    }

    const data = await res.json();
    if (data.success) {
      showToast('İşlem Başarılı! ✨', data.message);
      closeTopupModal();
      loadAdminMembers();
    } else {
      alert(data.message);
    }
  } catch (err) {
    alert('Hata: ' + err.message);
  }
}

// Create Member Modal Operations
function updateCreateMemberTypeUI(type) {
  const sectionCredits = document.getElementById('sectionCreditBased');
  const sectionTime = document.getElementById('sectionTimeBased');
  const labelCredits = document.getElementById('labelTypeCredits');
  const labelTime = document.getElementById('labelTypeDuration');

  if (type === 'TIME_BASED') {
    if (sectionCredits) sectionCredits.style.display = 'none';
    if (sectionTime) sectionTime.style.display = 'block';
    if (labelCredits) {
      labelCredits.style.borderColor = 'var(--border-glass)';
      labelCredits.style.background = 'rgba(255, 255, 255, 0.05)';
      labelCredits.style.color = '#cbd5e1';
    }
    if (labelTime) {
      labelTime.style.borderColor = 'var(--gold-primary)';
      labelTime.style.background = 'rgba(212, 175, 55, 0.15)';
      labelTime.style.color = '#fff';
    }
  } else {
    if (sectionCredits) sectionCredits.style.display = 'block';
    if (sectionTime) sectionTime.style.display = 'none';
    if (labelCredits) {
      labelCredits.style.borderColor = 'var(--gold-primary)';
      labelCredits.style.background = 'rgba(212, 175, 55, 0.15)';
      labelCredits.style.color = '#fff';
    }
    if (labelTime) {
      labelTime.style.borderColor = 'var(--border-glass)';
      labelTime.style.background = 'rgba(255, 255, 255, 0.05)';
      labelTime.style.color = '#cbd5e1';
    }
  }
}

function initCreateMemberDateControls() {
  const startInput = document.getElementById('createMemberStartDate');
  const daysInput = document.getElementById('createMemberDurationDays');
  const previewDiv = document.getElementById('createMemberExpiryPreview');

  const btnToday = document.getElementById('btnStartToday');
  const btnNextWeek = document.getElementById('btnStartNextWeek');
  const btnNextMonth = document.getElementById('btnStartNextMonth');

  function updatePreview() {
    if (!previewDiv) return;
    const startVal = startInput?.value;
    const days = parseInt(daysInput?.value, 10) || 30;
    const startDateObj = startVal ? new Date(startVal + 'T00:00:00') : new Date();
    const expiryDateObj = new Date(startDateObj.getTime() + days * 86400000);
    const startStr = startDateObj.toLocaleDateString('tr-TR');
    const expiryStr = expiryDateObj.toLocaleDateString('tr-TR');
    previewDiv.textContent = `📅 Başlangıç: ${startStr} → Bitiş: ${expiryStr}`;
  }

  const todayStr = new Date().toISOString().split('T')[0];
  if (startInput && !startInput.value) {
    startInput.value = todayStr;
  }

  if (btnToday) {
    btnToday.onclick = () => {
      if (startInput) {
        startInput.value = todayStr;
        updatePreview();
      }
    };
  }

  if (btnNextWeek) {
    btnNextWeek.onclick = () => {
      if (startInput) {
        const nextWeek = new Date(Date.now() + 7 * 86400000);
        startInput.value = nextWeek.toISOString().split('T')[0];
        updatePreview();
      }
    };
  }

  if (btnNextMonth) {
    btnNextMonth.onclick = () => {
      if (startInput) {
        const now = new Date();
        const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
        startInput.value = nextMonth.toISOString().split('T')[0];
        updatePreview();
      }
    };
  }

  if (startInput) startInput.oninput = updatePreview;
  if (daysInput) daysInput.oninput = updatePreview;

  updatePreview();
}

function openCreateMemberModal() {
  const modal = document.getElementById('createMemberModalOverlay');
  if (modal) modal.classList.add('active');
  initCreateMemberDateControls();
}

function closeCreateMemberModal() {
  const modal = document.getElementById('createMemberModalOverlay');
  if (modal) modal.classList.remove('active');
}

async function submitCreateMember(e) {
  e.preventDefault();
  const fullName = document.getElementById('createMemberFullName')?.value.trim();
  const phone = document.getElementById('createMemberPhone')?.value.trim();
  const isTimeBased = document.getElementById('radioTypeDuration')?.checked;
  const packageType = isTimeBased ? 'TIME_BASED' : 'CREDIT_BASED';
  const credits = Number(document.getElementById('createMemberCredits')?.value || 12);
  const durationDays = Number(document.getElementById('createMemberDurationDays')?.value || 30);
  const startDate = isTimeBased ? (document.getElementById('createMemberStartDate')?.value || null) : null;
  const password = document.getElementById('createMemberPassword')?.value;

  if (!fullName || !phone) {
    showToast('Eksik Bilgi', 'Üye adı ve telefon numarası zorunludur.', false);
    return;
  }

  let pkgName;
  if (isTimeBased) {
    if (durationDays >= 365) pkgName = '1 Yıllık Süreli Paket';
    else if (durationDays >= 180) pkgName = '6 Aylık Süreli Paket';
    else if (durationDays >= 90) pkgName = '3 Aylık Süreli Paket';
    else if (durationDays >= 30) pkgName = '1 Aylık (30 Gün) Süreli Paket';
    else pkgName = `${durationDays} Günlük Süreli Paket`;
  } else {
    pkgName = `${credits} Seanslık Paket`;
  }

  try {
    const res = await fetch('/api/admin/create-member', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${state.adminToken}`
      },
      body: JSON.stringify({
        fullName,
        phone,
        package: pkgName,
        packageType,
        totalCredits: isTimeBased ? 999 : credits,
        durationDays: isTimeBased ? durationDays : 365,
        startDate,
        password
      })
    });

    const data = await res.json();
    if (data.success) {
      showToast('Üye Oluşturuldu! 💎', `${data.member.fullName} başarıyla kulübe kaydedildi.`);
      closeCreateMemberModal();
      document.getElementById('createMemberForm')?.reset();
      const radioCredits = document.getElementById('radioTypeCredits');
      if (radioCredits) radioCredits.checked = true;
      updateCreateMemberTypeUI('CREDIT_BASED');
      initCreateMemberDateControls();
      loadAdminMembers();
    } else {
      showToast('Hata', data.message || 'Üye oluşturulamadı.', false);
    }
  } catch (err) {
    showToast('Hata', err.message, false);
  }
}

// A4 Desk Poster Modal & Print Operations
window.openA4PrintPoster = function () {
  const modal = document.getElementById('a4PosterModalOverlay');
  if (modal) {
    modal.classList.add('active');
  }
};

window.closeA4PrintPoster = function () {
  const modal = document.getElementById('a4PosterModalOverlay');
  if (modal) {
    modal.classList.remove('active');
  }
};

window.triggerNativePrint = function () {
  window.print();
};

window.openA4StandaloneWindow = function () {
  const printWin = window.open('', '_blank', 'width=800,height=900');
  if (!printWin) {
    window.print();
    return;
  }
  const printableArea = document.getElementById('a4PrintableArea');
  const printableContent = printableArea ? printableArea.innerHTML : '';

  printWin.document.write(`<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <title>Fit Queen Club - A4 Masa QR Kodu</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #ffffff;
      color: #111111;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 20px;
    }
    .print-bar {
      margin-bottom: 24px;
      text-align: center;
    }
    .print-bar button {
      background: #d4af37;
      color: #0f0717;
      border: none;
      padding: 14px 28px;
      font-size: 16px;
      font-weight: 800;
      border-radius: 8px;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(212, 175, 55, 0.4);
    }
    .poster-sheet {
      width: 100%;
      max-width: 580px;
      border: 4px double #d4af37;
      border-radius: 16px;
      padding: 36px 24px;
      text-align: center;
      background: #ffffff;
    }
    @media print {
      .print-bar { display: none !important; }
      body { padding: 0; min-height: auto; }
      .poster-sheet { border: 4px double #000; box-shadow: none; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <button onclick="window.print()">🖨️ Yazıcıdan Çıkar / PDF Olarak Kaydet</button>
  </div>
  <div class="poster-sheet">
    ${printableContent}
  </div>
  <script>
    setTimeout(function() { window.print(); }, 400);
  </script>
</body>
</html>`);
  printWin.document.close();
};

// Reset Password Modal Operations
window.openResetPasswordModal = function (memberId) {
  const member = state.adminMembers.find((m) => m.id === memberId);
  if (!member) return;
  state.selectedMemberForReset = member;

  const title = document.getElementById('resetPasswordMemberTitle');
  const sub = document.getElementById('resetPasswordMemberSubtitle');
  const idInput = document.getElementById('resetPasswordMemberId');
  const passInput = document.getElementById('resetPasswordInput');

  if (title) title.textContent = `🔑 ${member.fullName} — Şifre Sıfırla`;
  if (sub) sub.textContent = `Telefon: ${member.phone} • Paket: ${member.package}`;
  if (idInput) idInput.value = member.id;
  if (passInput) passInput.value = 'FitQueen2026!';

  const modal = document.getElementById('resetPasswordModalOverlay');
  if (modal) modal.classList.add('active');
};

function closeResetPasswordModal() {
  const modal = document.getElementById('resetPasswordModalOverlay');
  if (modal) modal.classList.remove('active');
  state.selectedMemberForReset = null;
}

async function submitResetPassword(e) {
  e.preventDefault();
  const memberId = document.getElementById('resetPasswordMemberId')?.value;
  const newPassword = document.getElementById('resetPasswordInput')?.value.trim();

  if (!memberId || !newPassword) {
    showToast('Eksik Bilgi', 'Lütfen yeni şifre belirleyiniz.', false);
    return;
  }

  try {
    const res = await fetch('/api/admin/reset-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${state.adminToken}`
      },
      body: JSON.stringify({
        memberId,
        newPassword
      })
    });

    const data = await res.json();
    if (data.success) {
      showToast('Şifre Güncellendi! 🔑', data.message);
      closeResetPasswordModal();
    } else {
      showToast('Hata', data.message || 'Şifre güncellenemedi.', false);
    }
  } catch (err) {
    showToast('Hata', err.message, false);
  }
}

// Trigger Manual Gate Relay (Admin - Protected)
async function triggerManualRelay() {
  if (!state.adminToken) {
    showToast('Yetkisiz İşlem', 'Yönetici oturumu açılmalıdır.', false);
    return;
  }

  try {
    const res = await fetch('/api/admin/trigger-relay', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${state.adminToken}`
      },
      body: JSON.stringify({ gateId: 'resepsiyon-masasi', durationMs: 500, adminName: 'İrfan Görgenç' })
    });

    if (res.status === 401) {
      logoutAdmin();
      showToast('Oturum Süresi Doldu', 'Yeniden giriş yapınız.', false);
      return;
    }

    const data = await res.json();
    if (data.success) {
      showToast('Misafir Girişi Onaylandı! 👑', 'Manuel geçiş kaydı resepsiyon defterine işlendi.');
    }
  } catch (err) {
    showToast('Hata', err.message, false);
  }
}

// ==========================================
// Real-Time SSE Reception Dashboard Stream
// ==========================================
function initRealtimeStream() {
  if (state.sseSource) {
    state.sseSource.close();
  }

  state.sseSource = new EventSource('/api/reception/events');

  state.sseSource.addEventListener('connected', () => {
    const statusElem = document.getElementById('sseStatusText');
    if (statusElem) statusElem.textContent = '🟢 Canlı Soket Bağlı';
  });

  state.sseSource.addEventListener('MEMBER_ENTRY', (e) => {
    const data = JSON.parse(e.data);
    audioNotifier.playSuccessChime();
    const isTime = data.member && (data.member.packageType === 'TIME_BASED' || data.member.packageType === 'UNLIMITED');
    const expiryStr = data.member && data.member.expiresAt ? new Date(data.member.expiresAt).toLocaleDateString('tr-TR') : 'Süresiz';

    if (isTime) {
      prependLiveCard({
        type: 'granted',
        icon: '✅',
        title: `${data.member.fullName} Giriş Yaptı`,
        desc: `Paket: ${data.member.package} | Süreli Üyelik`,
        badge: `Bitiş: ${expiryStr}`,
        time: formatDateTime(data.timestamp)
      });
      showToast('Üye Girişi', `${data.member.fullName} salona girdi (Bitiş Tarihi: ${expiryStr})`);
    } else {
      prependLiveCard({
        type: 'granted',
        icon: '✅',
        title: `${data.member.fullName} Giriş Yaptı`,
        desc: `Paket: ${data.member.package} | 1 Hak Düşüldü`,
        badge: `Kalan: ${data.remainingCredits} Seans`,
        time: formatDateTime(data.timestamp)
      });
      showToast('Üye Girişi', `${data.member.fullName} salona girdi (Kalan: ${data.remainingCredits})`);
    }
    if (state.adminToken) loadAdminMembers();
  });

  state.sseSource.addEventListener('ACCESS_DENIED', (e) => {
    const data = JSON.parse(e.data);
    audioNotifier.playWarningChime();
    const name = data.member ? data.member.fullName : 'Kayıtsız Ziyaretçi';
    prependLiveCard({
      type: 'denied',
      icon: '🚨',
      title: `Geçiş Reddedildi: ${name}`,
      desc: data.message || 'Yetki bulunamadı veya süre/hak tükendi.',
      badge: 'Giriş İzni Yok',
      time: formatDateTime(data.timestamp)
    });
    showToast('Geçiş Engellendi 🚨', `${name} salona giremedi: ${data.message}`, false);
  });

  state.sseSource.addEventListener('CREDIT_UPDATED', (e) => {
    const data = JSON.parse(e.data);
    audioNotifier.playSuccessChime();
    const isTime = data.member && (data.member.packageType === 'TIME_BASED' || data.member.packageType === 'UNLIMITED');

    if (isTime) {
      const expiryStr = data.member.expiresAt ? new Date(data.member.expiresAt).toLocaleDateString('tr-TR') : '';
      prependLiveCard({
        type: 'topup',
        icon: '⏳',
        title: `Süre Uzatıldı: ${data.member.fullName}`,
        desc: `+${data.addedCredits} Gün eklendi. Yeni Bitiş Tarihi: ${expiryStr}`,
        badge: `+${data.addedCredits} Gün`,
        time: formatDateTime(data.timestamp)
      });
    } else {
      prependLiveCard({
        type: 'topup',
        icon: '💎',
        title: `Ekstra Hak Eklendi: ${data.member.fullName}`,
        desc: `+${data.addedCredits} Seans tanımlandı. Yeni toplam: ${data.remainingCredits}`,
        badge: `+${data.addedCredits} Hak`,
        time: formatDateTime(data.timestamp)
      });
    }
    if (state.adminToken) loadAdminMembers();
  });

  state.sseSource.addEventListener('MANUAL_GATE_OPEN', (e) => {
    const data = JSON.parse(e.data);
    audioNotifier.playSuccessChime();
    prependLiveCard({
      type: 'manual',
      icon: '🚪',
      title: 'Manuel Giriş Onaylandı',
      desc: `${data.adminName} tarafından misafir geçişi onaylandı.`,
      badge: 'Yetkili Onayı',
      time: formatDateTime(data.timestamp)
    });
  });

  state.sseSource.addEventListener('VISITOR_LEAD', (e) => {
    const data = JSON.parse(e.data);
    audioNotifier.playWarningChime();
    prependLiveCard({
      type: 'topup',
      icon: '🔔',
      title: 'Kapıda Yeni Misafir!',
      desc: `${data.lead.fullName} (${data.lead.phone}) tanışma formu doldurdu.`,
      badge: 'Potansiyel Üye',
      time: formatDateTime(data.timestamp)
    });
  });

  state.sseSource.onerror = () => {
    const statusElem = document.getElementById('sseStatusText');
    if (statusElem) statusElem.textContent = '🟡 Yeniden Bağlanıyor...';
  };
}

function prependLiveCard({ type, icon, title, desc, badge, time }) {
  const container = document.getElementById('liveStreamCards');
  if (!container) return;

  const card = document.createElement('div');
  card.className = `live-event-card ${type}`;
  card.innerHTML = `
    <div class="live-card-icon">${icon}</div>
    <div class="live-card-body" style="flex: 1;">
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <h4>${title}</h4>
        <span style="font-size: 0.75rem; font-weight: 700; color: #f59e0b; background: rgba(245, 158, 11, 0.15); padding: 2px 8px; border-radius: 10px;">${badge}</span>
      </div>
      <p>${desc}</p>
      <div class="live-card-time">🕒 ${time}</div>
    </div>
  `;

  container.insertBefore(card, container.firstChild);
  if (container.children.length > 30) {
    container.removeChild(container.lastChild);
  }
}

// Visitor Form Submission (with Honeypot)
async function submitVisitorLead(e) {
  e.preventDefault();
  const name = document.getElementById('visitorName').value;
  const phone = document.getElementById('visitorPhone').value;
  const note = document.getElementById('visitorNote').value;
  const honeypot = (document.getElementById('visitorHoneypot')?.value || '').trim();

  try {
    const res = await fetch('/api/visitor/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: name, phone, note, honeypot })
    });
    const data = await res.json();
    if (data.success) {
      showToast('Talebiniz Alındı! 👑', 'Resepsiyon görevlimiz sizi kapıda karşılayacaktır.');
      document.getElementById('visitorForm').reset();
    } else {
      showToast('Hata', data.message, false);
    }
  } catch (err) {
    showToast('Hata', err.message, false);
  }
}

// ==========================================
// Initialization on DOM Ready
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  // Navigation tabs
  document.querySelectorAll('.nav-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTab(btn.getAttribute('data-tab'));
    });
  });

  // Member Login Form
  const memberLoginForm = document.getElementById('memberLoginForm');
  if (memberLoginForm) {
    memberLoginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const phone = document.getElementById('loginPhoneInput').value.trim();
      const password = document.getElementById('loginPasswordInput').value;
      const captchaInput = document.getElementById('loginCaptchaInput');
      const captchaCode = captchaInput ? captchaInput.value.trim() : '';
      if (!phone || !password) {
        showToast('Eksik Bilgi', 'Telefon numarası ve şifre zorunludur.', false);
        return;
      }
      submitMemberLogin(phone, password, captchaCode);
    });
  }

  // Member Captcha Refresh
  const btnRefreshMemberCaptcha = document.getElementById('btnRefreshMemberCaptcha');
  if (btnRefreshMemberCaptcha) {
    btnRefreshMemberCaptcha.addEventListener('click', loadMemberCaptcha);
  }

  // Member Logout Button
  const btnMemberLogout = document.getElementById('btnMemberLogout');
  if (btnMemberLogout) {
    btnMemberLogout.addEventListener('click', logoutMember);
  }

  // Demo User Quick Fill Buttons
  document.querySelectorAll('.demo-user-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const phone = btn.getAttribute('data-phone');
      const password = btn.getAttribute('data-password');
      const phoneInput = document.getElementById('loginPhoneInput');
      const passInput = document.getElementById('loginPasswordInput');

      if (phoneInput && phone) phoneInput.value = phone;
      if (passInput && password) passInput.value = password;
      showToast('Demo Bilgileri Dolduruldu', 'Giriş butonuna basarak anında oturum açabilirsiniz.');
    });
  });

  // Admin Login Form
  const adminLoginForm = document.getElementById('adminLoginForm');
  if (adminLoginForm) {
    adminLoginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const phone = document.getElementById('adminPhoneInput').value.trim();
      const password = document.getElementById('adminPasswordInput').value;
      const captchaInput = document.getElementById('adminCaptchaInput');
      const captchaCode = captchaInput ? captchaInput.value.trim() : '';
      if (!phone || !password) {
        showToast('Eksik Bilgi', 'Telefon numarası ve şifre zorunludur.', false);
        return;
      }
      submitAdminLogin(phone, password, captchaCode);
    });
  }

  // Admin Captcha Refresh
  const btnRefreshAdminCaptcha = document.getElementById('btnRefreshAdminCaptcha');
  if (btnRefreshAdminCaptcha) {
    btnRefreshAdminCaptcha.addEventListener('click', loadAdminCaptcha);
  }

  // Admin Logout Button
  const btnAdminLogout = document.getElementById('btnAdminLogout');
  if (btnAdminLogout) {
    btnAdminLogout.addEventListener('click', logoutAdmin);
  }

  // Admin Demo Fill Button
  const btnFillAdminDemo = document.getElementById('btnFillAdminDemo');
  if (btnFillAdminDemo) {
    btnFillAdminDemo.addEventListener('click', () => {
      const phoneInput = document.getElementById('adminPhoneInput');
      const passInput = document.getElementById('adminPasswordInput');

      if (phoneInput) phoneInput.value = '05332922323';
      if (passInput) passInput.value = 'Irfan2026!';
      showToast('İrfan Görgenç Bilgileri Dolduruldu', 'Yönetici oturumu aç butonuna basabilirsiniz.');
    });
  }

  // Member Stationary QR Scanner Events
  const btnOpenMemberScanner = document.getElementById('btnOpenMemberScanner');
  if (btnOpenMemberScanner) {
    btnOpenMemberScanner.addEventListener('click', openMemberScanner);
  }

  const memberQrScannerClose = document.getElementById('memberQrScannerClose');
  if (memberQrScannerClose) {
    memberQrScannerClose.addEventListener('click', closeMemberScanner);
  }

  const btnStopMemberScanner = document.getElementById('btnStopMemberScanner');
  if (btnStopMemberScanner) {
    btnStopMemberScanner.addEventListener('click', closeMemberScanner);
  }

  const btnSimulateDeskScan = document.getElementById('btnSimulateDeskScan');
  if (btnSimulateDeskScan) {
    btnSimulateDeskScan.addEventListener('click', () => {
      memberCheckinDeskQr();
    });
  }

  const btnConfirmDeskScan = document.getElementById('btnConfirmDeskScan');
  if (btnConfirmDeskScan) {
    btnConfirmDeskScan.addEventListener('click', () => {
      memberCheckinDeskQr();
    });
  }

  // Admin Create Member Modal Events
  const btnOpenCreateMemberModal = document.getElementById('btnOpenCreateMemberModal');
  if (btnOpenCreateMemberModal) {
    btnOpenCreateMemberModal.addEventListener('click', openCreateMemberModal);
  }

  const createMemberModalClose = document.getElementById('createMemberModalClose');
  if (createMemberModalClose) {
    createMemberModalClose.addEventListener('click', closeCreateMemberModal);
  }

  const createMemberForm = document.getElementById('createMemberForm');
  if (createMemberForm) {
    createMemberForm.addEventListener('submit', submitCreateMember);
  }

  // Package Type Selector & Quick Value Buttons in Create Member Modal
  const radioTypeCredits = document.getElementById('radioTypeCredits');
  const radioTypeDuration = document.getElementById('radioTypeDuration');
  if (radioTypeCredits) {
    radioTypeCredits.addEventListener('change', () => updateCreateMemberTypeUI('CREDIT_BASED'));
  }
  if (radioTypeDuration) {
    radioTypeDuration.addEventListener('change', () => updateCreateMemberTypeUI('TIME_BASED'));
  }

  document.querySelectorAll('.quick-credit-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById('createMemberCredits');
      if (input && btn.dataset.credits) input.value = btn.dataset.credits;
    });
  });

  document.querySelectorAll('.quick-duration-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById('createMemberDurationDays');
      if (input && btn.dataset.days) {
        input.value = btn.dataset.days;
        input.dispatchEvent(new Event('input'));
      }
    });
  });

  initCreateMemberDateControls();

  // A4 Poster Modal Events
  const btnPrintA4Poster = document.getElementById('btnPrintA4Poster');
  if (btnPrintA4Poster) {
    btnPrintA4Poster.addEventListener('click', (e) => {
      e.preventDefault();
      openA4PrintPoster();
    });
  }

  const a4PosterModalClose = document.getElementById('a4PosterModalClose');
  if (a4PosterModalClose) {
    a4PosterModalClose.addEventListener('click', closeA4PrintPoster);
  }

  // Admin Reset Password Modal Events
  const resetPasswordModalClose = document.getElementById('resetPasswordModalClose');
  if (resetPasswordModalClose) {
    resetPasswordModalClose.addEventListener('click', closeResetPasswordModal);
  }

  const resetPasswordForm = document.getElementById('resetPasswordForm');
  if (resetPasswordForm) {
    resetPasswordForm.addEventListener('submit', submitResetPassword);
  }

  const btnQuickPassDefault = document.getElementById('btnQuickPassDefault');
  if (btnQuickPassDefault) {
    btnQuickPassDefault.addEventListener('click', () => {
      const input = document.getElementById('resetPasswordInput');
      if (input) input.value = 'FitQueen2026!';
    });
  }

  const btnQuickPassRandom = document.getElementById('btnQuickPassRandom');
  if (btnQuickPassRandom) {
    btnQuickPassRandom.addEventListener('click', () => {
      const input = document.getElementById('resetPasswordInput');
      if (input) input.value = 'Queen' + Math.floor(1000 + Math.random() * 9000) + '!';
    });
  }

  // Admin Manual Gate / Guest button
  const manualGateBtn = document.getElementById('btnManualGateOpen');
  if (manualGateBtn) {
    manualGateBtn.addEventListener('click', triggerManualRelay);
  }

  // Admin QR Scanner Form
  const adminScanForm = document.getElementById('adminScanForm');
  if (adminScanForm) {
    adminScanForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('adminScanInput');
      if (!input) return;
      const val = input.value.trim();
      if (val) {
        adminCheckinMember(val);
        input.value = '';
        input.focus();
      }
    });
  }

  // Admin Camera Toggle & Close Buttons
  const btnToggleAdminCamera = document.getElementById('btnToggleAdminCamera');
  if (btnToggleAdminCamera) {
    btnToggleAdminCamera.addEventListener('click', toggleAdminCamera);
  }

  const btnCloseAdminCamera = document.getElementById('btnCloseAdminCamera');
  if (btnCloseAdminCamera) {
    btnCloseAdminCamera.addEventListener('click', stopAdminCamera);
  }

  // Topup modal events
  const closeBtn = document.getElementById('topupModalClose');
  if (closeBtn) closeBtn.addEventListener('click', closeTopupModal);

  const submitTopupBtn = document.getElementById('btnSubmitTopup');
  if (submitTopupBtn) submitTopupBtn.addEventListener('click', submitTopup);

  // Quick increment buttons in modal
  document.querySelectorAll('.quick-count-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const add = parseInt(btn.getAttribute('data-add'), 10);
      const input = document.getElementById('topupCountInput');
      input.value = add;
    });
  });

  // Visitor Lead Form
  const visitorForm = document.getElementById('visitorForm');
  if (visitorForm) {
    visitorForm.addEventListener('submit', submitVisitorLead);
  }

  // Preload initial captchas
  loadMemberCaptcha();
  loadAdminCaptcha();

  // Initialize Real-Time SSE
  initRealtimeStream();

  // Handle QR Checkin query parameter from poster scan (e.g. ?action=club-checkin)
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('action') === 'club-checkin') {
    switchTab('portal');
    if (state.currentMember) {
      const promptBox = document.getElementById('memberDeskScanPrompt');
      if (promptBox) promptBox.style.display = 'block';
    } else {
      const deskNotice = document.getElementById('loginDeskScanNotice');
      if (deskNotice) deskNotice.style.display = 'block';
      state.pendingDeskCheckin = true;
    }
  }
});
