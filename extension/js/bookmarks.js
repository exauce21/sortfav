/**
 * Lecture des favoris Chrome et surveillance des changements.
 */

const TRACKING_PARAMS = /^(utm_.+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|ref|ref_src)$/i;

/**
 * Clé d'URL normalisée, utilisée pour repérer les doublons et mémoriser
 * les choix manuels : protocole, « www », ancre, barre finale et
 * paramètres de suivi (utm_*, fbclid…) sont ignorés.
 */
export function urlKey(url) {
  const raw = String(url ?? '').trim();
  try {
    const parsed = new URL(raw);
    if (!/^https?:$/.test(parsed.protocol)) return raw;
    for (const name of [...parsed.searchParams.keys()]) {
      if (TRACKING_PARAMS.test(name)) parsed.searchParams.delete(name);
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\d*\./, '');
    const port = parsed.port ? `:${parsed.port}` : '';
    const path = parsed.pathname.replace(/\/+$/, '');
    const query = parsed.searchParams.toString();
    return `${host}${port}${path}${query ? `?${query}` : ''}`;
  } catch {
    return raw;
  }
}

function toItem(node, folderPath, folderKey, folderOrder, order) {
  const url = node.url ?? '';
  let host = '';
  let scheme = '';
  try {
    const parsed = new URL(url);
    host = parsed.hostname.toLowerCase().replace(/^www\d*\./, '');
    scheme = parsed.protocol.slice(0, -1).toLowerCase();
  } catch {
    /* URL invalide : on la garde telle quelle */
  }
  return {
    id: node.id,
    parentId: node.parentId,
    title: node.title ?? '',
    url,
    dateAdded: node.dateAdded ?? 0,
    folderPath,
    folderKey,
    folderOrder,
    order,
    host,
    scheme,
    key: urlKey(url),
  };
}

/** Aplatit l'arbre renvoyé par chrome.bookmarks.getTree() en une liste de favoris. */
export function flattenTree(tree) {
  const items = [];
  const folderOrders = new Map();

  const visit = (node, path) => {
    if (node.url !== undefined) {
      const folderKey = path.join(' › ');
      if (!folderOrders.has(folderKey)) folderOrders.set(folderKey, folderOrders.size);
      items.push(toItem(node, path, folderKey, folderOrders.get(folderKey), items.length));
      return;
    }
    const nextPath = node.title ? [...path, node.title] : path; // le nœud racine n'a pas de titre
    // Dossier numéroté à l'entrée : « Perso » passe avant « Perso › Recettes », comme dans Chrome.
    const key = nextPath.join(' › ');
    if (nextPath.length && !folderOrders.has(key)) folderOrders.set(key, folderOrders.size);
    for (const child of node.children ?? []) visit(child, nextPath);
  };

  for (const root of tree ?? []) visit(root, []);
  return items;
}

export async function loadBookmarks() {
  return flattenTree(await chrome.bookmarks.getTree());
}

/**
 * Appelle `onChange` (regroupé, après `delay` ms) à chaque création,
 * suppression, modification ou déplacement de favori. Les imports
 * massifs ne déclenchent qu'un seul rafraîchissement, à la fin.
 */
export function watchBookmarks(onChange, delay = 250) {
  let timer = null;
  let importing = false;

  const schedule = () => {
    if (importing) return;
    clearTimeout(timer);
    timer = setTimeout(onChange, delay);
  };

  for (const event of ['onCreated', 'onRemoved', 'onChanged', 'onMoved', 'onChildrenReordered']) {
    chrome.bookmarks[event]?.addListener(schedule);
  }
  chrome.bookmarks.onImportBegan?.addListener(() => {
    importing = true;
  });
  chrome.bookmarks.onImportEnded?.addListener(() => {
    importing = false;
    schedule();
  });
}
