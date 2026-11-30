'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const jsQR = require('../qr-reader/vendor/jsQR-1.4.0.js');
const { createQrMatrix, buildWifiPayload } = require('../qr/qr-tool.js');
const { scanQrImage, scanSizes } = require('../qr-reader/reader.js');

// Paint a real generator result, surrounded by the four-module quiet zone.
function qrPixels(text, inverted = false) {
  const { size, modules } = createQrMatrix(text, 'M');
  const cell = 5;
  const edge = (size + 8) * cell;
  const data = new Uint8ClampedArray(edge * edge * 4);
  for (let y = 0; y < edge; y++) {
    for (let x = 0; x < edge; x++) {
      const row = Math.floor(y / cell) - 4;
      const col = Math.floor(x / cell) - 4;
      const dark = Boolean(modules[row]?.[col]);
      const color = dark !== inverted ? 0 : 255;
      const offset = (y * edge + x) * 4;
      data.fill(color, offset, offset + 3);
      data[offset + 3] = 255;
    }
  }
  return { data, edge };
}

function makeCanvas(data = []) {
  const context = { fillRect() {}, drawImage() {}, getImageData() { return { data }; } };
  return { getContext: () => context, width: 0, height: 0 };
}

for (const inverted of [false, true]) {
  test(`reader decodes a locally generated ${inverted ? 'inverted' : 'standard'} QR and preserves text`, async () => {
    const text = 'https://example.org/?v=123&lang=en';
    const { data, edge } = qrPixels(text, inverted);
    const canvas = makeCanvas(data);
    const code = await scanQrImage({ naturalWidth: edge, naturalHeight: edge }, canvas, () => true, jsQR);
    assert.equal(code.data, text);
    assert.equal(canvas.width * canvas.height, 0);
  });
}

test('UTF-8 messages and Wi-Fi credentials round-trip through the site generator', async () => {
  const wifi = buildWifiPayload({ ssid: '访客📶', password: '密;碼🔑', security: 'WPA' });
  for (const expected of ['早上好，世界 👋🌍', wifi]) {
    const { data, edge } = qrPixels(expected);
    const code = await scanQrImage({ naturalWidth: edge, naturalHeight: edge }, makeCanvas(data), () => true, jsQR);
    assert.equal(code.data, expected);
    assert.deepEqual(Buffer.from(code.binaryData), Buffer.from(expected, 'utf8'));
  }
});

test('normal images are scanned at native size and large images at two bounded sizes', () => {
  assert.deepEqual(scanSizes(320, 320), [[320, 320]]);
  assert.deepEqual(scanSizes(6000, 2000), [[1600, 533], [3200, 1067]]);
  assert.deepEqual(scanSizes(2000, 6000), [[533, 1600], [1067, 3200]]);
});

test('reader retries at higher resolution and skips stale work before it starts or resumes', async () => {
  const image = { naturalWidth: 6000, naturalHeight: 2000 };
  let calls = 0;
  const captured = [];
  const expected = { data: 'small code' };
  const result = await scanQrImage(image, makeCanvas(), () => true, (_, width, height) => {
    captured.push([width,height]);
    return ++calls === 2 ? expected : null;
  });
  assert.equal(result, expected);
  assert.deepEqual(captured, scanSizes(6000, 2000));
  let current = true;
  calls = 0;
  const cancelled = await scanQrImage(image, makeCanvas(), () => current, () => { calls++; current = false; return null; });
  assert.equal(cancelled, null);
  assert.equal(calls, 1);
  await scanQrImage(image, makeCanvas(), () => false, () => assert.fail('superseded request decoded pixels'));
});

test('blank imagery returns no QR code', async () => {
  const canvas = makeCanvas(new Uint8ClampedArray(240 * 240 * 4).fill(255));
  assert.equal(await scanQrImage({ naturalWidth: 240, naturalHeight: 240 }, canvas, () => true, jsQR), null);
});

test('files with no MIME metadata use their raster signature and still pass through the shared dimension check', async () => {
  const { readerImageBlob } = require('../qr-reader/reader.js');
  const { inspectImageFileHeader } = require('../image/image-tool.js');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aY5sAAAAASUVORK5CYII=', 'base64');
  for (const type of ['', 'application/octet-stream']) {
    const file = new Blob([png], { type });
    const checked = await readerImageBlob(file);
    assert.equal(checked.type, 'image/png');
    assert.deepEqual(await inspectImageFileHeader(checked), { mime: 'image/png', width: 1, height: 1 });
  }
  assert.equal(await readerImageBlob(new Blob(['not a real image'])), null);
  const forged = new Blob([png], { type: 'image/jpeg' });
  await assert.rejects(inspectImageFileHeader(await readerImageBlob(forged)), /signature/);
});
