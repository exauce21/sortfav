/**
 * Moteur de classement — fonctions pures, sans dépendance à l'API Chrome
 * (testables avec `node --test`).
 *
 * Chaque catégorie reçoit un score pour chaque favori :
 *   site reconnu (domaine)            +10  (le motif le plus précis l'emporte)
 *   mot-clé ou nom de catégorie
 *   dans un dossier parent             +4
 *   mot-clé dans le nom de domaine     +4
 *   mot-clé dans le titre              +3
 *   mot-clé dans le chemin de l'URL    +2
 * La meilleure catégorie gagne si son score atteint 3, sinon « Autres ».
 * À score égal, la catégorie placée en premier dans la liste gagne.
 *
 * Les règles sont indexées (domaines par suffixe, mots-clés par mot) :
 * le coût par favori ne dépend presque pas du nombre de règles.
 */
import { FALLBACK_CATEGORY_ID } from './categories.js';

export const SCORES = Object.freeze({ domain: 10, folder: 4, host: 4, title: 3, path: 2, threshold: 3 });

const STOP_WORDS = new Set(['and', 'les', 'des', 'the', 'pour', 'avec']);

/** Minuscules, sans accents : « Développement » → « developpement ». */
export function normalize(value = '') {
  return String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Découpe un texte normalisé en mots (lettres et chiffres). */
export function tokenize(normalized) {
  return normalized.split(/[^a-z0-9]+/).filter(Boolean);
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function pushTo(map, key, value) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

/** Nettoie un motif saisi par l'utilisateur : « https://www.GitHub.com/ » → « github.com ». */
export function cleanDomainPattern(raw) {
  return normalize(raw)
    .trim()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .replace(/^www\./, '')
    .replace(/^\*?\./, '')
    .replace(/\/+$/, '');
}

function compileDomain(raw, index) {
  const pattern = cleanDomainPattern(raw);
  if (!pattern) return null;

  const slash = pattern.indexOf('/');
  const host = slash === -1 ? pattern : pattern.slice(0, slash);
  const path = slash === -1 ? '' : pattern.slice(slash);
  const entry = {
    index,
    pattern,
    specificity: pattern.length,
    matchesPath: path
      ? (pathname) => pathname === path || pathname.startsWith(path.endsWith('/') ? path : `${path}/`)
      : () => true,
  };

  if (host.endsWith('.*')) {
    // « amazon.* » : amazon.fr, amazon.com, amazon.co.uk, smile.amazon.de…
    const re = new RegExp(`(?:^|\\.)${escapeRegExp(host.slice(0, -2))}\\.[a-z]{2,}(?:\\.[a-z]{2,})?$`);
    return { ...entry, wildcard: true, matchesHost: (h) => re.test(h) };
  }
  return { ...entry, wildcard: false, host };
}

/** Un mot seul est indexé ; une expression (« bon plan ») devient une expression régulière. */
function compileKeyword(raw) {
  const keyword = String(raw ?? '').trim();
  const words = tokenize(normalize(keyword));
  if (!words.length) return null;
  if (words.length === 1) return { keyword, word: words[0] };
  // « bon plan » trouve aussi « bon-plan » ou « bons_plans ».
  const body = words.map(escapeRegExp).join('s?[^a-z0-9]+');
  return { keyword, re: new RegExp(`(?:^|[^a-z0-9])${body}[sx]?(?![a-z0-9])`) };
}

/** Prépare les catégories une seule fois avant de classer une liste de favoris. */
export function compileCategories(categories) {
  const index = {
    ids: categories.map((category) => category.id),
    domainsByHost: new Map(), // suffixe d'hôte → règles
    wildcardDomains: [],
    keywordsByWord: new Map(), // mot → [{ index, keyword }]
    phrases: [], // expressions de plusieurs mots
    labelsByWord: new Map(), // mot du nom de catégorie → [index] (indice pour les dossiers)
  };

  categories.forEach((category, i) => {
    for (const raw of category.domains ?? []) {
      const rule = compileDomain(raw, i);
      if (!rule) continue;
      if (rule.wildcard) index.wildcardDomains.push(rule);
      else pushTo(index.domainsByHost, rule.host, rule);
    }

    for (const raw of category.keywords ?? []) {
      const rule = compileKeyword(raw);
      if (!rule) continue;
      if (rule.word) pushTo(index.keywordsByWord, rule.word, { index: i, keyword: rule.keyword });
      else index.phrases.push({ index: i, keyword: rule.keyword, re: rule.re });
    }

    // « Recettes » → Cuisine & recettes. Jamais pour la catégorie de repli.
    if (category.id !== FALLBACK_CATEGORY_ID) {
      for (const word of new Set(tokenize(normalize(category.label)))) {
        if (word.length >= 3 && !STOP_WORDS.has(word)) pushTo(index.labelsByWord, word, i);
      }
    }
  });

  return index;
}

/** Découpe une URL en morceaux utiles au classement, sans jamais lever d'erreur. */
export function parseUrl(url) {
  try {
    const parsed = new URL(url);
    const scheme = parsed.protocol.slice(0, -1);
    let pathText = `${parsed.pathname} ${parsed.search}`;
    try {
      pathText = decodeURIComponent(pathText);
    } catch {
      /* séquence % invalide : on garde la version encodée */
    }
    return {
      scheme,
      host: parsed.hostname.toLowerCase().replace(/^www\d*\./, ''),
      pathname: parsed.pathname.toLowerCase(),
      pathText: scheme === 'javascript' ? '' : pathText,
    };
  } catch {
    return { scheme: '', host: '', pathname: '', pathText: String(url ?? '') };
  }
}

/** Mots d'un texte, avec leur forme au singulier (« recettes » → « recette »). */
function wordForms(text) {
  const forms = new Set();
  for (const token of tokenize(text)) {
    forms.add(token);
    if (token.length > 2 && (token.endsWith('s') || token.endsWith('x'))) forms.add(token.slice(0, -1));
  }
  return forms;
}

/** Appelle visit(index, keyword) pour chaque mot-clé présent dans le texte. */
function forEachKeyword(compiled, text, visit) {
  for (const form of wordForms(text)) {
    for (const rule of compiled.keywordsByWord.get(form) ?? []) visit(rule.index, rule.keyword);
  }
  for (const phrase of compiled.phrases) {
    if (phrase.re.test(text)) visit(phrase.index, phrase.keyword);
  }
}

/**
 * Classe un favori.
 * @param {{title: string, url: string, folderPath?: string[]}} bookmark
 *        folderPath[0] est la racine Chrome (Barre de favoris, Autres favoris…) : ignorée.
 * @param {ReturnType<typeof compileCategories>} compiled
 * @returns {{categoryId: string, score: number, reasons: Array<{type: string, value: any}>}}
 */
export function classifyBookmark(bookmark, compiled) {
  const { host, pathname, pathText } = parseUrl(bookmark.url);
  const count = compiled.ids.length;

  // 1. Domaines : on cherche chaque suffixe de l'hôte (a.b.exemple.fr, b.exemple.fr, exemple.fr, fr).
  const domain = new Array(count).fill(null);
  const considerDomain = (rule) => {
    if (!rule.matchesPath(pathname)) return;
    const current = domain[rule.index];
    if (!current || rule.specificity > current.specificity) domain[rule.index] = rule;
  };
  if (host) {
    const labels = host.split('.');
    for (let i = 0; i < labels.length; i += 1) {
      for (const rule of compiled.domainsByHost.get(labels.slice(i).join('.')) ?? []) considerDomain(rule);
    }
    for (const rule of compiled.wildcardDomains) if (rule.matchesHost(host)) considerDomain(rule);
  }

  // 2. Mots-clés : chaque mot-clé compte une fois, avec le poids du meilleur endroit trouvé.
  const keywordWeights = new Array(count).fill(null);
  const addKeywords = (text, weight) =>
    forEachKeyword(compiled, text, (i, keyword) => {
      keywordWeights[i] ??= new Map();
      if ((keywordWeights[i].get(keyword) ?? 0) < weight) keywordWeights[i].set(keyword, weight);
    });
  addKeywords(host, SCORES.host);
  addKeywords(normalize(bookmark.title), SCORES.title);
  addKeywords(normalize(pathText), SCORES.path);

  // 3. Dossiers : le plus profond est le plus parlant.
  const folder = new Array(count).fill(null);
  const folders = (bookmark.folderPath ?? []).slice(1);
  for (let f = folders.length - 1; f >= 0; f -= 1) {
    const name = folders[f];
    const text = normalize(name);
    const mark = (i) => {
      folder[i] ??= name;
    };
    forEachKeyword(compiled, text, mark);
    for (const form of wordForms(text)) for (const i of compiled.labelsByWord.get(form) ?? []) mark(i);
  }

  let best = null;
  for (let i = 0; i < count; i += 1) {
    let score = 0;
    const reasons = [];
    if (domain[i]) {
      score += SCORES.domain + domain[i].specificity / 100; // le motif le plus long départage
      reasons.push({ type: 'domain', value: domain[i].pattern });
    }
    if (keywordWeights[i]) {
      for (const weight of keywordWeights[i].values()) score += weight;
      reasons.push({ type: 'keywords', value: [...keywordWeights[i].keys()] });
    }
    if (folder[i]) {
      score += SCORES.folder;
      reasons.push({ type: 'folder', value: folder[i] });
    }
    if (score >= SCORES.threshold && (!best || score > best.score)) {
      best = { categoryId: compiled.ids[i], score, reasons };
    }
  }

  return best ?? { categoryId: FALLBACK_CATEGORY_ID, score: 0, reasons: [] };
}

/**
 * Classe tous les favoris. Les choix manuels (overrides, indexés par
 * bookmark.key, l'URL normalisée) passent avant le classement automatique.
 */
export function classifyAll(bookmarks, categories, overrides = {}) {
  const compiled = compileCategories(categories);
  const known = new Set(compiled.ids);

  return bookmarks.map((bookmark) => {
    const manual = overrides[bookmark.key ?? bookmark.url];
    if (manual && known.has(manual)) {
      return { ...bookmark, categoryId: manual, score: Infinity, reasons: [], manual: true };
    }
    return { ...bookmark, ...classifyBookmark(bookmark, compiled), manual: false };
  });
}
