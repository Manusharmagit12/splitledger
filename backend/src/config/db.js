import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;

export async function connectDB(uriOverride = null) {
  let uri = uriOverride || env.mongoUri;

  if (env.useInMemoryDb && !uriOverride) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log(`[DB] Started MongoMemoryServer at ${uri}`);
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  console.log(`[DB] Connected to MongoDB`);
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
