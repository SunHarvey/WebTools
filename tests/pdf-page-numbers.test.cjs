'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const lib = require('../pdf/vendor/pdf-lib.min.js');
const engine = require('../pdf-page-numbers/number-engine.js');

const defaultOptions = { start: 1, position: 'bottom-center', format: 'number' };

async function sourcePdf() {
  const document = await lib.PDFDocument.create();
  for (const angle of [0, 90, 180, 270]) {
    const page = document.addPage([420, 600]);
    page.drawText('Original', { x: 120, y: 180 });
    page.setCropBox(25, 45, 330, 450);
    page.setRotation(lib.degrees(angle));
  }
  return document.save();
}

function decodedContents(page) {
  const contents = page.node.Contents();
  return Array.from({ length: contents.size() }, (_, i) =>
    Buffer.from(lib.decodePDFRawStream(contents.lookup(i)).decode()).toString('latin1')).join('\n');
}

test('numbered PDF reopens with original page data and sequential, extractable text', async () => {
  const input = await sourcePdf();
  const before = Buffer.from(input);
  const { output, pageCount } = await engine.addNumbers(input, { start: 7, position: 'top-right', format: 'number-total' }, lib);
  assert.deepEqual(Buffer.from(input), before);
  const edited = await lib.PDFDocument.load(output);
  assert.equal(pageCount, 4);
  assert.equal(edited.getPageCount(), 4);
  edited.getPages().forEach((page, index) => {
    assert.equal(page.getRotation().angle, index * 90);
    assert.deepEqual(page.getCropBox(), { x: 25, y: 45, width: 330, height: 450 });
    const text = [...decodedContents(page).matchAll(/<([0-9a-f]+)> Tj/gi)]
      .map(([, hex]) => Buffer.from(hex, 'hex').toString('ascii'));
    assert.deepEqual(text, ['Original', (index + 7) + ' / 10']);
  });
  const second = await engine.addNumbers(input, defaultOptions, lib);
  const firstPage = (await lib.PDFDocument.load(second.output)).getPage(0);
  assert.match(decodedContents(firstPage), /<31> Tj/);
});

test('all six anchors follow the visible crop for quarter-turns and mixed page sizes', async () => {
  const doc = await lib.PDFDocument.create();
  const font = await doc.embedFont(lib.StandardFonts.Helvetica);
  for (const [w, h] of [[56, 43], [190, 690], [500, 240]]) {
    const page = doc.addPage([w, h]);
    page.setMediaBox(-10, 12, w, h);
    page.setCropBox(-30, 22, w + 4, h + 8);
    const visibleWidth = w - 16;
    const visibleHeight = h - 10;
    for (const angle of [0, 90, 180, 270]) {
      page.setRotation(lib.degrees(angle));
      const width = angle % 180 ? visibleHeight : visibleWidth;
      const height = angle % 180 ? visibleWidth : visibleHeight;
      for (const edge of ['top', 'bottom']) {
        for (const align of ['left', 'center', 'right']) {
          const text = '999999 / 1000002';
          const mark = engine.placeNumber(page, font, text, edge + '-' + align);
          const x = mark.x + 10;
          const y = mark.y - 22;
          const [u, v] = [[x, y], [y, visibleWidth - x], [visibleWidth - x, visibleHeight - y],
            [visibleHeight - y, x]][angle / 90];
          const length = font.widthOfTextAtSize(text, mark.size);
          assert.equal(mark.angle, angle);
          assert.ok(u >= 0 && u + length <= width + 0.00001);
          assert.ok(v > 0 && v < height);
          assert.ok(edge === 'top' ? v > height / 2 : v < height / 2);
          const expectedLeft = Math.min(24, width * 0.06, height * 0.06);
          const expected = align === 'left' ? expectedLeft : align === 'right' ? width - expectedLeft - length : (width - length) / 2;
          assert.ok(Math.abs(u - expected) < 0.00001);
        }
      }
    }
  }
});

test('reports invalid settings, unreadable and encrypted files, and insufficient output budget', async () => {
  for (const start of [0, -1, 3.5, 1e6, NaN]) assert.equal(engine.validOptions({ ...defaultOptions, start }), false);
  assert.equal(engine.validOptions({ ...defaultOptions, format: 'custom' }), false);
  assert.equal(engine.validOptions({ ...defaultOptions, position: 'center' }), false);
  await assert.rejects(engine.addNumbers(new Uint8Array(0), defaultOptions, lib), { code: 'FILE_EMPTY' });
  await assert.rejects(engine.addNumbers(Buffer.from('not a PDF'), defaultOptions, lib), { code: 'INVALID_PDF' });
  const input = await sourcePdf();
  await assert.rejects(engine.addNumbers(input, defaultOptions, lib, 1), { code: 'OUTPUT_SIZE_LIMIT' });
  const doc = await lib.PDFDocument.load(input);
  await doc.encrypt({ userPassword: 'fixture-password', ownerPassword: 'fixture-owner' });
  await assert.rejects(engine.addNumbers(await doc.save(), defaultOptions, lib), { code: 'PASSWORD_PROTECTED' });
});
