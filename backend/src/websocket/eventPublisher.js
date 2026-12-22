const WebSocket = require('ws');

/**
 * Per-match WebSocket connection registry with replay-before-live buffering.
 */
class EventPublisher {
  constructor() {
    // matchKey -> Set<ClientSession>
    this.channels = new Map();
  }

  registerClient(matchKey, ws) {
    if (!this.channels.has(matchKey)) {
      this.channels.set(matchKey, new Set());
    }
    const session = {
      ws,
      matchKey,
      buffering: true,
      buffer: [],
      lastSentSeq: 0,
    };
    this.channels.get(matchKey).add(session);
    return session;
  }

  unregisterClient(session) {
    const set = this.channels.get(session.matchKey);
    if (!set) return;
    set.delete(session);
    if (set.size === 0) {
      this.channels.delete(session.matchKey);
    }
  }

  publish(matchKey, event) {
    const set = this.channels.get(matchKey);
    if (!set || set.size === 0) return;

    const serialized = JSON.stringify(event);
    for (const session of set) {
      if (session.ws.readyState !== WebSocket.OPEN) continue;

      if (session.buffering) {
        session.buffer.push(event);
        continue;
      }

      if (event.type === 'ball' && typeof event.seq === 'number') {
        if (event.seq <= session.lastSentSeq) continue;
        session.lastSentSeq = event.seq;
      }

      session.ws.send(serialized);
    }
  }
}

module.exports = new EventPublisher();
