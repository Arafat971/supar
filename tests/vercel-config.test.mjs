import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const config = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
const files = [];
function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) walk(path);
    else files.push(relative(root, path));
  }
}
walk(root);

function matches(pattern, file) {
  const expression = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replaceAll('**', '::DOUBLE_STAR::')
    .replaceAll('*', '[^/]*')
    .replaceAll('::DOUBLE_STAR::', '.*');
  return new RegExp(`^${expression}$`).test(file);
}

test('Vercel build sources exist and only intended API endpoints are functions', () => {
  assert.deepEqual(
    config.builds.filter((item) => item.use === '@vercel/node').map((item) => item.src).sort(),
    [
      'api/calls/create.js',
      'api/calls/twiml.js',
      'api/health.js',
      'api/payments/create-checkout.js',
      'api/payments/webhook.js',
    ],
  );
  for (const item of config.builds) {
    assert.ok(files.some((file) => matches(item.src, file)), `No files match ${item.src}`);
  }
});

test('API rewrites target built functions and SPA fallback excludes API routes', () => {
  const apiRewrites = config.rewrites.filter((item) => item.source.startsWith('/api/'));
  assert.deepEqual(apiRewrites.map((item) => item.source).sort(), [
    '/api/calls/create',
    '/api/calls/twiml',
    '/api/health',
    '/api/payments/create-checkout',
    '/api/payments/webhook',
  ]);
  for (const item of apiRewrites) assert.equal(item.destination, `${item.source}.js`);
  const rewrite = config.rewrites.find((item) => item.destination === '/index.html');
  assert.ok(rewrite);
  assert.match(rewrite.source, /\(\?!api\//);
});

test('frontend entry point and its required static assets are allowlisted', () => {
  const required = [
    'index.html',
    'styles.css',
    'styles-pages.css',
    'chat-pay-manifest.json',
    'js/app.js',
    'js/metadata.js',
    'js/search.js',
    'js/runtime-config.js',
    'js/live-api.js',
    'images/chat-pay/chat-pay-app-icon.svg',
    'images/chat-pay/chat-pay-app-icon-64.png',
  ];
  for (const file of required) {
    assert.ok(existsSync(join(root, file)), `${file} is missing`);
    assert.ok(
      config.builds.some((item) => item.use === '@vercel/static' && matches(item.src, file)),
      `${file} is not included in the static build`,
    );
  }
});
