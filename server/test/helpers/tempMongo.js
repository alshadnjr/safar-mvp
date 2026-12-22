'use strict';

/**
 * Temporary MongoDB helper for tests.
 *
 * - Locally: spawns a throwaway `mongod` on a random port in a temp directory and
 *   removes the directory on stop(). Never touches the developer's real database.
 * - In CI: set SAFAR_TEST_MONGO_URI to a disposable database (e.g. a service
 *   container) and the tests connect to it instead of spawning mongod.
 *
 * Tests are responsible for dropping the database they use.
 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');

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
    return {
      uri: process.env.SAFAR_TEST_MONGO_URI,
      stop: async () => {},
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
