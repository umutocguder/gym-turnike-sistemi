/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

class SupabaseService {
  constructor() {
    this.url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || null;
    this.key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || null;
  }

  isConfigured() {
    return Boolean(this.url && this.key);
  }

  async syncMember(member) {
    if (!this.isConfigured()) return null;
    try {
      const endpoint = `${this.url}/rest/v1/members`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'apikey': this.key,
          'Authorization': `Bearer ${this.key}`,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates'
        },
        body: JSON.stringify({
          id: member.id,
          full_name: member.fullName,
          phone: member.phone,
          password_hash: member.passwordHash,
          salt: member.salt,
          package: member.package,
          package_type: member.packageType,
          total_credits: member.totalCredits,
          remaining_credits: member.remainingCredits,
          expires_at: member.expiresAt,
          has_unpaid_debt: member.hasUnpaidDebt,
          status: member.status,
          qr_code: member.qrCode,
          role: member.role,
          created_at: member.createdAt
        })
      });
      return res.ok;
    } catch (err) {
      console.warn('[SupabaseService] Sync member warning:', err.message);
      return false;
    }
  }

  async syncAttendance(log) {
    if (!this.isConfigured()) return null;
    try {
      const endpoint = `${this.url}/rest/v1/attendance_logs`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'apikey': this.key,
          'Authorization': `Bearer ${this.key}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          id: log.id,
          member_id: log.memberId,
          member_name: log.memberName,
          phone: log.phone,
          timestamp: log.timestamp,
          deducted_credits: log.deductedCredits,
          remaining_credits: log.remainingCredits,
          gate_id: log.gateId,
          method: log.method,
          status: log.status,
          note: log.note
        })
      });
      return res.ok;
    } catch (err) {
      console.warn('[SupabaseService] Sync attendance warning:', err.message);
      return false;
    }
  }

  async fetchMembers() {
    if (!this.isConfigured()) return null;
    try {
      const endpoint = `${this.url}/rest/v1/members?select=*`;
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: {
          'apikey': this.key,
          'Authorization': `Bearer ${this.key}`
        }
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (err) {
      console.warn('[SupabaseService] Fetch members warning:', err.message);
      return null;
    }
  }
}

export const supabaseService = new SupabaseService();
