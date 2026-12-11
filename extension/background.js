/**
 * Service worker : ouvre le tableau de bord (ou remet au premier plan
 * l'onglet déjà ouvert) quand on clique sur l'icône ou qu'on utilise
 * le raccourci clavier.
 */
const DASHBOARD_URL = chrome.runtime.getURL('dashboard.html');

async function findDashboardTab() {
  // runtime.getContexts (Chrome 116+) voit les pages de l'extension
  // sans demander la permission « tabs ».
  if (!chrome.runtime.getContexts) return null;
  const contexts = await chrome.runtime.getContexts({ contextTypes: ['TAB'] });
  return contexts.find((ctx) => ctx.tabId > -1 && ctx.documentUrl?.startsWith(DASHBOARD_URL)) ?? null;
}

async function openDashboard() {
  try {
    const existing = await findDashboardTab();
    if (existing) {
      await chrome.tabs.update(existing.tabId, { active: true });
      await chrome.windows.update(existing.windowId, { focused: true });
      return;
    }
  } catch (error) {
    console.warn('[Favoris] Impossible de retrouver l’onglet existant :', error);
  }
  await chrome.tabs.create({ url: DASHBOARD_URL });
}

chrome.action.onClicked.addListener(openDashboard);

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === chrome.runtime.OnInstalledReason.INSTALL) openDashboard();
});
