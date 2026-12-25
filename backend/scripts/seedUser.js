const bcrypt = require('bcryptjs');
const env = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');

async function seedAccount({ name, email, password, role }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });

  if (existing) {
    if (existing.role !== role) {
      existing.role = role;
      await existing.save();
    }
    console.log(`${role} user already exists: ${normalizedEmail}`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await User.create({
    name,
    email: normalizedEmail,
    passwordHash,
    role,
  });
  console.log(`Created ${role} user: ${normalizedEmail}`);
}

async function main() {
  await connectDB();

  await seedAccount({
    name: env.adminName,
    email: env.adminEmail,
    password: env.adminPassword,
    role: 'admin',
  });

  await seedAccount({
    name: process.env.FAN_NAME || 'Aditya',
    email: process.env.FAN_EMAIL || 'fan@krikbuzz.local',
    password: process.env.FAN_PASSWORD || 'FanPassword123!',
    role: 'fan',
  });

  await disconnectDB();
}

main().catch((err) => {
  console.error('Failed to seed users:', err);
  process.exit(1);
});
