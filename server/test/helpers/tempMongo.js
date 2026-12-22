'use strict';

/**
 * Temporary MongoDB helper for tests.
 *
 * - Locally: spawns a throwaway `mongod` on a random port in a temp directory and
 *   removes the directory on stop(). Never touches the developer's real database.
 * - In CI: set SAFAR_TEST_MONGO_URI to a disposable MongoDB server (e.g. a
 *   service container). Each test file gets its own uniquely named database
 *   derived from that URI, and stop() drops only that database afterwards.
 *
 * Tests are responsible for dropping the database they use.
 */

const { spawn } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const mongoose = require('mongoose');

const MAX_DB_NAME_LENGTH = 63;

function buildUniqueDbUri(rawUri) {
  const url = new URL(rawUri);
  const rawBase = url.pathname.replace(/^\/+/, '') || 'safar_test';
  const base = rawBase.replace(/[^a-zA-Z0-9_-]/g, '_');
  const suffix = `_${process.pid}_${crypto.randomBytes(4).toString('hex')}`;
  const dbName = `${base.slice(0, Math.max(1, MAX_DB_NAME_LENGTH - suffix.length))}${suffix}`;
  url.pathname = `/${dbName}`;
  return { uri: url.toString(), dbName };
}

async function dropDatabaseByUri(uri) {
  const conn = await mongoose.createConnection(uri).asPromise();
  try {
    await conn.dropDatabase();
  } finally {
    await conn.close();
  }
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function waitForPort(port, timeoutMs) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const socket = net.connect(port, '127.0.0.1');
      socket.once('connect', () => {
        socket.destroy();
        resolve();
      });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() - startedAt > timeoutMs) {
          reject(new Error(`Timed out waiting for mongod on 127.0.0.1:${port}`));
        } else {
          setTimeout(attempt, 200);
        }
      });
    };
    attempt();
  });
}

async function startTempMongo() {
  if (process.env.SAFAR_TEST_MONGO_URI) {
    const { uri } = buildUniqueDbUri(process.env.SAFAR_TEST_MONGO_URI);
    return {
      uri,
      stop: async () => {
        await dropDatabaseByUri(uri);
      },
    };
  }

  const dbPath = fs.mkdtempSync(path.join(os.tmpdir(), 'safar-test-db-'));
  const logPath = path.join(dbPath, 'mongod.log');
  const port = await getFreePort();
  const proc = spawn('mongod', [
    '--dbpath', dbPath,
    '--port', String(port),
    '--bind_ip', '127.0.0.1',
    '--nounixsocket',
    '--logpath', logPath,
  ], { stdio: ['ignore', 'ignore', 'ignore'] });

  let exited = false;
  proc.once('exit', () => { exited = true; });

  try {
    await waitForPort(port, 30000);
  } catch (err) {
    try { proc.kill('SIGKILL'); } catch { /* ignore */ }
    const log = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
    fs.rmSync(dbPath, { recursive: true, force: true });
    throw new Error(`${err.message}\nmongod log:\n${log.slice(-2000)}`, { cause: err });
  }

  return {
    uri: `mongodb://127.0.0.1:${port}/safar_test`,
    stop: async () => {
      if (!exited) {
        proc.kill('SIGTERM');
        await new Promise((resolve) => {
          const timer = setTimeout(() => {
            try { proc.kill('SIGKILL'); } catch { /* ignore */ }
            resolve();
          }, 5000);
          proc.once('exit', () => { clearTimeout(timer); resolve(); });
        });
      }
      fs.rmSync(dbPath, { recursive: true, force: true });
    },
  };
}

module.exports = { startTempMongo };
