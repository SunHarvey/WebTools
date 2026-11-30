'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const REAL_ROOT = fs.realpathSync(ROOT);
const CDP_TIMEOUT_MS = 10_000;
const REGEX_MOBILE_WIDTH = 320;
const CRON_MOBILE_WIDTH = 320;
const YAML_MOBILE_WIDTH = 320;
const XML_MOBILE_WIDTH = 320;
const CSV_MOBILE_WIDTH = 320;
const SQL_MOBILE_WIDTH = 320;
const PDF_MOBILE_WIDTH = 320;
const MAX_RENDERED_DETAILS = 1_000;
const PDF_SPLIT_ROUTES = ['/pdf-split/', '/zh/pdf-split/'];
const PDF_SPLIT_MOBILE_WIDTH = 320;
const PDF_PAGE_EDITOR_ROUTES = ['/pdf-page-editor/', '/zh/pdf-page-editor/'];
const PDF_PAGE_EDITOR_MOBILE_WIDTH = 320;
const PDF_SPLIT_FIXTURE_SETUP = `
  const splitFixture = Uint8Array.from(atob('JVBERi0xLjcKJYGBgYEKCjEgMCBvYmoKPDwKL1R5cGUgL1BhZ2VzCi9LaWRzIFsgNCAwIFIgNSAwIFIgNiAwIFIgXQovQ291bnQgMwo+PgplbmRvYmoKCjIgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDEgMCBSCj4+CmVuZG9iagoKNCAwIG9iago8PAovVHlwZSAvUGFnZQovUGFyZW50IDEgMCBSCi9SZXNvdXJjZXMgPDwKPj4KL01lZGlhQm94IFsgMCAwIDIwMCAzMDAgXQo+PgplbmRvYmoKCjUgMCBvYmoKPDwKL1R5cGUgL1BhZ2UKL1BhcmVudCAxIDAgUgovUmVzb3VyY2VzIDw8Cj4+Ci9NZWRpYUJveCBbIDAgMCA0MDAgNTAwIF0KPj4KZW5kb2JqCgo2IDAgb2JqCjw8Ci9UeXBlIC9QYWdlCi9QYXJlbnQgMSAwIFIKL1Jlc291cmNlcyA8PAo+PgovTWVkaWFCb3ggWyAwIDAgNTAwIDYwMCBdCj4+CmVuZG9iagoKNyAwIG9iago8PAovRmlsdGVyIC9GbGF0ZURlY29kZQovVHlwZSAvT2JqU3RtCi9OIDEKL0ZpcnN0IDQKL0xlbmd0aCAxNjEKPj4Kc3RyZWFtCnic1U+7DoIwFN37FR114tBCAUNIDNDNxNmNSAcXmzT4/57bOLjoznBy2/O4D6uh+14V1xTX1z0k3fvZe6AB4CrCAWZiHYmOMPxTMy3fRENPBrnGAvZMjXmBIykZ0bO3/uRnVnqdeNhbvJX0+54rs8RHQvS/+3SDKi5xnZYt6MN0MjCuRFmhra1xt6MqxhSWLe73uLz/Iz5/XjgM6g1D12KjCmVuZHN0cmVhbQplbmRvYmoKCjggMCBvYmoKPDwKL1NpemUgOQovUm9vdCAyIDAgUgovSW5mbyAzIDAgUgovRmlsdGVyIC9GbGF0ZURlY29kZQovVHlwZSAvWFJlZgovTGVuZ3RoIDQ0Ci9XIFsgMSAyIDIgXQovSW5kZXggWyAwIDkgXQo+PgpzdHJlYW0KeJxjYGD4/5+RQYCBgZEhgoGBiYEdxOoCEU+BBKMDiJgNJJgWMjAAAIjCBWYKZW5kc3RyZWFtCmVuZG9iagoKc3RhcnR4cmVmCjY3MwolJUVPRg=='), value => value.charCodeAt(0));
  const setPdfSplitFile = (bytes, name) => {
    const transfer = new DataTransfer(); transfer.items.add(new File([bytes], name, { type: 'application/pdf' }));
    const input = document.querySelector('#pdfSplitFile'); input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
`;
const PDF_SPLIT_PRIVACY_FLOW = `
${PDF_SPLIT_FIXTURE_SETUP}
  const revoked = []; const originalRevoke = URL.revokeObjectURL;
  URL.revokeObjectURL = function (url) { revoked.push(url); return originalRevoke.call(this, url); };
  document.querySelector('#pdfSplitRanges').value = '1-4';
  setPdfSplitFile(splitFixture, 'split-private-sentinel.pdf');
  document.querySelector('#splitPdf').click();
  for (let i=0;i<1200&&document.querySelector('#pdfSplitStatus').dataset.state==='working';i++) await new Promise(resolve=>setTimeout(resolve,25));
  const invalidRange={state:document.querySelector('#pdfSplitStatus').dataset.state,message:document.querySelector('#pdfSplitStatus').textContent,outputCount:document.querySelector('#pdfSplitOutputs').children.length};
  const rangeInput=document.querySelector('#pdfSplitRanges');rangeInput.value='3, 1-2';rangeInput.dispatchEvent(new Event('input',{bubbles:true}));
  const started = performance.now(); document.querySelector('#splitPdf').click();
  for (let i=0;i<1200&&document.querySelector('#pdfSplitStatus').dataset.state==='working';i++) await new Promise(resolve=>setTimeout(resolve,25));
  const links = Array.from(document.querySelectorAll('#pdfSplitOutputs a'));
  const success = { state: document.querySelector('#pdfSplitStatus').dataset.state, outputCount: links.length,
    names: links.map(link=>link.download), pageCounts: links.map(link=>Number(link.dataset.pageCount)),
    blobProtocols: links.map(link=>link.href.startsWith('blob:')?'blob':''), visible: links.every(link=>link.getBoundingClientRect().width>0),
    elapsed: performance.now()-started };
  window.dispatchEvent(new Event('pagehide'));
  const snapshot=()=>({inputFiles:document.querySelector('#pdfSplitFile').files.length,summary:document.querySelector('#pdfSplitSummary').textContent,
    outputCount:document.querySelector('#pdfSplitOutputs').children.length,state:document.querySelector('#pdfSplitStatus').dataset.state});
  const afterPagehide=snapshot(); const persisted=new Event('pageshow');Object.defineProperty(persisted,'persisted',{value:true});window.dispatchEvent(persisted);
  const afterPersistedPageshow=snapshot(); URL.revokeObjectURL=originalRevoke;
  document.querySelector('#pdfSplitRanges').value='1';setPdfSplitFile(new TextEncoder().encode('not a PDF'),'split-private-sentinel.pdf');document.querySelector('#splitPdf').click();
  for(let i=0;i<100&&document.querySelector('#pdfSplitStatus').dataset.state==='working';i++)await new Promise(resolve=>setTimeout(resolve,20));
  const invalid={state:document.querySelector('#pdfSplitStatus').dataset.state,message:document.querySelector('#pdfSplitStatus').textContent,outputCount:document.querySelector('#pdfSplitOutputs').children.length};
  document.querySelector('#clearPdfSplit').click();
  const storage={local:Object.keys(localStorage),session:Object.keys(sessionStorage),cookies:document.cookie};
  return {success,invalidRange,afterPagehide,afterPersistedPageshow,revokedCount:revoked.length,invalid,cleared:snapshot(),storage};
`;
const PDF_SPLIT_HISTORY_FLOW = `
${PDF_SPLIT_FIXTURE_SETUP}
  document.querySelector('#pdfSplitRanges').value='3, 1-2';setPdfSplitFile(splitFixture,'history-split-secret.pdf');document.querySelector('#splitPdf').click();
  for(let i=0;i<1200&&document.querySelector('#pdfSplitStatus').dataset.state==='working';i++)await new Promise(resolve=>setTimeout(resolve,25));
  return {state:document.querySelector('#pdfSplitStatus').dataset.state,outputCount:document.querySelector('#pdfSplitOutputs').children.length};
`;

const PDF_PAGE_EDITOR_FIXTURE_SETUP = `${PDF_SPLIT_FIXTURE_SETUP}
  const setPdfPageEditorFile = (bytes, name) => {
    const transfer = new DataTransfer(); transfer.items.add(new File([bytes], name, { type: 'application/pdf' }));
    const input = document.querySelector('#pdfPageFile'); input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
`;
const PDF_PAGE_EDITOR_PRIVACY_FLOW = `
${PDF_PAGE_EDITOR_FIXTURE_SETUP}
  const revoked = []; const originalRevoke = URL.revokeObjectURL;
  URL.revokeObjectURL = function (url) { revoked.push(url); return originalRevoke.call(this, url); };
  const configure = (selection, action) => {
    const pages = document.querySelector('#pdfPageSelection'); pages.value = selection; pages.dispatchEvent(new Event('input', { bubbles: true }));
    const operation = document.querySelector('#pdfPageAction'); operation.value = action; operation.dispatchEvent(new Event('change', { bubbles: true }));
  };
  setPdfPageEditorFile(splitFixture, 'page-editor-private-sentinel.pdf');
  configure('2', 'rotate-right');
  const rotateStarted = performance.now(); document.querySelector('#editPdfPages').click();
  for (let i=0;i<1200&&document.querySelector('#pdfPageStatus').dataset.state==='working';i++) await new Promise(resolve=>setTimeout(resolve,25));
  const rotation = { state: document.querySelector('#pdfPageStatus').dataset.state, message: document.querySelector('#pdfPageStatus').textContent,
    action: document.querySelector('#downloadEditedPdf').dataset.action, pageCount: Number(document.querySelector('#downloadEditedPdf').dataset.pageCount),
    downloadName: document.querySelector('#downloadEditedPdf').download, blob: document.querySelector('#downloadEditedPdf').href.startsWith('blob:'),
    visible: !document.querySelector('#downloadEditedPdf').hidden, elapsed: performance.now()-rotateStarted };
  configure('4', 'rotate-left'); document.querySelector('#editPdfPages').click();
  for (let i=0;i<1200&&document.querySelector('#pdfPageStatus').dataset.state==='working';i++) await new Promise(resolve=>setTimeout(resolve,25));
  const invalidRange = { state: document.querySelector('#pdfPageStatus').dataset.state, message: document.querySelector('#pdfPageStatus').textContent,
    hasDownload: !document.querySelector('#downloadEditedPdf').hidden };
  configure('2', 'delete');
  const deleteStarted = performance.now(); document.querySelector('#editPdfPages').click();
  for (let i=0;i<1200&&document.querySelector('#pdfPageStatus').dataset.state==='working';i++) await new Promise(resolve=>setTimeout(resolve,25));
  const deletion = { state: document.querySelector('#pdfPageStatus').dataset.state, message: document.querySelector('#pdfPageStatus').textContent,
    action: document.querySelector('#downloadEditedPdf').dataset.action, pageCount: Number(document.querySelector('#downloadEditedPdf').dataset.pageCount),
    downloadName: document.querySelector('#downloadEditedPdf').download, blob: document.querySelector('#downloadEditedPdf').href.startsWith('blob:'),
    visible: !document.querySelector('#downloadEditedPdf').hidden, elapsed: performance.now()-deleteStarted };
  configure('all', 'delete'); document.querySelector('#editPdfPages').click();
  for (let i=0;i<1200&&document.querySelector('#pdfPageStatus').dataset.state==='working';i++) await new Promise(resolve=>setTimeout(resolve,25));
  const deleteAll = { state: document.querySelector('#pdfPageStatus').dataset.state, message: document.querySelector('#pdfPageStatus').textContent,
    hasDownload: !document.querySelector('#downloadEditedPdf').hidden };
  window.dispatchEvent(new Event('pagehide'));
  const snapshot=()=>({inputFiles:document.querySelector('#pdfPageFile').files.length,summary:document.querySelector('#pdfPageSummary').textContent,
    selection:document.querySelector('#pdfPageSelection').value,action:document.querySelector('#pdfPageAction').value,
    downloadHidden:document.querySelector('#downloadEditedPdf').hidden,hasDownloadHref:document.querySelector('#downloadEditedPdf').hasAttribute('href'),
    state:document.querySelector('#pdfPageStatus').dataset.state});
  const afterPagehide=snapshot(); const persisted=new Event('pageshow');Object.defineProperty(persisted,'persisted',{value:true});window.dispatchEvent(persisted);
  const afterPersistedPageshow=snapshot(); URL.revokeObjectURL=originalRevoke;
  setPdfPageEditorFile(new TextEncoder().encode('not a PDF'), 'page-editor-private-sentinel.pdf');
  configure('1', 'rotate-right'); document.querySelector('#editPdfPages').click();
  for (let i=0;i<100&&document.querySelector('#pdfPageStatus').dataset.state==='working';i++) await new Promise(resolve=>setTimeout(resolve,20));
  const invalidFile={state:document.querySelector('#pdfPageStatus').dataset.state,message:document.querySelector('#pdfPageStatus').textContent,hasDownload:!document.querySelector('#downloadEditedPdf').hidden};
  document.querySelector('#clearPdfPageEdit').click();
  const storage={local:Object.keys(localStorage),session:Object.keys(sessionStorage),cookies:document.cookie};
  return {rotation,invalidRange,deletion,deleteAll,afterPagehide,afterPersistedPageshow,revokedCount:revoked.length,invalidFile,cleared:snapshot(),storage};
`;
const PDF_PAGE_EDITOR_HISTORY_FLOW = `
${PDF_PAGE_EDITOR_FIXTURE_SETUP}
  const transfer = new DataTransfer(); transfer.items.add(new File([splitFixture], 'history-page-editor-secret.pdf', { type: 'application/pdf' }));
  const input = document.querySelector('#pdfPageFile'); input.files = transfer.files; input.dispatchEvent(new Event('change', { bubbles: true }));
  const selection=document.querySelector('#pdfPageSelection');selection.value='1';selection.dispatchEvent(new Event('input',{bubbles:true}));
  const action=document.querySelector('#pdfPageAction');action.value='rotate-right';action.dispatchEvent(new Event('change',{bubbles:true}));
  document.querySelector('#editPdfPages').click();
  for(let i=0;i<1200&&document.querySelector('#pdfPageStatus').dataset.state==='working';i++) await new Promise(resolve=>setTimeout(resolve,25));
  return {state:document.querySelector('#pdfPageStatus').dataset.state,visible:!document.querySelector('#downloadEditedPdf').hidden,pageCount:Number(document.querySelector('#downloadEditedPdf').dataset.pageCount)};
`;

const MOBILE_ROUTES = [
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
];
const PASSWORD_RESULT_ROUTES = ['/password/', '/zh/password/'];
const JWT_STORAGE_ROUTES = ['/jwt/', '/zh/jwt/'];
const TEXT_DIFF_ROUTES = ['/text-diff/', '/zh/text-diff/'];
const REGEX_ROUTES = ['/regex/', '/zh/regex/'];
const CRON_ROUTES = ['/cron/', '/zh/cron/'];
const YAML_ROUTES = ['/yaml/', '/zh/yaml/'];
const XML_ROUTES = ['/xml/', '/zh/xml/'];
const CSV_ROUTES = ['/csv/', '/zh/csv/'];
const SQL_ROUTES = ['/sql/', '/zh/sql/'];
const PDF_ROUTES = ['/pdf/', '/zh/pdf/'];
const IMAGE_PDF_MOBILE_WIDTH = 320;
const IMAGE_PDF_ROUTES = ['/image-to-pdf/', '/zh/image-to-pdf/'];
const IMAGE_PDF_FIXTURES = `
  const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg=='), value => value.charCodeAt(0));
  const jpeg = Uint8Array.from(atob('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAQf/2gAMAwEAAhADEAAAAe//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAEFAqf/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAEDAQE/AT//xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAECAQE/AT//2Q=='), value => value.charCodeAt(0));
  const setImageFiles = files => { const transfer = new DataTransfer(); for (const [bytes,name,type] of files) transfer.items.add(new File([bytes],name,{type})); const input=document.querySelector('#imagePdfFiles'); input.files=transfer.files; input.dispatchEvent(new Event('change',{bubbles:true})); };
`;
const IMAGE_PDF_PRIVACY_FLOW = `
${IMAGE_PDF_FIXTURES}
  const revoked=[];const originalRevoke=URL.revokeObjectURL;URL.revokeObjectURL=function(url){revoked.push(url);return originalRevoke.call(this,url);};
  setImageFiles([[png,'page-one.png','image/png'],[jpeg,'page-two.jpg','image/jpeg']]);
  document.querySelector('#imagePdfFileList').children[1].querySelector('[data-action="up"]').click();
  const order=Array.from(document.querySelectorAll('.pdf-file-name'),item=>item.textContent);
  const started=performance.now();document.querySelector('#createImagePdf').click();
  for(let i=0;i<600&&document.querySelector('#imagePdfStatus').dataset.state==='working';i++)await new Promise(resolve=>setTimeout(resolve,25));
  const success={state:document.querySelector('#imagePdfStatus').dataset.state,message:document.querySelector('#imagePdfStatus').textContent,pageCount:Number(document.querySelector('#downloadImagePdf').dataset.pageCount),downloadName:document.querySelector('#downloadImagePdf').download,blobProtocol:document.querySelector('#downloadImagePdf').href.startsWith('blob:')?'blob:':'',visible:!document.querySelector('#downloadImagePdf').hidden,elapsed:performance.now()-started};
  window.dispatchEvent(new Event('pagehide'));
  const snapshot=()=>({fileCount:document.querySelector('#imagePdfFileList').children.length,inputFiles:document.querySelector('#imagePdfFiles').files.length,downloadHidden:document.querySelector('#downloadImagePdf').hidden,hasDownloadHref:document.querySelector('#downloadImagePdf').hasAttribute('href'),state:document.querySelector('#imagePdfStatus').dataset.state});
  const afterPagehide=snapshot();const persisted=new Event('pageshow');Object.defineProperty(persisted,'persisted',{value:true});window.dispatchEvent(persisted);const afterPersistedPageshow=snapshot();
  URL.revokeObjectURL=originalRevoke;
  setImageFiles([[new TextEncoder().encode('image-private-sentinel'),'image-private-sentinel.png','image/png']]);document.querySelector('#createImagePdf').click();
  for(let i=0;i<100&&document.querySelector('#imagePdfStatus').dataset.state==='working';i++)await new Promise(resolve=>setTimeout(resolve,20));
  const invalid={state:document.querySelector('#imagePdfStatus').dataset.state,message:document.querySelector('#imagePdfStatus').textContent,hasDownload:!document.querySelector('#downloadImagePdf').hidden};
  document.querySelector('#clearImagePdf').click();
  const storage={local:Object.keys(localStorage),session:Object.keys(sessionStorage),cookies:document.cookie};
  return {order,success,afterPagehide,afterPersistedPageshow,revokedCount:revoked.length,invalid,cleared:snapshot(),storage};
`;


const IMAGE_PDF_HISTORY_FLOW = `
${IMAGE_PDF_FIXTURES}
  setImageFiles([[png,'history-image-one.png','image/png'],[jpeg,'history-image-two.jpg','image/jpeg']]);
  document.querySelector('#createImagePdf').click();
  for(let i=0;i<600&&document.querySelector('#imagePdfStatus').dataset.state==='working';i++)await new Promise(resolve=>setTimeout(resolve,25));
  return {state:document.querySelector('#imagePdfStatus').dataset.state,pageCount:Number(document.querySelector('#downloadImagePdf').dataset.pageCount),visible:!document.querySelector('#downloadImagePdf').hidden};
`;


const PDF_FIXTURE_SETUP = `
  const pdfBytes = [
    Uint8Array.from(atob('JVBERi0xLjcKJYGBgYEKCjEgMCBvYmoKPDwKL1R5cGUgL1BhZ2VzCi9LaWRzIFsgNCAwIFIgXQovQ291bnQgMQo+PgplbmRvYmoKCjIgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDEgMCBSCj4+CmVuZG9iagoKNCAwIG9iago8PAovVHlwZSAvUGFnZQovUGFyZW50IDEgMCBSCi9SZXNvdXJjZXMgPDwKPj4KL01lZGlhQm94IFsgMCAwIDIwMCAzMDAgXQo+PgplbmRvYmoKCjUgMCBvYmoKPDwKL0ZpbHRlciAvRmxhdGVEZWNvZGUKL1R5cGUgL09ialN0bQovTiAxCi9GaXJzdCA0Ci9MZW5ndGggMTYwCj4+CnN0cmVhbQp4nNVPOQ7CMBDs/QqXUGVYJw5BUSSUo0OipouICxosWeH/zFoUNNCnGK09xx7OwratKa4pLq97SLadxmkCagC+JDwgA2tPNITwT02OfBM1PRnkage4MzXmFZ6kZlTP3uqTH1np9ephb/WW2u97rs5SHwnV/+7TdKa4xGWY12B3w0kg/gA0cJVIedubok9hXuN2j8v7P+Lz54VdZ95AGWKbCmVuZHN0cmVhbQplbmRvYmoKCjYgMCBvYmoKPDwKL1NpemUgNwovUm9vdCAyIDAgUgovSW5mbyAzIDAgUgovRmlsdGVyIC9GbGF0ZURlY29kZQovVHlwZSAvWFJlZgovTGVuZ3RoIDM3Ci9XIFsgMSAyIDIgXQovSW5kZXggWyAwIDcgXQo+PgpzdHJlYW0KeJxjYGD4/5+RQYCBgZHBh4GBiYEVxKoDETeBBOM9BgYAWBsEnQplbmRzdHJlYW0KZW5kb2JqCgpzdGFydHhyZWYKNDc4CiUlRU9G'), value => value.charCodeAt(0)),
    Uint8Array.from(atob('JVBERi0xLjcKJYGBgYEKCjEgMCBvYmoKPDwKL1R5cGUgL1BhZ2VzCi9LaWRzIFsgNCAwIFIgXQovQ291bnQgMQo+PgplbmRvYmoKCjIgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDEgMCBSCj4+CmVuZG9iagoKNCAwIG9iago8PAovVHlwZSAvUGFnZQovUGFyZW50IDEgMCBSCi9SZXNvdXJjZXMgPDwKPj4KL01lZGlhQm94IFsgMCAwIDQwMCA1MDAgXQo+PgplbmRvYmoKCjUgMCBvYmoKPDwKL0ZpbHRlciAvRmxhdGVEZWNvZGUKL1R5cGUgL09ialN0bQovTiAxCi9GaXJzdCA0Ci9MZW5ndGggMTYwCj4+CnN0cmVhbQp4nNVPOQ7CMBDs/QqXUGVYJw5BUSSUo0OipouICxosWeH/zFoUNNCnGK09xx7OwratKa4pLq97SLadxmkCagC+JDwgA2tPNITwT02OfBM1PRnkage4MzXmFZ6kZlTP3uqTH1np9ephb/WW2u97rs5SHwnV/+7TdKa4xGWY12B3w0kg/gA0cJVIedubok9hXuN2j8v7P+Lz54VdZ95AGWKbCmVuZHN0cmVhbQplbmRvYmoKCjYgMCBvYmoKPDwKL1NpemUgNwovUm9vdCAyIDAgUgovSW5mbyAzIDAgUgovRmlsdGVyIC9GbGF0ZURlY29kZQovVHlwZSAvWFJlZgovTGVuZ3RoIDM3Ci9XIFsgMSAyIDIgXQovSW5kZXggWyAwIDcgXQo+PgpzdHJlYW0KeJxjYGD4/5+RQYCBgZHBh4GBiYEVxKoDETeBBOM9BgYAWBsEnQplbmRzdHJlYW0KZW5kb2JqCgpzdGFydHhyZWYKNDc4CiUlRU9G'), value => value.charCodeAt(0)),
  ];
  const setPdfFiles = files => {
    const transfer = new DataTransfer();
    for (const [bytes, name] of files) transfer.items.add(new File([bytes], name, { type: 'application/pdf' }));
    const input = document.querySelector('#pdfFiles');
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
`;

const PDF_PRIVACY_FLOW = `
${PDF_FIXTURE_SETUP}
  const revoked = [];
  const originalRevoke = URL.revokeObjectURL;
  URL.revokeObjectURL = function (url) { revoked.push(url); return originalRevoke.call(this, url); };
  setPdfFiles([[pdfBytes[0], 'period-one.pdf'], [pdfBytes[1], 'period-two.pdf']]);
  document.querySelector('#pdfFileList').children[1].querySelector('[data-action="up"]').click();
  const order = Array.from(document.querySelectorAll('.pdf-file-name'), item => item.textContent);
  const started = performance.now();
  document.querySelector('#mergePdfs').click();
  for (let attempt = 0; attempt < 1200 && document.querySelector('#pdfStatus').dataset.state === 'working'; attempt += 1) await new Promise(resolve => setTimeout(resolve, 50));
  const elapsed = performance.now() - started;
  const success = {
    state: document.querySelector('#pdfStatus').dataset.state,
    message: document.querySelector('#pdfStatus').textContent,
    fileCount: Number(document.querySelector('#downloadPdf').dataset.fileCount),
    pageCount: Number(document.querySelector('#downloadPdf').dataset.pageCount),
    blobProtocol: document.querySelector('#downloadPdf').href.startsWith('blob:') ? 'blob:' : '',
    downloadName: document.querySelector('#downloadPdf').download,
    visible: !document.querySelector('#downloadPdf').hidden,
    elapsed,
  };
  window.dispatchEvent(new Event('pagehide'));
  const snapshot = () => ({
    fileCount: document.querySelector('#pdfFileList').children.length,
    inputFiles: document.querySelector('#pdfFiles').files.length,
    downloadHidden: document.querySelector('#downloadPdf').hidden,
    hasDownloadHref: document.querySelector('#downloadPdf').hasAttribute('href'),
    state: document.querySelector('#pdfStatus').dataset.state,
  });
  const afterPagehide = snapshot();
  setPdfFiles([[new Uint8Array([37, 80, 68, 70, 45, 49]), 'pageshow-secret.pdf']]);
  const pageshow = new Event('pageshow');
  Object.defineProperty(pageshow, 'persisted', { value: true });
  window.dispatchEvent(pageshow);
  const afterPersistedPageshow = snapshot();
  URL.revokeObjectURL = originalRevoke;
  setPdfFiles([[pdfBytes[0], 'period-one.pdf'], [pdfBytes[1], 'period-two.pdf'], [new TextEncoder().encode('private-pdf-sentinel'), 'private-pdf-sentinel.pdf']]);
  document.querySelector('#mergePdfs').click();
  for (let attempt = 0; attempt < 100 && document.querySelector('#pdfStatus').dataset.state === 'working'; attempt += 1) await new Promise(resolve => setTimeout(resolve, 20));
  const invalid = {
    state: document.querySelector('#pdfStatus').dataset.state,
    message: document.querySelector('#pdfStatus').textContent,
    hasDownload: !document.querySelector('#downloadPdf').hidden,
  };
  document.querySelector('#clearPdfs').click();
  const cleared = snapshot();
  const storage = { local: Object.keys(localStorage), session: Object.keys(sessionStorage), cookies: document.cookie };
  return { order, success, afterPagehide, afterPersistedPageshow, revokedCount: revoked.length, invalid, cleared, storage };
`;

const PDF_HISTORY_FLOW = `
${PDF_FIXTURE_SETUP}
  setPdfFiles([[pdfBytes[0], 'history-secret-one.pdf'], [pdfBytes[1], 'history-secret-two.pdf']]);
  document.querySelector('#mergePdfs').click();
  for (let attempt = 0; attempt < 1200 && document.querySelector('#pdfStatus').dataset.state === 'working'; attempt += 1) await new Promise(resolve => setTimeout(resolve, 50));
  return {
    state: document.querySelector('#pdfStatus').dataset.state,
    pageCount: Number(document.querySelector('#downloadPdf').dataset.pageCount),
    visible: !document.querySelector('#downloadPdf').hidden,
  };
`;

const CSV_PRIVACY_FLOW = `
  const input = document.querySelector('#csvInput');
  const mode = document.querySelector('#csvMode');
  mode.value = 'csv-to-json';
  document.querySelector('#csvDelimiter').value = 'comma';
  document.querySelector('#csvHeader').checked = true;
  input.value = [
    'name,code,flag,note',
    'Ada,007,true,"said ""hello, world""' + String.fromCharCode(10) + 'from Paris"',
  ].join(String.fromCharCode(10));
  document.querySelector('#runCsv').click();
  const csvStatus = document.querySelector('#csvStatus').dataset.state;
  const csvJson = JSON.parse(document.querySelector('#csvOutput').value);
  mode.value = 'json-to-csv';
  const note = 'first' + String.fromCharCode(10) + 'second';
  input.value = '[{"note":' + JSON.stringify(note) + ',"exact":9007199254740993}]';
  document.querySelector('#runCsv').click();
  return {
    csvStatus,
    csvJson,
    jsonStatus: document.querySelector('#csvStatus').dataset.state,
    jsonCsv: document.querySelector('#csvOutput').value,
  };
`;

const SQL_PRIVACY_FLOW = `
  const input = document.querySelector('#sqlInput');
  const mode = document.querySelector('#sqlMode');
  const run = document.querySelector('#runSql');
  mode.value = 'format';
  document.querySelector('#sqlDialect').value = 'postgres';
  document.querySelector('#sqlKeywordCase').value = 'upper';
  input.value = "select id,name from users where active=true and note='where' order by id;";
  run.click();
  const formatState = document.querySelector('#sqlStatus').dataset.state;
  const formatted = document.querySelector('#sqlOutput').value;
  mode.value = 'minify';
  document.querySelector('#sqlDialect').value = 'mysql';
  input.value = 'SELECT a, b FROM t -- keep-comment' + String.fromCharCode(10) + 'WHERE id = 1;';
  run.click();
  const minifyState = document.querySelector('#sqlStatus').dataset.state;
  const minified = document.querySelector('#sqlOutput').value;
  input.value = "SELECT 'sql-private-sentinel";
  run.click();
  return {
    formatState,
    formatted,
    minifyState,
    minified,
    errorState: document.querySelector('#sqlStatus').dataset.state,
    errorMessage: document.querySelector('#sqlStatus').textContent,
    errorOutput: document.querySelector('#sqlOutput').value,
  };
`;

const PRIVACY_FLOWS = {
  '/pdf-split/': PDF_SPLIT_PRIVACY_FLOW,
  '/zh/pdf-split/': PDF_SPLIT_PRIVACY_FLOW,
  '/pdf-page-editor/': PDF_PAGE_EDITOR_PRIVACY_FLOW,
  '/zh/pdf-page-editor/': PDF_PAGE_EDITOR_PRIVACY_FLOW,
  '/json/': `
    const input = document.querySelector('#jsonInput');
    input.value = '{"local":true,"items":[1,2,3]}';
    document.querySelector('#formatJson').click();
    await new Promise(resolve => setTimeout(resolve, 50));
    return { output: input.value, status: document.querySelector('#jsonStatus').textContent };
  `,
  '/password/': `
    document.querySelector('#generateButton').click();
    await new Promise(resolve => setTimeout(resolve, 50));
    return { count: document.querySelector('#passwordList').children.length };
  `,
  '/image/': `
    const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg=='), value => value.charCodeAt(0));
    const file = new File([bytes], 'privacy-check.png', { type: 'image/png' });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    const input = document.querySelector('#imageFile');
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(resolve => setTimeout(resolve, 350));
    return {
      status: document.querySelector('#imageStatus').textContent,
      previewVisible: !document.querySelector('#originalPreview').hidden,
      source: document.querySelector('#originalPreview').src,
    };
  `,
  '/hash/': `
    document.querySelector('#hashText').value = 'local-only privacy check';
    document.querySelector('#hashTextButton').click();
    await new Promise(resolve => setTimeout(resolve, 100));
    return { output: document.querySelector('#hashOutput').value, status: document.querySelector('#hashStatus').textContent };
  `,
  '/jwt/': `
    const encodePart = value => btoa(unescape(encodeURIComponent(JSON.stringify(value))))
      .replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/g, '');
    document.querySelector('#jwtInput').value = [
      encodePart({ alg: 'HS256', typ: 'JWT' }),
      encodePart({ sub: 'browser-check', exp: 4102444800 }),
      'c2lnbmF0dXJl',
    ].join('.');
    document.querySelector('#decodeJwt').click();
    await new Promise(resolve => setTimeout(resolve, 50));
    return {
      header: document.querySelector('#jwtHeader').value,
      payload: document.querySelector('#jwtPayload').value,
      status: document.querySelector('#jwtStatus').textContent,
    };
  `,
  '/text-diff/': `
    document.querySelector('#leftText').value = 'alpha\\nbeta\\ngamma';
    document.querySelector('#rightText').value = 'alpha\\nBETA\\ndelta';
    document.querySelector('#compareText').click();
    await new Promise(resolve => setTimeout(resolve, 50));
    return {
      added: document.querySelector('[data-diff-summary="added"]').textContent,
      deleted: document.querySelector('[data-diff-summary="deleted"]').textContent,
      changes: document.querySelector('[data-diff-summary="changes"]').textContent,
      rows: document.querySelector('[data-diff-output]').children.length,
      status: document.querySelector('#diffStatus').textContent,
    };
  `,
  '/zh/text-diff/': `
    document.querySelector('#leftText').value = '甲\\n乙\\n丙';
    document.querySelector('#rightText').value = '甲\\n修改\\n丁';
    document.querySelector('#compareText').click();
    await new Promise(resolve => setTimeout(resolve, 50));
    return {
      added: document.querySelector('[data-diff-summary="added"]').textContent,
      deleted: document.querySelector('[data-diff-summary="deleted"]').textContent,
      changes: document.querySelector('[data-diff-summary="changes"]').textContent,
      rows: document.querySelector('[data-diff-output]').children.length,
      status: document.querySelector('#diffStatus').textContent,
    };
  `,
  '/regex/': `
    document.querySelector('#patternInput').value = '(?<word>[A-Za-z]+)-(\\\\d+)';
    document.querySelector('#testText').value = 'item-42 and next-7';
    document.querySelector('#replacementInput').value = '$<word>:$2';
    document.querySelectorAll('[data-regex-flag]').forEach(input => { input.checked = input.value === 'g'; });
    document.querySelector('#runRegex').click();
    for (let attempt = 0; attempt < 40 && document.querySelector('#regexStatus').dataset.state === 'working'; attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    return {
      count: document.querySelector('[data-regex-count]').textContent,
      replacement: document.querySelector('[data-regex-replacement]').textContent,
      marks: document.querySelectorAll('.regex-match').length,
      status: document.querySelector('#regexStatus').textContent,
    };
  `,
  '/zh/regex/': `
    document.querySelector('#patternInput').value = '(?<word>[A-Za-z]+)-(\\\\d+)';
    document.querySelector('#testText').value = 'item-42 and next-7';
    document.querySelector('#replacementInput').value = '$<word>:$2';
    document.querySelectorAll('[data-regex-flag]').forEach(input => { input.checked = input.value === 'g'; });
    document.querySelector('#runRegex').click();
    for (let attempt = 0; attempt < 40 && document.querySelector('#regexStatus').dataset.state === 'working'; attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    return {
      count: document.querySelector('[data-regex-count]').textContent,
      replacement: document.querySelector('[data-regex-replacement]').textContent,
      marks: document.querySelectorAll('.regex-match').length,
      status: document.querySelector('#regexStatus').textContent,
    };
  `,
  '/cron/': `
    document.querySelector('#cronExpression').value = '*/15 * * * *';
    document.querySelector('#cronTimezone').value = 'UTC';
    document.querySelector('#runCron').click();
    return {
      status: document.querySelector('#cronStatus').dataset.state,
      message: document.querySelector('#cronStatus').textContent,
      rows: document.querySelectorAll('#cronFieldsBody tr').length,
      next: document.querySelectorAll('#cronNextList li').length,
      minuteSyntax: document.querySelector('#cronFieldsBody tr:first-child')?.children[1].textContent,
      minuteValues: document.querySelector('#cronFieldsBody tr:first-child')?.children[2].textContent,
      firstTime: document.querySelector('#cronNextList li')?.textContent,
    };
  `,
  '/zh/cron/': `
    document.querySelector('#cronExpression').value = '*/15 * * * *';
    document.querySelector('#cronTimezone').value = 'UTC';
    document.querySelector('#runCron').click();
    return {
      status: document.querySelector('#cronStatus').dataset.state,
      message: document.querySelector('#cronStatus').textContent,
      rows: document.querySelectorAll('#cronFieldsBody tr').length,
      next: document.querySelectorAll('#cronNextList li').length,
      minuteSyntax: document.querySelector('#cronFieldsBody tr:first-child')?.children[1].textContent,
      minuteValues: document.querySelector('#cronFieldsBody tr:first-child')?.children[2].textContent,
      firstTime: document.querySelector('#cronNextList li')?.textContent,
    };
  `,
  '/yaml/': `
    document.querySelector('#yamlInput').value = 'service: utilcover\\nenabled: true';
    document.querySelector('#yamlMode').value = 'yaml-to-json';
    document.querySelector('#runYaml').click();
    return {
      status: document.querySelector('#yamlStatus').dataset.state,
      output: document.querySelector('#yamlOutput').value,
      mode: document.querySelector('#yamlMode').value,
    };
  `,
  '/zh/yaml/': `
    document.querySelector('#yamlInput').value = 'service: utilcover\\nenabled: true';
    document.querySelector('#yamlMode').value = 'yaml-to-json';
    document.querySelector('#runYaml').click();
    return {
      status: document.querySelector('#yamlStatus').dataset.state,
      output: document.querySelector('#yamlOutput').value,
      mode: document.querySelector('#yamlMode').value,
    };
  `,
  '/xml/': `
    const input = document.querySelector('#xmlInput');
    const mode = document.querySelector('#xmlMode');
    const run = () => document.querySelector('#runXml').click();
    input.value = '<root><item>xml-privacy-sentinel</item></root>';
    mode.value = 'format-xml';
    run();
    const formatted = document.querySelector('#xmlOutput').value;
    const formatStatus = document.querySelector('#xmlStatus').dataset.state;
    input.value = '<root><p>Keep <em>this</em> together</p></root>';
    run();
    const mixedPreserved = document.querySelector('#xmlOutput').value.includes('<p>Keep <em>this</em> together</p>');
    input.value = '<root xml:space="preserve">' + String.fromCharCode(10) + '   <child/>' + String.fromCharCode(10) + '  </root>';
    run();
    const preservedSpace = document.querySelector('#xmlOutput').value.includes(String.fromCharCode(10) + '   <child/>' + String.fromCharCode(10) + '  ');
    input.value = ['<root>', '  <item>broken</root>'].join(String.fromCharCode(10));
    run();
    const malformed = {
      state: document.querySelector('#xmlStatus').dataset.state,
      message: document.querySelector('#xmlStatus').textContent,
      output: document.querySelector('#xmlOutput').value,
    };
    input.value = '<!DOCTYPE root [<!ENTITY x SYSTEM "https://example.invalid/x">]><root>&x;</root>';
    run();
    const dtd = { state: document.querySelector('#xmlStatus').dataset.state, message: document.querySelector('#xmlStatus').textContent };
    mode.value = 'validate-xml';
    input.value = '<valid><child/></valid>';
    run();
    const validation = {
      state: document.querySelector('#xmlStatus').dataset.state,
      output: document.querySelector('#xmlOutput').value,
      copyDisabled: document.querySelector('#copyXml').disabled,
    };
    mode.value = 'format-xml';
    input.value = '<node>'.repeat(101) + '</node>'.repeat(101);
    run();
    const depthLimit = document.querySelector('#xmlStatus').dataset.state;
    input.value = '<root>' + '<n/>'.repeat(19999) + '</root>';
    mode.value = 'validate-xml';
    run();
    const nodeLimit = document.querySelector('#xmlStatus').dataset.state;
    input.value = 'x'.repeat(250001);
    run();
    return {
      formatStatus,
      formatted: formatted.includes('<item>xml-privacy-sentinel</item>'),
      mixedPreserved,
      preservedSpace,
      malformed,
      dtd,
      validation,
      depthLimit,
      nodeLimit,
      inputLimit: document.querySelector('#xmlStatus').dataset.state,
    };
  `,
  '/zh/xml/': `
    const input = document.querySelector('#xmlInput');
    const mode = document.querySelector('#xmlMode');
    const run = () => document.querySelector('#runXml').click();
    input.value = '<root><item>xml-privacy-sentinel</item></root>';
    mode.value = 'format-xml';
    run();
    const formatted = document.querySelector('#xmlOutput').value;
    const formatStatus = document.querySelector('#xmlStatus').dataset.state;
    input.value = '<root><p>保留 <em>这段文字</em> 连在一起</p></root>';
    run();
    const mixedPreserved = document.querySelector('#xmlOutput').value.includes('<p>保留 <em>这段文字</em> 连在一起</p>');
    input.value = '<root xml:space="preserve">' + String.fromCharCode(10) + '   <child/>' + String.fromCharCode(10) + '  </root>';
    run();
    const preservedSpace = document.querySelector('#xmlOutput').value.includes(String.fromCharCode(10) + '   <child/>' + String.fromCharCode(10) + '  ');
    input.value = ['<root>', '  <item>broken</root>'].join(String.fromCharCode(10));
    run();
    const malformed = {
      state: document.querySelector('#xmlStatus').dataset.state,
      message: document.querySelector('#xmlStatus').textContent,
      output: document.querySelector('#xmlOutput').value,
    };
    input.value = '<!DOCTYPE root [<!ENTITY x SYSTEM "https://example.invalid/x">]><root>&x;</root>';
    run();
    const dtd = { state: document.querySelector('#xmlStatus').dataset.state, message: document.querySelector('#xmlStatus').textContent };
    mode.value = 'validate-xml';
    input.value = '<valid><child/></valid>';
    run();
    const validation = {
      state: document.querySelector('#xmlStatus').dataset.state,
      output: document.querySelector('#xmlOutput').value,
      copyDisabled: document.querySelector('#copyXml').disabled,
    };
    mode.value = 'format-xml';
    input.value = '<node>'.repeat(101) + '</node>'.repeat(101);
    run();
    const depthLimit = document.querySelector('#xmlStatus').dataset.state;
    input.value = '<root>' + '<n/>'.repeat(19999) + '</root>';
    mode.value = 'validate-xml';
    run();
    const nodeLimit = document.querySelector('#xmlStatus').dataset.state;
    input.value = 'x'.repeat(250001);
    run();
    return {
      formatStatus,
      formatted: formatted.includes('<item>xml-privacy-sentinel</item>'),
      mixedPreserved,
      preservedSpace,
      malformed,
      dtd,
      validation,
      depthLimit,
      nodeLimit,
      inputLimit: document.querySelector('#xmlStatus').dataset.state,
    };
  `,
  '/csv/': CSV_PRIVACY_FLOW,
  '/zh/csv/': CSV_PRIVACY_FLOW,
  '/sql/': SQL_PRIVACY_FLOW,
  '/zh/sql/': SQL_PRIVACY_FLOW,
  '/pdf/': PDF_PRIVACY_FLOW,
  '/zh/pdf/': PDF_PRIVACY_FLOW,
  '/image-to-pdf/': IMAGE_PDF_PRIVACY_FLOW,
  '/zh/image-to-pdf/': IMAGE_PDF_PRIVACY_FLOW,
};

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8',
};

function contentSecurityPolicyFor(pathname) {
  const blocks = fs.readFileSync(path.join(ROOT, '_headers'), 'utf8').split(/\n{2,}/u);
  let policy = '';
  for (const block of blocks) {
    const lines = block.split('\n');
    const pattern = lines[0]?.trim();
    const matches = pattern === '/*'
      || (pattern?.endsWith('*') && pathname.startsWith(pattern.slice(0, -1)))
      || pattern === pathname;
    if (!matches) continue;
    const header = lines.find(line => /^\s*Content-Security-Policy:/iu.test(line));
    if (header) policy = header.replace(/^\s*Content-Security-Policy:\s*/iu, '');
  }
  return policy;
}

function wait(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

function isInsideRoot(filename) {
  return filename === REAL_ROOT || filename.startsWith(`${REAL_ROOT}${path.sep}`);
}

function startStaticServer() {
  const server = http.createServer((request, response) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
    catch { response.writeHead(400).end('Bad request'); return; }
    if (pathname.includes('\0')) { response.writeHead(400).end('Bad request'); return; }

    const relative = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
    const unresolved = path.resolve(ROOT, `.${relative}`);
    if (unresolved !== ROOT && !unresolved.startsWith(`${ROOT}${path.sep}`)) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    fs.realpath(unresolved, (realPathError, filename) => {
      if (realPathError) {
        response.writeHead(realPathError.code === 'ENOENT' ? 404 : 500).end('Not found');
        return;
      }
      if (!isInsideRoot(filename)) { response.writeHead(403).end('Forbidden'); return; }
      fs.readFile(filename, (error, data) => {
        if (error) { response.writeHead(error.code === 'ENOENT' ? 404 : 500).end('Not found'); return; }
        const responseHeaders = {
          'Cache-Control': 'no-store',
          'Content-Type': MIME_TYPES[path.extname(filename).toLowerCase()] || 'application/octet-stream',
        };
        const policy = contentSecurityPolicyFor(pathname);
        if (policy) responseHeaders['Content-Security-Policy'] = policy;
        response.writeHead(200, responseHeaders);
        response.end(data);
      });
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function browserBinary(candidates) {
  const configured = candidates || (process.env.BROWSER_BIN ? [process.env.BROWSER_BIN] : [
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/microsoft-edge',
    '/usr/bin/microsoft-edge-stable',
  ]);
  const found = configured.find(candidate => {
    try { fs.accessSync(candidate, fs.constants.X_OK); return true; }
    catch { return false; }
  });
  if (!found) throw new Error('No executable Chromium browser found. Set BROWSER_BIN to a Chrome, Chromium, or Edge executable.');
  return found;
}

class CdpClient {
  constructor(input, output, timeout = CDP_TIMEOUT_MS) {
    this.input = input;
    this.output = output;
    this.timeout = timeout;
    this.nextId = 0;
    this.pending = new Map();
    this.listeners = new Map();
    this.failureListeners = new Set();
    this.buffer = Buffer.alloc(0);
    this.sessionId = null;
    this.closedError = null;
    input.on('data', chunk => this.read(chunk));
    input.on('error', error => this.close(error));
    input.on('end', () => this.close(new Error('Chrome DevTools pipe closed.')));
    output.on('error', error => this.close(error));
  }

  read(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    let separator;
    while ((separator = this.buffer.indexOf(0)) !== -1) {
      const payload = this.buffer.subarray(0, separator).toString('utf8');
      this.buffer = this.buffer.subarray(separator + 1);
      if (!payload) continue;
      try { this.handle(JSON.parse(payload)); }
      catch (error) { this.close(new Error(`Invalid CDP message: ${error.message}`)); }
    }
  }

  handle(message) {
    if (message.id && this.pending.has(message.id)) {
      const pending = this.pending.get(message.id);
      this.pending.delete(message.id);
      clearTimeout(pending.timer);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result);
      return;
    }
    if (this.sessionId && message.sessionId && message.sessionId !== this.sessionId) return;
    for (const listener of this.listeners.get(message.method) || []) listener(message.params);
  }

  send(method, params = {}, sessionId = this.sessionId) {
    if (this.closedError) return Promise.reject(this.closedError);
    return new Promise((resolve, reject) => {
      const id = ++this.nextId;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP command timed out after ${this.timeout}ms: ${method}`));
      }, this.timeout);
      timer.unref();
      this.pending.set(id, { resolve, reject, timer });
      const message = { id, method, params };
      if (sessionId) message.sessionId = sessionId;
      this.output.write(`${JSON.stringify(message)}\0`);
    });
  }

  on(method, listener) {
    const listeners = this.listeners.get(method) || [];
    listeners.push(listener);
    this.listeners.set(method, listeners);
  }

  once(method) {
    if (this.closedError) return Promise.reject(this.closedError);
    return new Promise((resolve, reject) => {
      let timer;
      const fail = error => {
        clearTimeout(timer);
        this.failureListeners.delete(fail);
        const listeners = this.listeners.get(method) || [];
        this.listeners.set(method, listeners.filter(item => item !== listener));
        reject(error);
      };
      const listener = params => {
        clearTimeout(timer);
        this.failureListeners.delete(fail);
        const listeners = this.listeners.get(method) || [];
        this.listeners.set(method, listeners.filter(item => item !== listener));
        resolve(params);
      };
      timer = setTimeout(() => fail(new Error(`CDP event timed out after ${this.timeout}ms: ${method}`)), this.timeout);
      timer.unref();
      this.failureListeners.add(fail);
      this.on(method, listener);
    });
  }

  close(error = new Error('Chrome DevTools connection closed.')) {
    if (this.closedError) return;
    this.closedError = error;
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
    for (const fail of [...this.failureListeners]) fail(error);
    this.failureListeners.clear();
  }

  async attachToPage() {
    const { targetInfos } = await this.send('Target.getTargets', {}, null);
    const page = targetInfos.find(target => target.type === 'page');
    if (!page) throw new Error('Chrome exposed no page target.');
    const { sessionId } = await this.send('Target.attachToTarget', { targetId: page.targetId, flatten: true }, null);
    this.sessionId = sessionId;
  }
}

async function evaluate(client, source) {
  const result = await client.send('Runtime.evaluate', {
    expression: `(async () => { ${source} })()`,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}

function waitForExit(child, timeout) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Browser did not exit within ${timeout}ms.`));
    }, timeout);
    const onExit = () => { cleanup(); resolve(); };
    const cleanup = () => { clearTimeout(timer); child.removeListener('exit', onExit); };
    child.once('exit', onExit);
  });
}

async function stopBrowser(browser) {
  if (browser.exitCode !== null || browser.signalCode !== null) return;
  browser.kill('SIGTERM');
  try { await waitForExit(browser, 3_000); }
  catch {
    browser.kill('SIGKILL');
    await waitForExit(browser, 3_000);
  }
}

async function stopServer(server) {
  if (!server.listening) return;
  if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}

async function removeProfile(profile, attempts = 50) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      await fs.promises.rm(profile, { recursive: true, force: true });
      return;
    } catch (error) {
      lastError = error;
      if (!['EBUSY', 'ENOTEMPTY', 'EPERM'].includes(error.code)) throw error;
      await wait(100);
    }
  }
  throw lastError;
}

async function runAcceptance() {
  const executable = browserBinary();
  let server;
  let sitePort;
  let profile;
  let browser;
  let client;
  let primaryError;
  try {
    const startedServer = await startStaticServer();
    server = startedServer.server;
    sitePort = startedServer.port;
    profile = fs.mkdtempSync(path.join(os.tmpdir(), 'utilcover-browser-'));
    browser = spawn(executable, [
      '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
      '--remote-debugging-pipe', `--user-data-dir=${profile}`, 'about:blank',
    ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
    let launchError;
    browser.once('error', error => {
      launchError = error;
      if (client) client.close(new Error(`Could not launch browser: ${error.message}`));
    });
    client = new CdpClient(browser.stdio[4], browser.stdio[3]);
    if (launchError) client.close(new Error(`Could not launch browser: ${launchError.message}`));
    browser.once('exit', (code, signal) => client.close(new Error(`Browser exited unexpectedly (${signal || code}).`)));
    await client.attachToPage();
    const requests = [];
    const exceptions = [];
    client.on('Network.requestWillBeSent', params => requests.push({
      url: params.request.url,
      method: params.request.method,
      postData: params.request.postData || '',
    }));
    client.on('Runtime.exceptionThrown', params => exceptions.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text));
    await Promise.all([
      client.send('Page.enable'), client.send('Runtime.enable'), client.send('Network.enable'),
    ]);

    const navigate = async route => {
      requests.length = 0;
      exceptions.length = 0;
      const loaded = client.once('Page.loadEventFired');
      try {
        await Promise.all([
          client.send('Page.navigate', { url: `http://127.0.0.1:${sitePort}${route}` }),
          loaded,
        ]);
      } catch (error) {
        throw new Error(`${route} navigation failed: ${error.message}`);
      }
      await wait(150);
      assert.deepEqual(exceptions, [], `${route} raised a browser exception`);
      requests.length = 0;
    };

    const mobile = [];
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 390, height: 844, deviceScaleFactor: 1, mobile: true,
    });
    for (const route of MOBILE_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `
        const root = document.documentElement;
        const toggle = document.querySelector('.mobile-nav-toggle');
        return {
          viewport: root.clientWidth,
          scrollWidth: root.scrollWidth,
          title: document.title,
          ready: document.readyState,
          toggleVisible: Boolean(toggle) && getComputedStyle(toggle).display !== 'none',
        };
      `);
      assert.equal(result.ready, 'complete', `${route} did not finish loading`);
      assert.ok(result.title, `${route} has no title`);
      assert.ok(result.scrollWidth <= result.viewport + 1, `${route} overflows horizontally: ${result.scrollWidth}px > ${result.viewport}px`);
      assert.equal(result.toggleVisible, true, `${route} mobile navigation toggle is not visible`);
      mobile.push({ route, viewport: result.viewport, scrollWidth: result.scrollWidth });
    }
    await client.send('Emulation.clearDeviceMetricsOverride');

    const regexMobile = [];
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: REGEX_MOBILE_WIDTH, height: 700, deviceScaleFactor: 1, mobile: true,
    });
    for (const route of REGEX_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `
        const root = document.documentElement;
        return { viewport: root.clientWidth, scrollWidth: root.scrollWidth };
      `);
      assert.ok(result.scrollWidth <= result.viewport + 1, `${route} overflows at ${REGEX_MOBILE_WIDTH}px: ${result.scrollWidth}px > ${result.viewport}px`);
      regexMobile.push({ route, ...result });
    }
    await client.send('Emulation.clearDeviceMetricsOverride');

    const cronMobile = [];
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: CRON_MOBILE_WIDTH, height: 700, deviceScaleFactor: 1, mobile: true,
    });
    for (const route of CRON_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `return { viewport: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth };`);
      assert.ok(result.scrollWidth <= result.viewport + 1, `${route} overflows at ${CRON_MOBILE_WIDTH}px: ${result.scrollWidth}px > ${result.viewport}px`);
      cronMobile.push({ route, ...result });
    }
    await client.send('Emulation.clearDeviceMetricsOverride');

    const yamlMobile = [];
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: YAML_MOBILE_WIDTH, height: 700, deviceScaleFactor: 1, mobile: true,
    });
    for (const route of YAML_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `return { viewport: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth };`);
      assert.ok(result.scrollWidth <= result.viewport + 1, `${route} overflows at ${YAML_MOBILE_WIDTH}px: ${result.scrollWidth}px > ${result.viewport}px`);
      yamlMobile.push({ route, ...result });
    }
    await client.send('Emulation.clearDeviceMetricsOverride');

    const xmlMobile = [];
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: XML_MOBILE_WIDTH, height: 700, deviceScaleFactor: 1, mobile: true,
    });
    for (const route of XML_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `return { viewport: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth };`);
      assert.ok(result.scrollWidth <= result.viewport + 1, `${route} overflows at ${XML_MOBILE_WIDTH}px: ${result.scrollWidth}px > ${result.viewport}px`);
      xmlMobile.push({ route, ...result });
    }
    await client.send('Emulation.clearDeviceMetricsOverride');

    const csvMobile = [];
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: CSV_MOBILE_WIDTH, height: 700, deviceScaleFactor: 1, mobile: true,
    });
    for (const route of CSV_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `return {
        viewport: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        inputVisible: document.querySelector('#csvInput').getBoundingClientRect().width > 0,
        modeVisible: document.querySelector('#csvMode').getBoundingClientRect().width > 0,
      };`);
      assert.ok(result.scrollWidth <= result.viewport + 1, `${route} overflows at ${CSV_MOBILE_WIDTH}px: ${result.scrollWidth}px > ${result.viewport}px`);
      assert.equal(result.inputVisible, true, `${route} hides the CSV input at ${CSV_MOBILE_WIDTH}px`);
      assert.equal(result.modeVisible, true, `${route} hides the conversion controls at ${CSV_MOBILE_WIDTH}px`);
      csvMobile.push({ route, ...result });
    }
    await client.send('Emulation.clearDeviceMetricsOverride');

    const sqlMobile = [];
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: SQL_MOBILE_WIDTH, height: 700, deviceScaleFactor: 1, mobile: true,
    });
    for (const route of SQL_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `return {
        viewport: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        inputVisible: document.querySelector('#sqlInput').getBoundingClientRect().width > 0,
        modeVisible: document.querySelector('#sqlMode').getBoundingClientRect().width > 0,
        dialectVisible: document.querySelector('#sqlDialect').getBoundingClientRect().width > 0,
      };`);
      assert.ok(result.scrollWidth <= result.viewport + 1, `${route} overflows at ${SQL_MOBILE_WIDTH}px: ${result.scrollWidth}px > ${result.viewport}px`);
      assert.equal(result.inputVisible, true, `${route} hides SQL input at ${SQL_MOBILE_WIDTH}px`);
      assert.equal(result.modeVisible, true, `${route} hides SQL operation controls at ${SQL_MOBILE_WIDTH}px`);
      assert.equal(result.dialectVisible, true, `${route} hides SQL dialect controls at ${SQL_MOBILE_WIDTH}px`);
      sqlMobile.push({ route, ...result });
    }
    await client.send('Emulation.clearDeviceMetricsOverride');

    const pdfMobile = [];
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: PDF_MOBILE_WIDTH, height: 700, deviceScaleFactor: 1, mobile: true,
    });
    for (const route of PDF_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `return {
        viewport: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        inputVisible: document.querySelector('#pdfFiles').getBoundingClientRect().width > 0,
        mergeVisible: document.querySelector('#mergePdfs').getBoundingClientRect().width > 0,
      };`);
      assert.ok(result.scrollWidth <= result.viewport + 1, `${route} overflows at ${PDF_MOBILE_WIDTH}px: ${result.scrollWidth}px > ${result.viewport}px`);
      assert.equal(result.inputVisible, true, `${route} hides the PDF input at ${PDF_MOBILE_WIDTH}px`);
      assert.equal(result.mergeVisible, true, `${route} hides merge controls at ${PDF_MOBILE_WIDTH}px`);
      pdfMobile.push({ route, ...result });
    }
    await client.send('Emulation.clearDeviceMetricsOverride');

    const imagePdfMobile=[];
    await client.send('Emulation.setDeviceMetricsOverride',{width:IMAGE_PDF_MOBILE_WIDTH,height:700,deviceScaleFactor:1,mobile:true});
    for(const route of IMAGE_PDF_ROUTES){
      await navigate(route);
      const result=await evaluate(client,`return {viewport:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,inputVisible:document.querySelector('#imagePdfFiles').getBoundingClientRect().width>0,convertVisible:document.querySelector('#createImagePdf').getBoundingClientRect().width>0};`);
      assert.ok(result.scrollWidth<=result.viewport+1,`${route} overflows at ${IMAGE_PDF_MOBILE_WIDTH}px: ${result.scrollWidth}px > ${result.viewport}px`);
      assert.equal(result.inputVisible,true,`${route} hides the image picker`);assert.equal(result.convertVisible,true,`${route} hides conversion controls`);
      imagePdfMobile.push({route,...result});
    }
    await client.send('Emulation.clearDeviceMetricsOverride');

    const pdfSplitMobile=[];
    await client.send('Emulation.setDeviceMetricsOverride',{width:PDF_SPLIT_MOBILE_WIDTH,height:700,deviceScaleFactor:1,mobile:true});
    for(const route of PDF_SPLIT_ROUTES){
      await navigate(route);
      const result=await evaluate(client,`return {viewport:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,inputVisible:document.querySelector('#pdfSplitFile').getBoundingClientRect().width>0,rangeVisible:document.querySelector('#pdfSplitRanges').getBoundingClientRect().width>0,splitVisible:document.querySelector('#splitPdf').getBoundingClientRect().width>0};`);
      assert.ok(result.scrollWidth<=result.viewport+1,`${route} overflows at ${PDF_SPLIT_MOBILE_WIDTH}px: ${result.scrollWidth}px > ${result.viewport}px`);
      assert.equal(result.inputVisible,true,`${route} hides the PDF picker`);assert.equal(result.rangeVisible,true,`${route} hides range input`);assert.equal(result.splitVisible,true,`${route} hides split controls`);
      pdfSplitMobile.push({route,...result});
    }
    await client.send('Emulation.clearDeviceMetricsOverride');

    const pdfPageEditorMobile=[];
    await client.send('Emulation.setDeviceMetricsOverride',{width:PDF_PAGE_EDITOR_MOBILE_WIDTH,height:700,deviceScaleFactor:1,mobile:true});
    for(const route of PDF_PAGE_EDITOR_ROUTES){
      await navigate(route);
      const result=await evaluate(client,`return {viewport:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,inputVisible:document.querySelector('#pdfPageFile').getBoundingClientRect().width>0,selectionVisible:document.querySelector('#pdfPageSelection').getBoundingClientRect().width>0,actionVisible:document.querySelector('#pdfPageAction').getBoundingClientRect().width>0,editVisible:document.querySelector('#editPdfPages').getBoundingClientRect().width>0};`);
      assert.ok(result.scrollWidth<=result.viewport+1,`${route} overflows at ${PDF_PAGE_EDITOR_MOBILE_WIDTH}px: ${result.scrollWidth}px > ${result.viewport}px`);
      assert.equal(result.inputVisible,true,`${route} hides the PDF picker`);assert.equal(result.selectionVisible,true,`${route} hides page selection`);assert.equal(result.actionVisible,true,`${route} hides page actions`);assert.equal(result.editVisible,true,`${route} hides edit controls`);
      pdfPageEditorMobile.push({route,...result});
    }
    await client.send('Emulation.clearDeviceMetricsOverride');

    const jwtStorage = [];
    for (const route of JWT_STORAGE_ROUTES) {
      await navigate('/');
      await evaluate(client, 'localStorage.clear(); return true;');
      await navigate(route);
      const result = await evaluate(client, `
        return {
          keys: Object.keys(localStorage),
          recent: localStorage.getItem('utilcover.recent'),
        };
      `);
      assert.deepEqual(result.keys, [], `${route} created a localStorage entry`);
      assert.equal(result.recent, null, `${route} recorded JWT in recent-tool history`);
      jwtStorage.push({ route, ...result });
    }

    const passwordResults = [];
    const passwordViewports = [
      { name: 'desktop', width: 1280, height: 800, mobile: false },
      { name: 'mobile', width: 390, height: 844, mobile: true },
    ];
    for (const viewport of passwordViewports) {
      await client.send('Emulation.setDeviceMetricsOverride', {
        width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: viewport.mobile,
      });
      for (const route of PASSWORD_RESULT_ROUTES) {
        await navigate(route);
        const result = await evaluate(client, `
          document.querySelector('#generateButton').click();
          await new Promise(resolve => setTimeout(resolve, 800));
          const card = document.querySelector('#resultsCard');
          const bounds = card.getBoundingClientRect();
          return {
            count: document.querySelector('#passwordList').children.length,
            shown: card.classList.contains('show'),
            cardCenter: bounds.top + (bounds.height / 2),
            viewportCenter: innerHeight / 2,
            pageWidth: document.documentElement.scrollWidth,
            viewportWidth: document.documentElement.clientWidth,
          };
        `);
        assert.ok(result.count > 0, `${route} generated no passwords at ${viewport.name} width`);
        assert.equal(result.shown, true, `${route} did not reveal the password results at ${viewport.name} width`);
        assert.ok(Math.abs(result.cardCenter - result.viewportCenter) <= 2,
          `${route} did not center its generated passwords at ${viewport.name} width (${result.cardCenter}px versus ${result.viewportCenter}px)`);
        assert.ok(result.pageWidth <= result.viewportWidth + 1, `${route} overflows horizontally after generation at ${viewport.name} width`);
        passwordResults.push({ route, viewport: viewport.name, ...result });
      }
    }

    await client.send('Emulation.setEmulatedMedia', {
      media: '',
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 390, height: 844, deviceScaleFactor: 1, mobile: true,
    });
    await navigate('/password/');
    const reducedMotionResult = await evaluate(client, `
      document.querySelector('#generateButton').click();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const card = document.querySelector('#resultsCard');
      const bounds = card.getBoundingClientRect();
      return {
        reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        cardCenter: bounds.top + (bounds.height / 2),
        viewportCenter: innerHeight / 2,
      };
    `);
    assert.equal(reducedMotionResult.reducedMotion, true, 'Reduced-motion emulation did not apply');
    assert.ok(Math.abs(reducedMotionResult.cardCenter - reducedMotionResult.viewportCenter) <= 2,
      'Password results still animate instead of centering immediately when reduced motion is requested');

    await navigate('/password/');
    const invalidGenerationResult = await evaluate(client, `
      window.alert = () => {};
      scrollTo(0, 200);
      const before = scrollY;
      document.querySelector('#passwordLength').value = '0';
      document.querySelector('#generateButton').click();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return {
        before,
        after: scrollY,
        shown: document.querySelector('#resultsCard').classList.contains('show'),
      };
    `);
    assert.equal(invalidGenerationResult.shown, false, 'Invalid password input revealed the results');
    assert.equal(invalidGenerationResult.after, invalidGenerationResult.before,
      'Invalid password input initiated scrolling');

    await client.send('Emulation.setEmulatedMedia', { media: '', features: [] });
    await client.send('Emulation.clearDeviceMetricsOverride');
    const privacy = [];
    const pdfLifecycle = [];
    const pdfPerformance = [];
    const imagePdfLifecycle=[];
    const imagePdfPerformance=[];
    const pdfSplitLifecycle=[];
    const pdfSplitPerformance=[];
    const pdfPageEditorLifecycle=[];
    const pdfPageEditorPerformance=[];
    for (const [route, flow] of Object.entries(PRIVACY_FLOWS)) {
      if (TEXT_DIFF_ROUTES.includes(route) || REGEX_ROUTES.includes(route) || CRON_ROUTES.includes(route) || YAML_ROUTES.includes(route) || XML_ROUTES.includes(route) || CSV_ROUTES.includes(route) || SQL_ROUTES.includes(route) || PDF_ROUTES.includes(route) || IMAGE_PDF_ROUTES.includes(route) || PDF_SPLIT_ROUTES.includes(route) || PDF_PAGE_EDITOR_ROUTES.includes(route)) {
        await navigate('/');
        await evaluate(client, `
          localStorage.clear();
          sessionStorage.clear();
          for (const cookie of document.cookie.split(';')) {
            const name = cookie.split('=')[0].trim();
            if (name) document.cookie = name + '=; Max-Age=0; path=/';
          }
          return true;
        `);
      }
      if (PDF_ROUTES.includes(route)) await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      if (IMAGE_PDF_ROUTES.includes(route)) await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      if (PDF_SPLIT_ROUTES.includes(route)) await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      if (PDF_PAGE_EDITOR_ROUTES.includes(route)) await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await navigate(route);
      const result = await evaluate(client, flow);
      if (route === '/json/') assert.match(result.status, /Valid JSON/i, 'JSON privacy flow did not finish');
      if (route === '/password/') assert.ok(result.count > 0, 'Password privacy flow generated no passwords');
      if (route === '/image/') {
        assert.equal(result.previewVisible, true, 'Image privacy flow did not display its local preview');
        assert.match(result.source, /^blob:/, 'Image privacy flow did not use a local Blob URL');
      }
      if (route === '/hash/') assert.match(result.output, /^[0-9a-f]{64}$/i, 'Hash privacy flow produced no SHA-256 digest');
      if (route === '/jwt/') {
        assert.match(result.header, /"alg": "HS256"/, 'JWT privacy flow decoded no header');
        assert.match(result.payload, /"sub": "browser-check"/, 'JWT privacy flow decoded no payload');
      }
      if (TEXT_DIFF_ROUTES.includes(route)) {
        assert.equal(result.added, '2', `${route} reported the wrong added-line count`);
        assert.equal(result.deleted, '2', `${route} reported the wrong deleted-line count`);
        assert.equal(result.changes, '1', `${route} reported the wrong change-block count`);
        assert.ok(result.rows >= 5, `${route} rendered no line diff`);
        const storage = await evaluate(client, `
          return {
            local: Object.keys(localStorage),
            session: Object.keys(sessionStorage),
            cookies: document.cookie,
          };
        `);
        assert.deepEqual(storage.local, [], `${route} created a localStorage entry`);
        assert.deepEqual(storage.session, [], `${route} created a sessionStorage entry`);
        assert.equal(storage.cookies, '', `${route} created a cookie`);
      }
      if (REGEX_ROUTES.includes(route)) {
        assert.equal(result.count, '2', `${route} reported the wrong regex match count`);
        assert.equal(result.replacement, 'item:42 and next:7', `${route} produced the wrong replacement preview`);
        assert.equal(result.marks, 2, `${route} rendered the wrong number of match highlights`);
        const storage = await evaluate(client, `
          return {
            local: Object.keys(localStorage),
            session: Object.keys(sessionStorage),
            cookies: document.cookie,
          };
        `);
        assert.deepEqual(storage.local, [], `${route} created a localStorage entry`);
        assert.deepEqual(storage.session, [], `${route} created a sessionStorage entry`);
        assert.equal(storage.cookies, '', `${route} created a cookie`);
      }
      if (CRON_ROUTES.includes(route)) {
        assert.equal(result.status, 'success', `${route} did not parse a valid schedule: ${result.message}`);
        assert.equal(result.rows, 5, `${route} did not render five field explanations`);
        assert.equal(result.next, 5, `${route} did not calculate five upcoming times`);
        assert.equal(result.minuteSyntax, '*/15', `${route} did not preserve the minute syntax`);
        assert.equal(result.minuteValues, '0, 15, 30, 45', `${route} did not render the selected minute values`);
        assert.match(result.firstTime, /\d{4}-\d{2}-\d{2}T.*Z$/u, `${route} did not show an ISO UTC occurrence`);
        const storage = await evaluate(client, `return { local: Object.keys(localStorage), session: Object.keys(sessionStorage), cookies: document.cookie };`);
        assert.deepEqual(storage.local, [], `${route} created a localStorage entry`);
        assert.deepEqual(storage.session, [], `${route} created a sessionStorage entry`);
        assert.equal(storage.cookies, '', `${route} created a cookie`);
        await evaluate(client, `document.querySelector('#clearCron').click(); return true;`);
        const cleared = await evaluate(client, `return { expression: document.querySelector('#cronExpression').value, rows: document.querySelectorAll('#cronFieldsBody tr').length, next: document.querySelectorAll('#cronNextList li').length };`);
        assert.deepEqual(cleared, { expression: '', rows: 0, next: 0 }, `${route} did not clear the expression and results`);
      }
      if (YAML_ROUTES.includes(route)) {
        assert.equal(result.status, 'success', `${route} did not finish a valid YAML conversion`);
        assert.deepEqual(JSON.parse(result.output), { service: 'utilcover', enabled: true }, `${route} did not convert YAML to JSON`);
        const parseError = await evaluate(client, `
          document.querySelector('#yamlInput').value = 'name: first' + String.fromCharCode(10) + 'name: second';
          document.querySelector('#runYaml').click();
          return {
            state: document.querySelector('#yamlStatus').dataset.state,
            message: document.querySelector('#yamlStatus').textContent,
            output: document.querySelector('#yamlOutput').value,
          };
        `);
        assert.equal(parseError.state, 'error', `${route} did not reject duplicate YAML keys`);
        if (route.startsWith('/zh/')) {
          assert.equal(parseError.message, 'YAML 格式无效（第 2 行，第 1 列）。请检查缩进、冒号、括号及映射键。', `${route} exposed raw English YAML parser details to Chinese users`);
        } else {
          assert.match(parseError.message, /Invalid YAML \(line 2, column 1\)/, `${route} did not report the YAML error location`);
        }
        assert.equal(parseError.output, '', `${route} left stale output after a parse error`);
        const malformedError = await evaluate(client, `
          document.querySelector('#yamlInput').value = 'value: [unclosed';
          document.querySelector('#runYaml').click();
          return {
            state: document.querySelector('#yamlStatus').dataset.state,
            message: document.querySelector('#yamlStatus').textContent,
            output: document.querySelector('#yamlOutput').value,
          };
        `);
        assert.equal(malformedError.state, 'error', `${route} did not reject malformed flow syntax`);
        if (route.startsWith('/zh/')) {
          assert.equal(malformedError.message, 'YAML 格式无效（第 1 行，第 17 列）。请检查缩进、冒号、括号及映射键。', `${route} exposed an untranslated YAML parser reason`);
        } else {
          assert.match(malformedError.message, /Invalid YAML \(line 1, column 17\)/, `${route} did not locate the malformed flow error`);
        }
        assert.equal(malformedError.output, '', `${route} left stale output after malformed YAML`);
        const nonFiniteCases = await evaluate(client, `
          return [
            { mode: 'yaml-to-json', input: 'value: !!float .inf' },
            { mode: 'json-to-yaml', input: '1e400' },
          ].map(({ mode, input }) => {
            document.querySelector('#yamlMode').value = mode;
            document.querySelector('#yamlInput').value = input;
            document.querySelector('#runYaml').click();
            return {
              state: document.querySelector('#yamlStatus').dataset.state,
              message: document.querySelector('#yamlStatus').textContent,
              output: document.querySelector('#yamlOutput').value,
            };
          });
        `);
        assert.equal(nonFiniteCases.length, 2);
        const expectedNonFiniteMessage = route.startsWith('/zh/')
          ? '不支持 Infinity（无穷大）和 NaN（非数值）。'
          : 'Non-finite numbers such as Infinity and NaN are not supported.';
        for (const result of nonFiniteCases) {
          assert.equal(result.state, 'error', `${route} did not reject non-finite JSON-compatible values`);
          assert.equal(result.message, expectedNonFiniteMessage, `${route} did not explain that non-finite values are unsupported`);
          assert.equal(result.output, '', `${route} emitted a lossy conversion for a non-finite value`);
        }
        const storage = await evaluate(client, `return { local: Object.keys(localStorage), session: Object.keys(sessionStorage), cookies: document.cookie };`);
        assert.deepEqual(storage.local, [], `${route} created a localStorage entry`);
        assert.deepEqual(storage.session, [], `${route} created a sessionStorage entry`);
        assert.equal(storage.cookies, '', `${route} created a cookie`);
        await evaluate(client, `document.querySelector('#clearYaml').click(); return true;`);
        const cleared = await evaluate(client, `return { input: document.querySelector('#yamlInput').value, output: document.querySelector('#yamlOutput').value, status: document.querySelector('#yamlStatus').dataset.state };`);
        assert.deepEqual(cleared, { input: '', output: '', status: 'ready' }, `${route} did not clear YAML input and output`);
      }
      if (XML_ROUTES.includes(route)) {
        assert.equal(result.formatStatus, 'success', `${route} did not format the XML document locally`);
        assert.equal(result.formatted, true, `${route} did not return formatted XML`);
        assert.equal(result.mixedPreserved, true, `${route} did not preserve mixed XML content`);
        assert.equal(result.preservedSpace, true, `${route} did not honor xml:space="preserve"`);
        assert.equal(result.malformed.state, 'error', `${route} did not reject malformed XML`);
        assert.equal(result.malformed.output, '', `${route} left output after malformed XML`);
        if (route.startsWith('/zh/')) {
          assert.match(result.malformed.message, new RegExp('第 2 行，第 [0-9]+ 列'), `${route} did not report a localized parser location`);
          assert.doesNotMatch(result.malformed.message, /This page contains|error on line|Opening and ending tag|Check the document/i, `${route} exposed parser error details to Chinese users: ${result.malformed.message}`);
        } else {
          assert.match(result.malformed.message, new RegExp('line 2, column [0-9]+'), `${route} did not report the XML error location`);
        }
        assert.equal(result.dtd.state, 'error', `${route} did not reject XML DTDs`);
        assert.match(result.dtd.message, /DOCTYPE.*DTD/i, `${route} did not explain the DTD restriction`);
        assert.deepEqual(result.validation, { state: 'success', output: '', copyDisabled: true }, `${route} validate-only mode changed or returned the document`);
        assert.equal(result.depthLimit, 'error', `${route} did not enforce the XML depth limit`);
        assert.equal(result.nodeLimit, 'error', `${route} did not enforce the XML node limit`);
        assert.equal(result.inputLimit, 'error', `${route} did not enforce the raw input limit`);
        const storage = await evaluate(client, `return { local: Object.keys(localStorage), session: Object.keys(sessionStorage), cookies: document.cookie };`);
        assert.deepEqual(storage.local, [], `${route} stored XML or recorded recent-tool history`);
        assert.deepEqual(storage.session, [], `${route} stored XML in session storage`);
        assert.equal(storage.cookies, '', `${route} created a cookie while processing XML`);
        await evaluate(client, `document.querySelector('#clearXml').click(); return true;`);
        const cleared = await evaluate(client, `return { input: document.querySelector('#xmlInput').value, output: document.querySelector('#xmlOutput').value, mode: document.querySelector('#xmlMode').value, status: document.querySelector('#xmlStatus').dataset.state, copyDisabled: document.querySelector('#copyXml').disabled };`);
        assert.deepEqual(cleared, { input: '', output: '', mode: 'format-xml', status: 'ready', copyDisabled: true }, `${route} did not clear XML input and output`);
      }
      if (CSV_ROUTES.includes(route)) {
        assert.equal(result.csvStatus, 'success', `${route} did not convert quoted CSV to string-valued JSON`);
        assert.deepEqual(result.csvJson, [{
          name: 'Ada', code: '007', flag: 'true', note: 'said "hello, world"\nfrom Paris',
        }], `${route} did not convert quoted CSV to string-valued JSON`);
        assert.equal(result.jsonStatus, 'success', `${route} did not convert JSON numbers without precision loss`);
        assert.match(result.jsonCsv, /9007199254740993/, `${route} did not convert JSON numbers without precision loss`);
        assert.match(result.jsonCsv, /"first\nsecond"/, `${route} did not quote a JSON cell containing a line break`);

        const malformed = await evaluate(client, `
          document.querySelector('#csvMode').value = 'csv-to-json';
          document.querySelector('#csvInput').value = 'a,b' + String.fromCharCode(10) + '1,"unclosed';
          document.querySelector('#runCsv').click();
          return {
            state: document.querySelector('#csvStatus').dataset.state,
            message: document.querySelector('#csvStatus').textContent,
            output: document.querySelector('#csvOutput').value,
          };
        `);
        assert.equal(malformed.state, 'error', `${route} did not reject malformed CSV`);
        assert.equal(malformed.output, '', `${route} retained output after malformed CSV`);
        if (route.startsWith('/zh/')) {
          assert.equal(malformed.message, '引用字段未闭合（第 2 行，第 3 列）。请检查双引号转义和字段边界。', `${route} exposed English CSV error details to Chinese users`);
        } else {
          assert.equal(malformed.message, 'Unclosed quoted field (line 2, column 3). Check doubled quotes and field boundaries.', `${route} did not report a localized CSV parse location`);
        }

        const nested = await evaluate(client, `
          document.querySelector('#csvMode').value = 'json-to-csv';
          document.querySelector('#csvInput').value = '[{"nested":{"x":1}}]';
          document.querySelector('#runCsv').click();
          return {
            state: document.querySelector('#csvStatus').dataset.state,
            message: document.querySelector('#csvStatus').textContent,
            output: document.querySelector('#csvOutput').value,
          };
        `);
        assert.equal(nested.state, 'error', `${route} did not reject nested JSON cell values`);
        assert.equal(nested.output, '', `${route} emitted lossy CSV for nested JSON cell values`);
        assert.match(nested.message, route.startsWith('/zh/') ? /嵌套/ : /nested/i, `${route} did not explain the nested-value restriction`);

        const inputLimit = await evaluate(client, `
          document.querySelector('#csvMode').value = 'csv-to-json';
          document.querySelector('#csvInput').value = 'x'.repeat(250001);
          document.querySelector('#runCsv').click();
          return {
            state: document.querySelector('#csvStatus').dataset.state,
            message: document.querySelector('#csvStatus').textContent,
            output: document.querySelector('#csvOutput').value,
            length: document.querySelector('#csvInput').value.length,
          };
        `);
        assert.equal(inputLimit.length, 250001, `${route} browser input probe was unexpectedly truncated`);
        assert.equal(inputLimit.state, 'error', `${route} did not enforce the raw input limit`);
        assert.match(inputLimit.message, /250,000/, `${route} did not explain the raw input limit`);
        assert.equal(inputLimit.output, '', `${route} retained output after an over-limit input`);

        const storage = await evaluate(client, `return { local: Object.keys(localStorage), session: Object.keys(sessionStorage), cookies: document.cookie };`);
        assert.deepEqual(storage.local, [], `${route} stored CSV data or recent-tool history`);
        assert.deepEqual(storage.session, [], `${route} stored CSV data in session storage`);
        assert.equal(storage.cookies, '', `${route} created a cookie while converting CSV`);
        await evaluate(client, `document.querySelector('#clearCsv').click(); return true;`);
        const cleared = await evaluate(client, `return {
          input: document.querySelector('#csvInput').value,
          output: document.querySelector('#csvOutput').value,
          mode: document.querySelector('#csvMode').value,
          delimiter: document.querySelector('#csvDelimiter').value,
          header: document.querySelector('#csvHeader').checked,
          status: document.querySelector('#csvStatus').dataset.state,
          copyDisabled: document.querySelector('#copyCsv').disabled,
        };`);
        assert.deepEqual(cleared, {
          input: '', output: '', mode: 'csv-to-json', delimiter: 'comma', header: true, status: 'ready', copyDisabled: true,
        }, `${route} did not clear CSV input, output, and options`);
      }
      if (SQL_ROUTES.includes(route)) {
        assert.equal(result.formatState, 'success', `${route} did not format SQL locally`);
        assert.match(result.formatted, /^SELECT/m, `${route} did not normalize recognized SQL keywords`);
        assert.match(result.formatted, /^FROM users/m, `${route} did not break before the FROM clause`);
        assert.match(result.formatted, /^WHERE active = TRUE/m, `${route} did not format the WHERE clause`);
        assert.equal(result.minifyState, 'success', `${route} did not minify SQL locally`);
        assert.ok(result.minified.includes('a,b'), `${route} did not compact comma spacing`);
        assert.ok(result.minified.includes('-- keep-comment' + String.fromCharCode(10) + 'WHERE'), `${route} did not preserve comment line boundaries`);
        assert.equal(result.errorState, 'error', `${route} did not reject an unterminated SQL string`);
        assert.equal(result.errorOutput, '', `${route} retained stale SQL output after an error`);
        assert.doesNotMatch(result.errorMessage, /sql-private-sentinel/, `${route} echoed submitted SQL in an error`);
        assert.match(result.errorMessage, route.startsWith('/zh/') ? /第 1 行，第 8 列/ : /line 1, column 8/,
          `${route} did not localize the SQL error position`);
        const storage = await evaluate(client, `return { local: Object.keys(localStorage), session: Object.keys(sessionStorage), cookies: document.cookie };`);
        assert.deepEqual(storage.local, [], `${route} stored SQL or recent-tool history`);
        assert.deepEqual(storage.session, [], `${route} stored SQL in session storage`);
        assert.equal(storage.cookies, '', `${route} created a cookie while formatting SQL`);
        await evaluate(client, `document.querySelector('#clearSql').click(); return true;`);
        const cleared = await evaluate(client, `return {
          input: document.querySelector('#sqlInput').value,
          output: document.querySelector('#sqlOutput').value,
          mode: document.querySelector('#sqlMode').value,
          dialect: document.querySelector('#sqlDialect').value,
          keywordCase: document.querySelector('#sqlKeywordCase').value,
          indent: document.querySelector('#sqlIndent').value,
          status: document.querySelector('#sqlStatus').dataset.state,
          copyDisabled: document.querySelector('#copySql').disabled,
        };`);
        assert.deepEqual(cleared, {
          input: '', output: '', mode: 'format', dialect: 'postgres', keywordCase: 'upper', indent: '2', status: 'ready', copyDisabled: true,
        }, `${route} did not clear SQL input, output, and options`);
      }
      if (PDF_ROUTES.includes(route)) {
        assert.deepEqual(result.order, ['period-two.pdf', 'period-one.pdf'], `${route} did not merge the selected PDF pages locally in the chosen order`);
        assert.equal(result.success.state, 'success', `${route} did not finish its local PDF merge: ${result.success.message}`);
        assert.equal(result.success.fileCount, 2, `${route} did not merge both selected PDFs`);
        assert.equal(result.success.pageCount, 2, `${route} did not merge the selected PDF pages locally`);
        assert.equal(result.success.blobProtocol, 'blob:', `${route} did not provide a local PDF download`);
        assert.equal(result.success.downloadName, 'merged.pdf', `${route} used an unexpected PDF filename`);
        assert.equal(result.success.visible, true, `${route} hid its completed PDF download`);
        assert.ok(result.success.elapsed < 5_000, `${route} PDF merge took ${result.success.elapsed} ms under 4x CPU throttling`);
        const emptyState = { fileCount: 0, inputFiles: 0, downloadHidden: true, hasDownloadHref: false, state: 'ready' };
        assert.deepEqual(result.afterPagehide, emptyState, `${route} retained PDF inputs or output after pagehide`);
        assert.deepEqual(result.afterPersistedPageshow, emptyState, `${route} retained PDF inputs or output after persisted pageshow`);
        assert.equal(result.revokedCount, 1, `${route} did not revoke the temporary PDF download URL`);
        assert.equal(result.invalid.state, 'error', `${route} did not reject an invalid PDF`);
        assert.equal(result.invalid.hasDownload, false, `${route} retained stale PDF output after an error`);
        assert.doesNotMatch(result.invalid.message, /private-pdf-sentinel/i, `${route} echoed a filename in its PDF error`);
        assert.deepEqual(result.cleared, emptyState, `${route} did not clear the PDF queue and output`);
        assert.deepEqual(result.storage, { local: [], session: [], cookies: '' }, `${route} stored PDF inputs or recent-tool history`);
        pdfLifecycle.push({ route, afterPagehide: result.afterPagehide, afterPersistedPageshow: result.afterPersistedPageshow, revokedCount: result.revokedCount });
        pdfPerformance.push({ route, elapsed: result.success.elapsed, pageCount: result.success.pageCount, fileCount: result.success.fileCount });
        await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      }
      if (IMAGE_PDF_ROUTES.includes(route)) {
        assert.deepEqual(result.order,['page-two.jpg','page-one.png'],`${route} did not preserve the selected image order`);
        assert.equal(result.success.state,'success',`${route} conversion failed: ${result.success.message}`);
        assert.equal(result.success.pageCount,2,`${route} did not create one page per image`);
        assert.equal(result.success.blobProtocol,'blob:',`${route} did not offer a local PDF download`);
        assert.equal(result.success.downloadName,'images.pdf');assert.equal(result.success.visible,true);
        assert.ok(result.success.elapsed<5_000,`${route} image conversion took ${result.success.elapsed} ms under CPU throttling`);
        const empty={fileCount:0,inputFiles:0,downloadHidden:true,hasDownloadHref:false,state:'ready'};
        assert.deepEqual(result.afterPagehide,empty,`${route} retained selected images or PDF output after pagehide`);
        assert.deepEqual(result.afterPersistedPageshow,empty,`${route} restored temporary image state from BFCache`);
        assert.equal(result.revokedCount,1,`${route} did not revoke its temporary PDF URL`);
        assert.equal(result.invalid.state,'error',`${route} accepted malformed image bytes`);
        assert.equal(result.invalid.hasDownload,false,`${route} retained stale output after image failure`);
        assert.doesNotMatch(result.invalid.message,/image-private-sentinel/i,`${route} echoed a filename in an error`);
        assert.deepEqual(result.cleared,empty,`${route} did not clear the image queue and output`);
        assert.deepEqual(result.storage,{local:[],session:[],cookies:''},`${route} stored image bytes or recent-tool history`);
        imagePdfLifecycle.push({route,afterPagehide:result.afterPagehide,afterPersistedPageshow:result.afterPersistedPageshow,revokedCount:result.revokedCount});
        imagePdfPerformance.push({route,elapsed:result.success.elapsed,pageCount:result.success.pageCount});
        await client.send('Emulation.setCPUThrottlingRate',{rate:1});
      }
      if (PDF_SPLIT_ROUTES.includes(route)) {
        assert.equal(result.invalidRange.state,'error',`${route} accepted a page range beyond the document`);
        assert.equal(result.invalidRange.outputCount,0,`${route} exposed outputs after an out-of-range selection`);
        assert.doesNotMatch(result.invalidRange.message,/split-private-sentinel/i,`${route} echoed a filename in a range error`);
        assert.equal(result.success.state,'success',`${route} split failed: ${result.success.state} ${result.success.message||''}`);
        assert.equal(result.success.outputCount,2,`${route} did not create one output per requested range`);
        assert.deepEqual(result.success.names,['page-3.pdf','pages-1-2.pdf'],`${route} did not preserve range order`);
        assert.deepEqual(result.success.pageCounts,[1,2],`${route} returned an incorrect page count`);
        assert.deepEqual(result.success.blobProtocols,['blob','blob'],`${route} did not create local downloads`);
        assert.equal(result.success.visible,true,`${route} hid a completed PDF output`);
        assert.ok(result.success.elapsed<5_000,`${route} split took ${result.success.elapsed} ms under 4x CPU throttling`);
        const empty={inputFiles:0,summary:route.startsWith('/zh/')?'选择一个 PDF 并输入页码范围，即可拆分为多个 PDF。':'Choose one PDF and enter page ranges to split into separate PDFs.',outputCount:0,state:'ready'};
        assert.deepEqual(result.afterPagehide,empty,`${route} retained PDF state after pagehide`);
        assert.deepEqual(result.afterPersistedPageshow,empty,`${route} restored PDF state from BFCache`);
        assert.equal(result.revokedCount,2,`${route} did not revoke every temporary PDF URL`);
        assert.equal(result.invalid.state,'error',`${route} accepted malformed PDF bytes`);
        assert.equal(result.invalid.outputCount,0,`${route} retained stale output after invalid PDF`);
        assert.doesNotMatch(result.invalid.message,/split-private-sentinel/i,`${route} echoed a filename in its error`);
        assert.deepEqual(result.cleared,empty,`${route} did not clear its inputs and outputs`);
        assert.deepEqual(result.storage,{local:[],session:[],cookies:''},`${route} stored PDF data or recent-tool history`);
        pdfSplitLifecycle.push({route,afterPagehide:result.afterPagehide,afterPersistedPageshow:result.afterPersistedPageshow,revokedCount:result.revokedCount});
        pdfSplitPerformance.push({route,elapsed:result.success.elapsed,outputCount:result.success.outputCount,pageCounts:result.success.pageCounts});
        await client.send('Emulation.setCPUThrottlingRate',{rate:1});
      }
      if (PDF_PAGE_EDITOR_ROUTES.includes(route)) {
        assert.equal(result.rotation.state,'success',`did not rotate selected PDF pages locally on ${route}: ${result.rotation.message}`);
        assert.equal(result.rotation.action,'rotate-right',`${route} returned the wrong rotation action`);
        assert.equal(result.rotation.pageCount,3,`${route} changed the page count during rotation`);
        assert.equal(result.rotation.downloadName,'edited.pdf',`${route} exposed an unexpected output name`);
        assert.equal(result.rotation.blob,true,`${route} did not create a local rotation download`);
        assert.equal(result.rotation.visible,true,`${route} hid the rotated PDF`);
        assert.equal(result.invalidRange.state,'error',`${route} accepted a page outside the document`);
        assert.equal(result.invalidRange.hasDownload,false,`${route} exposed output for an invalid page range`);
        assert.doesNotMatch(result.invalidRange.message,/page-editor-private-sentinel/i,`${route} echoed a filename in a range error`);
        assert.equal(result.deletion.state,'success',`did not delete selected PDF pages locally on ${route}: ${result.deletion.message}`);
        assert.equal(result.deletion.action,'delete',`${route} returned the wrong deletion action`);
        assert.equal(result.deletion.pageCount,2,`${route} did not remove exactly one page`);
        assert.equal(result.deletion.downloadName,'edited.pdf',`${route} exposed an unexpected deletion output name`);
        assert.equal(result.deletion.blob,true,`${route} did not create a local deletion download`);
        assert.equal(result.deletion.visible,true,`${route} hid the edited PDF`);
        assert.equal(result.deleteAll.state,'error',`${route} allowed deletion of every page`);
        assert.equal(result.deleteAll.hasDownload,false,`${route} exposed output after rejecting an empty PDF`);
        const empty={inputFiles:0,summary:route.startsWith('/zh/')?'选择一个 PDF、指定页面，并选择要在本地执行的操作。':'Choose one PDF, select pages, and choose a local edit.',selection:'',action:'rotate-right',downloadHidden:true,hasDownloadHref:false,state:'ready'};
        assert.deepEqual(result.afterPagehide,empty,`${route} retained page-edit state after pagehide`);
        assert.deepEqual(result.afterPersistedPageshow,empty,`${route} restored page-edit state from BFCache`);
        assert.equal(result.revokedCount,2,`${route} did not revoke every temporary edited-PDF URL`);
        assert.equal(result.invalidFile.state,'error',`${route} accepted malformed PDF bytes`);
        assert.equal(result.invalidFile.hasDownload,false,`${route} retained stale output after invalid PDF`);
        assert.doesNotMatch(result.invalidFile.message,/page-editor-private-sentinel/i,`${route} echoed a filename in an error`);
        assert.deepEqual(result.cleared,empty,`${route} did not clear page selection and output`);
        assert.deepEqual(result.storage,{local:[],session:[],cookies:''},`${route} stored PDF data or recent-tool history`);
        assert.ok(result.rotation.elapsed<5_000,`${route} rotation took ${result.rotation.elapsed} ms under 4x CPU throttling`);
        assert.ok(result.deletion.elapsed<5_000,`${route} deletion took ${result.deletion.elapsed} ms under 4x CPU throttling`);
        pdfPageEditorLifecycle.push({route,afterPagehide:result.afterPagehide,afterPersistedPageshow:result.afterPersistedPageshow,revokedCount:result.revokedCount});
        pdfPageEditorPerformance.push({route,rotationMs:result.rotation.elapsed,deletionMs:result.deletion.elapsed,rotatedPageCount:result.rotation.pageCount,remainingPages:result.deletion.pageCount});
        await client.send('Emulation.setCPUThrottlingRate',{rate:1});
      }
      await wait(100);
      const networkRequests = requests.filter(request => /^https?:\/\//i.test(request.url));
      const permittedRegexAssets = REGEX_ROUTES.includes(route)
        ? networkRequests.filter(request => {
            const url = new URL(request.url);
            return request.method === 'GET'
              && request.postData === ''
              && url.origin === `http://127.0.0.1:${sitePort}`
              && url.search === ''
              && ['/regex/regex-worker.js', '/regex/regex-engine.js'].includes(url.pathname);
          })
        : [];
      const permittedPdfAssets = PDF_ROUTES.includes(route)
        ? networkRequests.filter(request => {
            const url = new URL(request.url);
            return request.method === 'GET'
              && request.postData === ''
              && url.origin === `http://127.0.0.1:${sitePort}`
              && url.search === ''
              && ['/pdf/pdf-merge-worker.js', '/pdf/pdf-engine.js', '/pdf/vendor/pdf-lib.min.js'].includes(url.pathname);
          })
        : [];
      const permittedImagePdfAssets = IMAGE_PDF_ROUTES.includes(route)
        ? networkRequests.filter(request => {
            const url=new URL(request.url);
            return request.method==='GET'&&request.postData===''&&url.origin===`http://127.0.0.1:${sitePort}`&&url.search===''&&
              ['/image-to-pdf/image-pdf-worker.js','/image-to-pdf/image-pdf-engine.js','/pdf/vendor/pdf-lib.min.js'].includes(url.pathname);
          })
        : [];
      const permittedPdfSplitAssets=PDF_SPLIT_ROUTES.includes(route)
        ? networkRequests.filter(request=>{const url=new URL(request.url);return request.method==='GET'&&request.postData===''&&url.origin===`http://127.0.0.1:${sitePort}`&&url.search===''&&
          ['/pdf-split/pdf-split-worker.js','/pdf/pdf-split-engine.js','/pdf/vendor/pdf-lib.min.js'].includes(url.pathname);})
        : [];
      const permittedPdfPageEditorAssets=PDF_PAGE_EDITOR_ROUTES.includes(route)
        ? networkRequests.filter(request=>{const url=new URL(request.url);return request.method==='GET'&&request.postData===''&&url.origin===`http://127.0.0.1:${sitePort}`&&url.search===''&&
          ['/pdf-page-editor/pdf-page-editor-worker.js','/pdf/pdf-page-editor-engine.js','/pdf/vendor/pdf-lib.min.js'].includes(url.pathname);})
        : [];
      const permittedAssets = [...permittedRegexAssets, ...permittedPdfAssets, ...permittedImagePdfAssets, ...permittedPdfSplitAssets, ...permittedPdfPageEditorAssets];
      const disallowedRequests = networkRequests.filter(request => !permittedAssets.includes(request));
      const unexpected = networkRequests.filter(request => {
        try { return new URL(request.url).origin !== `http://127.0.0.1:${sitePort}`; }
        catch { return false; }
      });
      assert.deepEqual(exceptions, [], `${route} interaction raised a browser exception`);
      assert.deepEqual(unexpected, [], `${route} sent data to an external origin: ${unexpected.map(request => request.url).join(', ')}`);
      assert.equal(disallowedRequests.length, 0, `${route} made a post-load network request: ${disallowedRequests.map(request => `${request.method} ${request.url}`).join(', ')}`);
      privacy.push({ route, networkRequests: networkRequests.length, result });
    }

    const regexBehavior = [];
    for (const route of REGEX_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `
        const run = async () => {
          document.querySelector('#patternInput').value = '[A-Z]+';
          document.querySelector('#testText').value = 'ONE two THREE four FIVE';
          document.querySelector('#replacementInput').value = '[$&]';
          document.querySelectorAll('[data-regex-flag]').forEach(input => { input.checked = input.value === 'g'; });
          document.querySelector('#runRegex').click();
          for (let attempt = 0; attempt < 40 && document.querySelector('#regexStatus').dataset.state === 'working'; attempt += 1) {
            await new Promise(resolve => setTimeout(resolve, 25));
          }
        };
        const snapshot = () => {
          const current = document.querySelector('.regex-current');
          return {
            status: document.querySelector('#regexStatus').textContent,
            index: current?.dataset.matchIndex,
            ariaCurrentCount: document.querySelectorAll('[aria-current="true"]').length,
            focused: document.activeElement === current,
          };
        };
        await run();
        document.querySelector('#nextMatch').click();
        const initialNext = snapshot();
        document.querySelector('#nextMatch').click();
        const secondNext = snapshot();
        const staleFirst = document.querySelectorAll('[data-match-index="0"].regex-current').length;
        await run();
        document.querySelector('#previousMatch').click();
        const initialPrevious = snapshot();
        document.querySelector('#nextMatch').click();
        const wrapped = snapshot();
        return { initialNext, secondNext, staleFirst, initialPrevious, wrapped };
      `);
      assert.equal(result.initialNext.index, '0', `${route} initial Next did not select the first regex match`);
      assert.equal(result.initialNext.ariaCurrentCount, 1, `${route} initial Next did not keep aria-current unique`);
      assert.equal(result.initialNext.focused, true, `${route} initial Next did not focus the match`);
      assert.equal(result.secondNext.index, '1', `${route} second Next did not select the second regex match`);
      assert.equal(result.staleFirst, 0, `${route} left the first regex match selected`);
      assert.equal(result.initialPrevious.index, '2', `${route} initial Previous did not select the last regex match`);
      assert.equal(result.wrapped.index, '0', `${route} regex navigation did not wrap`);
      regexBehavior.push({ route, ...result });
    }

    const regexTimeouts = [];
    for (const route of REGEX_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `
        document.querySelector('#patternInput').value = '(a+)+$';
        document.querySelector('#testText').value = 'a'.repeat(100000) + '!';
        document.querySelectorAll('[data-regex-flag]').forEach(input => { input.checked = false; });
        let ticks = 0;
        const ticker = setInterval(() => { ticks += 1; }, 20);
        document.querySelector('#runRegex').click();
        await new Promise(resolve => setTimeout(resolve, 250));
        const midpointTicks = ticks;
        const midpointState = document.querySelector('#regexStatus').dataset.state;
        await new Promise(resolve => setTimeout(resolve, 550));
        clearInterval(ticker);
        return {
          status: document.querySelector('#regexStatus').textContent,
          marks: document.querySelectorAll('.regex-match').length,
          ticks,
          midpointTicks,
          midpointState,
        };
      `);
      assert.ok(result.midpointTicks >= 5, `${route} main thread did not remain responsive while the regex worker was running`);
      assert.equal(result.midpointState, 'working', `${route} regex timeout probe completed before the midpoint`);
      assert.ok(result.ticks >= 20, `${route} main thread timers stalled during regex timeout`);
      assert.equal(result.marks, 0, `${route} rendered a result after regex timeout`);
      if (route.startsWith('/zh/')) assert.match(result.status, /运行 500 毫秒后已停止/);
      else assert.match(result.status, /Pattern stopped after 500 ms/);
      regexTimeouts.push({ route, ...result });
    }

    const regexRenderBounds = [];
    for (const route of REGEX_ROUTES) {
      await navigate(route);
      await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      let result;
      try {
        result = await evaluate(client, `
          const pattern = Array.from({ length: 50 }, (_, index) => '(?<g' + index + '>a)').join('');
          document.querySelector('#patternInput').value = pattern;
          document.querySelector('#testText').value = 'a'.repeat(50 * 1000);
          document.querySelector('#replacementInput').value = '';
          document.querySelectorAll('[data-regex-flag]').forEach(input => { input.checked = input.value === 'g'; });
          const started = performance.now();
          document.querySelector('#runRegex').click();
          for (let attempt = 0; attempt < 160 && document.querySelector('#regexStatus').dataset.state === 'working'; attempt += 1) {
            await new Promise(resolve => setTimeout(resolve, 25));
          }
          return {
            elapsed: performance.now() - started,
            statusState: document.querySelector('#regexStatus').dataset.state,
            count: document.querySelector('[data-regex-count]').textContent,
            renderedDetailRows: document.querySelectorAll('.regex-detail-row').length,
            renderedResultNodes: document.querySelectorAll('[data-regex-matches] *').length,
          };
        `);
      } finally {
        await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      }
      assert.equal(result.statusState, 'success', `${route} maximum accepted capture result did not complete`);
      assert.equal(result.count, '1000', `${route} maximum accepted capture result reported the wrong match count`);
      assert.ok(result.renderedDetailRows <= MAX_RENDERED_DETAILS, `${route} exceeded the rendered detail-row budget`);
      assert.ok(result.renderedResultNodes <= 3_300, `${route} created too many result DOM nodes`);
      assert.ok(result.elapsed < 3_000, `${route} maximum accepted capture result rendered too slowly under CPU throttling`);
      regexRenderBounds.push({ route, ...result });
    }

    const textDiffNavigation = [];
    for (const route of TEXT_DIFF_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `
        const compare = () => {
          document.querySelector('#leftText').value = 'same-0\\nold-1\\nsame-1\\nold-2\\nsame-2\\nold-3\\nsame-3';
          document.querySelector('#rightText').value = 'same-0\\nnew-1\\nsame-1\\nnew-2\\nsame-2\\nnew-3\\nsame-3';
          document.querySelector('#compareText').click();
        };
        const snapshot = () => {
          const anchor = document.querySelector('[aria-current="true"]');
          const index = anchor?.dataset.changeIndex;
          return {
            status: document.querySelector('#diffStatus').textContent,
            index,
            current: anchor?.getAttribute('aria-current'),
            role: anchor?.getAttribute('role'),
            label: anchor?.getAttribute('aria-label'),
            focused: document.activeElement === anchor,
            ariaCurrentCount: document.querySelectorAll('[aria-current="true"]').length,
            selectedRows: document.querySelectorAll('.diff-current').length,
            programmaticRows: document.querySelectorAll('[data-current-block="true"]').length,
            selectedLabels: [...document.querySelectorAll('.diff-current')].map(row => row.getAttribute('aria-label')),
            blockRows: index === undefined ? 0 : document.querySelectorAll('[data-change-index="' + index + '"]').length,
          };
        };
        compare();
        document.querySelector('#nextDifference').click();
        const initialNext = snapshot();
        document.querySelector('#nextDifference').click();
        const secondNext = snapshot();
        const staleFirstRows = document.querySelectorAll('[data-change-index="0"].diff-current').length;
        compare();
        document.querySelector('#previousDifference').click();
        const initialPrevious = snapshot();
        document.querySelector('#nextDifference').click();
        const wrapped = snapshot();
        return { initialNext, secondNext, staleFirstRows, initialPrevious, wrapped };
      `);
      assert.equal(result.initialNext.index, '0', `${route} initial Next did not select the first change`);
      assert.equal(result.initialNext.ariaCurrentCount, 1, `${route} initial Next did not expose exactly one aria-current anchor`);
      assert.equal(result.initialNext.selectedRows, result.initialNext.blockRows, `${route} initial Next did not mark the complete change block`);
      assert.equal(result.initialNext.programmaticRows, result.initialNext.blockRows, `${route} initial Next did not expose the complete block programmatically`);
      assert.equal(result.initialNext.focused, true, `${route} initial Next did not focus the selected change`);
      assert.equal(result.secondNext.index, '1', `${route} second Next did not select the second change`);
      assert.equal(result.secondNext.ariaCurrentCount, 1, `${route} second Next did not keep aria-current unique`);
      assert.equal(result.secondNext.selectedRows, result.secondNext.blockRows, `${route} second Next did not mark the complete change block`);
      assert.equal(result.secondNext.programmaticRows, result.secondNext.blockRows, `${route} second Next did not expose the complete block programmatically`);
      assert.equal(result.staleFirstRows, 0, `${route} second Next left the prior block selected`);
      assert.equal(result.initialPrevious.index, '2', `${route} initial Previous did not select the last change`);
      assert.equal(result.initialPrevious.current, 'true', `${route} selected change lacks aria-current`);
      assert.equal(result.initialPrevious.role, 'group', `${route} selected change lacks a semantic group role`);
      assert.ok(result.initialPrevious.label, `${route} selected change lacks an accessible label`);
      assert.equal(result.initialPrevious.focused, true, `${route} navigation did not focus the selected change`);
      assert.equal(result.initialPrevious.ariaCurrentCount, 1, `${route} initial Previous did not expose exactly one aria-current anchor`);
      assert.equal(result.initialPrevious.selectedRows, result.initialPrevious.blockRows, `${route} initial Previous did not mark the complete change block`);
      assert.equal(result.wrapped.index, '0', `${route} Next did not wrap to the first change`);
      assert.equal(result.wrapped.focused, true, `${route} wrapped navigation did not move focus`);
      assert.equal(result.wrapped.ariaCurrentCount, 1, `${route} wrapped navigation did not keep aria-current unique`);
      if (route.startsWith('/zh/')) {
        assert.ok(result.initialNext.selectedLabels.every(label => label.includes('当前差异')), `${route} selected block labels are not localized`);
        assert.match(result.initialNext.status, /第 1 项差异，共 3 项/, `${route} initial Next status is not localized`);
        assert.match(result.initialPrevious.status, /第 3 项差异，共 3 项/, `${route} previous status is not localized`);
        assert.match(result.wrapped.status, /第 1 项差异，共 3 项/, `${route} wrapped status is not localized`);
      } else {
        assert.ok(result.initialNext.selectedLabels.every(label => label.includes('Current difference')), `${route} selected block labels are incomplete`);
        assert.match(result.initialNext.status, /Change 1 of 3/, `${route} initial Next status is incorrect`);
        assert.match(result.initialPrevious.status, /Change 3 of 3/, `${route} previous status is incorrect`);
        assert.match(result.wrapped.status, /Change 1 of 3/, `${route} wrapped status is incorrect`);
      }
      textDiffNavigation.push({ route, ...result });
    }

    const textDiffHistory = [];
    for (const route of TEXT_DIFF_ROUTES) {
      await navigate(route);
      await evaluate(client, `
        document.querySelector('#leftText').value = 'history-secret-left';
        document.querySelector('#rightText').value = 'history-secret-right';
        document.querySelector('#ignoreCase').checked = true;
        document.querySelector('#compareText').click();
        return true;
      `);
      await navigate('/about/');
      await evaluate(client, 'history.back(); return true;');
      let restored = false;
      for (let attempt = 0; attempt < 40; attempt += 1) {
        await wait(50);
        restored = await evaluate(client, `return location.pathname === '${route}' && Boolean(document.querySelector('#leftText'));`);
        if (restored) break;
      }
      assert.equal(restored, true, `${route} did not return through browser history`);
      const result = await evaluate(client, `
        return {
          left: document.querySelector('#leftText').value,
          right: document.querySelector('#rightText').value,
          ignoreCase: document.querySelector('#ignoreCase').checked,
          diffRows: document.querySelectorAll('[data-diff-output] .diff-row').length,
          outputText: document.querySelector('[data-diff-output]').textContent,
          copyDisabled: document.querySelector('#copyDiff').disabled,
        };
      `);
      assert.equal(result.left, '', `${route} restored sensitive text from browser history`);
      assert.equal(result.right, '', `${route} restored sensitive text from browser history`);
      assert.equal(result.ignoreCase, false, `${route} restored comparison options from browser history`);
      assert.equal(result.diffRows, 0, `${route} restored rendered diff output from browser history`);
      assert.doesNotMatch(result.outputText, /history-secret/, `${route} restored sensitive diff output from browser history`);
      assert.equal(result.copyDisabled, true, `${route} restored copied-result state from browser history`);
      textDiffHistory.push({ route, ...result });
    }

    const regexHistory = [];
    for (const route of REGEX_ROUTES) {
      await navigate(route);
      await evaluate(client, `
        document.querySelector('#patternInput').value = 'history-secret-(\\\\d+)';
        document.querySelector('#testText').value = 'history-secret-42';
        document.querySelector('#replacementInput').value = 'history-secret-$1';
        document.querySelectorAll('[data-regex-flag]').forEach(input => { input.checked = input.value === 'i'; });
        document.querySelector('#runRegex').click();
        await new Promise(resolve => setTimeout(resolve, 100));
        return true;
      `);
      await navigate('/about/');
      await evaluate(client, 'history.back(); return true;');
      let restored = false;
      for (let attempt = 0; attempt < 40; attempt += 1) {
        await wait(50);
        restored = await evaluate(client, `return location.pathname === '${route}' && Boolean(document.querySelector('#patternInput'));`);
        if (restored) break;
      }
      assert.equal(restored, true, `${route} did not return through browser history`);
      const result = await evaluate(client, `
        return {
          pattern: document.querySelector('#patternInput').value,
          text: document.querySelector('#testText').value,
          replacement: document.querySelector('#replacementInput').value,
          selectedFlags: [...document.querySelectorAll('[data-regex-flag]:checked')].map(input => input.value),
          marks: document.querySelectorAll('.regex-match').length,
          output: document.querySelector('#regexResults').textContent,
          copyMatchesDisabled: document.querySelector('#copyMatches').disabled,
          copyReplacementDisabled: document.querySelector('#copyReplacement').disabled,
        };
      `);
      assert.equal(result.pattern, '', `${route} restored a sensitive regex pattern from browser history`);
      assert.equal(result.text, '', `${route} restored sensitive test text from browser history`);
      assert.equal(result.replacement, '', `${route} restored a sensitive replacement from browser history`);
      assert.deepEqual(result.selectedFlags, ['g'], `${route} restored regex flag state from browser history`);
      assert.equal(result.marks, 0, `${route} restored rendered matches from browser history`);
      assert.doesNotMatch(result.output, /history-secret/, `${route} restored sensitive regex output from browser history`);
      assert.equal(result.copyMatchesDisabled, true, `${route} restored copied match state from browser history`);
      assert.equal(result.copyReplacementDisabled, true, `${route} restored copied replacement state from browser history`);
      regexHistory.push({ route, ...result });
    }

    const cronHistory = [];
    for (const route of CRON_ROUTES) {
      await navigate(route);
      await evaluate(client, `
        document.querySelector('#cronExpression').value = '*/5 * * * *';
        document.querySelector('#cronTimezone').value = 'UTC';
        document.querySelector('#runCron').click();
        return true;
      `);
      await navigate('/about/');
      await evaluate(client, 'history.back(); return true;');
      let restored = false;
      for (let attempt = 0; attempt < 40; attempt += 1) {
        await wait(50);
        restored = await evaluate(client, `return location.pathname === '${route}' && Boolean(document.querySelector('#cronExpression'));`);
        if (restored) break;
      }
      assert.equal(restored, true, `${route} did not return through browser history`);
      const result = await evaluate(client, `return {
        expression: document.querySelector('#cronExpression').value,
        fieldRows: document.querySelectorAll('#cronFieldsBody tr').length,
        nextTimes: document.querySelectorAll('#cronNextList li').length,
        status: document.querySelector('#cronStatus').dataset.state,
      };`);
      assert.deepEqual(result, { expression: '', fieldRows: 0, nextTimes: 0, status: 'ready' }, `${route} restored Cron input or results from browser history`);
      cronHistory.push({ route, ...result });
    }

    const yamlHistory = [];
    for (const route of YAML_ROUTES) {
      await navigate(route);
      await evaluate(client, `
        document.querySelector('#yamlInput').value = 'history-secret: local-only';
        document.querySelector('#yamlMode').value = 'yaml-to-json';
        document.querySelector('#runYaml').click();
        return true;
      `);
      await navigate('/about/');
      await evaluate(client, 'history.back(); return true;');
      let restored = false;
      for (let attempt = 0; attempt < 40; attempt += 1) {
        await wait(50);
        restored = await evaluate(client, `return location.pathname === '${route}' && Boolean(document.querySelector('#yamlInput'));`);
        if (restored) break;
      }
      assert.equal(restored, true, `${route} did not return through browser history`);
      const result = await evaluate(client, `return {
        input: document.querySelector('#yamlInput').value,
        output: document.querySelector('#yamlOutput').value,
        mode: document.querySelector('#yamlMode').value,
        status: document.querySelector('#yamlStatus').dataset.state,
        copyDisabled: document.querySelector('#copyYaml').disabled,
      };`);
      assert.deepEqual(result, { input: '', output: '', mode: 'format-yaml', status: 'ready', copyDisabled: true }, `${route} did not clear YAML input and output after browser history`);
      yamlHistory.push({ route, ...result });
    }

    const xmlHistory = [];
    for (const route of XML_ROUTES) {
      await navigate(route);
      await evaluate(client, `
        document.querySelector('#xmlInput').value = '<root><secret>history-secret</secret></root>';
        document.querySelector('#xmlMode').value = 'format-xml';
        document.querySelector('#runXml').click();
        return true;
      `);
      await navigate('/about/');
      await evaluate(client, 'history.back(); return true;');
      let restored = false;
      for (let attempt = 0; attempt < 40; attempt += 1) {
        await wait(50);
        restored = await evaluate(client, `return location.pathname === '${route}' && document.readyState === 'complete' && Boolean(document.querySelector('#xmlInput'));`);
        if (restored) break;
      }
      assert.equal(restored, true, `${route} did not return through browser history`);
      const result = await evaluate(client, `return {
        input: document.querySelector('#xmlInput').value,
        output: document.querySelector('#xmlOutput').value,
        mode: document.querySelector('#xmlMode').value,
        status: document.querySelector('#xmlStatus').dataset.state,
        copyDisabled: document.querySelector('#copyXml').disabled,
      };`);
      assert.deepEqual(result, { input: '', output: '', mode: 'format-xml', status: 'ready', copyDisabled: true }, `${route} did not clear XML input and output after browser history`);
      assert.doesNotMatch(JSON.stringify(result), /history-secret/, `${route} restored sensitive XML from browser history`);
      xmlHistory.push({ route, ...result });
    }

    const csvHistory = [];
    for (const route of CSV_ROUTES) {
      await navigate(route);
      const converted = await evaluate(client, `
        const mode = document.querySelector('#csvMode');
        mode.value = 'json-to-csv';
        document.querySelector('#csvDelimiter').value = 'tab';
        document.querySelector('#csvHeader').checked = false;
        document.querySelector('#csvInput').value = '[{"private":"history-secret"}]';
        document.querySelector('#runCsv').click();
        return {
          state: document.querySelector('#csvStatus').dataset.state,
          output: document.querySelector('#csvOutput').value,
        };
      `);
      assert.equal(converted.state, 'success', `${route} did not complete a CSV conversion before history navigation`);
      assert.match(converted.output, /history-secret/, `${route} did not create the history sentinel output`);
      await navigate('/about/');
      await evaluate(client, 'history.back(); return true;');
      let restored = false;
      for (let attempt = 0; attempt < 40; attempt += 1) {
        await wait(50);
        restored = await evaluate(client, `return location.pathname === '${route}' && document.readyState === 'complete' && Boolean(document.querySelector('#csvInput'));`);
        if (restored) break;
      }
      assert.equal(restored, true, `${route} did not return through browser history`);
      const result = await evaluate(client, `return {
        input: document.querySelector('#csvInput').value,
        output: document.querySelector('#csvOutput').value,
        mode: document.querySelector('#csvMode').value,
        delimiter: document.querySelector('#csvDelimiter').value,
        header: document.querySelector('#csvHeader').checked,
        status: document.querySelector('#csvStatus').dataset.state,
        copyDisabled: document.querySelector('#copyCsv').disabled,
      };`);
      assert.deepEqual(result, {
        input: '', output: '', mode: 'csv-to-json', delimiter: 'comma', header: true, status: 'ready', copyDisabled: true,
      }, `${route} restored CSV input, output, or options after browser history`);
      assert.doesNotMatch(JSON.stringify(result), /history-secret/, `${route} restored sensitive CSV data from browser history`);
      csvHistory.push({ route, ...result });
    }

    const sqlHistory = [];
    for (const route of SQL_ROUTES) {
      await navigate(route);
      const processed = await evaluate(client, `
        document.querySelector('#sqlMode').value = 'minify';
        document.querySelector('#sqlDialect').value = 'mysql';
        document.querySelector('#sqlKeywordCase').value = 'lower';
        document.querySelector('#sqlIndent').value = '4';
        document.querySelector('#sqlInput').value = "SELECT 'history-secret' FROM users;";
        document.querySelector('#runSql').click();
        return {
          state: document.querySelector('#sqlStatus').dataset.state,
          output: document.querySelector('#sqlOutput').value,
        };
      `);
      assert.equal(processed.state, 'success', `${route} did not process SQL before history navigation`);
      assert.match(processed.output, /history-secret/, `${route} did not create the SQL history sentinel`);
      await navigate('/about/');
      await evaluate(client, 'history.back(); return true;');
      let restored = false;
      for (let attempt = 0; attempt < 40; attempt += 1) {
        await wait(50);
        restored = await evaluate(client, `return location.pathname === '${route}' && document.readyState === 'complete' && Boolean(document.querySelector('#sqlInput'));`);
        if (restored) break;
      }
      assert.equal(restored, true, `${route} did not return through browser history`);
      const result = await evaluate(client, `return {
        input: document.querySelector('#sqlInput').value,
        output: document.querySelector('#sqlOutput').value,
        mode: document.querySelector('#sqlMode').value,
        dialect: document.querySelector('#sqlDialect').value,
        keywordCase: document.querySelector('#sqlKeywordCase').value,
        indent: document.querySelector('#sqlIndent').value,
        status: document.querySelector('#sqlStatus').dataset.state,
        copyDisabled: document.querySelector('#copySql').disabled,
      };`);
      assert.deepEqual(result, {
        input: '', output: '', mode: 'format', dialect: 'postgres', keywordCase: 'upper', indent: '2', status: 'ready', copyDisabled: true,
      }, `${route} restored SQL input, output, or options after browser history`);
      assert.doesNotMatch(JSON.stringify(result), /history-secret/, `${route} restored sensitive SQL data from browser history`);
      sqlHistory.push({ route, ...result });
    }

    const pdfHistory = [];
    for (const route of PDF_ROUTES) {
      await navigate(route);
      const processed = await evaluate(client, PDF_HISTORY_FLOW);
      assert.equal(processed.state, 'success', `${route} did not merge PDF files before history navigation`);
      assert.equal(processed.pageCount, 2, `${route} did not create the expected two-page history fixture`);
      assert.equal(processed.visible, true, `${route} did not expose a PDF download before history navigation`);
      await navigate('/about/');
      await evaluate(client, 'history.back(); return true;');
      let restored = false;
      for (let attempt = 0; attempt < 40; attempt += 1) {
        await wait(50);
        restored = await evaluate(client, `return location.pathname === '${route}' && document.readyState === 'complete' && Boolean(document.querySelector('#pdfFiles'));`);
        if (restored) break;
      }
      assert.equal(restored, true, `${route} did not return through browser history`);
      const result = await evaluate(client, `return {
        inputFiles: document.querySelector('#pdfFiles').files.length,
        rows: document.querySelector('#pdfFileList').children.length,
        downloadHidden: document.querySelector('#downloadPdf').hidden,
        hasDownloadHref: document.querySelector('#downloadPdf').hasAttribute('href'),
        state: document.querySelector('#pdfStatus').dataset.state,
        storage: { local: Object.keys(localStorage), session: Object.keys(sessionStorage), cookies: document.cookie },
      };`);
      assert.deepEqual(result, {
        inputFiles: 0, rows: 0, downloadHidden: true, hasDownloadHref: false, state: 'ready',
        storage: { local: [], session: [], cookies: '' },
      }, `${route} restored PDF files or output from browser history`);
      assert.doesNotMatch(JSON.stringify(result), /history-secret/, `${route} restored sensitive PDF state from browser history`);
      pdfHistory.push({ route, ...result });
    }

    const imagePdfHistory=[];
    for(const route of IMAGE_PDF_ROUTES){
      await navigate(route);
      const processed=await evaluate(client,IMAGE_PDF_HISTORY_FLOW);
      assert.equal(processed.state,'success',`${route} failed before browser-history verification`);
      assert.equal(processed.pageCount,2);assert.equal(processed.visible,true);
      await navigate('/about/');await evaluate(client,'history.back();return true;');
      let restored=false;
      for(let attempt=0;attempt<40;attempt++){await wait(50);restored=await evaluate(client,`return location.pathname==='${route}'&&document.readyState==='complete'&&Boolean(document.querySelector('#imagePdfFiles'));`);if(restored)break;}
      assert.equal(restored,true,`${route} did not return through browser history`);
      const result=await evaluate(client,`return {inputFiles:document.querySelector('#imagePdfFiles').files.length,rows:document.querySelector('#imagePdfFileList').children.length,downloadHidden:document.querySelector('#downloadImagePdf').hidden,hasDownloadHref:document.querySelector('#downloadImagePdf').hasAttribute('href'),state:document.querySelector('#imagePdfStatus').dataset.state,storage:{local:Object.keys(localStorage),session:Object.keys(sessionStorage),cookies:document.cookie}};`);
      assert.deepEqual(result,{inputFiles:0,rows:0,downloadHidden:true,hasDownloadHref:false,state:'ready',storage:{local:[],session:[],cookies:''}},`${route} restored image inputs or PDF output from history`);
      assert.doesNotMatch(JSON.stringify(result),/history-image/);
      imagePdfHistory.push({route,...result});
    }

    const pdfSplitHistory=[];
    for(const route of PDF_SPLIT_ROUTES){
      await navigate(route);const processed=await evaluate(client,PDF_SPLIT_HISTORY_FLOW);
      assert.equal(processed.state,'success',`${route} failed before history verification`);assert.equal(processed.outputCount,2);
      await navigate('/about/');await evaluate(client,'history.back();return true;');let restored=false;
      for(let attempt=0;attempt<40;attempt++){await wait(50);restored=await evaluate(client,`return location.pathname==='${route}'&&document.readyState==='complete'&&Boolean(document.querySelector('#pdfSplitFile'));`);if(restored)break;}
      assert.equal(restored,true,`${route} did not return through browser history`);
      const result=await evaluate(client,`return {inputFiles:document.querySelector('#pdfSplitFile').files.length,summary:document.querySelector('#pdfSplitSummary').textContent,range:document.querySelector('#pdfSplitRanges').value,outputCount:document.querySelector('#pdfSplitOutputs').children.length,state:document.querySelector('#pdfSplitStatus').dataset.state,storage:{local:Object.keys(localStorage),session:Object.keys(sessionStorage),cookies:document.cookie}};`);
      assert.deepEqual(result,{inputFiles:0,summary:route.startsWith('/zh/')?'选择一个 PDF 并输入页码范围，即可拆分为多个 PDF。':'Choose one PDF and enter page ranges to split into separate PDFs.',range:'',outputCount:0,state:'ready',storage:{local:[],session:[],cookies:''}},`${route} restored PDF inputs or outputs from browser history`);
      assert.doesNotMatch(JSON.stringify(result),/history-split-secret/);pdfSplitHistory.push({route,...result});
    }

    const pdfPageEditorHistory=[];
    for(const route of PDF_PAGE_EDITOR_ROUTES){
      await navigate(route);const processed=await evaluate(client,PDF_PAGE_EDITOR_HISTORY_FLOW);
      assert.equal(processed.state,'success',`${route} failed before history verification`);assert.equal(processed.visible,true);assert.equal(processed.pageCount,3);
      await navigate('/about/');await evaluate(client,'history.back();return true;');let restored=false;
      for(let attempt=0;attempt<40;attempt++){await wait(50);restored=await evaluate(client,`return location.pathname==='${route}'&&document.readyState==='complete'&&Boolean(document.querySelector('#pdfPageFile'));`);if(restored)break;}
      assert.equal(restored,true,`${route} did not return through browser history`);
      const result=await evaluate(client,`return {inputFiles:document.querySelector('#pdfPageFile').files.length,summary:document.querySelector('#pdfPageSummary').textContent,selection:document.querySelector('#pdfPageSelection').value,action:document.querySelector('#pdfPageAction').value,downloadHidden:document.querySelector('#downloadEditedPdf').hidden,hasDownloadHref:document.querySelector('#downloadEditedPdf').hasAttribute('href'),state:document.querySelector('#pdfPageStatus').dataset.state,storage:{local:Object.keys(localStorage),session:Object.keys(sessionStorage),cookies:document.cookie}};`);
      const empty={inputFiles:0,summary:route.startsWith('/zh/')?'选择一个 PDF、指定页面，并选择要在本地执行的操作。':'Choose one PDF, select pages, and choose a local edit.',selection:'',action:'rotate-right',downloadHidden:true,hasDownloadHref:false,state:'ready',storage:{local:[],session:[],cookies:''}};
      assert.deepEqual(result,empty,`${route} restored edited PDF or page selection from browser history`);
      assert.doesNotMatch(JSON.stringify(result),/history-page-editor-secret/);pdfPageEditorHistory.push({route,...result});
    }

    const csvLifecycle = [];
    for (const route of CSV_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `
        const input = document.querySelector('#csvInput');
        const output = document.querySelector('#csvOutput');
        const mode = document.querySelector('#csvMode');
        const delimiter = document.querySelector('#csvDelimiter');
        const header = document.querySelector('#csvHeader');
        const snapshot = () => ({
          input: input.value,
          output: output.value,
          mode: mode.value,
          delimiter: delimiter.value,
          header: header.checked,
          status: document.querySelector('#csvStatus').dataset.state,
          copyDisabled: document.querySelector('#copyCsv').disabled,
        });

        input.value = 'pagehide-secret';
        output.value = 'stale output';
        mode.value = 'json-to-csv';
        delimiter.value = 'tab';
        header.checked = false;
        window.dispatchEvent(new Event('pagehide'));
        const afterPagehide = snapshot();

        input.value = 'pageshow-secret';
        output.value = 'stale output';
        mode.value = 'json-to-csv';
        delimiter.value = 'tab';
        header.checked = false;
        const pageshow = new Event('pageshow');
        Object.defineProperty(pageshow, 'persisted', { value: true });
        window.dispatchEvent(pageshow);
        const afterPersistedPageshow = snapshot();
        return { afterPagehide, afterPersistedPageshow };
      `);
      const clearedState = {
        input: '', output: '', mode: 'csv-to-json', delimiter: 'comma', header: true, status: 'ready', copyDisabled: true,
      };
      assert.deepEqual(result.afterPagehide, clearedState, `${route} retained CSV state after pagehide`);
      assert.deepEqual(result.afterPersistedPageshow, clearedState, `${route} retained CSV state after persisted pageshow`);
      csvLifecycle.push({ route, ...result });
    }

    const sqlLifecycle = [];
    for (const route of SQL_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `
        const input = document.querySelector('#sqlInput');
        const output = document.querySelector('#sqlOutput');
        const mode = document.querySelector('#sqlMode');
        const dialect = document.querySelector('#sqlDialect');
        const keywordCase = document.querySelector('#sqlKeywordCase');
        const indent = document.querySelector('#sqlIndent');
        const snapshot = () => ({
          input: input.value,
          output: output.value,
          mode: mode.value,
          dialect: dialect.value,
          keywordCase: keywordCase.value,
          indent: indent.value,
          status: document.querySelector('#sqlStatus').dataset.state,
          copyDisabled: document.querySelector('#copySql').disabled,
        });
        input.value = 'pagehide-secret';
        output.value = 'stale output';
        mode.value = 'minify';
        dialect.value = 'mysql';
        keywordCase.value = 'lower';
        indent.value = '4';
        window.dispatchEvent(new Event('pagehide'));
        const afterPagehide = snapshot();
        input.value = 'pageshow-secret';
        output.value = 'stale output';
        mode.value = 'minify';
        dialect.value = 'mysql';
        keywordCase.value = 'lower';
        indent.value = '4';
        const pageshow = new Event('pageshow');
        Object.defineProperty(pageshow, 'persisted', { value: true });
        window.dispatchEvent(pageshow);
        const afterPersistedPageshow = snapshot();
        return { afterPagehide, afterPersistedPageshow };
      `);
      const clearedState = {
        input: '', output: '', mode: 'format', dialect: 'postgres', keywordCase: 'upper', indent: '2', status: 'ready', copyDisabled: true,
      };
      assert.deepEqual(result.afterPagehide, clearedState, `${route} retained SQL state after pagehide`);
      assert.deepEqual(result.afterPersistedPageshow, clearedState, `${route} retained SQL state after persisted pageshow`);
      sqlLifecycle.push({ route, ...result });
    }

    const yamlPerformance = [];
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    for (const route of YAML_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `
        const rows = Array.from({ length: 19_998 }, () => '  - x').join('\\n');
        document.querySelector('#yamlMode').value = 'yaml-to-json';
        document.querySelector('#yamlInput').value = 'items:\\n' + rows;
        const started = performance.now();
        document.querySelector('#runYaml').click();
        return {
          elapsed: performance.now() - started,
          status: document.querySelector('#yamlStatus').dataset.state,
          outputLength: document.querySelector('#yamlOutput').value.length,
        };
      `);
      assert.equal(result.status, 'success', `${route} failed its near-limit YAML parse probe`);
      assert.ok(result.outputLength > 100_000, `${route} did not produce the large expected JSON result`);
      assert.ok(result.elapsed < 5_000, `${route} near-limit YAML parse took ${result.elapsed} ms under 4x CPU throttling`);
      yamlPerformance.push({ route, ...result });
    }
    await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });

    const xmlPerformance = [];
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    for (const route of XML_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `
        const input = document.querySelector('#xmlInput');
        input.value = '<root>' + Array.from({ length: 5000 }, (_, index) => '<item>' + index + '</item>').join('') + '</root>';
        document.querySelector('#xmlMode').value = 'format-xml';
        const started = performance.now();
        document.querySelector('#runXml').click();
        return {
          elapsed: performance.now() - started,
          status: document.querySelector('#xmlStatus').dataset.state,
          outputLength: document.querySelector('#xmlOutput').value.length,
        };
      `);
      assert.equal(result.status, 'success', `${route} failed its bounded XML formatting probe`);
      assert.ok(result.outputLength > 50_000, `${route} did not format the expected multi-node XML document`);
      assert.ok(result.outputLength <= 500_000, `${route} exceeded the documented XML output bound`);
      assert.ok(result.elapsed < 5_000, `${route} near-limit XML formatting took ${result.elapsed} ms under 4x CPU throttling`);
      xmlPerformance.push({ route, ...result });
    }
    await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });

    const csvPerformance = [];
    const csvWorstFieldPerformance = [];
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    for (const route of CSV_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `
        const input = document.querySelector('#csvInput');
        const mode = document.querySelector('#csvMode');
        document.querySelector('#csvDelimiter').value = 'comma';
        document.querySelector('#csvHeader').checked = true;
        mode.value = 'csv-to-json';
        const csv = ['a,b', ...Array.from({ length: 9999 }, (_, index) => index + ',true')].join(String.fromCharCode(10));
        input.value = csv;
        const csvStarted = performance.now();
        document.querySelector('#runCsv').click();
        const csvElapsed = performance.now() - csvStarted;
        const csvOutput = document.querySelector('#csvOutput').value;
        const csvResult = {
          elapsed: csvElapsed,
          status: document.querySelector('#csvStatus').dataset.state,
          inputLength: csv.length,
          outputLength: csvOutput.length,
          rows: JSON.parse(csvOutput).length,
        };

        mode.value = 'json-to-csv';
        const jsonRows = Array.from({ length: 9999 }, (_, index) => '{"a":' + index + ',"b":true}');
        const json = '[' + jsonRows.join(',') + ']';
        input.value = json;
        const jsonStarted = performance.now();
        document.querySelector('#runCsv').click();
        const jsonElapsed = performance.now() - jsonStarted;
        const jsonOutput = document.querySelector('#csvOutput').value;
        const jsonResult = {
          elapsed: jsonElapsed,
          status: document.querySelector('#csvStatus').dataset.state,
          inputLength: json.length,
          outputLength: jsonOutput.length,
          header: jsonOutput.split(String.fromCharCode(10))[0],
        };

        mode.value = 'csv-to-json';
        document.querySelector('#csvHeader').checked = false;
        const longField = 'x'.repeat(250000);
        input.value = longField;
        const fieldStarted = performance.now();
        document.querySelector('#runCsv').click();
        const fieldElapsed = performance.now() - fieldStarted;
        const fieldOutput = document.querySelector('#csvOutput').value;
        const fieldRows = JSON.parse(fieldOutput);
        const fieldResult = {
          elapsed: fieldElapsed,
          status: document.querySelector('#csvStatus').dataset.state,
          inputLength: longField.length,
          outputLength: fieldOutput.length,
          cellLength: fieldRows[0][0].length,
        };

        const quotedField = '"' + '""'.repeat(124999) + '"';
        input.value = quotedField;
        const quotedStarted = performance.now();
        document.querySelector('#runCsv').click();
        const quotedElapsed = performance.now() - quotedStarted;
        const quotedOutput = document.querySelector('#csvOutput').value;
        const quotedRows = JSON.parse(quotedOutput);
        const quotedResult = {
          elapsed: quotedElapsed,
          status: document.querySelector('#csvStatus').dataset.state,
          inputLength: quotedField.length,
          outputLength: quotedOutput.length,
          cellLength: quotedRows[0][0].length,
          quoteCharactersPreserved: quotedRows[0][0].charCodeAt(0) === 34 && quotedRows[0][0].charCodeAt(quotedRows[0][0].length - 1) === 34,
        };
        return { csv: csvResult, json: jsonResult, worstField: fieldResult, worstQuotedField: quotedResult };
      `);
      assert.equal(result.csv.status, 'success', `${route} failed the near-limit CSV-to-JSON probe`);
      assert.equal(result.csv.rows, 9999, `${route} converted the wrong number of CSV records`);
      assert.ok(result.csv.inputLength <= 250_000, `${route} CSV benchmark exceeded the raw input limit`);
      assert.ok(result.csv.outputLength > 300_000 && result.csv.outputLength <= 500_000, `${route} CSV benchmark output was outside its expected bounded range`);
      assert.ok(result.csv.elapsed < 5_000, `${route} near-limit CSV conversion took ${result.csv.elapsed} ms under 4x CPU throttling`);
      assert.equal(result.json.status, 'success', `${route} failed the near-limit JSON-to-CSV probe`);
      assert.equal(result.json.header, 'a,b', `${route} produced the wrong JSON-to-CSV header`);
      assert.ok(result.json.inputLength <= 250_000, `${route} JSON benchmark exceeded the raw input limit`);
      assert.ok(result.json.outputLength > 80_000 && result.json.outputLength <= 500_000, `${route} JSON benchmark output was outside its expected bounded range`);
      assert.ok(result.json.elapsed < 5_000, `${route} near-limit JSON conversion took ${result.json.elapsed} ms under 4x CPU throttling`);
      assert.equal(result.worstField.status, 'success', `${route} did not complete max-size single-field CSV conversion`);
      assert.equal(result.worstField.inputLength, 250_000, `${route} did not test the raw CSV input boundary`);
      assert.equal(result.worstField.cellLength, 250_000, `${route} corrupted a maximum-size CSV field`);
      assert.ok(result.worstField.outputLength <= 500_000, `${route} exceeded the CSV output bound for one large field`);
      assert.ok(result.worstField.elapsed < 5_000, `${route} maximum-size single-field CSV conversion took ${result.worstField.elapsed} ms under 4x CPU throttling`);
      csvWorstFieldPerformance.push({ route, kind: 'plain', ...result.worstField });
      assert.equal(result.worstQuotedField.status, 'success', `${route} did not complete max-size quoted-field CSV conversion`);
      assert.equal(result.worstQuotedField.inputLength, 250_000, `${route} did not test the quoted CSV input boundary`);
      assert.equal(result.worstQuotedField.cellLength, 124_999, `${route} changed the number of escaped quotes in a maximum-size field`);
      assert.equal(result.worstQuotedField.quoteCharactersPreserved, true, `${route} corrupted doubled quote escapes`);
      assert.ok(result.worstQuotedField.outputLength <= 500_000, `${route} exceeded the CSV output bound for a quoted field`);
      assert.ok(result.worstQuotedField.elapsed < 5_000, `${route} maximum-size quoted-field conversion took ${result.worstQuotedField.elapsed} ms under 4x CPU throttling`);
      csvWorstFieldPerformance.push({ route, kind: 'quoted', ...result.worstQuotedField });
      csvPerformance.push({ route, ...result });
    }
    await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });

    const sqlPerformance = [];
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    for (const route of SQL_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `
        const input = document.querySelector('#sqlInput');
        const run = document.querySelector('#runSql');
        const mode = document.querySelector('#sqlMode');
        mode.value = 'format';
        document.querySelector('#sqlDialect').value = 'postgres';
        document.querySelector('#sqlKeywordCase').value = 'preserve';
        input.value = 'x'.repeat(250000);
        const maxInputStarted = performance.now();
        run.click();
        const maxInput = {
          elapsed: performance.now() - maxInputStarted,
          state: document.querySelector('#sqlStatus').dataset.state,
          inputLength: input.value.length,
          outputLength: document.querySelector('#sqlOutput').value.length,
        };
        input.value = Array.from({ length: 25000 }, () => 'x').join(',');
        const nearTokenStarted = performance.now();
        run.click();
        const nearToken = {
          elapsed: performance.now() - nearTokenStarted,
          state: document.querySelector('#sqlStatus').dataset.state,
          inputLength: input.value.length,
          outputLength: document.querySelector('#sqlOutput').value.length,
        };
        input.value = Array.from({ length: 25001 }, () => 'x').join(',');
        const tokenLimitStarted = performance.now();
        run.click();
        const tokenLimit = {
          elapsed: performance.now() - tokenLimitStarted,
          state: document.querySelector('#sqlStatus').dataset.state,
          message: document.querySelector('#sqlStatus').textContent,
          outputLength: document.querySelector('#sqlOutput').value.length,
        };
        input.value = '('.repeat(100) + Array.from({ length: 5000 }, () => 'x').join(',') + ')'.repeat(100);
        const outputLimitStarted = performance.now();
        run.click();
        const outputLimit = {
          elapsed: performance.now() - outputLimitStarted,
          state: document.querySelector('#sqlStatus').dataset.state,
          message: document.querySelector('#sqlStatus').textContent,
          outputLength: document.querySelector('#sqlOutput').value.length,
        };
        return { maxInput, nearToken, tokenLimit, outputLimit };
      `);
      assert.equal(result.maxInput.state, 'success', `${route} rejected its exact maximum SQL input`);
      assert.equal(result.maxInput.inputLength, 250_000, `${route} did not probe the exact SQL input boundary`);
      assert.equal(result.maxInput.outputLength, 250_000, `${route} changed a maximum-size single SQL token`);
      assert.ok(result.maxInput.elapsed < 5_000, `${route} maximum SQL input took ${result.maxInput.elapsed} ms under 4x CPU throttling`);
      assert.equal(result.nearToken.state, 'success', `${route} rejected a SQL input just below the token limit`);
      assert.equal(result.nearToken.inputLength, 49_999, `${route} did not measure the near-limit SQL token input`);
      assert.ok(result.nearToken.outputLength > 49_999 && result.nearToken.outputLength <= 500_000, `${route} produced an unexpected near-token-limit output size`);
      assert.ok(result.nearToken.elapsed < 5_000, `${route} near-token-limit SQL formatting took ${result.nearToken.elapsed} ms under 4x CPU throttling`);
      assert.equal(result.tokenLimit.state, 'error', `${route} did not reject an over-limit SQL token stream`);
      assert.match(result.tokenLimit.message, /50,000/, `${route} did not explain its SQL token limit`);
      assert.equal(result.tokenLimit.outputLength, 0, `${route} retained output after a token-limit error`);
      assert.ok(result.tokenLimit.elapsed < 5_000, `${route} SQL token-limit check took ${result.tokenLimit.elapsed} ms under 4x CPU throttling`);
      assert.equal(result.outputLimit.state, 'error', `${route} did not enforce the SQL output-size bound`);
      assert.match(result.outputLimit.message, /500,000/, `${route} did not explain its SQL output limit`);
      assert.equal(result.outputLimit.outputLength, 0, `${route} retained output after an output-limit error`);
      assert.ok(result.outputLimit.elapsed < 5_000, `${route} SQL output-limit check took ${result.outputLimit.elapsed} ms under 4x CPU throttling`);
      sqlPerformance.push({ route, ...result });
    }
    await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });

    const cronPerformance = [];
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    for (const route of CRON_ROUTES) {
      await navigate(route);
      const result = await evaluate(client, `
        document.querySelector('#cronExpression').value = '* * * * *';
        document.querySelector('#cronTimezone').value = 'UTC';
        const started = performance.now();
        document.querySelector('#runCron').click();
        return {
          elapsed: performance.now() - started,
          status: document.querySelector('#cronStatus').dataset.state,
          times: document.querySelectorAll('#cronNextList li').length,
        };
      `);
      assert.equal(result.status, 'success', `${route} failed its maximum-frequency schedule probe`);
      assert.equal(result.times, 5, `${route} did not return five maximum-frequency occurrences`);
      assert.ok(result.elapsed < 3_000, `${route} maximum-frequency computation took ${result.elapsed} ms under 4x CPU throttling`);
      cronPerformance.push({ route, ...result });
    }
    await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });

    const report = {
      browser: executable,
      mobileRoutes: mobile,
      regexMobile,
      cronMobile,
      yamlMobile,
      xmlMobile,
      csvMobile,
      sqlMobile,
      pdfMobile,
      imagePdfMobile,
      pdfSplitMobile,
      pdfPageEditorMobile,
      imagePdfLifecycle,
      imagePdfPerformance,
      pdfSplitLifecycle,
      pdfSplitPerformance,
      pdfPageEditorLifecycle,
      pdfPageEditorPerformance,
      jwtStorage,
      textDiffNavigation,
      textDiffHistory,
      regexBehavior,
      regexTimeouts,
      regexRenderBounds,
      regexHistory,
      cronHistory,
      yamlHistory,
      xmlHistory,
      csvHistory,
      sqlHistory,
      pdfHistory,
      imagePdfHistory,
      pdfSplitHistory,
      pdfPageEditorHistory,
      csvLifecycle,
      sqlLifecycle,
      pdfLifecycle,
      yamlPerformance,
      xmlPerformance,
      csvPerformance,
      csvWorstFieldPerformance,
      sqlPerformance,
      pdfPerformance,
      cronPerformance,
      passwordResults,
      privacyFlows: privacy,
      status: 'passed',
    };
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    return report;
  } catch (error) {
    primaryError = error;
    throw error;
  } finally {
    if (client) client.close();
    const cleanupErrors = [];
    const cleanups = [];
    if (browser) cleanups.push(() => stopBrowser(browser));
    if (server) cleanups.push(() => stopServer(server));
    if (profile) cleanups.push(() => removeProfile(profile));
    for (const cleanup of cleanups) {
      try { await cleanup(); }
      catch (error) { cleanupErrors.push(error); }
    }
    if (cleanupErrors.length) {
      const cleanupMessage = cleanupErrors.map(error => error.message).join('; ');
      if (primaryError) console.error(`Cleanup warning: ${cleanupMessage}`);
      else throw new Error(`Browser acceptance cleanup failed: ${cleanupMessage}`);
    }
  }
}

module.exports = {
  CDP_TIMEOUT_MS, MOBILE_ROUTES, PASSWORD_RESULT_ROUTES, JWT_STORAGE_ROUTES, TEXT_DIFF_ROUTES, REGEX_ROUTES, CRON_ROUTES, YAML_ROUTES, YAML_MOBILE_WIDTH, XML_ROUTES, XML_MOBILE_WIDTH, CSV_ROUTES, CSV_MOBILE_WIDTH, SQL_ROUTES, SQL_MOBILE_WIDTH, PDF_ROUTES, PDF_MOBILE_WIDTH, IMAGE_PDF_ROUTES, IMAGE_PDF_MOBILE_WIDTH, PDF_SPLIT_ROUTES, PDF_SPLIT_MOBILE_WIDTH, PDF_PAGE_EDITOR_ROUTES, PDF_PAGE_EDITOR_MOBILE_WIDTH, PRIVACY_FLOWS, CdpClient,
  runAcceptance, startStaticServer, stopBrowser, stopServer, browserBinary,
};

if (require.main === module) {
  runAcceptance().catch(error => {
    console.error(error.stack || error.message);
    process.exitCode = 1;
  });
}
