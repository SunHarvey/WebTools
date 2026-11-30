'use strict';

// Use a quick first pass on camera photos, then retry at a higher resolution
// for smaller codes. Bound both pixel area and edge length on long screenshots.
function scanSizes(width, height) {
  const sizes = [];
  for (const [pixels, edge] of [[1_000_000, 1600], [3_600_000, 3200]]) {
    const scale = Math.min(1, Math.sqrt(pixels / (width * height)), edge / Math.max(width, height));
    const size = [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
    if (!sizes.length || size[0] !== sizes[0][0] || size[1] !== sizes[0][1]) sizes.push(size);
  }
  return sizes;
}

async function scanQrImage(image, canvas, isCurrent, decode) {
  const context = canvas.getContext('2d', { willReadFrequently: true });
  let code = null;
  try {
    for (const [width, height] of scanSizes(image.naturalWidth, image.naturalHeight)) {
      await new Promise(resolve => setTimeout(resolve, 0));
      if (!isCurrent()) break;
      canvas.width = width;
      canvas.height = height;
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height);
      code = decode(pixels.data, width, height, { inversionAttempts: 'attemptBoth' });
      if (code) break;
    }
    return code;
  } finally {
    canvas.width = canvas.height = 0;
  }
}

async function readerImageBlob(file) {
  const mime = file.type.toLowerCase();
  if (['image/png', 'image/jpeg', 'image/webp'].includes(mime)) return file;
  if (mime && mime !== 'application/octet-stream') return null;
  // File pickers can omit MIME metadata. Infer only supported raster formats;
  // the shared preflight still checks each complete header and its dimensions.
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const starts = (signature, offset = 0) => signature.every((byte, i) => bytes[offset + i] === byte);
  let detected;
  if (starts([137, 80, 78, 71, 13, 10, 26, 10])) detected = 'image/png';
  else if (starts([255, 216, 255])) detected = 'image/jpeg';
  else if (starts([82, 73, 70, 70]) && starts([87, 69, 66, 80], 8)) detected = 'image/webp';
  return detected ? file.slice(0, file.size, detected) : null;
}

function attachQrReader() {
  const byId = id => document.getElementById(`reader-${id}`);
  const fileInput = byId('file');
  const drop = byId('drop');
  const output = byId('result');
  const copy = byId('copy');
  const clear = byId('clear');
  const status = byId('status');
  const source = byId('source');
  const zh = document.documentElement.lang.startsWith('zh');
  const readyText = status.textContent;
  let generation = 0;

  function setStatus(state, text) {
    status.dataset.state = state;
    status.textContent = text;
  }

  function reset() {
    generation += 1;
    output.value = '';
    source.textContent = '';
    source.hidden = true;
    copy.disabled = clear.disabled = true;
    fileInput.value = '';
    setStatus('ready', readyText);
  }

  async function readFiles(files) {
    if (!files.length) return;
    const file = files[0];
    reset();
    const id = generation;
    const isCurrent = () => generation === id;
    clear.disabled = false;
    if (files.length !== 1) {
      setStatus('error', zh ? '每次只识别一张图片，请重新选择。' : 'Choose one image at a time.');
      return;
    }
    if (file.size > 16 * 1024 * 1024) {
      setStatus('error', zh ? '图片超过 16 MiB，请裁剪后再试。' : 'This image exceeds 16 MiB. Crop it and try again.');
      return;
    }
    setStatus('reading', zh ? '正在识别图片中的二维码…' : 'Reading the QR code…');
    source.textContent = file.name || (zh ? '粘贴的图片' : 'Pasted image');
    source.hidden = false;
    let url;
    try {
      // The compressor's shared header inspector verifies the image signature
      // and dimensions before the browser allocates a decoded image.
      const imageBlob = await readerImageBlob(file);
      if (!isCurrent()) return;
      if (!imageBlob) {
        setStatus('error', zh ? '请选择 PNG、JPEG 或 WebP 图片。' : 'Choose a PNG, JPEG or WebP image.');
        return;
      }
      await inspectImageFileHeader(imageBlob);
      if (!isCurrent()) return;
      url = URL.createObjectURL(imageBlob);
      const image = await loadImage(url);
      if (!isCurrent()) return;
      validatePixelCount(image.naturalWidth, image.naturalHeight);
      const code = await scanQrImage(image, document.createElement('canvas'), isCurrent, jsQR);
      if (!isCurrent()) return;
      if (!code) {
        setStatus('error', zh ? '未找到二维码。请裁剪到单个完整二维码，保留四周留白后重试。' : 'No QR code found. Crop around one complete code, leave a clear margin and try again.');
        return;
      }
      if (!code.data) {
        setStatus('error', zh ? '已识别二维码，但未读到可显示的文本。' : 'A QR code was found, but it contains no readable text.');
        return;
      }
      output.value = code.data;
      copy.disabled = false;
      setStatus('success', zh ? '已识别二维码。' : 'QR code decoded.');
    } catch (error) {
      if (!isCurrent()) return;
      setStatus('error', error instanceof RangeError
        ? (zh ? '图片超过 1200 万像素，请裁剪后重试。' : 'This image exceeds 12 megapixels. Crop it and try again.')
        : (zh ? '无法读取这张图片。请重新导出 PNG、JPEG 或 WebP 后重试。' : 'The image could not be read. Export it as PNG, JPEG or WebP and try again.'));
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  }

  byId('choose').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => readFiles(Array.from(fileInput.files)));
  drop.addEventListener('dragover', event => {
    event.preventDefault();
    drop.classList.add('drag-over');
  });
  drop.addEventListener('dragleave', event => {
    if (!drop.contains(event.relatedTarget)) drop.classList.remove('drag-over');
  });
  drop.addEventListener('drop', event => {
    event.preventDefault();
    drop.classList.remove('drag-over');
    readFiles(Array.from(event.dataTransfer.files));
  });
  document.addEventListener('paste', event => {
    if (!event.clipboardData || document.querySelector('dialog[open]')) return;
    let files = Array.from(event.clipboardData.files || []);
    if (!files.length) {
      files = Array.from(event.clipboardData.items || []).filter(item => item.kind === 'file').map(item => item.getAsFile()).filter(Boolean);
    }
    if (!files.length) return;
    event.preventDefault();
    readFiles(files);
  });
  window.addEventListener('pagehide', reset);
  window.addEventListener('pageshow', event => { if (event.persisted) reset(); });
  clear.addEventListener('click', () => { reset(); byId('choose').focus(); });
  copy.addEventListener('click', async () => {
    const id = generation;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(output.value);
      else {
        output.select();
        if (!document.execCommand('copy')) throw new Error('Clipboard unavailable');
      }
      if (generation === id) setStatus('success', zh ? '已复制文本。' : 'Text copied.');
    } catch {
      if (generation !== id) return;
      output.focus();
      output.select();
      setStatus('warning', zh ? '已选中文本，请使用系统复制命令。' : 'Text selected. Use your device’s copy command.');
    }
  });
}

if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', attachQrReader);
if (typeof module !== 'undefined' && module.exports) module.exports = { scanSizes, scanQrImage, readerImageBlob };
