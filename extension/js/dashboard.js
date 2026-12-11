/**
 * Tableau de bord : affiche, recherche et classe les favoris Chrome.
 *
 * Flux : chrome.bookmarks → flattenTree → classifyAll (+ choix manuels)
 *        → filtres / recherche → regroupement → rendu DOM.
 */
import { FALLBACK_CATEGORY_ID } from './categories.js';
import { classifyAll, cleanDomainPattern, normalize } from './classifier.js';
import { loadBookmarks, watchBookmarks } from './bookmarks.js';
import * as store from './store.js';
import {
  debounce,
  describeClassification,
  el,
  faviconUrl,
  formatDate,
  formatNumber,
  highlight,
  icon,
  plural,
  setChildren,
  slugify,
  toCsv,
} from './ui.js';

const PAGE_SIZE = 60; // favoris affichés par section avant « Afficher les autres »
const RECENT_DAYS = 30;
const DAY_MS = 86_400_000;
const AUTO = '__auto';
const DRAG_TYPE = 'application/x-favori-id';
const WEB_SCHEMES = new Set(['http', 'https', 'ftp']);
const PALETTE = ['#6366f1', '#ec4899', '#f97316', '#10b981', '#0ea5e9', '#8b5cf6', '#ef4444', '#ca8a04', '#14b8a6'];

const $ = (selector) => document.querySelector(selector);
const dom = {
  stats: $('#stats-line'),
  viewList: $('#view-list'),
  categoryList: $('#category-list'),
  search: $('#search'),
  searchIcon: $('.search-icon'),
  sort: $('#sort'),
  groupButtons: [...document.querySelectorAll('[data-group]')],
  exportButton: $('#export'),
  addCategory: $('#add-category'),
  resetCategories: $('#reset-categories'),
  content: $('#content'),
  menu: $('#category-menu'),
  dialog: $('#category-dialog'),
  form: $('#category-form'),
  dialogTitle: $('#dialog-title'),
  deleteCategory: $('#delete-category'),
  toast: $('#toast'),
};

const state = {
  loaded: false,
  bookmarks: [], // favoris bruts (flattenTree)
  items: [], // favoris classés
  itemsById: new Map(),
  categories: [],
  categoriesById: new Map(),
  globalCounts: new Map(),
  overrides: {},
  prefs: { ...store.DEFAULT_PREFS },
  filter: 'all', // 'all' | 'recent' | 'duplicates' | 'cat:<id>'
  query: '',
  expanded: new Set(),
  lastGroups: [],
  menuItemId: null,
  menuAnchor: null,
  editingCategoryId: null,
};

const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });

/* ------------------------------------------------------------------ */
/* Données                                                             */
/* ------------------------------------------------------------------ */

function reclassify() {
  state.categoriesById = new Map(state.categories.map((category, order) => [category.id, { ...category, order }]));
  const items = classifyAll(state.bookmarks, state.categories, state.overrides);

  const copies = new Map();
  for (const item of items) copies.set(item.key, (copies.get(item.key) ?? 0) + 1);

  state.globalCounts = new Map();
  for (const item of items) {
    const category = categoryOf(item);
    item.dupCount = copies.get(item.key);
    item.search = normalize([item.title, item.url, item.folderPath.join(' '), category.label].join(' '));
    state.globalCounts.set(item.categoryId, (state.globalCounts.get(item.categoryId) ?? 0) + 1);
  }

  state.items = items;
  state.itemsById = new Map(items.map((item) => [item.id, item]));
}

const categoryOf = (item) =>
  state.categoriesById.get(item.categoryId) ?? state.categoriesById.get(FALLBACK_CATEGORY_ID);

/** Catégories triées par nombre de favoris, « Autres » toujours en dernier. */
function orderedCategories() {
  return [...state.categoriesById.values()].sort(
    (a, b) =>
      (a.id === FALLBACK_CATEGORY_ID) - (b.id === FALLBACK_CATEGORY_ID) ||
      (state.globalCounts.get(b.id) ?? 0) - (state.globalCounts.get(a.id) ?? 0) ||
      a.order - b.order,
  );
}

const queryTokens = () => normalize(state.query).split(/\s+/).filter(Boolean);
const groupMode = () => (state.filter === 'duplicates' ? 'url' : state.prefs.groupBy);
const currentSort = () => (state.filter === 'recent' ? 'recent' : state.prefs.sort);

function filterPredicate(since) {
  if (state.filter === 'recent') return (item) => item.dateAdded >= since;
  if (state.filter === 'duplicates') return (item) => item.dupCount > 1;
  if (state.filter.startsWith('cat:')) {
    const id = state.filter.slice(4);
    return (item) => item.categoryId === id;
  }
  return () => true;
}

function computeView() {
  const tokens = queryTokens();
  const since = Date.now() - RECENT_DAYS * DAY_MS;
  const searched = tokens.length
    ? state.items.filter((item) => tokens.every((token) => item.search.includes(token)))
    : state.items;

  // Les compteurs de la barre latérale suivent la recherche en cours.
  const counts = { all: searched.length, recent: 0, duplicates: 0, byCategory: new Map() };
  for (const item of searched) {
    if (item.dateAdded >= since) counts.recent += 1;
    if (item.dupCount > 1) counts.duplicates += 1;
    counts.byCategory.set(item.categoryId, (counts.byCategory.get(item.categoryId) ?? 0) + 1);
  }

  return { tokens, counts, visible: searched.filter(filterPredicate(since)) };
}

function itemComparator() {
  const byTitle = (a, b) => collator.compare(a.title || a.url, b.title || b.url);
  switch (currentSort()) {
    case 'recent':
      return (a, b) => b.dateAdded - a.dateAdded || byTitle(a, b);
    case 'oldest':
      return (a, b) => a.dateAdded - b.dateAdded || byTitle(a, b);
    case 'domain':
      return (a, b) => collator.compare(a.host || a.url, b.host || b.url) || byTitle(a, b);
    default:
      return byTitle;
  }
}

function describeGroup(mode, item) {
  if (mode === 'category') {
    const category = categoryOf(item);
    return { title: category.label, emoji: category.emoji, color: category.color, order: category.order, categoryId: category.id };
  }
  if (mode === 'folder') {
    return {
      title: item.folderPath.at(-1) ?? 'Sans dossier',
      subtitle: item.folderPath.length > 1 ? item.folderPath.join(' › ') : '',
      emoji: '📂',
      color: 'var(--folder)',
      order: item.folderOrder,
    };
  }
  return { title: item.key, emoji: '🔁', color: '#f59e0b', order: 0 };
}

function buildGroups(items) {
  const mode = groupMode();
  const groups = new Map();
  for (const item of items) {
    const key = mode === 'category' ? item.categoryId : mode === 'folder' ? item.folderKey : item.key;
    let group = groups.get(key);
    if (!group) {
      group = { key, mode, items: [], ...describeGroup(mode, item) };
      groups.set(key, group);
    }
    group.items.push(item);
  }

  const list = [...groups.values()];
  const compare = itemComparator();
  for (const group of list) group.items.sort(compare);

  if (mode === 'category') {
    list.sort(
      (a, b) =>
        (a.key === FALLBACK_CATEGORY_ID) - (b.key === FALLBACK_CATEGORY_ID) ||
        b.items.length - a.items.length ||
        a.order - b.order,
    );
  } else if (mode === 'folder') {
    list.sort((a, b) => a.order - b.order); // même ordre que dans Chrome
  } else {
    list.sort((a, b) => b.items.length - a.items.length || collator.compare(a.title, b.title));
  }
  return list;
}

/* ------------------------------------------------------------------ */
/* Rendu                                                               */
/* ------------------------------------------------------------------ */

function render() {
  if (!state.loaded) return;
  closeMenu(false);
  const view = computeView();
  renderStats();
  renderSidebar(view);
  renderContent(view);
  syncControls();
}

function renderStats() {
  const total = state.items.length;
  const sorted = state.items.filter((item) => item.categoryId !== FALLBACK_CATEGORY_ID).length;
  const percent = total ? Math.round((sorted / total) * 100) : 0;
  dom.stats.textContent = total ? `${plural(total, 'favori')} · ${percent} % classés` : 'Aucun favori';
}

function navItem({ filter, emoji, label, count, color, categoryId }) {
  return el(
    'li',
    { dataset: categoryId ? { categoryId } : {}, style: color ? { '--c': color } : null },
    el(
      'button',
      {
        type: 'button',
        class: `nav-item${count ? '' : ' is-empty'}`,
        'aria-current': state.filter === filter ? 'page' : null,
        dataset: { filter },
      },
      el('span', { class: 'nav-emoji', 'aria-hidden': 'true' }, emoji),
      el('span', { class: 'nav-label' }, label),
      el('span', { class: 'nav-count' }, formatNumber(count)),
    ),
  );
}

function renderSidebar(view) {
  dom.viewList.replaceChildren(
    navItem({ filter: 'all', emoji: '🗂️', label: 'Tous les favoris', count: view.counts.all }),
    navItem({ filter: 'recent', emoji: '🕒', label: 'Ajoutés récemment', count: view.counts.recent }),
    navItem({ filter: 'duplicates', emoji: '🔁', label: 'Doublons', count: view.counts.duplicates }),
  );
  dom.categoryList.replaceChildren(
    ...orderedCategories().map((category) =>
      navItem({
        filter: `cat:${category.id}`,
        emoji: category.emoji,
        label: category.label,
        color: category.color,
        count: view.counts.byCategory.get(category.id) ?? 0,
        categoryId: category.id,
      }),
    ),
  );
}

function renderTip() {
  return el(
    'div',
    { class: 'tip' },
    el('span', { 'aria-hidden': 'true' }, '💡'),
    el(
      'p',
      {},
      'Cliquez sur l’étiquette d’un favori, ou glissez-le sur une catégorie, pour le reclasser. Raccourcis : ',
      el('kbd', {}, '/'),
      ' pour chercher, ',
      el('kbd', {}, 'Alt'),
      ' + ',
      el('kbd', {}, 'Maj'),
      ' + ',
      el('kbd', {}, 'B'),
      ' pour ouvrir cette page.',
    ),
    el(
      'button',
      { type: 'button', class: 'icon-btn ghost', title: 'Masquer', 'aria-label': 'Masquer l’astuce', dataset: { action: 'dismiss-tip' } },
      icon('x'),
    ),
  );
}

function renderHeading(view) {
  const count = view.visible.length;
  let title = 'Tous les favoris';
  let hint = '';
  let categoryId = null;

  if (state.filter === 'recent') title = `Ajoutés ces ${RECENT_DAYS} derniers jours`;
  else if (state.filter === 'duplicates') {
    title = 'Doublons';
    hint = 'même adresse enregistrée plusieurs fois (« www », ancres et paramètres de suivi ignorés)';
  } else if (state.filter.startsWith('cat:')) {
    const category = state.categoriesById.get(state.filter.slice(4));
    if (category) {
      title = `${category.emoji} ${category.label}`;
      categoryId = category.id;
    }
  }

  const summary = state.query.trim()
    ? `${plural(count, 'résultat')} pour « ${state.query.trim()} »`
    : plural(count, 'favori');

  return el(
    'div',
    { class: 'view-head' },
    el('div', {}, el('h2', {}, title), el('p', { class: 'muted' }, summary, hint && ` — ${hint}`)),
    categoryId &&
      el('button', { type: 'button', class: 'btn', dataset: { action: 'edit-category', categoryId } }, icon('edit'), 'Modifier les règles'),
  );
}

function renderEmpty(view) {
  let title = 'Aucun favori';
  let text = 'Ajoutez des favoris dans Chrome (Ctrl + D) : ils apparaîtront ici automatiquement.';
  if (state.items.length) {
    if (view.tokens.length) {
      title = 'Aucun résultat';
      text = 'Essayez un autre mot, ou effacez la recherche avec Échap.';
    } else if (state.filter === 'duplicates') {
      title = 'Aucun doublon 🎉';
      text = 'Chaque adresse n’est enregistrée qu’une seule fois.';
    } else if (state.filter === 'recent') {
      title = 'Rien de nouveau';
      text = `Aucun favori ajouté ces ${RECENT_DAYS} derniers jours.`;
    } else if (state.filter.startsWith('cat:')) {
      title = 'Catégorie vide';
      text = 'Glissez des favoris sur cette catégorie dans la barre latérale, ou ajoutez-lui des sites et des mots-clés.';
    }
  }
  return el('div', { class: 'empty' }, el('p', { class: 'empty-title' }, title), el('p', { class: 'muted' }, text));
}

function renderItem(item, tokens, mode) {
  const category = categoryOf(item);
  const label = item.title.trim() || item.host || item.url;
  const isBookmarklet = item.scheme === 'javascript';
  const isWeb = WEB_SCHEMES.has(item.scheme);

  const title = isBookmarklet
    ? el('span', { class: 'bm-title' }, highlight(label, tokens))
    : el(
        'a',
        {
          class: 'bm-title',
          href: item.url,
          title: item.url,
          target: isWeb ? '_blank' : null,
          rel: isWeb ? 'noopener noreferrer' : null,
          // chrome://, file://… ne s'ouvrent pas par un simple lien : on passe par chrome.tabs.
          dataset: isWeb ? {} : { action: 'open-special', id: item.id },
        },
        highlight(label, tokens),
      );

  const showFolder = mode !== 'folder' && item.folderPath.length > 0;
  const folderText = mode === 'url' ? item.folderPath.join(' › ') : item.folderPath.at(-1);

  return el(
    'li',
    { class: `bm${item.manual ? ' is-manual' : ''}`, draggable: 'true', dataset: { id: item.id } },
    el('img', { class: 'fav', src: faviconUrl(item.url), alt: '', width: 16, height: 16, loading: 'lazy', decoding: 'async', draggable: 'false' }),
    el(
      'div',
      { class: 'bm-main' },
      title,
      el(
        'div',
        { class: 'bm-meta' },
        el('span', { class: 'bm-host' }, highlight(item.host || (isBookmarklet ? 'bookmarklet' : item.url), tokens)),
        showFolder && el('span', { class: 'bm-folder', title: item.folderPath.join(' › ') }, icon('folder', 12), highlight(folderText, tokens)),
        item.dupCount > 1 &&
          mode !== 'url' &&
          el(
            'button',
            { type: 'button', class: 'tag tag-dup', title: 'Voir les doublons', dataset: { action: 'show-duplicates', id: item.id } },
            `${item.dupCount}× en favori`,
          ),
      ),
    ),
    el(
      'button',
      {
        type: 'button',
        class: 'chip',
        style: { '--c': category.color },
        title: `${describeClassification(item, category)}\nCliquez pour changer de catégorie.`,
        'aria-haspopup': 'menu',
        'aria-expanded': 'false',
        'aria-label': `Catégorie : ${category.label}. Changer de catégorie`,
        dataset: { action: 'open-menu', id: item.id },
      },
      el('span', { 'aria-hidden': 'true' }, category.emoji),
      el('span', { class: 'chip-label' }, category.label),
      item.manual && icon('pin', 12),
    ),
    el('time', { class: 'bm-date', datetime: item.dateAdded ? new Date(item.dateAdded).toISOString() : null }, formatDate(item.dateAdded)),
    el(
      'div',
      { class: 'bm-actions' },
      el(
        'button',
        { type: 'button', class: 'icon-btn ghost', title: 'Copier le lien', 'aria-label': 'Copier le lien', dataset: { action: 'copy', id: item.id } },
        icon('copy'),
      ),
      el(
        'button',
        {
          type: 'button',
          class: 'icon-btn ghost',
          title: 'Ouvrir son dossier dans le gestionnaire de favoris',
          'aria-label': 'Ouvrir son dossier dans le gestionnaire de favoris',
          dataset: { action: 'reveal', id: item.id },
        },
        icon('folder'),
      ),
    ),
  );
}

function renderGroup(group, tokens) {
  const section = `${group.mode}:${group.key}`;
  const collapsed = state.prefs.collapsed.includes(section);
  const shown = state.expanded.has(section) ? group.items : group.items.slice(0, PAGE_SIZE);
  const remaining = group.items.length - shown.length;

  return el(
    'section',
    {
      class: `group${collapsed ? ' is-collapsed' : ''}`,
      style: { '--c': group.color },
      dataset: group.categoryId ? { section, categoryId: group.categoryId } : { section },
    },
    el(
      'header',
      { class: 'group-header' },
      el(
        'button',
        { type: 'button', class: 'group-toggle', 'aria-expanded': String(!collapsed), dataset: { action: 'toggle-section', section } },
        icon('chevron', 14),
        el('span', { class: 'group-emoji', 'aria-hidden': 'true' }, group.emoji),
        el('span', { class: 'group-titles' }, el('h3', {}, group.title), group.subtitle && el('span', { class: 'group-sub' }, group.subtitle)),
        el('span', { class: 'count' }, formatNumber(group.items.length)),
      ),
      group.categoryId &&
        el(
          'button',
          {
            type: 'button',
            class: 'icon-btn ghost',
            title: 'Modifier la catégorie',
            'aria-label': `Modifier la catégorie ${group.title}`,
            dataset: { action: 'edit-category', categoryId: group.categoryId },
          },
          icon('edit'),
        ),
    ),
    !collapsed && el('ul', { class: 'bm-list' }, shown.map((item) => renderItem(item, tokens, group.mode))),
    !collapsed &&
      remaining > 0 &&
      el(
        'button',
        { type: 'button', class: 'more', dataset: { action: 'expand-section', section } },
        remaining > 1 ? `Afficher les ${formatNumber(remaining)} autres` : 'Afficher le dernier',
      ),
  );
}

function renderContent(view) {
  const groups = buildGroups(view.visible);
  state.lastGroups = groups;
  dom.content.dataset.mode = groupMode();

  const fragment = document.createDocumentFragment();
  if (!state.prefs.tipDismissed && state.items.length) fragment.append(renderTip());
  fragment.append(renderHeading(view));
  if (!groups.length) fragment.append(renderEmpty(view));
  for (const group of groups) fragment.append(renderGroup(group, view.tokens));
  dom.content.replaceChildren(fragment);
}

function renderFatal(error) {
  dom.stats.textContent = 'Erreur';
  dom.content.replaceChildren(
    el(
      'div',
      { class: 'empty' },
      el('p', { class: 'empty-title' }, 'Impossible de lire vos favoris'),
      el('p', { class: 'muted' }, String(error?.message ?? error)),
    ),
  );
}

function syncControls() {
  const byUrl = state.filter === 'duplicates';
  for (const button of dom.groupButtons) {
    button.setAttribute('aria-pressed', String(!byUrl && button.dataset.group === state.prefs.groupBy));
    button.disabled = byUrl;
  }
  dom.sort.value = currentSort();
  dom.sort.disabled = state.filter === 'recent';
  if (document.activeElement !== dom.search && dom.search.value !== state.query) dom.search.value = state.query;
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

const persistPrefs = () => store.savePrefs(state.prefs).catch(console.error);
const shorten = (text, max = 48) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

function setFilter(filter, { toggle = true } = {}) {
  state.filter = toggle && state.filter === filter && filter !== 'all' ? 'all' : filter;
  state.expanded.clear();
  render();
  window.scrollTo({ top: 0 });
}

function toggleSection(section) {
  const collapsed = new Set(state.prefs.collapsed);
  if (collapsed.has(section)) collapsed.delete(section);
  else collapsed.add(section);
  state.prefs.collapsed = [...collapsed];
  persistPrefs();
  render();
}

async function applyOverride(key, categoryId) {
  if (categoryId) state.overrides[key] = categoryId;
  else delete state.overrides[key];
  reclassify();
  render();
  await store.saveOverrides(state.overrides);
}

/** Classe un favori à la main (ou le rend au classement automatique), avec annulation. */
async function moveItem(item, categoryId) {
  const previous = state.overrides[item.key] ?? null;
  const next = categoryId === AUTO ? null : categoryId;
  if (previous === next) return;

  await applyOverride(item.key, next);
  const category = categoryOf(state.itemsById.get(item.id) ?? item);
  const name = shorten(item.title.trim() || item.host || item.url);
  toast(
    next
      ? `« ${name} » → ${category.emoji} ${category.label}`
      : `« ${name} » reclassé automatiquement dans ${category.emoji} ${category.label}`,
    { label: 'Annuler', run: () => applyOverride(item.key, previous) },
  );
}

async function copyLink(item) {
  try {
    await navigator.clipboard.writeText(item.url);
    toast('Lien copié');
  } catch {
    toast('Impossible de copier le lien');
  }
}

function revealInManager(item) {
  chrome.tabs.create({ url: `chrome://bookmarks/?id=${encodeURIComponent(item.parentId)}` });
}

function showDuplicatesOf(item) {
  setFilter('duplicates', { toggle: false });
  const section = dom.content.querySelector(`[data-section="${CSS.escape(`url:${item.key}`)}"]`);
  if (!section) return;
  section.scrollIntoView({ block: 'center', behavior: 'smooth' });
  section.classList.add('is-flash');
}

function exportCsv() {
  const rows = [['Catégorie', 'Titre', 'Adresse', 'Dossier', 'Ajouté le', 'Classement']];
  for (const group of state.lastGroups) {
    for (const item of group.items) {
      rows.push([
        categoryOf(item).label,
        item.title,
        item.url,
        item.folderPath.join(' / '),
        item.dateAdded ? new Date(item.dateAdded).toISOString().slice(0, 10) : '',
        item.manual ? 'manuel' : 'automatique',
      ]);
    }
  }
  if (rows.length === 1) {
    toast('Rien à exporter dans cette vue');
    return;
  }

  // BOM UTF-8 pour qu'Excel affiche correctement les accents.
  const blob = new Blob(['﻿', toCsv(rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = el('a', { href: url, download: `favoris-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast(plural(rows.length - 1, 'favori exporté', 'favoris exportés'));
}

/* ------------------------------------------------------------------ */
/* Menu « Classer dans… »                                              */
/* ------------------------------------------------------------------ */

function positionMenu(anchor) {
  const rect = anchor.getBoundingClientRect();
  const { menu } = dom;
  menu.style.left = '0px';
  menu.style.top = '0px';
  const width = menu.offsetWidth;
  const height = menu.offsetHeight;
  const left = Math.min(Math.max(8, rect.right - width), window.innerWidth - width - 8);
  const below = rect.bottom + 6;
  const top = below + height <= window.innerHeight - 8 ? below : Math.max(8, rect.top - height - 6);
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

function openMenu(anchor, item) {
  if (!item) return;
  if (state.menuItemId === item.id && !dom.menu.hidden) {
    closeMenu();
    return;
  }
  closeMenu(false);

  const entries = orderedCategories().map((category) =>
    el(
      'button',
      {
        type: 'button',
        class: 'menu-item',
        role: 'menuitemradio',
        'aria-checked': String(category.id === item.categoryId),
        style: { '--c': category.color },
        dataset: { category: category.id },
      },
      el('span', { class: 'menu-emoji', 'aria-hidden': 'true' }, category.emoji),
      el('span', { class: 'menu-label' }, category.label),
      category.id === item.categoryId && icon('check', 14),
    ),
  );

  setChildren(
    dom.menu,
    el('p', { class: 'menu-title' }, 'Classer dans…'),
    el('div', { class: 'menu-scroll' }, entries),
    item.manual && el('div', { class: 'menu-sep', role: 'separator' }),
    item.manual &&
      el(
        'button',
        { type: 'button', class: 'menu-item', role: 'menuitem', dataset: { category: AUTO } },
        el('span', { class: 'menu-emoji' }, icon('undo', 14)),
        el('span', { class: 'menu-label' }, 'Revenir au classement automatique'),
      ),
  );

  state.menuItemId = item.id;
  state.menuAnchor = anchor;
  anchor.setAttribute('aria-expanded', 'true');
  dom.menu.hidden = false;
  positionMenu(anchor);
  const current = dom.menu.querySelector('[aria-checked="true"]') ?? dom.menu.querySelector('.menu-item');
  current?.focus({ preventScroll: true });
  current?.scrollIntoView({ block: 'nearest' });
}

function closeMenu(restoreFocus = true) {
  if (dom.menu.hidden) return;
  dom.menu.hidden = true;
  const anchor = state.menuAnchor;
  anchor?.setAttribute('aria-expanded', 'false');
  state.menuItemId = null;
  state.menuAnchor = null;
  if (restoreFocus && anchor?.isConnected) anchor.focus();
}

/* ------------------------------------------------------------------ */
/* Éditeur de catégories                                               */
/* ------------------------------------------------------------------ */

const field = (name) => dom.form.elements.namedItem(name);

function openCategoryDialog(categoryId = null) {
  closeMenu(false);
  const category = categoryId ? state.categories.find((c) => c.id === categoryId) : null;
  if (categoryId && !category) return;

  state.editingCategoryId = category?.id ?? null;
  dom.dialogTitle.textContent = category ? `Modifier « ${category.label} »` : 'Nouvelle catégorie';
  field('emoji').value = category?.emoji ?? '🔖';
  field('label').value = category?.label ?? '';
  field('color').value = /^#[0-9a-f]{6}$/i.test(category?.color ?? '')
    ? category.color
    : PALETTE[state.categories.length % PALETTE.length];
  field('domains').value = (category?.domains ?? []).join('\n');
  field('keywords').value = (category?.keywords ?? []).join(', ');
  dom.deleteCategory.hidden = !category || category.id === FALLBACK_CATEGORY_ID;

  dom.dialog.showModal();
  (category ? field('domains') : field('label')).focus();
}

function readCategoryForm() {
  const list = (text, separator) => [...new Set(text.split(separator).map((value) => value.trim()).filter(Boolean))];
  return {
    emoji: field('emoji').value.trim() || '🔖',
    label: field('label').value.trim(),
    color: field('color').value,
    domains: list(field('domains').value, /[\n,;]+/).map(cleanDomainPattern).filter(Boolean),
    keywords: list(field('keywords').value, /[\n,;]+/),
  };
}

function uniqueCategoryId(label) {
  return `perso-${slugify(label)}-${Date.now().toString(36)}`;
}

async function commitCategories(message) {
  reclassify();
  render();
  await store.saveCategories(state.categories);
  if (message) toast(message);
}

async function saveCategoryFromForm() {
  const data = readCategoryForm();
  if (!data.label) return;

  if (state.editingCategoryId) {
    const category = state.categories.find((c) => c.id === state.editingCategoryId);
    if (!category) return;
    Object.assign(category, data);
    await commitCategories(`Catégorie « ${data.label} » mise à jour`);
  } else {
    // En tête de liste : à score égal, vos catégories l'emportent sur celles par défaut.
    state.categories.unshift({ id: uniqueCategoryId(data.label), ...data });
    await commitCategories(`Catégorie « ${data.label} » créée`);
  }
}

async function deleteEditedCategory() {
  const id = state.editingCategoryId;
  const category = state.categories.find((c) => c.id === id);
  if (!category || id === FALLBACK_CATEGORY_ID) return;
  if (!window.confirm(`Supprimer la catégorie « ${category.label} » ?\n\nSes favoris seront reclassés automatiquement.`)) return;

  dom.dialog.close();
  state.categories = state.categories.filter((c) => c.id !== id);
  for (const [key, value] of Object.entries(state.overrides)) {
    if (value === id) delete state.overrides[key];
  }
  if (state.filter === `cat:${id}`) state.filter = 'all';
  await Promise.all([store.saveOverrides(state.overrides), commitCategories(`Catégorie « ${category.label} » supprimée`)]);
}

async function resetAllCategories() {
  const confirmed = window.confirm(
    'Revenir aux catégories proposées par défaut ?\n\n' +
      'Vos catégories personnalisées et vos règles modifiées seront perdues. ' +
      'Les favoris classés à la main dans une catégorie par défaut le restent.',
  );
  if (!confirmed) return;
  state.categories = store.defaultCategories();
  if (state.filter.startsWith('cat:') && !state.categories.some((c) => `cat:${c.id}` === state.filter)) state.filter = 'all';
  reclassify();
  render();
  await store.resetCategories();
  toast('Catégories réinitialisées');
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

let toastTimer;

function hideToast() {
  dom.toast.classList.remove('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.toast.hidden = true;
  }, 200);
}

function toast(message, action) {
  clearTimeout(toastTimer);
  setChildren(
    dom.toast,
    el('span', {}, message),
    action &&
      el(
        'button',
        {
          type: 'button',
          class: 'toast-action',
          onclick: () => {
            hideToast();
            action.run();
          },
        },
        action.label,
      ),
  );
  dom.toast.hidden = false;
  requestAnimationFrame(() => dom.toast.classList.add('is-visible'));
  toastTimer = setTimeout(hideToast, action ? 6000 : 3000);
}

/* ------------------------------------------------------------------ */
/* Événements                                                          */
/* ------------------------------------------------------------------ */

const isTyping = (target) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

function dropTargetFrom(event) {
  if (!event.dataTransfer?.types.includes(DRAG_TYPE)) return null;
  return event.target.closest?.('[data-category-id]') ?? null;
}

function clearDropTargets() {
  for (const node of document.querySelectorAll('.is-drop-target')) node.classList.remove('is-drop-target');
}

function endDrag() {
  document.body.classList.remove('is-dragging');
  for (const node of document.querySelectorAll('.is-dragged')) node.classList.remove('is-dragged');
  clearDropTargets();
}

function bindEvents() {
  // Recherche
  const applySearch = debounce(() => {
    state.query = dom.search.value;
    render();
  }, 120);
  dom.search.addEventListener('input', applySearch);
  dom.search.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && dom.search.value) {
      event.preventDefault();
      dom.search.value = '';
      state.query = '';
      render();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !isTyping(event.target) && !dom.dialog.open) {
      event.preventDefault();
      dom.search.focus();
      dom.search.select();
    }
  });

  // Barre d'outils
  for (const button of dom.groupButtons) {
    button.addEventListener('click', () => {
      if (state.prefs.groupBy === button.dataset.group) return;
      state.prefs.groupBy = button.dataset.group;
      state.expanded.clear();
      persistPrefs();
      render();
    });
  }
  dom.sort.addEventListener('change', () => {
    state.prefs.sort = dom.sort.value;
    persistPrefs();
    render();
  });
  dom.exportButton.addEventListener('click', exportCsv);

  // Barre latérale
  const onNavClick = (event) => {
    const button = event.target.closest('[data-filter]');
    if (button) setFilter(button.dataset.filter);
  };
  dom.viewList.addEventListener('click', onNavClick);
  dom.categoryList.addEventListener('click', onNavClick);
  dom.addCategory.addEventListener('click', () => openCategoryDialog());
  dom.resetCategories.addEventListener('click', resetAllCategories);

  // Contenu (délégation : un seul écouteur pour tous les favoris)
  dom.content.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const item = target.dataset.id ? state.itemsById.get(target.dataset.id) : null;

    switch (target.dataset.action) {
      case 'toggle-section':
        toggleSection(target.dataset.section);
        break;
      case 'expand-section':
        state.expanded.add(target.dataset.section);
        render();
        break;
      case 'edit-category':
        openCategoryDialog(target.dataset.categoryId);
        break;
      case 'open-menu':
        openMenu(target, item);
        break;
      case 'copy':
        if (item) copyLink(item);
        break;
      case 'reveal':
        if (item) revealInManager(item);
        break;
      case 'open-special':
        event.preventDefault();
        if (item) chrome.tabs.create({ url: item.url });
        break;
      case 'show-duplicates':
        if (item) showDuplicatesOf(item);
        break;
      case 'dismiss-tip':
        state.prefs.tipDismissed = true;
        persistPrefs();
        render();
        break;
      default:
    }
  });

  // Menu de catégorie
  dom.menu.addEventListener('click', (event) => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    const item = state.itemsById.get(state.menuItemId);
    closeMenu();
    if (item) moveItem(item, button.dataset.category);
  });
  dom.menu.addEventListener('keydown', (event) => {
    const entries = [...dom.menu.querySelectorAll('.menu-item')];
    const index = entries.indexOf(document.activeElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      entries[(index + step + entries.length) % entries.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      (event.key === 'Home' ? entries[0] : entries.at(-1))?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
    } else if (event.key === 'Tab') {
      closeMenu(false);
    }
  });
  document.addEventListener('pointerdown', (event) => {
    if (dom.menu.hidden) return;
    if (dom.menu.contains(event.target) || state.menuAnchor?.contains(event.target)) return;
    closeMenu(false);
  });
  window.addEventListener('resize', () => closeMenu(false));
  document.addEventListener(
    'scroll',
    (event) => {
      if (!dom.menu.contains(event.target)) closeMenu(false);
    },
    { capture: true, passive: true },
  );

  // Glisser-déposer : un favori sur une catégorie (barre latérale ou section)
  dom.content.addEventListener('dragstart', (event) => {
    const row = event.target.closest?.('.bm');
    if (!row) return;
    const item = state.itemsById.get(row.dataset.id);
    event.dataTransfer.setData(DRAG_TYPE, row.dataset.id);
    if (item && !event.dataTransfer.types.includes('text/uri-list')) {
      event.dataTransfer.setData('text/uri-list', item.url); // déposable aussi dans la barre d'onglets
      event.dataTransfer.setData('text/plain', item.url);
    }
    event.dataTransfer.effectAllowed = 'copyMove';
    document.body.classList.add('is-dragging');
    row.classList.add('is-dragged');
  });
  dom.content.addEventListener('dragend', endDrag);
  for (const zone of [dom.categoryList, dom.content]) {
    zone.addEventListener('dragover', (event) => {
      const target = dropTargetFrom(event);
      if (!target) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      if (!target.classList.contains('is-drop-target')) {
        clearDropTargets();
        target.classList.add('is-drop-target');
      }
    });
    zone.addEventListener('dragleave', (event) => {
      const target = event.target.closest?.('[data-category-id]');
      if (target && !target.contains(event.relatedTarget)) target.classList.remove('is-drop-target');
    });
    zone.addEventListener('drop', (event) => {
      const target = dropTargetFrom(event);
      if (!target) return;
      event.preventDefault();
      endDrag(); // la ligne glissée va être redessinée : son « dragend » n'atteindra pas la page
      const item = state.itemsById.get(event.dataTransfer.getData(DRAG_TYPE));
      if (item && item.categoryId !== target.dataset.categoryId) moveItem(item, target.dataset.categoryId);
    });
  }

  // Éditeur de catégorie
  dom.form.addEventListener('submit', (event) => {
    if (event.submitter?.value === 'save') saveCategoryFromForm().catch(console.error);
  });
  dom.deleteCategory.addEventListener('click', () => deleteEditedCategory().catch(console.error));
}

/* ------------------------------------------------------------------ */
/* Démarrage                                                           */
/* ------------------------------------------------------------------ */

async function init() {
  dom.addCategory.append(icon('plus'));
  dom.searchIcon.append(icon('search'));
  dom.exportButton.prepend(icon('download'));
  bindEvents();

  if (!globalThis.chrome?.bookmarks) {
    renderFatal(new Error('Ouvrez cette page depuis l’icône de l’extension « Favoris Classés ».'));
    return;
  }

  try {
    const [saved, bookmarks] = await Promise.all([store.loadState(), loadBookmarks()]);
    Object.assign(state, saved, { bookmarks, loaded: true });
    reclassify();
    render();
  } catch (error) {
    console.error('[Favoris]', error);
    renderFatal(error);
    return;
  }

  // Favoris ajoutés / modifiés / supprimés pendant que la page est ouverte.
  watchBookmarks(async () => {
    try {
      state.bookmarks = await loadBookmarks();
      reclassify();
      render();
    } catch (error) {
      console.error('[Favoris]', error);
    }
  });

  // Modifications faites dans un autre onglet du tableau de bord.
  store.watchState((patch) => {
    let changed = false;
    for (const [key, value] of Object.entries(patch)) {
      if (JSON.stringify(value) !== JSON.stringify(state[key])) {
        state[key] = value;
        changed = true;
      }
    }
    if (changed) {
      reclassify();
      render();
    }
  });
}

init();
