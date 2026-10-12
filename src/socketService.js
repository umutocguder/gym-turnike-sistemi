/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { EventEmitter } from 'node:events';

class SocketService extends EventEmitter {
  constructor() {
    super();
    this.clients = new Set();
    this.heartbeatTimer = null;
    this.startHeartbeat();
  }

  startHeartbeat() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = setInterval(() => {
      this.sendToAll(':keepalive\n\n');
    }, 20000);
    if (this.heartbeatTimer && typeof this.heartbeatTimer.unref === 'function') {
      this.heartbeatTimer.unref();
    }
  }

  registerClient(req, res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });

    res.write('retry: 3000\n\n');
    res.write(`event: connected\ndata: ${JSON.stringify({
      status: 'CONNECTED',
      timestamp: Date.now(),
      message: 'Fit Queen Club Canlı Resepsiyon Soketi Aktif'
    })}\n\n`);

    this.clients.add(res);

    req.on('close', () => {
      this.clients.delete(res);
    });

    return res;
  }

  sendToAll(rawString) {
    for (const client of this.clients) {
      try {
        client.write(rawString);
      } catch {
        this.clients.delete(client);
      }
    }
  }

  broadcast(eventName, data) {
    const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
    this.sendToAll(payload);
    this.emit(eventName, data);
  }

  emitMemberEntry(entryData) {
    this.broadcast('MEMBER_ENTRY', {
      type: 'MEMBER_ENTRY',
      timestamp: Date.now(),
      member: entryData.member,
      remainingCredits: entryData.remainingCredits,
      gateId: entryData.gateId || 'turnike-1',
      attendanceLog: entryData.attendanceLog,
      message: `${entryData.member.fullName} giriş yaptı. Kalan hak: ${entryData.remainingCredits}`
    });
  }

  emitAccessDenied(deniedData) {
    this.broadcast('ACCESS_DENIED', {
      type: 'ACCESS_DENIED',
      timestamp: Date.now(),
      member: deniedData.member,
      reason: deniedData.reason,
      message: deniedData.message,
      gateId: deniedData.gateId || 'turnike-1'
    });
  }

  emitCreditUpdated(creditData) {
    this.broadcast('CREDIT_UPDATED', {
      type: 'CREDIT_UPDATED',
      timestamp: Date.now(),
      member: creditData.member,
      addedCredits: creditData.addedCredits,
      remainingCredits: creditData.remainingCredits,
      logEntry: creditData.logEntry,
      message: `${creditData.member.fullName} için +${creditData.addedCredits} hak tanımlandı. Yeni bakiye: ${creditData.remainingCredits}`
    });
  }

  emitManualGateOpen(gateData) {
    this.broadcast('MANUAL_GATE_OPEN', {
      type: 'MANUAL_GATE_OPEN',
      timestamp: Date.now(),
      gateId: gateData.gateId || 'turnike-1',
      durationMs: gateData.durationMs || 500,
      adminName: gateData.adminName || 'İrfan Görgenç',
      message: 'Turnike manuel olarak açıldı (500ms).'
    });
  }

  emitVisitorLead(leadData) {
    this.broadcast('VISITOR_LEAD', {
      type: 'VISITOR_LEAD',
      timestamp: Date.now(),
      lead: leadData,
      message: `🚨 Kapıda Yeni Misafir: ${leadData.fullName} (${leadData.phone})`
    });
  }

  getClientCount() {
    return this.clients.size;
  }

  destroy() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    for (const client of this.clients) {
      try {
        client.end();
      } catch {
        // no-op
      }
    }
    this.clients.clear();
  }
}

export const socketService = new SocketService();
