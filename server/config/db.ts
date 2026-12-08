import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import type { MongoMemoryServer } from 'mongodb-memory-server';

let memoryServer: MongoMemoryServer | null = null;
let isConnected = false;

export async function connectDB(): Promise<{ uri: string; embedded: boolean }> {
  if (isConnected && mongoose.connection.readyState === 1) {
    return {
      uri: process.env.MONGODB_URI || 'embedded-mongodb',
      embedded: Boolean(memoryServer),
    };
  }

  mongoose.set('strictQuery', true);

  const configuredUri = process.env.MONGODB_URI?.trim();
  if (configuredUri) {
    await mongoose.connect(configuredUri, {
      serverSelectionTimeoutMS: 8000,
    });
    isConnected = true;
    console.log('[MongoDB] Connected via MONGODB_URI');
    return { uri: configuredUri, embedded: false };
  }

  // Fallback to a real local MongoDB daemon (mongodb-memory-server) persisted on disk
  // so Mongoose schemas, indexes, ObjectIds, and queries work out of the box.
  const dataDir = path.resolve(process.cwd(), '.data', 'mongodb');
  fs.mkdirSync(dataDir, { recursive: true });

  const { MongoMemoryServer: MMS } = await import('mongodb-memory-server');
  try {
    memoryServer = await MMS.create({
      instance: {
        dbName: 'tripready',
        dbPath: dataDir,
        storageEngine: 'wiredTiger',
      },
    });
  } catch (err) {
    // If lock file or stale wiredTiger data exists after an abrupt container stop, fall back cleanly to ephemeral memory engine
    console.warn('[MongoDB] Persistent embedded start fallback to ephemeral engine:', (err as Error).message);
    memoryServer = await MMS.create({
      instance: {
        dbName: 'tripready',
      },
    });
  }

  const uri = memoryServer.getUri('tripready');
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });
  isConnected = true;
  console.log('[MongoDB] Connected to embedded MongoDB instance');
  return { uri, embedded: true };
}

export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  isConnected = false;
}
