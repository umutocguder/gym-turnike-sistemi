/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../../data');
const MEMBERS_FILE = path.join(DATA_DIR, 'fitqueen_members.json');
const ATTENDANCE_FILE = path.join(DATA_DIR, 'attendance_logs.json');

const INITIAL_MEMBERS = [
  {
    id: 'fqc-101',
    fullName: 'Ayşe Yılmaz',
    phone: '05321112233',
    package: '12 Seans Reformer Pilates',
    packageType: 'CREDIT_BASED',
    totalCredits: 12,
    remainingCredits: 8,
    expiresAt: Date.now() + 45 * 24 * 60 * 60 * 1000,
    hasUnpaidDebt: false,
    status: 'ACTIVE',
    qrCode: 'FQC-MEMBER-AyseYilmaz-101',
    role: 'MEMBER',
    createdAt: Date.now() - 30 * 24 * 60 * 60 * 1000
  },
  {
    id: 'fqc-102',
    fullName: 'Zeynep Kaya',
    phone: '05334445566',
    package: '20 Seans Spinning & Zumba',
    packageType: 'CREDIT_BASED',
    totalCredits: 20,
    remainingCredits: 14,
    expiresAt: Date.now() + 60 * 24 * 60 * 60 * 1000,
    hasUnpaidDebt: false,
    status: 'ACTIVE',
    qrCode: 'FQC-MEMBER-ZeynepKaya-102',
    role: 'MEMBER',
    createdAt: Date.now() - 20 * 24 * 60 * 60 * 1000
  },
  {
    id: 'fqc-103',
    fullName: 'Fatma Çelik',
    phone: '05357778899',
    package: '8 Seans Mat Pilates',
    packageType: 'CREDIT_BASED',
    totalCredits: 8,
    remainingCredits: 1,
    expiresAt: Date.now() + 15 * 24 * 60 * 60 * 1000,
    hasUnpaidDebt: false,
    status: 'ACTIVE',
    qrCode: 'FQC-MEMBER-FatmaCelik-103',
    role: 'MEMBER',
    createdAt: Date.now() - 10 * 24 * 60 * 60 * 1000
  },
  {
    id: 'fqc-104',
    fullName: 'Merve Demir',
    phone: '05429990011',
    package: '10 Seans VIP Stüdyo & PT',
    packageType: 'CREDIT_BASED',
    totalCredits: 10,
    remainingCredits: 0,
    expiresAt: Date.now() + 10 * 24 * 60 * 60 * 1000,
    hasUnpaidDebt: false,
    status: 'DEPLETED',
    qrCode: 'FQC-MEMBER-MerveDemir-104',
    role: 'MEMBER',
    createdAt: Date.now() - 40 * 24 * 60 * 60 * 1000
  },
  {
    id: 'fqc-105',
    fullName: 'Elif Arı',
    phone: '05383334455',
    package: 'Aylık Sınırsız Fitness & Pilates',
    packageType: 'UNLIMITED',
    totalCredits: 999,
    remainingCredits: 999,
    expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
    hasUnpaidDebt: false,
    status: 'ACTIVE',
    qrCode: 'FQC-MEMBER-ElifAri-105',
    role: 'MEMBER',
    createdAt: Date.now() - 5 * 24 * 60 * 60 * 1000
  },
  {
    id: 'fqc-admin',
    fullName: 'İrfan Görgenç (Yönetici)',
    phone: '05332922323',
    package: 'Kulüp Sahibi & Yönetim VIP',
    packageType: 'UNLIMITED',
    totalCredits: 9999,
    remainingCredits: 9999,
    expiresAt: Date.now() + 365 * 24 * 60 * 60 * 1000,
    hasUnpaidDebt: false,
    status: 'ACTIVE',
    qrCode: 'FQC-ADMIN-IrfanGorgenc-999',
    role: 'ADMIN',
    createdAt: Date.now() - 60 * 24 * 60 * 60 * 1000
  }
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
  },
  {
    id: 'att-4',
    memberId: 'fqc-102',
    memberName: 'Zeynep Kaya',
    phone: '05334445566',
    timestamp: Date.now() - 3 * 24 * 60 * 60 * 1000,
    deductedCredits: 1,
    remainingCredits: 15,
    gateId: 'turnike-1',
    method: 'QR_SCAN',
    status: 'GRANTED',
    note: 'Spinning Grup Seansı'
  },
  {
    id: 'att-5',
    memberId: 'fqc-102',
    memberName: 'Zeynep Kaya',
    phone: '05334445566',
    timestamp: Date.now() - 12 * 60 * 60 * 1000,
    deductedCredits: 1,
    remainingCredits: 14,
    gateId: 'turnike-1',
    method: 'QR_SCAN',
    status: 'GRANTED',
    note: 'Zumba Grup Seansı'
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
        this.members = JSON.parse(raw);
      } catch {
        this.members = [...INITIAL_MEMBERS];
        this.persistMembers();
      }
    } else {
      this.members = [...INITIAL_MEMBERS];
      this.persistMembers();
    }

    if (fs.existsSync(ATTENDANCE_FILE)) {
      try {
        const raw = fs.readFileSync(ATTENDANCE_FILE, 'utf-8');
        this.attendanceLogs = JSON.parse(raw);
      } catch {
        this.attendanceLogs = [...INITIAL_ATTENDANCE];
        this.persistAttendance();
      }
    } else {
      this.attendanceLogs = [...INITIAL_ATTENDANCE];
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

  addMember(data) {
    const newId = `fqc-${Date.now().toString().slice(-4)}`;
    const newMember = {
      id: newId,
      fullName: data.fullName || 'Yeni Üye',
      phone: (data.phone || '').replace(/\D/g, ''),
      package: data.package || '10 Seans Stüdyo',
      packageType: data.packageType || 'CREDIT_BASED',
      totalCredits: Number(data.totalCredits || 10),
      remainingCredits: Number(data.totalCredits || 10),
      expiresAt: data.expiresAt || Date.now() + 30 * 24 * 60 * 60 * 1000,
      hasUnpaidDebt: false,
      status: 'ACTIVE',
      qrCode: `FQC-MEMBER-${(data.fullName || 'Member').replace(/\s+/g, '')}-${newId}`,
      role: 'MEMBER',
      createdAt: Date.now()
    };
    this.members.push(newMember);
    this.persistMembers();
    return newMember;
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

    const prevCredits = member.remainingCredits;
    member.remainingCredits += added;
    member.totalCredits += added;
    if (member.status === 'DEPLETED' && member.remainingCredits > 0) {
      member.status = 'ACTIVE';
    }
    this.persistMembers();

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

    // 2. Expiration check
    if (member.expiresAt && now > member.expiresAt) {
      return {
        success: false,
        reason: 'DENIED_EXPIRED',
        message: 'Paket süreniz dolmuştur. Yenileme için resepsiyona başvurunuz.',
        member
      };
    }

    // 3. Credit deduction check
    if (member.packageType === 'CREDIT_BASED') {
      if (member.remainingCredits <= 0) {
        return {
          success: false,
          reason: 'NO_CREDITS_LEFT',
          message: 'Ders/seans hakkınız kalmamıştır. Ekstra hak için resepsiyona başvurunuz.',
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

    // Save attendance log
    const logId = `att-${Date.now()}`;
    const logEntry = {
      id: logId,
      memberId: member.id,
      memberName: member.fullName,
      phone: member.phone,
      timestamp: now,
      deductedCredits: member.packageType === 'CREDIT_BASED' ? 1 : 0,
      remainingCredits: member.remainingCredits,
      gateId,
      method,
      status: 'GRANTED',
      note: `${member.package} — Geçiş Onaylandı`
    };

    this.attendanceLogs.unshift(logEntry);
    this.persistAttendance();

    return {
      success: true,
      reason: 'GRANTED',
      message: `Hoş geldiniz Sayın ${member.fullName}! İyi antrenmanlar dileriz.`,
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
    this.members = [...INITIAL_MEMBERS];
    this.attendanceLogs = [...INITIAL_ATTENDANCE];
    this.persistMembers();
    this.persistAttendance();
  }
}

export const memberStore = new MemberStore();
