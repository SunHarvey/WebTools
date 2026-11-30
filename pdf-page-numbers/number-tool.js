(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const filesInput = byId('numberFiles');
  const start = byId('numberStart');
  const position = byId('numberPosition');
  const format = byId('numberFormat');
  const apply = byId('applyNumbers');
  const status = byId('numberStatus');
  const list = byId('numberResults');
  const limits = PDFMergeEngine.PDF_LIMITS;
  const zh = document.documentElement.lang.startsWith('zh');
  const label = (en, cn) => zh ? cn : en;
  const errors = {
    FILE_EMPTY: label('The file is empty or unavailable.', '文件为空或无法读取。'),
    FILE_COUNT_LIMIT: label('Choose up to 20 files at a time.', '每批最多选择 20 份文件。'),
    FILE_SIZE_LIMIT: label('Each PDF must be 25 MiB or smaller.', '每份 PDF 最大 25 MiB。'),
    TOTAL_SIZE_LIMIT: label('Choose a batch of up to 40 MiB.', '每批文件总大小不能超过 40 MiB。'),
    PAGE_LIMIT: label('This PDF exceeds 500 pages.', '这份 PDF 超过 500 页。'),
    OUTPUT_SIZE_LIMIT: label('This batch exceeds the 60 MiB output limit. Try a smaller batch.', '输出超过每批 60 MiB 的限制，请减少同批文件。'),
    INVALID_OPTIONS: label('Enter a whole starting number from 1 to 999999.', '请填写 1 到 999999 之间的整数起始页码。'),
    INVALID_PDF: label('This PDF could not be read.', '无法读取这份 PDF。'),
    PASSWORD_PROTECTED: label('Unlock this PDF before adding page numbers.', '请先解除这份 PDF 的密码保护。'),
    WORKER_TIMEOUT: label('This file exceeded the 45-second limit.', '此文件处理时间超过 45 秒。'),
    PROCESSING_FAILED: label('Could not number this file. Check the PDF and retry.', '无法添加页码，请检查 PDF 后重试。'),
  };
  let files = [];
  let batch = null;
  let urls = [];
  let rows = [];

  function say(state, message) {
    status.dataset.state = state;
    status.textContent = message;
  }
  function options() {
    return { start: start.valueAsNumber, position: position.value, format: format.value };
  }
  function controls() {
    for (const input of [filesInput, start, position, format]) input.disabled = Boolean(batch);
    apply.disabled = Boolean(batch) || !files.length || !PDFNumberEngine.validOptions(options());
  }
  function releaseResults() {
    for (const url of urls) URL.revokeObjectURL(url);
    urls = [];
    rows = [];
    list.replaceChildren();
  }
  function selectedRows() {
    releaseResults();
    for (const file of files) {
      const li = document.createElement('li');
      li.className = 'pdf-file-row';
      const name = document.createElement('strong');
      name.className = 'pdf-file-name';
      name.textContent = file.name;
      const result = document.createElement('span');
      result.className = 'number-file-result';
      result.textContent = label('Ready', '待处理');
      li.append(name, result);
      list.append(li);
      rows.push(result);
    }
    controls();
    if (!files.length) say('ready', label('Choose PDFs to begin.', '请选择要处理的 PDF 文件。'));
    else if (!PDFNumberEngine.validOptions(options())) say('error', errors.INVALID_OPTIONS);
    else say('ready', zh ? '已选择 ' + files.length + ' 份 PDF。' : files.length + (files.length === 1 ? ' PDF selected.' : ' PDFs selected.'));
  }
  function clear() {
    batch?.abort();
    batch = null;
    files = [];
    filesInput.value = '';
    start.value = '1';
    position.value = 'bottom-center';
    format.value = 'number';
    selectedRows();
  }
  function runFile(file, settings, outputBudget, signal) {
    return new Promise((resolve, reject) => {
      const worker = new Worker('/pdf-page-numbers/number-worker.js');
      const finish = (error, result) => {
        clearTimeout(timer);
        signal.removeEventListener('abort', cancel);
        worker.terminate();
        if (error) reject(new Error(error));
        else resolve(result);
      };
      const cancel = () => finish('CANCELLED');
      const timer = setTimeout(() => finish('WORKER_TIMEOUT'), limits.taskTimeoutMs);
      signal.addEventListener('abort', cancel, { once: true });
      worker.onmessage = ({ data }) => finish(data.error, data);
      worker.onerror = worker.onmessageerror = () => finish('PROCESSING_FAILED');
      try { worker.postMessage({ file, options: settings, outputBudget }); }
      catch { finish('PROCESSING_FAILED'); }
    });
  }
  function saveResult(row, result, name) {
    const link = document.createElement('a');
    const url = URL.createObjectURL(new Blob([result.buffer], { type: 'application/pdf' }));
    urls.push(url);
    link.href = url;
    link.download = name;
    link.className = 'button-link secondary';
    link.dataset.pageCount = String(result.pageCount);
    link.textContent = label('Download PDF', '下载 PDF');
    link.setAttribute('aria-label', label('Download ', '下载 ') + name);
    const count = zh ? result.pageCount + ' 页' : result.pageCount + (result.pageCount === 1 ? ' page' : ' pages');
    row.replaceChildren(document.createTextNode(count), link);
  }
  function outputName(file, used) {
    const base = file.name.replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|\u0000-\u001F]/g, '_').slice(0, 160) || 'document';
    let name = base + '-numbered.pdf';
    for (let n = 2; used.has(name.toLowerCase()); n++) name = base + '-numbered-' + n + '.pdf';
    used.add(name.toLowerCase());
    return name;
  }
  async function run() {
    if (batch || !files.length) return;
    const settings = options();
    if (!PDFNumberEngine.validOptions(settings)) { say('error', errors.INVALID_OPTIONS); return; }
    selectedRows();
    const current = new AbortController();
    batch = current;
    controls();
    let completed = 0;
    let outputBudget = limits.maxOutputBytes;
    const names = new Set();
    try {
      for (const [i, file] of files.entries()) {
        const row = rows[i];
        const name = outputName(file, names);
        say('working', zh ? '正在处理第 ' + (i + 1) + ' / ' + files.length + ' 份 PDF…' :
          'Processing PDF ' + (i + 1) + ' of ' + files.length + '…');
        row.textContent = label('Numbering…', '正在编号…');
        try {
          const result = await runFile(file, settings, outputBudget, current.signal);
          if (current.signal.aborted) return;
          saveResult(row, result, name);
          outputBudget -= result.buffer.byteLength;
          completed++;
        } catch (error) {
          if (current.signal.aborted) return;
          row.dataset.state = 'error';
          row.textContent = errors[error.message] || errors.PROCESSING_FAILED;
        }
      }
      const state = completed === files.length ? 'success' : completed ? 'warning' : 'error';
      say(state, zh ? '已完成 ' + completed + ' / ' + files.length + ' 份 PDF。' :
        completed + ' of ' + files.length + ' PDFs ready to download.');
    } finally {
      if (batch === current) { batch = null; controls(); }
    }
  }
  filesInput.addEventListener('change', () => {
    if (batch) return;
    files = Array.from(filesInput.files);
    filesInput.value = '';
    let error;
    if (files.length > limits.maxFiles) error = 'FILE_COUNT_LIMIT';
    else if (files.reduce((sum, file) => sum + file.size, 0) > limits.maxTotalBytes) error = 'TOTAL_SIZE_LIMIT';
    if (error) files = [];
    selectedRows();
    if (error) say('error', errors[error]);
  });
  start.addEventListener('input', () => { if (!batch) selectedRows(); });
  for (const select of [position, format]) select.addEventListener('change', () => { if (!batch) selectedRows(); });
  apply.addEventListener('click', run);
  byId('clearNumbers').addEventListener('click', clear);
  window.addEventListener('pagehide', clear);
  window.addEventListener('pageshow', event => { if (event.persisted) clear(); });
  clear();
})();
