'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('node:path');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');

const root = path.resolve(__dirname, '..');

test('browser acceptance covers every required EN and ZH mobile route', () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  assert.deepEqual(acceptance.MOBILE_ROUTES, [
    '/', '/zh/',
    '/json/', '/zh/json/',
    '/image/', '/zh/image/',
    '/qr/', '/zh/qr/',
    '/timestamp/', '/zh/timestamp/',
    '/uuid/', '/zh/uuid/',
    '/jwt/', '/zh/jwt/',
    '/text-diff/', '/zh/text-diff/',
    '/regex/', '/zh/regex/',
    '/cron/', '/zh/cron/',
    '/yaml/', '/zh/yaml/',
    '/xml/', '/zh/xml/',
    '/csv/', '/zh/csv/',
    '/sql/', '/zh/sql/',
    '/pdf/', '/zh/pdf/',
    '/image-to-pdf/', '/zh/image-to-pdf/',
    '/pdf-split/', '/zh/pdf-split/',
    '/pdf-page-editor/', '/zh/pdf-page-editor/',
    '/qr-reader/', '/zh/qr-reader/',
    '/pdf-page-numbers/', '/zh/pdf-page-numbers/',
  ]);
});

test('browser acceptance exercises all privacy-critical tools', () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  assert.deepEqual(Object.keys(acceptance.PRIVACY_FLOWS), [
    '/pdf-split/', '/zh/pdf-split/', '/pdf-page-editor/', '/zh/pdf-page-editor/', '/json/', '/password/', '/image/', '/hash/', '/jwt/', '/text-diff/', '/zh/text-diff/', '/regex/', '/zh/regex/', '/cron/', '/zh/cron/', '/yaml/', '/zh/yaml/', '/xml/', '/zh/xml/', '/csv/', '/zh/csv/', '/sql/', '/zh/sql/', '/pdf/', '/zh/pdf/', '/image-to-pdf/', '/zh/image-to-pdf/',
  ]);
});

test('browser acceptance centers generated passwords in both locales', () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  assert.deepEqual(acceptance.PASSWORD_RESULT_ROUTES, ['/password/', '/zh/password/']);
});

test('browser acceptance verifies JWT routes create no storage history', () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  assert.deepEqual(acceptance.JWT_STORAGE_ROUTES, ['/jwt/', '/zh/jwt/']);
});

test('browser acceptance compares text on both localized storage-free routes', () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  assert.deepEqual(acceptance.TEXT_DIFF_ROUTES, ['/text-diff/', '/zh/text-diff/']);
  const source = fs.readFileSync(path.join(root, 'scripts/browser-acceptance.cjs'), 'utf8');
  assert.match(source, /history\.back\(\)/);
  assert.match(source, /restored sensitive text from browser history/);
});

test('browser acceptance exercises worker-bounded Regex Tester routes', () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  assert.deepEqual(acceptance.REGEX_ROUTES, ['/regex/', '/zh/regex/']);
  const source = fs.readFileSync(path.join(root, 'scripts/browser-acceptance.cjs'), 'utf8');
  assert.match(source, /\(a\+\)\+\$/);
  assert.match(source, /Pattern stopped after 500 ms/);
  assert.match(source, /REGEX_MOBILE_WIDTH = 320/);
  assert.match(source, /midpointTicks/);
  assert.match(source, /params\.request\.method/);
  assert.match(source, /renderedDetailRows/);
  assert.match(source, /MAX_RENDERED_DETAILS/);
});

test('browser acceptance verifies localized Cron scheduling, clearing, and storage privacy', () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  assert.deepEqual(acceptance.CRON_ROUTES, ['/cron/', '/zh/cron/']);
  for (const route of acceptance.CRON_ROUTES) assert.ok(acceptance.PRIVACY_FLOWS[route]);
  const source = fs.readFileSync(path.join(root, 'scripts/browser-acceptance.cjs'), 'utf8');
  assert.match(source, /did not calculate five upcoming times/);
  assert.match(source, /did not clear the expression and results/);
  assert.match(source, /CRON_MOBILE_WIDTH = 320/);
  assert.match(source, /Emulation\.setCPUThrottlingRate', \{ rate: 4 \}/);
  assert.match(source, /maximum-frequency schedule probe/);
});

test('browser acceptance verifies localized YAML formatting, conversion, storage silence, and history cleanup', () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  assert.deepEqual(acceptance.YAML_ROUTES, ['/yaml/', '/zh/yaml/']);
  for (const route of acceptance.YAML_ROUTES) assert.ok(acceptance.PRIVACY_FLOWS[route]);
  const source = fs.readFileSync(path.join(root, 'scripts/browser-acceptance.cjs'), 'utf8');
  assert.match(source, /did not convert YAML to JSON/);
  assert.match(source, /exposed raw English YAML parser details to Chinese users/);
  assert.match(source, /did not reject malformed flow syntax/);
  assert.match(source, /did not reject non-finite JSON-compatible values/);
  assert.match(source, /yamlHistory/);
  assert.match(source, /did not clear YAML input and output/);
  assert.match(source, /YAML_MOBILE_WIDTH = 320/);
  assert.match(source, /\.mjs': 'text\/javascript; charset=utf-8'/);
  assert.match(source, /yamlPerformance/);
});

test('browser acceptance verifies localized XML formatting, validation, privacy, history cleanup, and bounds', () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  assert.deepEqual(acceptance.XML_ROUTES, ['/xml/', '/zh/xml/']);
  assert.equal(acceptance.XML_MOBILE_WIDTH, 320);
  for (const route of acceptance.XML_ROUTES) assert.ok(acceptance.PRIVACY_FLOWS[route]);
  const source = fs.readFileSync(path.join(root, 'scripts/browser-acceptance.cjs'), 'utf8');
  assert.match(source, /did not format the XML document locally/);
  assert.match(source, /did not reject malformed XML/);
  assert.match(source, /exposed parser error details to Chinese users/);
  assert.match(source, /did not reject XML DTDs/);
  assert.match(source, /did not clear XML input and output/);
  assert.match(source, /xmlHistory/);
  assert.match(source, /xmlPerformance/);
});

test('browser acceptance verifies localized CSV/TSV conversion, privacy, history cleanup, and bounds', () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  assert.deepEqual(acceptance.CSV_ROUTES, ['/csv/', '/zh/csv/']);
  assert.equal(acceptance.CSV_MOBILE_WIDTH, 320);
  for (const route of acceptance.CSV_ROUTES) assert.ok(acceptance.PRIVACY_FLOWS[route]);
  const source = fs.readFileSync(path.join(root, 'scripts/browser-acceptance.cjs'), 'utf8');
  assert.match(source, /did not convert quoted CSV to string-valued JSON/);
  assert.match(source, /did not convert JSON numbers without precision loss/);
  assert.match(source, /did not reject malformed CSV/);
  assert.match(source, /exposed English CSV error details to Chinese users/);
  assert.match(source, /did not reject nested JSON cell values/);
  assert.match(source, /did not clear CSV input, output, and options/);
  assert.match(source, /csvHistory/);
  assert.match(source, /csvLifecycle/);
  assert.match(source, /csvWorstFieldPerformance/);
  assert.match(source, /csvPerformance/);
});

test('browser acceptance verifies localized SQL formatting, privacy, history cleanup, and resource limits', () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  assert.deepEqual(acceptance.SQL_ROUTES, ['/sql/', '/zh/sql/']);
  assert.equal(acceptance.SQL_MOBILE_WIDTH, 320);
  for (const route of acceptance.SQL_ROUTES) assert.ok(acceptance.PRIVACY_FLOWS[route]);
  const source = fs.readFileSync(path.join(root, 'scripts/browser-acceptance.cjs'), 'utf8');
  assert.match(source, /did not format SQL locally/);
  assert.match(source, /did not minify SQL locally/);
  assert.match(source, /did not clear SQL input, output, and options/);
  assert.match(source, /sqlHistory/);
  assert.match(source, /sqlLifecycle/);
  assert.match(source, /sqlPerformance/);
});

test('browser acceptance merges PDFs locally with bounded worker, history, lifecycle, and mobile checks', () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  assert.deepEqual(acceptance.PDF_ROUTES, ['/pdf/', '/zh/pdf/']);
  assert.equal(acceptance.PDF_MOBILE_WIDTH, 320);
  for (const route of acceptance.PDF_ROUTES) assert.ok(acceptance.PRIVACY_FLOWS[route]);
  const source = fs.readFileSync(path.join(root, 'scripts/browser-acceptance.cjs'), 'utf8');
  assert.match(source, /did not merge the selected PDF pages locally/);
  assert.match(source, /pdfHistory/);
  assert.match(source, /pdfLifecycle/);
  assert.match(source, /pdfPerformance/);
  assert.match(source, /pdf-lib\.min\.js/);
});

test('browser acceptance converts JPG and PNG images locally with lifecycle and privacy checks',()=>{
  const acceptance=require(path.join(root,'scripts/browser-acceptance.cjs'));
  assert.deepEqual(acceptance.IMAGE_PDF_ROUTES,['/image-to-pdf/','/zh/image-to-pdf/']);assert.equal(acceptance.IMAGE_PDF_MOBILE_WIDTH,320);
  for(const route of acceptance.IMAGE_PDF_ROUTES)assert.ok(acceptance.PRIVACY_FLOWS[route]);
  const source=fs.readFileSync(path.join(root,'scripts/browser-acceptance.cjs'),'utf8');
  assert.match(source,/did not create one page per image/);assert.match(source,/retained selected images or PDF output after pagehide/);
  assert.match(source,/imagePdfLifecycle/);assert.match(source,/imagePdfPerformance/);assert.match(source,/imagePdfHistory/);assert.match(source,/image-private-sentinel/);
});

test('browser acceptance splits PDFs locally with range, lifecycle, history, and bilingual mobile checks', () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  assert.deepEqual(acceptance.PDF_SPLIT_ROUTES, ['/pdf-split/', '/zh/pdf-split/']);
  assert.equal(acceptance.PDF_SPLIT_MOBILE_WIDTH, 320);
  for (const route of acceptance.PDF_SPLIT_ROUTES) assert.ok(acceptance.PRIVACY_FLOWS[route]);
  const source = fs.readFileSync(path.join(root, 'scripts/browser-acceptance.cjs'), 'utf8');
  assert.match(source, /did not preserve range order/);
  assert.match(source, /pdfSplitLifecycle/);
  assert.match(source, /pdfSplitPerformance/);
  assert.match(source, /pdfSplitHistory/);
  assert.match(source, /split-private-sentinel/);
  assert.match(source, /permittedPdfSplitAssets/);
});

test('browser acceptance edits PDF pages locally with lifecycle, history, output and bilingual mobile checks', () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  assert.deepEqual(acceptance.PDF_PAGE_EDITOR_ROUTES, ['/pdf-page-editor/', '/zh/pdf-page-editor/']);
  assert.equal(acceptance.PDF_PAGE_EDITOR_MOBILE_WIDTH, 320);
  for (const route of acceptance.PDF_PAGE_EDITOR_ROUTES) assert.ok(acceptance.PRIVACY_FLOWS[route]);
  const source = fs.readFileSync(path.join(root, 'scripts/browser-acceptance.cjs'), 'utf8');
  assert.match(source, /did not rotate selected PDF pages locally/);
  assert.match(source, /did not delete selected PDF pages locally/);
  assert.match(source, /pdfPageEditorLifecycle/);
  assert.match(source, /pdfPageEditorHistory/);
  assert.match(source, /permittedPdfPageEditorAssets/);
  assert.match(source, /edited\.pdf/);
});

test('package exposes the durable browser acceptance command', () => {
  const packageJson = require(path.join(root, 'package.json'));
  assert.equal(packageJson.scripts['check:browser'], 'node scripts/browser-acceptance.cjs');
});

test('CDP uses the Node 18 compatible pipe transport with bounded commands', async () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  const input = new PassThrough();
  const output = new PassThrough();
  const client = new acceptance.CdpClient(input, output, 20);
  await assert.rejects(client.send('Runtime.enable', {}, null), /timed out.*Runtime\.enable/i);
  client.close();
  const source = require('node:fs').readFileSync(path.join(root, 'scripts/browser-acceptance.cjs'), 'utf8');
  assert.match(source, /--remote-debugging-pipe/);
  assert.doesNotMatch(source, /new WebSocket/);
});

test('closing the CDP pipe rejects pending commands and events without hanging', async () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  const input = new PassThrough();
  const output = new PassThrough();
  const client = new acceptance.CdpClient(input, output, 1_000);
  const pending = Promise.all([
    client.send('Page.navigate', {}, null),
    client.once('Page.loadEventFired'),
  ]);
  input.end();
  await assert.rejects(pending, /pipe closed/i);
  const source = fs.readFileSync(path.join(root, 'scripts/browser-acceptance.cjs'), 'utf8');
  assert.match(source, /Promise\.all\(\[\s*client\.send\('Page\.navigate'[\s\S]*loaded,[\s\S]*\]\)/);
});

test('browser cleanup waits for the child process to exit', async () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  class FakeChild extends EventEmitter {
    constructor() { super(); this.exitCode = null; this.signalCode = null; }
    kill(signal) {
      setTimeout(() => {
        this.signalCode = signal;
        this.emit('exit', null, signal);
      }, 20);
      return true;
    }
  }
  const child = new FakeChild();
  await acceptance.stopBrowser(child);
  assert.equal(child.signalCode, 'SIGTERM');
});

test('acceptance server rejects NUL-containing paths', async () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  const { server, port } = await acceptance.startStaticServer();
  try {
    const status = await new Promise((resolve, reject) => {
      http.get(`http://127.0.0.1:${port}/%00`, response => {
        response.resume();
        response.on('end', () => resolve(response.statusCode));
      }).on('error', reject);
    });
    assert.equal(status, 400);
  } finally {
    await acceptance.stopServer(server);
  }
});

test('browser discovery rejects missing and non-executable binaries before launch', () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  assert.throws(() => acceptance.browserBinary(['/definitely/missing/utilcover-browser']), /No executable Chromium browser/i);
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'utilcover-nonexec-'));
  const filename = path.join(directory, 'browser');
  try {
    fs.writeFileSync(filename, '#!/bin/sh\nexit 1\n', { mode: 0o600 });
    assert.throws(() => acceptance.browserBinary([filename]), /No executable Chromium browser/i);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('failed browser launch rejects promptly and cleans its temporary profile', async () => {
  const acceptance = require(path.join(root, 'scripts/browser-acceptance.cjs'));
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'utilcover-failing-browser-'));
  const filename = path.join(directory, 'browser');
  const previousBrowser = process.env.BROWSER_BIN;
  const previousTmpdir = process.env.TMPDIR;
  const profiles = () => fs.readdirSync(directory).filter(name => name.startsWith('utilcover-browser-'));
  try {
    fs.writeFileSync(filename, '#!/bin/sh\nexit 1\n', { mode: 0o700 });
    process.env.BROWSER_BIN = filename;
    process.env.TMPDIR = directory;
    await assert.rejects(acceptance.runAcceptance(), error => error instanceof Error);
    assert.deepEqual(profiles(), []);
  } finally {
    if (previousBrowser === undefined) delete process.env.BROWSER_BIN;
    else process.env.BROWSER_BIN = previousBrowser;
    if (previousTmpdir === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = previousTmpdir;
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
