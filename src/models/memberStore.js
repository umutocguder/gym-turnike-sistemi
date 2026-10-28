/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword, verifyPassword } from '../securityService.js';
import { supabaseService } from '../services/supabaseService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../../data');
const MEMBERS_FILE = path.join(DATA_DIR, 'fitqueen_members.json');
const ATTENDANCE_FILE = path.join(DATA_DIR, 'attendance_logs.json');

// Precomputed Salted Hash generator helper for initial seeds
function seedUser(id, fullName, phone, rawPassword, pkg, pkgType, total, remaining, role = 'MEMBER', expiresDays = 45, status = 'ACTIVE') {
  const { hash, salt } = hashPassword(rawPassword);
  const normalizedName = fullName
    .replace(/ş/gi, 's')
    .replace(/ç/gi, 'c')
    .replace(/ğ/gi, 'g')
    .replace(/ü/gi, 'u')
    .replace(/ö/gi, 'o')
    .replace(/ı/gi, 'i')
    .replace(/İ/gi, 'I')
    .replace(/[^a-zA-Z0-9]/g, '');
  const shortId = id.replace('fqc-', '');

  return {
    id,
    fullName,
    phone: phone.replace(/\D/g, ''),
    passwordHash: hash,
    salt,
    package: pkg,
    packageType: pkgType,
    totalCredits: total,
    remainingCredits: remaining,
    expiresAt: Date.now() + expiresDays * 24 * 60 * 60 * 1000,
    startsAt: Date.now() - 30 * 24 * 60 * 60 * 1000,
    hasUnpaidDebt: false,
    status,
    qrCode: `FQC-MEMBER-${normalizedName}-${shortId}`,
    role,
    createdAt: Date.now() - 30 * 24 * 60 * 60 * 1000
  };
}

const INITIAL_MEMBERS = [
  seedUser('fqc-101', 'Ayşe Yılmaz', '05321112233', 'Ayse123!', '12 Seanslık Paket', 'CREDIT_BASED', 12, 8, 'MEMBER', 45, 'ACTIVE'),
  seedUser('fqc-102', 'Zeynep Kaya', '05334445566', 'Zeynep123!', '20 Seanslık Paket', 'CREDIT_BASED', 20, 14, 'MEMBER', 60, 'ACTIVE'),
  seedUser('fqc-103', 'Fatma Çelik', '05357778899', 'Fatma123!', '8 Seanslık Paket', 'CREDIT_BASED', 8, 1, 'MEMBER', 15, 'ACTIVE'),
  seedUser('fqc-104', 'Merve Demir', '05429990011', 'Merve123!', '10 Seanslık Paket', 'CREDIT_BASED', 10, 0, 'MEMBER', 10, 'DEPLETED'),
  seedUser('fqc-105', 'Elif Arı', '05383334455', 'Elif123!', '1 Aylık (30 Gün) Süreli Paket', 'TIME_BASED', 999, 999, 'MEMBER', 30, 'ACTIVE'),
  seedUser('fqc-admin', 'İrfan Görgenç (Yönetici)', '05332922323', 'Irfan2026!', 'Kulüp Sahibi & Yönetim VIP', 'UNLIMITED', 9999, 9999, 'ADMIN', 365, 'ACTIVE')
];

const INITIAL_ATTENDANCE = [
  {
    id: 'att-1',
    memberId: 'fqc-101',
    memberName: 'Ayşe Yılmaz',
    phone: '05321112233',
    timestamp: Date.now() - 4 * 24 * 60 * 60 * 1000,
    deductedCredits: 1,
    remainingCredits: 10,
    gateId: 'turnike-1',
    method: 'QR_SCAN',
    status: 'GRANTED',
    note: 'Reformer Pilates Seansı Girişi'
  },
  {
    id: 'att-2',
    memberId: 'fqc-101',
    memberName: 'Ayşe Yılmaz',
    phone: '05321112233',
    timestamp: Date.now() - 2 * 24 * 60 * 60 * 1000,
    deductedCredits: 1,
    remainingCredits: 9,
    gateId: 'turnike-1',
    method: 'QR_SCAN',
    status: 'GRANTED',
    note: 'Reformer Pilates Seansı Girişi'
  },
  {
    id: 'att-3',
    memberId: 'fqc-101',
    memberName: 'Ayşe Yılmaz',
    phone: '05321112233',
    timestamp: Date.now() - 1 * 24 * 60 * 60 * 1000,
    deductedCredits: 1,
    remainingCredits: 8,
    gateId: 'turnike-1',
    method: 'QR_SCAN',
    status: 'GRANTED',
    note: 'Reformer Pilates Seansı Girişi'
  }
];

class MemberStore {
  constructor() {
    this.members = [];
    this.attendanceLogs = [];
    this.init();
  }

  init() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    if (fs.existsSync(MEMBERS_FILE)) {
      try {
        const raw = fs.readFileSync(MEMBERS_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        // Ensure salted passwords exist on all loaded members
        this.members = parsed.map((m) => {
          if (!m.passwordHash || !m.salt) {
            const fallbackPass = m.role === 'ADMIN' ? 'Irfan2026!' : 'FitQueen2026!';
            const { hash, salt } = hashPassword(fallbackPass);
            return { ...m, passwordHash: hash, salt };
          }
          return m;
        });
      } catch {
        this.members = JSON.parse(JSON.stringify(INITIAL_MEMBERS));
        this.persistMembers();
      }
    } else {
      this.members = JSON.parse(JSON.stringify(INITIAL_MEMBERS));
      this.persistMembers();
    }

    if (fs.existsSync(ATTENDANCE_FILE)) {
      try {
        const raw = fs.readFileSync(ATTENDANCE_FILE, 'utf-8');
        this.attendanceLogs = JSON.parse(raw);
      } catch {
        this.attendanceLogs = JSON.parse(JSON.stringify(INITIAL_ATTENDANCE));
        this.persistAttendance();
      }
    } else {
      this.attendanceLogs = JSON.parse(JSON.stringify(INITIAL_ATTENDANCE));
      this.persistAttendance();
    }
  }

  persistMembers() {
    try {
      fs.writeFileSync(MEMBERS_FILE, JSON.stringify(this.members, null, 2), 'utf-8');
    } catch (err) {
      console.error('[MemberStore] Failed to persist members:', err.message);
    }
  }

  persistAttendance() {
    try {
      fs.writeFileSync(ATTENDANCE_FILE, JSON.stringify(this.attendanceLogs, null, 2), 'utf-8');
    } catch (err) {
      console.error('[MemberStore] Failed to persist attendance:', err.message);
    }
  }

  getAllMembers() {
    return [...this.members];
  }

  getMemberById(id) {
    if (!id) return null;
    return this.members.find((m) => m.id === id) || null;
  }

  getMemberByPhone(phone) {
    if (!phone) return null;
    const cleanPhone = phone.replace(/\D/g, '');
    return (
      this.members.find((m) => {
        const cleanM = m.phone.replace(/\D/g, '');
        return cleanM === cleanPhone || cleanM.endsWith(cleanPhone) || cleanPhone.endsWith(cleanM);
      }) || null
    );
  }

  getMemberByQr(qrCode) {
    if (!qrCode) return null;
    const cleanQr = qrCode.trim();
    return this.members.find((m) => m.qrCode === cleanQr || m.id === cleanQr) || null;
  }

  /**
   * Password verification for member login
   */
  validateMemberCredentials(phone, password) {
    const member = this.getMemberByPhone(phone);
    if (!member) {
      return { success: false, member: null, message: 'Bu telefon numarası ile kayıtlı üye bulunamadı.' };
    }

    const isValid = verifyPassword(password, member.passwordHash, member.salt);
    if (!isValid) {
      return { success: false, member: null, message: 'Hatalı şifre girdiniz. Lütfen tekrar deneyiniz.' };
    }

    return { success: true, member, message: 'Giriş başarılı.' };
  }

  /**
   * Password verification for admin / reception login
   */
  validateAdminCredentials(phone, password) {
    const clean = phone.replace(/\D/g, '');
    const admin = this.members.find((m) => m.role === 'ADMIN' && m.phone.endsWith(clean));
    if (!admin) {
      return { success: false, admin: null, message: 'Yetkili yönetici kaydı bulunamadı.' };
    }

    const isValid = verifyPassword(password, admin.passwordHash, admin.salt);
    if (!isValid) {
      return { success: false, admin: null, message: 'Hatalı yönetici parolası girdiniz.' };
    }

    return { success: true, admin, message: 'Yönetici girişi onaylandı.' };
  }

  addMember(data) {
    const cleanPhone = (data.phone || '').replace(/\D/g, '');
    if (!cleanPhone) {
      throw new Error('Geçerli bir telefon numarası zorunludur.');
    }
    if (!data.fullName || data.fullName.trim().length === 0) {
      throw new Error('Üye adı ve soyadı zorunludur.');
    }

    const existing = this.getMemberByPhone(cleanPhone);
    if (existing) {
      throw new Error(`Bu telefon numarası ile kayıtlı üye zaten mevcut: ${existing.fullName}`);
    }

    const newId = `fqc-${Date.now().toString().slice(-4)}`;
    const rawPass = data.password || 'FitQueen2026!';
    const { hash, salt } = hashPassword(rawPass);

    const normalizedName = data.fullName
      .replace(/ş/gi, 's')
      .replace(/ç/gi, 'c')
      .replace(/ğ/gi, 'g')
      .replace(/ü/gi, 'u')
      .replace(/ö/gi, 'o')
      .replace(/ı/gi, 'i')
      .replace(/İ/gi, 'I')
      .replace(/[^a-zA-Z0-9]/g, '');

    const isDuration = data.packageType === 'TIME_BASED' || data.packageType === 'UNLIMITED';
    const packageType = isDuration ? 'TIME_BASED' : 'CREDIT_BASED';

    let startsAt = Date.now();
    if (data.startDate) {
      const parsed = new Date(data.startDate).getTime();
      if (!Number.isNaN(parsed)) {
        startsAt = parsed;
      }
    } else if (data.startsAt) {
      startsAt = Number(data.startsAt);
    }

    let totalCredits;
    let remainingCredits;
    let durationDays;
    let expiresAt;
    let pkg;

    if (packageType === 'TIME_BASED') {
      durationDays = Number(data.durationDays || 30);
      totalCredits = 999;
      remainingCredits = 999;
      expiresAt = data.expiresAt || (startsAt + durationDays * 24 * 60 * 60 * 1000);
      if (data.package) {
        pkg = data.package;
      } else if (durationDays >= 365) {
        pkg = '1 Yıllık Süreli Paket';
      } else if (durationDays >= 180) {
        pkg = '6 Aylık Süreli Paket';
      } else if (durationDays >= 90) {
        pkg = '3 Aylık Süreli Paket';
      } else if (durationDays >= 30) {
        pkg = '1 Aylık (30 Gün) Süreli Paket';
      } else {
        pkg = `${durationDays} Günlük Süreli Paket`;
      }
    } else {
      totalCredits = Number(data.totalCredits || 12);
      remainingCredits = totalCredits;
      durationDays = Number(data.durationDays || 365);
      expiresAt = data.expiresAt || (startsAt + durationDays * 24 * 60 * 60 * 1000);
      pkg = data.package || `${totalCredits} Seanslık Paket`;
    }

    const initialStatus = startsAt > Date.now() ? 'SCHEDULED' : 'ACTIVE';

    const newMember = {
      id: newId,
      fullName: data.fullName.trim(),
      phone: cleanPhone,
      passwordHash: hash,
      salt,
      package: pkg,
      packageType,
      durationDays,
      totalCredits,
      remainingCredits,
      startsAt,
      expiresAt,
      hasUnpaidDebt: false,
      status: initialStatus,
      qrCode: `FQC-MEMBER-${normalizedName}-${newId.replace('fqc-', '')}`,
      role: 'MEMBER',
      createdAt: Date.now()
    };
    this.members.push(newMember);
    this.persistMembers();

    // Async sync to Supabase if configured
    supabaseService.syncMember(newMember).catch(() => {});

    return newMember;
  }

  resetPassword(identifier, newPassword) {
    const member = this.getMemberById(identifier) || this.getMemberByPhone(identifier);
    if (!member) {
      throw new Error(`Üye bulunamadı: ${identifier}`);
    }
    if (!newPassword || newPassword.trim().length < 6) {
      throw new Error('Yeni şifre en az 6 karakter olmalıdır.');
    }

    const { hash, salt } = hashPassword(newPassword.trim());
    member.passwordHash = hash;
    member.salt = salt;
    this.persistMembers();

    // Async sync to Supabase if configured
    supabaseService.syncMember(member).catch(() => {});

    return {
      success: true,
      member,
      message: 'Şifre başarıyla güncellendi.'
    };
  }

  addCredits(memberId, count, note = 'Yönetici Ekstra Hak Tanımladı', adminName = 'İrfan Görgenç') {
    const member = this.getMemberById(memberId);
    if (!member) {
      throw new Error(`Member not found: ${memberId}`);
    }

    const added = Number(count);
    if (Number.isNaN(added) || added <= 0) {
      throw new Error('Credit amount must be a positive number');
    }

    const isTime = member.packageType === 'TIME_BASED' || member.packageType === 'UNLIMITED';

    if (isTime) {
      const now = Date.now();
      const oldExpiresAt = member.expiresAt || now;
      // If current expiresAt is in the future, extend it from that future date; otherwise start from today
      const baseTime = (member.expiresAt && member.expiresAt > now) ? member.expiresAt : now;
      const addedMs = added * 24 * 60 * 60 * 1000;
      member.expiresAt = baseTime + addedMs;
      member.durationDays = (member.durationDays || 0) + added;
      member.status = 'ACTIVE';
      this.persistMembers();

      // Async sync to Supabase if configured
      supabaseService.syncMember(member).catch(() => {});

      const logEntry = {
        id: `extend-${Date.now()}`,
        memberId: member.id,
        memberName: member.fullName,
        phone: member.phone,
        timestamp: Date.now(),
        type: 'ADMIN_SUBSCRIPTION_EXTEND',
        addedDays: added,
        oldExpiresAt,
        newExpiresAt: member.expiresAt,
        performedBy: adminName,
        note: note || `Yönetici üyelik süresini ${added} gün uzattı`
      };

      return {
        member,
        addedCredits: added,
        addedDays: added,
        remainingCredits: member.remainingCredits,
        expiresAt: member.expiresAt,
        isTimeBased: true,
        logEntry
      };
    }

    const prevCredits = member.remainingCredits;
    member.remainingCredits += added;
    member.totalCredits += added;
    if (member.status === 'DEPLETED' && member.remainingCredits > 0) {
      member.status = 'ACTIVE';
    }
    this.persistMembers();

    // Async sync to Supabase if configured
    supabaseService.syncMember(member).catch(() => {});

    const logEntry = {
      id: `topup-${Date.now()}`,
      memberId: member.id,
      memberName: member.fullName,
      phone: member.phone,
      timestamp: Date.now(),
      type: 'ADMIN_CREDIT_TOPUP',
      addedCredits: added,
      previousCredits: prevCredits,
      remainingCredits: member.remainingCredits,
      performedBy: adminName,
      note
    };

    return {
      member,
      addedCredits: added,
      remainingCredits: member.remainingCredits,
      isTimeBased: false,
      logEntry
    };
  }

  recordAttendance({ memberId, gateId = 'turnike-1', method = 'QR_SCAN' }) {
    const member = this.getMemberById(memberId);
    if (!member) {
      return {
        success: false,
        reason: 'UNKNOWN_MEMBER',
        message: 'Kayıtsız misafir — Resepsiyona yönlendirildi.',
        member: null
      };
    }

    const now = Date.now();

    // 1. Debt check
    if (member.hasUnpaidDebt || member.paymentStatus === 'OVERDUE') {
      return {
        success: false,
        reason: 'DENIED_UNPAID',
        message: 'Aidat/bakiye borcu bulunmaktadır. Resepsiyona başvurunuz.',
        member
      };
    }

    // 2. Start date check (future-dated / scheduled membership)
    if (member.startsAt && now < member.startsAt) {
      const startDateStr = new Date(member.startsAt).toLocaleDateString('tr-TR');
      return {
        success: false,
        reason: 'DENIED_NOT_STARTED',
        message: `Üyeliğiniz henüz başlamamıştır. Başlangıç Tarihi: ${startDateStr}`,
        member
      };
    }

    // 3. Expiration check
    if (member.expiresAt && now > member.expiresAt) {
      return {
        success: false,
        reason: 'DENIED_EXPIRED',
        message: 'Paket süreniz dolmuştur. Yenileme için resepsiyona başvurunuz.',
        member
      };
    }

    // 4. Credit deduction check
    if (member.packageType === 'CREDIT_BASED') {
      if (member.remainingCredits <= 0) {
        return {
          success: false,
          reason: 'NO_CREDITS_LEFT',
          message: 'Kalan seans hakkınız tükenmiştir — Lütfen resepsiyondan paket yenileyiniz.',
          member
        };
      }

      // Deduct 1 credit
      member.remainingCredits -= 1;
      if (member.remainingCredits === 0) {
        member.status = 'DEPLETED';
      }
    }

    member.lastEntryAt = now;
    this.persistMembers();

    const isTime = member.packageType === 'TIME_BASED' || member.packageType === 'UNLIMITED';
    const expiryFormatted = member.expiresAt ? new Date(member.expiresAt).toLocaleDateString('tr-TR') : 'Süresiz';
    const noteText = isTime
      ? `${member.package} — Süreli Üyelik Girişi (Bitiş: ${expiryFormatted})`
      : `${member.package} — Geçiş Onaylandı`;

    // Save attendance log
    const logId = `att-${Date.now()}`;
    const logEntry = {
      id: logId,
      memberId: member.id,
      memberName: member.fullName,
      phone: member.phone,
      timestamp: now,
      deductedCredits: isTime ? 0 : 1,
      remainingCredits: member.remainingCredits,
      gateId,
      method,
      status: 'GRANTED',
      note: noteText
    };

    this.attendanceLogs.unshift(logEntry);
    this.persistAttendance();

    // Async sync to Supabase if configured
    supabaseService.syncAttendance(logEntry).catch(() => {});
    supabaseService.syncMember(member).catch(() => {});

    const welcomeMsg = isTime
      ? `Hoş geldiniz Sayın ${member.fullName}! Üyelik Bitiş Tarihi: ${expiryFormatted}`
      : `Hoş geldiniz Sayın ${member.fullName}! İyi antrenmanlar dileriz.`;

    return {
      success: true,
      reason: 'GRANTED',
      message: welcomeMsg,
      member,
      remainingCredits: member.remainingCredits,
      attendanceLog: logEntry
    };
  }

  getAttendanceHistory(memberId) {
    if (!memberId) return [];
    return this.attendanceLogs
      .filter((log) => log.memberId === memberId)
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  getRecentLogs(limit = 50) {
    return this.attendanceLogs.slice(0, limit);
  }

  resetToDefault() {
    this.members = JSON.parse(JSON.stringify(INITIAL_MEMBERS));
    this.attendanceLogs = JSON.parse(JSON.stringify(INITIAL_ATTENDANCE));
    this.persistMembers();
    this.persistAttendance();
  }
}

export const memberStore = new MemberStore();
