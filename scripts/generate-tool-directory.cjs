'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { TOOLS, TOOL_CATEGORIES, RELATED_TOOLS } = require('../shared/tools-data.js');

const ROOT = path.resolve(__dirname, '..');

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function route(tool, language) {
  return `${language === 'zh' ? '/zh' : ''}/${tool.id}/`;
}

function icon(id) {
  return `<svg class="uc-icon" aria-hidden="true" focusable="false"><use href="/shared/icons.svg#${id}"></use></svg>`;
}

function renderHero(language) {
  const zh = language === 'zh';
  return `<section class="catalog-hero" aria-labelledby="catalog-title">
    <div class="hero-copy">
      <div class="catalog-count"><span aria-hidden="true"></span>${zh ? `收录 ${TOOLS.length} 款本地工具` : `${TOOLS.length} LOCAL UTILITIES`}</div>
      <h1 id="catalog-title">${zh ? '实用浏览器工具，' : 'Private browser tools.'} <em>${zh ? '数据无需上传。' : 'Nothing uploaded.'}</em></h1>
      <p>${zh ? '格式化 JSON、压缩图片、生成二维码。日常工作里的小事，在浏览器里就能完成。' : 'Format JSON, compress images, generate QR codes and more. Your everyday utilities, right in your browser.'}</p>
      <button type="button" class="hero-search" data-open-search>${icon('search')}<span>${zh ? '搜索工具…' : 'Find a tool…'}</span><kbd data-search-shortcut>Ctrl K</kbd></button>
      <ul class="value-points"><li>${icon('check')}${zh ? '无需账号' : 'No account needed'}</li><li>${icon('check')}${zh ? '在设备上运行' : 'Runs on your device'}</li></ul>
    </div>
    <div class="hero-art" aria-hidden="true"><img src="/shared/art/pocket-toolbox.webp" width="1080" height="720" fetchpriority="high" alt=""></div>
  </section>`;
}

function renderTile(tool, language) {
  return `<a class="tool-tile" data-tool-category="${tool.category}" data-tool="${tool.id}" href="${route(tool, language)}">
    <div class="tile-top"><span class="tool-icon">${icon(tool.id)}</span><span class="tile-category">${escapeHtml(TOOL_CATEGORIES[tool.category][language])}</span></div>
    <h3>${escapeHtml(tool.name[language])}</h3>
    <p>${escapeHtml(tool.description[language])}</p>
    <span class="tile-go">${icon('arrow-up')}</span>
  </a>`;
}

function renderPopular(language) {
  const zh = language === 'zh';
  return `<section id="popular-tools"><div class="section-heading"><h2>${zh ? '常用工具' : 'Popular tools'}</h2><a class="browse-all" href="#categories">${zh ? '查看全部工具' : 'View all tools'} ${icon('arrow')}</a></div>
    <div class="tool-grid">${TOOLS.filter(tool => tool.popular).map(tool => renderTile(tool, language)).join('\n')}</div>
  </section>`;
}

function renderCategories(language) {
  const zh = language === 'zh';
  const options = Object.entries(TOOL_CATEGORIES);
  const filters = [['all', zh ? '全部' : 'All tools'], ...options.map(([id, names]) => [id, names[language]])];
  const groups = options.map(([category, labels]) => {
    const tools = TOOLS.filter(tool => tool.category === category);
    const links = tools.map(tool => `<a href="${route(tool, language)}">${escapeHtml(tool.name[language])}${icon('arrow-up')}</a>`).join('\n');
    return `<section class="category-card" data-tool-category="${category}"><h3>${icon(category)}${escapeHtml(labels[language])}<span>${tools.length}</span></h3><div class="category-links">${links}</div></section>`;
  });
  return `<section id="categories"><div class="section-heading"><h2>${zh ? '全部工具' : 'Tool directory'}</h2></div>
    <div class="catalog-filters" role="group" aria-label="${zh ? '按分类筛选' : 'Filter by category'}" hidden>${filters.map(([id, label]) => `<button type="button" data-category-filter="${id}" aria-pressed="${id === 'all'}">${escapeHtml(label)}</button>`).join('')}</div>
    <div class="category-grid">${groups.join('\n')}</div>
  </section>`;
}

function renderDirectory(language) {
  const zh = language === 'zh';
  return [
    renderHero(language),
    renderPopular(language),
    `<section class="saved-tools" id="favorite-tools" hidden><h2>${zh ? '我的收藏' : 'Favorites'}</h2><div class="saved-tool-list"></div></section>`,
    `<section class="saved-tools" id="recent-tools" hidden><h2>${zh ? '最近使用' : 'Recently used'}</h2><div class="saved-tool-list"></div></section>`,
    renderCategories(language),
  ].join('\n');
}

function renderRelated(sourceId, language, labelledBy = '') {
  const heading = language === 'zh' ? '相关工具' : 'Related tools';
  const headingId = labelledBy ? ` id="${escapeHtml(labelledBy)}"` : '';
  const links = (RELATED_TOOLS[sourceId] || []).map(id => {
    const tool = TOOLS.find(item => item.id === id);
    if (!tool) throw new Error(`Unknown related tool '${id}' for '${sourceId}'.`);
    return `<a href="${route(tool, language)}"><strong>${escapeHtml(tool.name[language])}</strong><span>${escapeHtml(tool.description[language])}</span></a>`;
  }).join('');
  return `<h2${headingId}>${heading}</h2><div class="related-links">${links}</div>`;
}

function elementBounds(html, openingMatch) {
  const tag = openingMatch[1].toLowerCase();
  const tokenPattern = new RegExp(`<\\/?${tag}\\b[^>]*>`, 'gi');
  tokenPattern.lastIndex = openingMatch.index;
  let depth = 0;
  let token;
  while ((token = tokenPattern.exec(html))) {
    if (/^<\//.test(token[0])) depth -= 1;
    else depth += 1;
    if (depth === 0) return { start: openingMatch.index, openEnd: openingMatch.index + openingMatch[0].length, end: tokenPattern.lastIndex, closeStart: token.index };
  }
  throw new Error(`Unclosed <${tag}> element.`);
}

function replaceElementInner(html, pattern, render, label) {
  const match = pattern.exec(html);
  if (!match) throw new Error(`Could not find ${label}.`);
  const bounds = elementBounds(html, match);
  return `${html.slice(0, bounds.openEnd)}${render(match)}${html.slice(bounds.closeStart)}`;
}

function generatedFiles() {
  const files = new Map();
  for (const [relative, language] of [['index.html', 'en'], ['zh/index.html', 'zh'], ['tools/index.html', 'en'], ['zh/tools/index.html', 'zh']]) {
    const filename = path.join(ROOT, relative);
    const html = fs.readFileSync(filename, 'utf8');
    files.set(filename, replaceElementInner(html, /<(main)\b[^>]*>/i, () => renderDirectory(language), relative));
  }

  for (const tool of TOOLS) {
    for (const language of ['en', 'zh']) {
      const relative = `${language === 'zh' ? 'zh/' : ''}${tool.id}/index.html`;
      const filename = path.join(ROOT, relative);
      let html = fs.readFileSync(filename, 'utf8');
      const pattern = new RegExp(`<(nav|div|section)\\b[^>]*\\bdata-related-tools="${tool.id}"[^>]*>`, 'i');
      html = replaceElementInner(html, pattern, match => {
        const labelledBy = match[0].match(/\baria-labelledby="([^"]+)"/i)?.[1] || '';
        return renderRelated(tool.id, language, labelledBy);
      }, `${relative} related tools`);
      files.set(filename, html);
    }
  }
  return files;
}

function run({ check = false } = {}) {
  const changed = [];
  for (const [filename, generated] of generatedFiles()) {
    const current = fs.readFileSync(filename, 'utf8');
    if (current === generated) continue;
    changed.push(path.relative(ROOT, filename));
    if (!check) fs.writeFileSync(filename, generated);
  }
  if (check && changed.length) {
    throw new Error(`Generated tool directory markup is stale: ${changed.join(', ')}. Run npm run generate:directory.`);
  }
  process.stdout.write(`${check ? 'Checked' : 'Generated'} centralized tool markup (${changed.length} ${check ? 'stale' : 'updated'} files).\n`);
  return changed;
}

module.exports = { escapeHtml, renderPopular, renderCategories, renderRelated, generatedFiles, run };

if (require.main === module) {
  try { run({ check: process.argv.includes('--check') }); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
