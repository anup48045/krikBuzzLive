const { connectDB, disconnectDB } = require('../src/config/db');
const demoSimulator = require('../src/simulator/demoSimulator');

async function main() {
  await connectDB();
  const match = await demoSimulator.ensureDemoMatch();
  console.log(`Seeded demo match: ${match.matchKey} (${match.title})`);
  await disconnectDB();
}

main().catch((err) => {
  console.error('Failed to seed demo match:', err);
  process.exit(1);
});
