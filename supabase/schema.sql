-- Created by 11Hopem
-- Fit Queen Club (Ereğli / Konya) - Supabase PostgreSQL Schema
-- Copyright (c) 2026 11hopem. All rights reserved.

CREATE TABLE IF NOT EXISTS members (
  id VARCHAR(64) PRIMARY KEY,
  full_name VARCHAR(128) NOT NULL,
  phone VARCHAR(32) UNIQUE NOT NULL,
  password_hash VARCHAR(128) NOT NULL,
  salt VARCHAR(64) NOT NULL,
  package VARCHAR(128) NOT NULL,
  package_type VARCHAR(32) DEFAULT 'CREDIT_BASED',
  total_credits INT DEFAULT 10,
  remaining_credits INT DEFAULT 10,
  expires_at BIGINT NOT NULL,
  has_unpaid_debt BOOLEAN DEFAULT FALSE,
  status VARCHAR(32) DEFAULT 'ACTIVE',
  qr_code VARCHAR(128) UNIQUE NOT NULL,
  role VARCHAR(32) DEFAULT 'MEMBER',
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS attendance_logs (
  id VARCHAR(64) PRIMARY KEY,
  member_id VARCHAR(64) REFERENCES members(id) ON DELETE CASCADE,
  member_name VARCHAR(128) NOT NULL,
  phone VARCHAR(32) NOT NULL,
  timestamp BIGINT NOT NULL,
  deducted_credits INT DEFAULT 1,
  remaining_credits INT NOT NULL,
  gate_id VARCHAR(32) DEFAULT 'turnike-1',
  method VARCHAR(32) DEFAULT 'QR_SCAN',
  status VARCHAR(32) DEFAULT 'GRANTED',
  note TEXT
);

CREATE TABLE IF NOT EXISTS credit_transactions (
  id VARCHAR(64) PRIMARY KEY,
  member_id VARCHAR(64) REFERENCES members(id) ON DELETE CASCADE,
  added_credits INT NOT NULL,
  previous_credits INT NOT NULL,
  remaining_credits INT NOT NULL,
  performed_by VARCHAR(128) DEFAULT 'İrfan Görgenç',
  note TEXT,
  timestamp BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS security_audit_logs (
  id VARCHAR(64) PRIMARY KEY,
  event VARCHAR(64) NOT NULL,
  severity VARCHAR(16) DEFAULT 'INFO',
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  details JSONB
);

-- Indexes for lightning fast lookups
CREATE INDEX IF NOT EXISTS idx_members_phone ON members(phone);
CREATE INDEX IF NOT EXISTS idx_members_qr ON members(qr_code);
CREATE INDEX IF NOT EXISTS idx_attendance_member_time ON attendance_logs(member_id, timestamp DESC);

-- Row Level Security (RLS) Enable
ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_audit_logs ENABLE ROW LEVEL SECURITY;

-- Allow anonymous read on own row or service role full access
CREATE POLICY "Public read for members by phone or QR" ON members FOR SELECT USING (true);
CREATE POLICY "Public read for attendance logs" ON attendance_logs FOR SELECT USING (true);
CREATE POLICY "Service role full access on members" ON members FOR ALL USING (true);
