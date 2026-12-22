import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { createModels, ensureIndexes } from '../server/src/models/index.js';
import { createRepository } from '../server/src/services/repository.js';
import { createApp } from '../server/src/app.js';
import { seedData } from '../server/scripts/seedData.js';

// This standalone preview never loads the production environment or database URI.
const root = fileURLToPath(new URL('../', import.meta.url));
const host = '127.0.0.1';
const port = 5000;
const databaseName = 'family_menu_preview';
const checkOnly = process.argv.includes('--check');
for (const name of Object.keys(process.env)) {
  if (name.startsWith('MONGOMS_')) delete process.env[name];
}
process.env.MONGOMS_DOWNLOAD_MIRROR = 'https://fastdl.mongodb.org';
process.env.MONGOMS_RUNTIME_DOWNLOAD = 'true';
process.env.MONGOMS_MD5_CHECK = 'true';
const { MongoMemoryServer } = await import('mongodb-memory-server');

let mongo;
let connection;
let listener;
let closing;

async function close() {
  if (closing) return closing;
  closing = (async () => {
    if (listener) {
      await new Promise(resolve => {
        listener.close(resolve);
        listener.closeAllConnections();
      });
    }
    try {
      await connection?.close();
    } finally {
      await mongo?.stop();
    }
  })();
  return closing;
}

async function verifyApi() {
  const base = `http://${host}:${port}/api`;
  const data = {};
  for (const endpoint of ['health', 'categories', 'products', 'offers', 'store']) {
    const response = await fetch(`${base}/${endpoint}`, { signal: AbortSignal.timeout(5000) });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(`Preview endpoint failed: ${endpoint}`);
    data[endpoint] = result.data;
  }
  if (data.health.status !== 'ok' || !data.categories.length || !data.products.length || !data.store.acceptingOrders) {
    throw new Error('Preview API has missing seed data or is not ready.');
  }
  console.log(`Verified API: ${data.categories.length} categories, ${data.products.length} products, ${data.offers.length} currently active offers; store available.`);
}

try {
  console.log('TEMPORARY LOCAL PREVIEW — official MongoDB Community binary, disposable database.');
  mongo = await MongoMemoryServer.create({
    binary: { downloadDir: path.join(root, '.cache', 'mongodb-binaries'), version: '8.2.6', checkMD5: true },
    instance: { ip: host, dbName: databaseName },
  });
  const uri = mongo.getUri();
  if (!uri.startsWith(`mongodb://${host}:`)) throw new Error('Refusing to connect to a non-loopback database.');
  connection = await mongoose.createConnection(uri, { dbName: databaseName, autoIndex: false, bufferCommands: false }).asPromise();
  const models = createModels(connection);
  await ensureIndexes(models);
  await seedData(models);
  await models.StoreSettings.updateOne(
    { _id: 'store' },
    { $set: { announcement: 'معاينة محلية مؤقتة — الطلبات تجريبية وتُحذف عند إغلاق الخادم.' } },
  );

  const app = createApp({
    repository: createRepository(models),
    config: {
      allowedOrigins: ['http://127.0.0.1:5173', 'http://localhost:5173'],
      trustProxy: false,
      nodeEnv: 'test',
      serveFrontend: false,
      cloudinary: {},
      vapid: {},
    },
    uploadsDir: path.join(mongo.instanceInfo.dbPath, 'preview-uploads'),
  });
  listener = await new Promise((resolve, reject) => {
    const server = app.listen(port, host, () => resolve(server));
    server.once('error', reject);
  });
  await verifyApi();
  console.log(`Preview API is listening on http://${host}:${port}. Open http://${host}:5173.`);
  console.log('All preview orders and data are temporary. Press Ctrl+C to stop and discard them.');

  if (checkOnly) {
    const proxyResponse = await fetch('http://127.0.0.1:5173/api/products', { signal: AbortSignal.timeout(5000) });
    const proxyResult = await proxyResponse.json();
    if (!proxyResponse.ok || !proxyResult.success || !proxyResult.data?.length) throw new Error('Vite proxy did not return the preview menu.');
    console.log('Verified Vite proxy: /api/products returned the seeded menu.');
    await close();
  } else {
    for (const signal of ['SIGINT', 'SIGTERM']) {
      process.once(signal, async () => {
        try {
          await close();
          console.log('Temporary preview stopped.');
        } catch (error) {
          console.error('Preview cleanup failed:', error.message);
          process.exitCode = 1;
        }
      });
    }
  }
} catch (error) {
  console.error('Preview could not start:', error.message);
  process.exitCode = 1;
  await close();
}
