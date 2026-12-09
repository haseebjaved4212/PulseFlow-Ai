import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApiRouter } from '../../server/routes/api';
import { createRateLimiter } from '../../server/middleware/rateLimit';

describe('Express REST API integration & security controls', () => {
  let server: Server;
  let baseUrl: string;
  const originalSchedulerSecret = process.env.SCHEDULER_SECRET;

  before(async () => {
    process.env.SCHEDULER_SECRET = 'test-scheduler-secret-token';
    const app = express();
    app.use(express.json());
    app.use('/api', createApiRouter());

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (originalSchedulerSecret === undefined) {
      delete process.env.SCHEDULER_SECRET;
    } else {
      process.env.SCHEDULER_SECRET = originalSchedulerSecret;
    }
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('serves GET /api/health with status ok and never leaks API keys', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'pulseflow-ai-api');
    assert.equal('GEMINI_API_KEY' in body, false);
    assert.equal('apiKey' in body, false);
  });

  it('rejects unauthenticated requests to protected AI, jobs, platforms, and publish endpoints with 401', async () => {
    const protectedEndpoints: Array<{ method: 'GET' | 'POST'; path: string }> = [
      { method: 'GET', path: '/api/platforms/status' },
      { method: 'GET', path: '/api/jobs' },
      { method: 'POST', path: '/api/ai/generate' },
      { method: 'POST', path: '/api/publish/execute' }
    ];

    for (const ep of protectedEndpoints) {
      const res = await fetch(`${baseUrl}${ep.path}`, {
        method: ep.method,
        headers: { 'Content-Type': 'application/json' },
        body: ep.method === 'POST' ? JSON.stringify({}) : undefined
      });
      assert.equal(res.status, 401, `Expected 401 for ${ep.method} ${ep.path}`);
      const json = (await res.json()) as { error?: { code?: string } };
      assert.equal(json.error?.code, 'UNAUTHORIZED');
    }
  });

  it('guards POST /api/scheduler/tick and accepts valid X-Scheduler-Secret header', async () => {
    const unauth = await fetch(`${baseUrl}/api/scheduler/tick`, { method: 'POST' });
    assert.equal(unauth.status, 401);

    const wrong = await fetch(`${baseUrl}/api/scheduler/tick`, {
      method: 'POST',
      headers: { 'X-Scheduler-Secret': 'wrong-secret' }
    });
    assert.equal(wrong.status, 401);

    const valid = await fetch(`${baseUrl}/api/scheduler/tick`, {
      method: 'POST',
      headers: { 'X-Scheduler-Secret': 'test-scheduler-secret-token' }
    });
    assert.equal(valid.status, 200);
    const body = (await valid.json()) as { processedCount: number; skippedCount: number };
    assert.equal(typeof body.processedCount, 'number');
    assert.equal(typeof body.skippedCount, 'number');
  });

  it('enforces sliding-window rate limiting with HTTP 429 and Retry-After header', async () => {
    const miniApp = express();
    miniApp.use(createRateLimiter({ windowMs: 60_000, maxRequests: 2, keyPrefix: 'test-rl' }));
    miniApp.get('/ping', (_req, res) => res.json({ ok: true }));

    let miniServer!: Server;
    const miniUrl = await new Promise<string>((resolve) => {
      miniServer = miniApp.listen(0, '127.0.0.1', () => {
        const addr = miniServer.address() as AddressInfo;
        resolve(`http://127.0.0.1:${addr.port}`);
      });
    });

    try {
      const r1 = await fetch(`${miniUrl}/ping`);
      const r2 = await fetch(`${miniUrl}/ping`);
      const r3 = await fetch(`${miniUrl}/ping`);

      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      assert.equal(r3.status, 429);
      assert.ok(r3.headers.get('retry-after'));
    } finally {
      await new Promise<void>((resolve, reject) => {
        miniServer.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });
});
