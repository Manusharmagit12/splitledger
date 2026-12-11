import { connectDB, disconnectDB } from '../config/db.js';
import { seedDemoDataForUser } from '../services/seedService.js';

async function run() {
  await connectDB();
  const user = await seedDemoDataForUser();
  console.log(`Demo data ready! Login with email: ${user.email}, password: Password123!`);
  await disconnectDB();
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
