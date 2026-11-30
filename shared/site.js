'use strict';

const FAVORITES_KEY = 'utilcover.favorites';
const RECENT_KEY = 'utilcover.recent';

function pageLanguage() {
  return typeof document !== 'undefined' && document.documentElement.lang.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

function searchTools(query, language = 'en', tools = globalThis.UTILCOVER_TOOLS || []) {
  const needle = String(query).trim().toLocaleLowerCase(language === 'zh' ? 'zh-CN' : 'en');
  if (!needle) return tools;
  return tools.filter(tool => [tool.name[language], tool.description[language], ...tool.keywords]
    .join(' ').toLocaleLowerCase(language === 'zh' ? 'zh-CN' : 'en').includes(needle));
}

function readStoredIds(storage, key) {
  try {
    const parsed = JSON.parse(storage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed.filter(id => typeof id === 'string') : [];
  } catch { return []; }
}

function writeStoredIds(storage, key, ids) {
  try { storage.setItem(key, JSON.stringify(ids)); } catch { /* Storage may be disabled. */ }
  return ids;
}

function getStorage(scope = globalThis) {
  try { return scope.localStorage || null; } catch { return null; }
}

function toggleFavorite(storage, id) {
  const ids = readStoredIds(storage, FAVORITES_KEY);
  const next = ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id];
  return writeStoredIds(storage, FAVORITES_KEY, next);
}

function recordRecent(storage, id, limit = 7) {
  const next = [id, ...readStoredIds(storage, RECENT_KEY).filter(item => item !== id)].slice(0, limit);
  return writeStoredIds(storage, RECENT_KEY, next);
}

function shouldRecordRecent(tool) {
  return Boolean(tool) && tool.recordRecent !== false;
}

function toolHref(tool, language) {
  const route = `${language === 'zh' ? '/zh' : ''}/${tool.id}/`;
  if (language === 'en' && typeof location !== 'undefined' && new URLSearchParams(location.search).get('lang') === 'en') {
    return `${route}?lang=en`;
  }
  return route;
}

function createRelatedLink(tool, language, doc = document) {
  const link = doc.createElement('a');
  link.href = toolHref(tool, language);
  const name = doc.createElement('strong');
  name.textContent = tool.name[language];
  const description = doc.createElement('span');
  description.textContent = tool.description[language];
  link.append(name, description);
  return link;
}

function renderRelatedTools(root = document) {
  const language = pageLanguage();
  root.querySelectorAll('[data-related-tools]').forEach(container => {
    const ids = globalThis.UTILCOVER_RELATED?.[container.dataset.relatedTools] || [];
    const heading = document.createElement('h2');
    const labelledBy = container.getAttribute('aria-labelledby');
    if (labelledBy) heading.id = labelledBy;
    heading.textContent = language === 'zh' ? '相关工具' : 'Related tools';
    const links = document.createElement('div');
    links.className = 'related-links';
    ids.forEach(id => {
      const tool = globalThis.UTILCOVER_TOOLS?.find(item => item.id === id);
      if (tool) links.appendChild(createRelatedLink(tool, language));
    });
    container.replaceChildren(heading, links);
  });
}

function createToolLink(tool, language) {
  const link = document.createElement('a');
  link.className = 'saved-tool-link';
  link.href = toolHref(tool, language);
  link.textContent = tool.name[language];
  return link;
}

function renderSavedTools(storage = getStorage()) {
  if (!storage) return;
  const language = pageLanguage();
  for (const [elementId, key] of [['favorite-tools', FAVORITES_KEY], ['recent-tools', RECENT_KEY]]) {
    const region = document.getElementById(elementId);
    if (!region) continue;
    const ids = readStoredIds(storage, key);
    const links = ids.map(id => globalThis.UTILCOVER_TOOLS.find(tool => tool.id === id)).filter(Boolean).map(tool => createToolLink(tool, language));
    region.hidden = links.length === 0;
    const list = region.querySelector('.saved-tool-list');
    if (list) list.replaceChildren(...links);
  }
}

function createSearchDialog(storage = getStorage()) {
  const language = pageLanguage();
  const dialog = document.createElement('dialog');
  dialog.className = 'tool-search-dialog';
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'toolSearchTitle');
  const title = document.createElement('h2');
  title.id = 'toolSearchTitle';
  title.textContent = language === 'zh' ? '搜索工具' : 'Search tools';
  const input = document.createElement('input');
  input.type = 'search';
  input.id = 'toolSearchInput';
  input.placeholder = language === 'zh' ? '搜索 JSON、图片、UUID…' : 'Search JSON, image, UUID…';
  input.setAttribute('aria-label', title.textContent);
  const results = document.createElement('div');
  results.className = 'search-results';
  results.setAttribute('role', 'list');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'secondary search-close';
  close.textContent = language === 'zh' ? '关闭' : 'Close';

  const render = () => {
    const favorites = readStoredIds(storage, FAVORITES_KEY);
    const items = searchTools(input.value, language).map(tool => {
      const row = document.createElement('div');
      row.className = 'search-result';
      row.setAttribute('role', 'listitem');
      const link = document.createElement('a');
      link.href = toolHref(tool, language);
      const name = document.createElement('strong');
      name.textContent = tool.name[language];
      const description = document.createElement('span');
      description.textContent = tool.description[language];
      link.append(name, description);
      const favorite = document.createElement('button');
      favorite.type = 'button';
      favorite.className = 'favorite-button secondary';
      favorite.setAttribute('aria-label', `${favorites.includes(tool.id) ? (language === 'zh' ? '取消收藏' : 'Remove favorite') : (language === 'zh' ? '收藏' : 'Add favorite')} ${tool.name[language]}`);
      favorite.dataset.favoriteId = tool.id;
      favorite.setAttribute('aria-pressed', String(favorites.includes(tool.id)));
      favorite.textContent = favorites.includes(tool.id) ? '★' : '☆';
      if (!storage) favorite.hidden = true;
      favorite.addEventListener('click', () => {
        toggleFavorite(storage, tool.id);
        render();
        renderSavedTools(storage);
        results.querySelector(`[data-favorite-id="${tool.id}"]`)?.focus();
      });
      row.append(link, favorite);
      return row;
    });
    if (!items.length) {
      const empty = document.createElement('p');
      empty.className = 'search-empty';
      empty.setAttribute('role', 'status');
      empty.textContent = language === 'zh' ? '没有匹配的工具，试试其他关键词。' : 'No matching tools. Try another keyword.';
      items.push(empty);
    }
    results.replaceChildren(...items);
  };
  input.addEventListener('input', render);
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    const first = results.querySelector('a');
    if (event.key === 'Enter' && first) {
      event.preventDefault();
      first.click();
    }
    if (event.key === 'ArrowDown' && first) {
      event.preventDefault();
      first.focus();
    }
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.append(title, input, results, close);
  document.body.appendChild(dialog);
  render();
  return { dialog, input, render };
}

function attachNavigation() {
  const nav = document.querySelector('.nav-shell');
  const links = nav?.querySelector('.nav-links');
  if (!links) return;
  const zh = pageLanguage() === 'zh';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'mobile-nav-toggle secondary';
  toggle.setAttribute('aria-controls', 'primaryNavLinks');
  toggle.innerHTML = '<svg class="uc-icon" aria-hidden="true"><use href="/shared/icons.svg#menu"></use></svg>';
  const setOpen = open => {
    links.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', zh ? (open ? '关闭菜单' : '打开菜单') : (open ? 'Close menu' : 'Open menu'));
  };
  setOpen(false);
  links.id = 'primaryNavLinks';
  nav.insertBefore(toggle, links);
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  links.addEventListener('click', event => {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('pointerdown', event => {
    if (!nav.contains(event.target)) setOpen(false);
  });
  nav.addEventListener('keydown', event => {
    if (event.key === 'Escape' && links.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
}

function attachDirectoryFilter() {
  const filters = document.querySelector('.catalog-filters');
  if (!filters) return;
  const groups = document.querySelectorAll('#categories [data-tool-category]');
  const buttons = filters.querySelectorAll('button[data-category-filter]');
  filters.hidden = false;
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const category = button.dataset.categoryFilter;
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      for (const group of groups) group.hidden = category !== 'all' && group.dataset.toolCategory !== category;
    });
  }
}

function attachSite() {
  renderRelatedTools();
  const storage = getStorage();
  const search = createSearchDialog(storage);
  attachNavigation();
  attachDirectoryFilter();
  const openSearch = () => {
    if (search.dialog.open) return;
    search.input.value = '';
    search.render();
    search.dialog.showModal();
    search.input.focus();
  };
  for (const button of document.querySelectorAll('.search-trigger, [data-open-search]')) {
    button.addEventListener('click', openSearch);
  }
  const apple = /Mac|iPad|iPhone/.test(navigator.platform);
  document.querySelectorAll('[data-search-shortcut]').forEach(key => { key.textContent = apple ? '⌘ K' : 'Ctrl K'; });
  document.addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openSearch();
    }
    if (event.key === 'Escape' && search.dialog.open) search.dialog.close();
  });
  const match = location.pathname.match(/^\/(?:zh\/)?([^/]+)\/$/);
  const currentTool = match ? globalThis.UTILCOVER_TOOLS?.find(tool => tool.id === match[1]) : null;
  if (storage && shouldRecordRecent(currentTool)) recordRecent(storage, currentTool.id);
  renderSavedTools(storage);
  window.addEventListener('pageshow', event => {
    if (event.persisted) renderSavedTools(storage);
  });
}

if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', attachSite);
if (typeof module !== 'undefined' && module.exports) module.exports = { renderRelatedTools, createRelatedLink, searchTools, readStoredIds, toggleFavorite, recordRecent, shouldRecordRecent, getStorage };
