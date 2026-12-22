const bcrypt = require('bcryptjs');
const env = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');

async function main() {
  await connectDB();
  const email = env.adminEmail.toLowerCase();
  const existing = await User.findOne({ email });

  if (existing) {
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      await existing.save();
    }
    console.log(`Admin user already exists: ${email}`);
  } else {
    const passwordHash = await bcrypt.hash(env.adminPassword, 10);
    await User.create({
      name: env.adminName,
      email,
      passwordHash,
      role: 'admin',
    });
    console.log(`Created admin user: ${email}`);
  }

  await disconnectDB();
}

main().catch((err) => {
  console.error('Failed to seed admin:', err);
  process.exit(1);
});
