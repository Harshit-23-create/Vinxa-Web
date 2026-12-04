import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

let mongod: MongoMemoryServer | undefined;

export function ensureTestEnv() {
  process.env.NODE_ENV = 'test';
  process.env.PORT = '5000';
  process.env.MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/vinxa_test';
  process.env.JWT_SECRET = 'test-jwt-secret-that-is-at-least-32-characters-long';
  process.env.JWT_TTL_SECONDS = '900';
  process.env.DEEPGRAM_API_KEY = 'test-deepgram-key';
  process.env.GEMINI_API_KEY = 'test-gemini-key';
  process.env.CLIENT_ORIGIN = 'http://localhost:5173';
  process.env.PUBLIC_BASE_URL = 'http://localhost:5000';
}

export async function setupTestDatabase() {
  ensureTestEnv();
  if (mongoose.connection.readyState === mongoose.ConnectionStates.connected) return;

  const uri = process.env.TEST_MONGODB_URI;
  if (uri) {
    await mongoose.connect(uri);
  } else {
    mongod = await MongoMemoryServer.create({
      instance: { launchTimeout: 30_000 },
    });
    await mongoose.connect(mongod.getUri());
  }
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

export async function clearTestDatabase() {
  if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected) return;
  const collections = mongoose.connection.collections;
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})));
}

export async function teardownTestDatabase() {
  if (mongoose.connection.readyState === mongoose.ConnectionStates.connected) {
    await mongoose.disconnect();
  }
  if (mongod) {
    await mongod.stop();
    mongod = undefined;
  }
}
