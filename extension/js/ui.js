/**
 * Petits utilitaires d'interface. Les données des favoris ne passent
 * jamais par innerHTML : tout est construit avec textContent / append.
 */
import { normalize } from './classifier.js';

/** Remplace les enfants d'un nœud en ignorant false / null / undefined. */
export function setChildren(node, ...children) {
  node.replaceChildren(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
}

/** Crée un élément : el('a', { href, class: 'x', onclick }, 'texte', enfant…) */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key === 'style') for (const [prop, val] of Object.entries(value)) node.style.setProperty(prop, val);
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : String(child));
  }
  return node;
}

// Icônes au trait (balisage statique, sans donnée utilisateur).
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  edit: '<path d="M4 20h4L19 9a2.83 2.83 0 0 0-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  folder: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.5h7.5A2.5 2.5 0 0 1 21 10v6.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5z"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  pin: '<path d="M12 16v5"/><path d="M8.5 3h7l-1 6 3.5 4h-12L9.5 9z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  download: '<path d="M12 4v11"/><path d="m7 10.5 5 5 5-5"/><path d="M5 20h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
};

export function icon(name, size = 16) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', `icon icon-${name}`);
  svg.innerHTML = ICONS[name] ?? '';
  return svg;
}

/**
 * Surligne les termes recherchés (sans tenir compte des accents)
 * et renvoie un DocumentFragment sûr.
 */
export function highlight(text, tokens) {
  const fragment = document.createDocumentFragment();
  const source = String(text ?? '');
  if (!source || !tokens?.length) {
    fragment.append(source);
    return fragment;
  }

  // Texte normalisé + table de correspondance vers les positions d'origine.
  let normalized = '';
  const origin = [];
  for (let i = 0; i < source.length; i += 1) {
    const piece = normalize(source[i]);
    for (let j = 0; j < piece.length; j += 1) {
      normalized += piece[j];
      origin.push(i);
    }
  }

  const ranges = [];
  for (const token of tokens) {
    if (!token) continue;
    let from = 0;
    let index;
    while ((index = normalized.indexOf(token, from)) !== -1) {
      ranges.push([origin[index], origin[index + token.length - 1] + 1]);
      from = index + token.length;
    }
  }
  if (!ranges.length) {
    fragment.append(source);
    return fragment;
  }

  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const range of ranges) {
    const last = merged.at(-1);
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }

  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) fragment.append(source.slice(cursor, start));
    fragment.append(el('mark', {}, source.slice(start, end)));
    cursor = end;
  }
  if (cursor < source.length) fragment.append(source.slice(cursor));
  return fragment;
}

/** Icône de site servie par Chrome lui-même (permission « favicon »), sans requête réseau. */
export function faviconUrl(pageUrl, size = 32) {
  const url = new URL(chrome.runtime.getURL('/_favicon/'));
  url.searchParams.set('pageUrl', pageUrl);
  url.searchParams.set('size', String(size));
  return url.href;
}

const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const numberFormat = new Intl.NumberFormat('fr-FR');

export const formatDate = (timestamp) => (timestamp ? dateFormat.format(timestamp) : '');
export const formatNumber = (value) => numberFormat.format(value);
export const plural = (count, singular, pluralForm = `${singular}s`) =>
  `${formatNumber(count)} ${count > 1 ? pluralForm : singular}`;

/** Explique en clair pourquoi un favori est dans sa catégorie (infobulle). */
export function describeClassification(item, category) {
  if (item.manual) return `${category.label} — classé manuellement`;
  const parts = [];
  for (const reason of item.reasons ?? []) {
    if (reason.type === 'domain') parts.push(`site « ${reason.value.includes('.') ? reason.value : `.${reason.value}`} »`);
    if (reason.type === 'keywords') {
      const label = reason.value.length > 1 ? 'mots-clés' : 'mot-clé';
      parts.push(`${label} « ${reason.value.slice(0, 3).join(', ')} »`);
    }
    if (reason.type === 'folder') parts.push(`dossier « ${reason.value} »`);
  }
  return parts.length
    ? `${category.label} — détecté par ${parts.join(' + ')}`
    : `${category.label} — aucune règle ne correspond`;
}

/** CSV compatible Excel FR (séparateur « ; »), protégé contre l'injection de formules. */
export function toCsv(rows, separator = ';') {
  const cell = (value) => {
    let text = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /["\n\r]/.test(text) || text.includes(separator) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return rows.map((row) => row.map(cell).join(separator)).join('\r\n');
}

export function slugify(text) {
  return normalize(text).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'categorie';
}

export function debounce(fn, wait) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}
