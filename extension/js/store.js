/**
 * Persistance locale (chrome.storage.local) :
 *   categories : catégories personnalisées (absent = catégories par défaut)
 *   overrides  : { [urlKey]: categoryId } — favoris classés à la main
 *   prefs      : préférences d'affichage
 * Rien ne quitte l'ordinateur.
 */
import { DEFAULT_CATEGORIES, FALLBACK_CATEGORY_ID } from './categories.js';

export const DEFAULT_PREFS = Object.freeze({
  groupBy: 'category', // 'category' | 'folder'
  sort: 'title', // 'title' | 'recent' | 'oldest' | 'domain'
  collapsed: [],
  tipDismissed: false,
});

const KEYS = ['categories', 'overrides', 'prefs'];

export const defaultCategories = () => structuredClone(DEFAULT_CATEGORIES);

/** Garantit une liste valide contenant toujours la catégorie de repli « Autres ». */
export function withFallback(categories) {
  const list = Array.isArray(categories) && categories.length ? categories : defaultCategories();
  if (list.some((category) => category.id === FALLBACK_CATEGORY_ID)) return list;
  return [...list, structuredClone(DEFAULT_CATEGORIES.find((c) => c.id === FALLBACK_CATEGORY_ID))];
}

const cleanOverrides = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
const cleanPrefs = (value) => ({ ...DEFAULT_PREFS, ...(value && typeof value === 'object' ? value : {}) });

export async function loadState() {
  const raw = await chrome.storage.local.get(KEYS);
  return {
    categories: withFallback(raw.categories),
    overrides: cleanOverrides(raw.overrides),
    prefs: cleanPrefs(raw.prefs),
  };
}

export const saveCategories = (categories) => chrome.storage.local.set({ categories });
export const saveOverrides = (overrides) => chrome.storage.local.set({ overrides });
export const savePrefs = (prefs) => chrome.storage.local.set({ prefs });
export const resetCategories = () => chrome.storage.local.remove('categories');

/** Synchronise plusieurs onglets du tableau de bord ouverts en même temps. */
export function watchState(callback) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const patch = {};
    if ('categories' in changes) patch.categories = withFallback(changes.categories.newValue);
    if ('overrides' in changes) patch.overrides = cleanOverrides(changes.overrides.newValue);
    if ('prefs' in changes) patch.prefs = cleanPrefs(changes.prefs.newValue);
    if (Object.keys(patch).length) callback(patch);
  });
}
