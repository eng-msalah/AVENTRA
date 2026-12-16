import test from 'node:test';
import assert from 'node:assert/strict';

// Real application middleware chain (createApp), not a simplified handler.
// Env must be set before createApp() reads it (envSource is read at call time).
const ALLOWED = 'https://aventra-orpin.vercel.app';
const DENIED = 'https://evil.example.com';

async function withEnv(overrides, fn) {
  const saved = {};
  for (const [k, v] of Object.entries(overrides)) {
    saved[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return await fn();
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

async function startApp() {
  const { createApp } = await import('./app.js');
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, close: () => new Promise((resolve) => server.close(resolve)) };
}

const PROD_ENV = {
  NODE_ENV: 'production',
  CORS_ORIGIN: ALLOWED,
  JWT_SECRET: 'test-only-secret-not-used-in-production-0123456789',
};

test('allowed OPTIONS /api/auth/login -> 204 with exact Access-Control-Allow-Origin', async () => {
  await withEnv(PROD_ENV, async () => {
    const s = await startApp();
    try {
      const r = await fetch(`${s.base}/api/auth/login`, {
        method: 'OPTIONS',
        headers: { Origin: ALLOWED, 'Access-Control-Request-Method': 'POST' },
      });
      assert.equal(r.status, 204);
      assert.equal(r.headers.get('access-control-allow-origin'), ALLOWED);
      assert.equal(r.headers.get('access-control-allow-credentials'), 'true');
    } finally {
      await s.close();
    }
  });
});

test('disallowed OPTIONS /api/auth/login -> 403, no Access-Control-Allow-Origin, no stack', async () => {
  await withEnv(PROD_ENV, async () => {
    const s = await startApp();
    try {
      const r = await fetch(`${s.base}/api/auth/login`, {
        method: 'OPTIONS',
        headers: { Origin: DENIED, 'Access-Control-Request-Method': 'POST' },
      });
      assert.equal(r.status, 403);
      assert.equal(r.headers.get('access-control-allow-origin'), null);
      const body = await r.json();
      assert.equal(body.code, 'CORS_ORIGIN_DENIED');
      assert.doesNotMatch(JSON.stringify(body), /stack|evil\.example/);
    } finally {
      await s.close();
    }
  });
});

test('disallowed POST /api/auth/login -> 403 CORS_ORIGIN_DENIED (login handler not reached)', async () => {
  await withEnv(PROD_ENV, async () => {
    const s = await startApp();
    try {
      const r = await fetch(`${s.base}/api/auth/login`, {
        method: 'POST',
        headers: { Origin: DENIED, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'x@example.com', password: 'x' }),
      });
      assert.equal(r.status, 403);
      const body = await r.json();
      // The CORS rejection is produced before validation, routing or any
      // credential check, so the body is the CORS error, not a login error.
      assert.equal(body.code, 'CORS_ORIGIN_DENIED');
      assert.equal(r.headers.get('access-control-allow-origin'), null);
    } finally {
      await s.close();
    }
  });
});

test('allowed POST /api/auth/login keeps existing behavior (reaches login validation)', async () => {
  await withEnv(PROD_ENV, async () => {
    const s = await startApp();
    try {
      const r = await fetch(`${s.base}/api/auth/login`, {
        method: 'POST',
        headers: { Origin: ALLOWED, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      // Not a CORS rejection: the request passed CORS and reached the login route.
      assert.notEqual(r.status, 403);
      assert.equal(r.headers.get('access-control-allow-origin'), ALLOWED);
      assert.equal(r.headers.get('access-control-allow-credentials'), 'true');
      const body = await r.json();
      assert.notEqual(body.code, 'CORS_ORIGIN_DENIED');
    } finally {
      await s.close();
    }
  });
});

test('requests without an Origin header keep server-to-server behavior', async () => {
  await withEnv(PROD_ENV, async () => {
    const s = await startApp();
    try {
      const r = await fetch(`${s.base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.notEqual(r.status, 403);
      const body = await r.json();
      assert.notEqual(body.code, 'CORS_ORIGIN_DENIED');
    } finally {
      await s.close();
    }
  });
});

test('exact origin matching is enforced over HTTP (scheme, port, case, trailing slash)', async () => {
  await withEnv(PROD_ENV, async () => {
    const s = await startApp();
    try {
      for (const bad of [
        'http://aventra-orpin.vercel.app',
        'https://aventra-orpin.vercel.app:8443',
        'https://AVENTRA-orpin.vercel.app',
        'https://aventra-orpin.vercel.app/',
        'https://aventra-git-feature.vercel.app',
      ]) {
        const r = await fetch(`${s.base}/api/auth/login`, {
          method: 'OPTIONS',
          headers: { Origin: bad, 'Access-Control-Request-Method': 'POST' },
        });
        assert.equal(r.status, 403, `expected 403 for ${bad}`);
        assert.equal(r.headers.get('access-control-allow-origin'), null);
      }
    } finally {
      await s.close();
    }
  });
});

test('allowed origin on a non-auth route -> 204; disallowed -> 403', async () => {
  await withEnv(PROD_ENV, async () => {
    const s = await startApp();
    try {
      const ok = await fetch(`${s.base}/api/clients`, {
        method: 'OPTIONS',
        headers: { Origin: ALLOWED, 'Access-Control-Request-Method': 'GET' },
      });
      assert.equal(ok.status, 204);
      const no = await fetch(`${s.base}/api/clients`, {
        method: 'OPTIONS',
        headers: { Origin: DENIED, 'Access-Control-Request-Method': 'GET' },
      });
      assert.equal(no.status, 403);
    } finally {
      await s.close();
    }
  });
});

test('production startup fails when CORS_ORIGIN is empty', async () => {
  await withEnv({ ...PROD_ENV, CORS_ORIGIN: '' }, async () => {
    const { createApp } = await import('./app.js');
    assert.throws(() => createApp(), /Refusing to start/);
  });
});

