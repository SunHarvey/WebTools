(function expose(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../pdf/pdf-engine.js'));
  else root.PDFNumberEngine = factory(root.PDFMergeEngine);
})(globalThis, function createNumberEngine(shared) {
  'use strict';
  const { PDF_LIMITS, hasPdfHeader, classifyPdfError } = shared;
  const positions = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'];
  function failure(code) {
    return Object.assign(new Error(code), { code });
  }

  function validOptions(options) {
    return Number.isInteger(options?.start) && options.start >= 1 && options.start <= 999999 &&
      positions.includes(options.position) && ['number', 'number-total'].includes(options.format);
  }

  function visibleBox(page) {
    const media = page.getMediaBox();
    const crop = page.getCropBox();
    const x = Math.max(media.x, crop.x);
    const y = Math.max(media.y, crop.y);
    const width = Math.min(media.x + media.width, crop.x + crop.width) - x;
    const height = Math.min(media.y + media.height, crop.y + crop.height) - y;
    if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) throw failure('INVALID_PDF');
    return { x, y, width, height };
  }

  // Position the baseline in the displayed crop box, then map it back to PDF user space.
  function placeNumber(page, font, text, position) {
    const angle = ((page.getRotation().angle % 360) + 360) % 360;
    if (![0, 90, 180, 270].includes(angle)) throw failure('INVALID_PDF');
    const box = visibleBox(page);
    const sideways = angle === 90 || angle === 270;
    const width = sideways ? box.height : box.width;
    const height = sideways ? box.width : box.height;
    const margin = Math.min(24, width * 0.06, height * 0.06);
    const size = Math.min(11, (width - margin * 2) / font.widthOfTextAtSize(text, 1),
      (height - margin * 2) / font.heightAtSize(1));
    const textWidth = font.widthOfTextAtSize(text, size);
    const ascender = font.heightAtSize(size, { descender: false });
    const descender = font.heightAtSize(size) - ascender;
    const [edge, align] = position.split('-');
    const u = align === 'left' ? margin : align === 'right' ? width - margin - textWidth : (width - textWidth) / 2;
    const v = edge === 'bottom' ? margin + descender : height - margin - ascender;
    const offsets = {
      0: [u, v], 90: [box.width - v, u],
      180: [box.width - u, box.height - v], 270: [v, box.height - u],
    };
    return { x: box.x + offsets[angle][0], y: box.y + offsets[angle][1], angle, size };
  }

  async function addNumbers(input, options, pdfLib, outputBudget = PDF_LIMITS.maxOutputBytes) {
    if (!validOptions(options)) throw failure('INVALID_OPTIONS');
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (!bytes.byteLength) throw failure('FILE_EMPTY');
    if (bytes.byteLength > PDF_LIMITS.maxFileBytes) throw failure('FILE_SIZE_LIMIT');
    if (!hasPdfHeader(bytes)) throw failure('INVALID_PDF');
    if (!Number.isSafeInteger(outputBudget) || outputBudget < 1 || outputBudget > PDF_LIMITS.maxOutputBytes) throw failure('OUTPUT_SIZE_LIMIT');
    let doc;
    // Let the parser reach the encryption dictionary before examining unreadable objects.
    try { doc = await pdfLib.PDFDocument.load(bytes, { updateMetadata: false }); }
    catch (error) {
      // This bundled version also reports encryption through a plain Error.
      if (/encrypted|password/i.test(error.message)) throw failure('PASSWORD_PROTECTED');
      throw failure(classifyPdfError(error));
    }
    if (doc.context.enumerateIndirectObjects().some(([, obj]) => obj instanceof pdfLib.PDFInvalidObject)) {
      throw failure('INVALID_PDF');
    }
    const pageCount = doc.getPageCount();
    if (!Number.isInteger(pageCount) || pageCount < 1) throw failure('INVALID_PDF');
    if (pageCount > PDF_LIMITS.maxPages) throw failure('PAGE_LIMIT');
    const lastNumber = options.start + pageCount - 1;
    const font = await doc.embedFont(pdfLib.StandardFonts.Helvetica);
    for (const [index, page] of doc.getPages().entries()) {
      const number = options.start + index;
      const text = options.format === 'number' ? String(number) : number + ' / ' + lastNumber;
      const { x, y, angle, size } = placeNumber(page, font, text, options.position);
      page.drawText(text, { x, y, font, size, rotate: pdfLib.degrees(angle), color: pdfLib.grayscale(0.12) });
    }
    // The pinned library exposes the same preflight writer used by the PDF page editor.
    await doc.prepareForSave({ addDefaultPage: false, updateFieldAppearances: false });
    const writer = pdfLib.PDFWriter.forContext(doc.context, 50);
    const layout = await writer.computeBufferSize();
    if (!Number.isSafeInteger(layout.size) || layout.size > outputBudget) throw failure('OUTPUT_SIZE_LIMIT');
    const output = await writer.serializeToBuffer();
    if (output.byteLength !== layout.size || !hasPdfHeader(output)) throw failure('PROCESSING_FAILED');
    return { output, pageCount };
  }
  return { addNumbers, validOptions, placeNumber };
});
