import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  htmlToPdfBuffer,
  isAllowedRequestUrl,
  PdfRenderError,
} from './pdfVoucherService.js';

/* ===========================================================================
 * SEC-003 regression suite
 *
 * Covers the three required validations plus a fidelity smoke test:
 *  - Security: HTML referencing http://169.254.169.254 is not fetched
 *  - Security: HTML referencing file:///etc/passwd does not leak / is blocked
 *  - Performance: large HTML is rejected without hanging the process
 *  - Fidelity: Google Fonts stay reachable so PDFs render identically
 * ========================================================================= */

/* ── Unit: request allowlist policy (no browser) ─────────────────────────── */

test('isAllowedRequestUrl: allows inline data/about/blob URLs', () => {
  assert.equal(isAllowedRequestUrl('data:image/gif;base64,R0lGOD'), true);
  assert.equal(isAllowedRequestUrl('data:text/css,body{}'), true);
  assert.equal(isAllowedRequestUrl('about:blank'), true);
  assert.equal(isAllowedRequestUrl('blob:https://app.example/abc'), true);
});

test('isAllowedRequestUrl: allows only the fixed Google Fonts hosts', () => {
  assert.equal(isAllowedRequestUrl('https://fonts.googleapis.com/css2?family=Inter'), true);
  assert.equal(isAllowedRequestUrl('https://fonts.gstatic.com/s/inter/v1/x.woff2'), true);
  assert.equal(isAllowedRequestUrl('https://FONTS.GOOGLEAPIS.COM/css2'), true);
  assert.equal(isAllowedRequestUrl('https://fonts.googleapis.com:8443/css2'), false);
});

test('isAllowedRequestUrl: blocks internal/metadata/arbitrary hosts (SSRF)', () => {
  assert.equal(isAllowedRequestUrl('http://169.254.169.254/latest/meta-data/'), false);
  assert.equal(isAllowedRequestUrl('http://127.0.0.1:8000/internal'), false);
  assert.equal(isAllowedRequestUrl('http://localhost/admin'), false);
  assert.equal(isAllowedRequestUrl('https://evil.example.com/exfil'), false);
  assert.equal(isAllowedRequestUrl('http://10.0.0.5/secret'), false);
});

test('isAllowedRequestUrl: blocks file, ftp, ws, protocol-relative and bare paths', () => {
  assert.equal(isAllowedRequestUrl('file:///etc/passwd'), false);
  assert.equal(isAllowedRequestUrl('file:///C:/Windows/win.ini'), false);
  assert.equal(isAllowedRequestUrl('ftp://internal/file'), false);
  assert.equal(isAllowedRequestUrl('ws://169.254.169.254/'), false);
  assert.equal(isAllowedRequestUrl('wss://internal/'), false);
  assert.equal(isAllowedRequestUrl('javascript:alert(1)'), false);
  assert.equal(isAllowedRequestUrl('//evil.example.com/x'), false);
  assert.equal(isAllowedRequestUrl('/etc/passwd'), false);
  assert.equal(isAllowedRequestUrl('C:/Windows/win.ini'), false);
});

/* ── Performance: oversized input rejected before a browser is launched ──── */

test('oversized HTML is rejected quickly without launching a browser', async () => {
  const html = 'x'.repeat(4096);
  const start = Date.now();
  await assert.rejects(
    () => htmlToPdfBuffer(html, { maxBytes: 1024 }),
    (err) => err instanceof PdfRenderError && err.status === 413,
  );
  // Fast-fail: no Chromium launch means well under a second.
  assert.ok(Date.now() - start < 1000, 'size check must not launch a browser');
});

test('missing/empty HTML is rejected with 400', async () => {
  await assert.rejects(() => htmlToPdfBuffer(''), (e) => e instanceof PdfRenderError && e.status === 400);
  await assert.rejects(() => htmlToPdfBuffer(null), (e) => e instanceof PdfRenderError && e.status === 400);
});

/* ── Timeout: long renders are bounded ───────────────────────────────────── */

test('render timeout aborts a render with 504 instead of hanging', async () => {
  await assert.rejects(
    () => htmlToPdfBuffer('<!doctype html><body><p>slow</p></body>', { timeoutMs: 1 }),
    (e) => e instanceof PdfRenderError && e.status === 504,
  );
});

/* ── Integration: no external network egress from the rendered document ──── */

test('SSRF blocked: rendered HTML never fetches http://169.254.169.254 or any other host', async () => {
  const hits = [];
  const server = http.createServer((req, res) => {
    hits.push(req.url);
    res.setHeader('content-type', 'text/plain');
    res.end('SECRET-INTERNAL-DATA');
  });
  server.on('upgrade', (req) => hits.push('UPGRADE ' + req.url));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  const seen = [];
  const html = `<!doctype html><html><head>
    <link rel="stylesheet" href="http://127.0.0.1:${port}/style.css" />
    </head><body>
    <img src="http://127.0.0.1:${port}/img-probe" />
    <img src="http://169.254.169.254/latest/meta-data/iam/security-credentials/" />
    <script src="http://127.0.0.1:${port}/evil.js"></script>
    </body></html>`;

  try {
    const buffer = await htmlToPdfBuffer(html, {
      onRequest: (url, allowed, failed) => seen.push({ url, allowed, failed }),
    });
    assert.ok(buffer.length > 0 && buffer.subarray(0, 4).toString() === '%PDF', 'a valid PDF is still produced');
  } finally {
    await new Promise((r) => server.close(r));
  }

  assert.deepEqual(hits, [], 'no request may reach the external origin');
  const metadata = seen.find((s) => s.url.startsWith('http://169.254.169.254'));
  assert.ok(metadata, 'the metadata URL must be intercepted');
  assert.equal(metadata.allowed, false, 'the metadata URL must be disallowed');
  assert.ok(
    seen.some((s) => s.url.startsWith(`http://127.0.0.1:${port}`) && s.allowed === false),
    'same-origin-looking probes to arbitrary hosts must be disallowed',
  );
});

/* ── Integration: file:// and absolute-path loads are blocked ────────────── */

test('file:// and absolute-path resources are blocked (no local file read)', async () => {
  const secret = 'LEAKED-SECRET-' + Math.random().toString(36).slice(2);
  const tmp = path.join(os.tmpdir(), `sec003-${Date.now()}-${process.pid}.txt`);
  fs.writeFileSync(tmp, secret + '\n');
  const fileUrl = pathToFileURL(tmp).href;
  const absPath = tmp.replace(/\\/g, '/');

  const seen = [];
  const html = `<!doctype html><html><head><base href="file:///" /></head><body>
    <img src="${fileUrl}" />
    <img src="/${absPath}" />
    <iframe src="${fileUrl}"></iframe>
    </body></html>`;

  let buffer;
  try {
    buffer = await htmlToPdfBuffer(html, {
      onRequest: (url, allowed, failed) => seen.push({ url, allowed, failed }),
    });
  } finally {
    fs.unlinkSync(tmp);
  }

  assert.ok(buffer.length > 0 && buffer.subarray(0, 4).toString() === '%PDF', 'a valid PDF is still produced');

  const fileReqs = seen.filter((s) => s.url.startsWith('file:'));
  assert.ok(fileReqs.length > 0, 'file: requests must be surfaced');
  assert.ok(fileReqs.every((s) => s.allowed === false), 'every file: URL is disallowed by policy');
  assert.ok(fileReqs.some((s) => s.failed === true), 'the file: load must fail rather than succeed');
  assert.ok(!buffer.includes(Buffer.from(secret, 'utf8')), 'local file content must not appear in the PDF');
});

/* ── Fidelity: Google Fonts stay allowed so PDFs render identically ──────── */

test('fidelity: Google Fonts stylesheet/fonts remain reachable in the locked context', async () => {
  const seen = [];
  const html = `<!doctype html><html dir="ltr"><head>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700&family=Playfair+Display:wght@800&display=swap" rel="stylesheet" />
    <style>body{font-family:'Inter','Segoe UI',sans-serif} .d{font-family:'Playfair Display',serif;font-weight:800}</style>
    </head><body><div class="d">Hello</div><p>Inter text</p></body></html>`;

  const buffer = await htmlToPdfBuffer(html, {
    onRequest: (url, allowed) => seen.push({ url, allowed }),
  });

  assert.ok(buffer.length > 0 && buffer.subarray(0, 4).toString() === '%PDF');
  const css = seen.find((s) => s.url.startsWith('https://fonts.googleapis.com/css2'));
  assert.ok(css, 'the Google Fonts stylesheet must be requested');
  assert.equal(css.allowed, true, 'the Google Fonts stylesheet must be allowed');
  assert.ok(seen.some((s) => s.url.startsWith('https://fonts.gstatic.com') && s.allowed === true));
  assert.ok(
    seen.every((s) => s.allowed || !s.url.startsWith('http')),
    'no non-allowlisted http host is fetched',
  );
});
