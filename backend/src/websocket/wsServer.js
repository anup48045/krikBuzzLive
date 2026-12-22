const { URL } = require('url');
const WebSocket = require('ws');
const eventPublisher = require('./eventPublisher');
const { replayAndAttachLive } = require('./replay');

function attachWebSocketServer(httpServer) {
  const wss = new WebSocket.Server({
    server: httpServer,
    path: '/ws',
  });

  wss.on('connection', async (ws, req) => {
    let matchId = 'demo';
    let since = 0;

    try {
      const parsedUrl = new URL(req.url, 'http://localhost');
      matchId = (parsedUrl.searchParams.get('matchId') || '').trim();
      const rawSince = parsedUrl.searchParams.get('since') ?? '0';
      const parsedSince = Number(rawSince);

      if (!matchId) {
        ws.send(
          JSON.stringify({
            type: 'error',
            code: 'VALIDATION_ERROR',
            message: 'matchId query parameter is required.',
          })
        );
        ws.close(1008, 'matchId required');
        return;
      }

      if (!Number.isInteger(parsedSince) || parsedSince < 0) {
        ws.send(
          JSON.stringify({
            type: 'error',
            code: 'VALIDATION_ERROR',
            message: 'since must be a non-negative integer.',
          })
        );
        ws.close(1008, 'Invalid since');
        return;
      }

      since = parsedSince;
    } catch {
      ws.close(1008, 'Invalid WebSocket URL');
      return;
    }

    const session = eventPublisher.registerClient(matchId, ws);

    ws.on('close', () => {
      eventPublisher.unregisterClient(session);
    });

    ws.on('error', () => {
      eventPublisher.unregisterClient(session);
    });

    try {
      await replayAndAttachLive(session, matchId, since);
    } catch (err) {
      console.error('[WS Replay Error]', err?.message || err);
      eventPublisher.unregisterClient(session);
      if (ws.readyState === WebSocket.OPEN) {
        ws.close(1011, 'Replay failed');
      }
    }
  });

  return wss;
}

module.exports = { attachWebSocketServer };
