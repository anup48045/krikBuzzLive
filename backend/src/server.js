const http = require('http');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const app = require('./app');
const { attachWebSocketServer } = require('./websocket/wsServer');
const demoSimulator = require('./simulator/demoSimulator');

async function startServer() {
  await connectDB();
  await demoSimulator.ensureDemoMatch();

  const server = http.createServer(app);
  attachWebSocketServer(server);

  server.listen(env.port, () => {
    console.log(`Krikbuzz Live backend listening on http://localhost:${env.port}`);
    demoSimulator.start();
    console.log(
      `Demo simulator running every ${env.simulatorIntervalMs}ms (overPause=${env.simulatorOverPauseMs}ms)`
    );
  });

  return server;
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { startServer };
