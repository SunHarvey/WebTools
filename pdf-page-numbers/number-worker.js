'use strict';
importScripts('/pdf/vendor/pdf-lib.min.js', '/pdf/pdf-engine.js', '/pdf-page-numbers/number-engine.js');

self.onmessage = async ({ data }) => {
  try {
    const { file, options, outputBudget } = data;
    PDFMergeEngine.validatePdfFileList([file]);
    const { output, pageCount } = await PDFNumberEngine.addNumbers(await file.arrayBuffer(), options, PDFLib, outputBudget);
    const buffer = output.byteOffset === 0 && output.byteLength === output.buffer.byteLength
      ? output.buffer : output.slice().buffer;
    self.postMessage({ buffer, pageCount }, [buffer]);
  } catch (error) {
    self.postMessage({ error: error.code || 'PROCESSING_FAILED' });
  }
};
