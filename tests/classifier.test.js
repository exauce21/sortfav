import { test } from 'node:test';
import assert from 'node:assert/strict';

import { DEFAULT_CATEGORIES, FALLBACK_CATEGORY_ID } from '../extension/js/categories.js';
import {
  classifyAll,
  classifyBookmark,
  cleanDomainPattern,
  compileCategories,
  normalize,
} from '../extension/js/classifier.js';
import { flattenTree, urlKey } from '../extension/js/bookmarks.js';

const compiled = compileCategories(DEFAULT_CATEGORIES);
const categoryOf = (url, title = '', folderPath = ['Barre de favoris']) =>
  classifyBookmark({ url, title, folderPath }, compiled).categoryId;

test('normalize enlève accents et majuscules', () => {
  assert.equal(normalize('Développement Été'), 'developpement ete');
});

test('cleanDomainPattern nettoie les saisies utilisateur', () => {
  assert.equal(cleanDomainPattern('https://www.GitHub.com/'), 'github.com');
  assert.equal(cleanDomainPattern('*.ai'), 'ai');
  assert.equal(cleanDomainPattern('.ai'), 'ai');
});

test('reconnaît les sites connus, sous-domaines compris', () => {
  assert.equal(categoryOf('https://github.com/anthropics'), 'dev');
  assert.equal(categoryOf('https://gist.github.com/x'), 'dev');
  assert.equal(categoryOf('https://www.youtube.com/watch?v=1'), 'video');
  assert.equal(categoryOf('https://www.marmiton.org/recettes/'), 'cuisine');
  assert.equal(categoryOf('https://www.impots.gouv.fr/accueil'), 'admin');
  assert.equal(categoryOf('https://www.lemonde.fr/'), 'actu');
});

test('le motif le plus précis l’emporte', () => {
  assert.equal(categoryOf('https://music.youtube.com/playlist'), 'musique');
  assert.equal(categoryOf('https://aws.amazon.com/fr/s3/'), 'dev');
  assert.equal(categoryOf('https://www.amazon.fr/dp/B000'), 'shopping');
  assert.equal(categoryOf('https://choisirleservicepublic.gouv.fr/offre'), 'emploi');
  assert.equal(categoryOf('https://www.linkedin.com/jobs/view/1'), 'emploi');
  assert.equal(categoryOf('https://www.linkedin.com/in/someone'), 'social');
});

test('« amazon.* » couvre toutes les extensions', () => {
  assert.equal(categoryOf('https://www.amazon.co.uk/'), 'shopping');
  assert.equal(categoryOf('https://www.amazon.de/'), 'shopping');
  assert.notEqual(categoryOf('https://notamazon.com/'), 'shopping');
});

test('chemin dans le motif : google.com/maps', () => {
  assert.equal(categoryOf('https://www.google.com/maps/place/Paris'), 'voyage');
  assert.equal(categoryOf('https://www.google.com/search?q=chat'), FALLBACK_CATEGORY_ID);
});

test('x.com ne capture pas netflix.com', () => {
  assert.equal(categoryOf('https://x.com/home'), 'social');
  assert.equal(categoryOf('https://www.netflix.com/browse'), 'video');
});

test('extension .ai → Intelligence artificielle', () => {
  assert.equal(categoryOf('https://claude.ai/new'), 'ia');
  assert.equal(categoryOf('https://www.perplexity.ai/'), 'ia');
});

test('mots-clés du titre : accents et pluriels ignorés', () => {
  assert.equal(categoryOf('https://blog-perso.example/p/42', 'Mes recettes de gâteaux'), 'cuisine');
  assert.equal(categoryOf('https://exemple.org/a', 'Tutoriel CSS Grid'), 'dev');
});

test('pas de faux positif sur des mots courts', () => {
  // « ai » (j'ai) n'est pas un mot-clé IA ; « mail » ne déclenche pas « ia ».
  assert.equal(categoryOf('https://exemple.org/b', 'J’ai adoré ce lieu'), FALLBACK_CATEGORY_ID);
  assert.equal(categoryOf('https://exemple.org/c', 'Codepenfan'), FALLBACK_CATEGORY_ID);
});

test('le nom du dossier sert d’indice (racine Chrome ignorée)', () => {
  const folderPath = ['Barre de favoris', 'Perso', 'Recettes'];
  assert.equal(categoryOf('https://inconnu.example/xyz', 'Le blog de Julie', folderPath), 'cuisine');
  // « Autres favoris » (racine) ne doit pas faire gagner « Autres »
  const result = classifyBookmark({ url: 'https://inconnu.example', title: 'Sans indice', folderPath: ['Autres favoris'] }, compiled);
  assert.equal(result.categoryId, FALLBACK_CATEGORY_ID);
  assert.deepEqual(result.reasons, []);
});

test('les raisons expliquent le classement', () => {
  const result = classifyBookmark({ url: 'https://github.com/a', title: 'API docs', folderPath: ['Barre de favoris', 'Dev'] }, compiled);
  assert.equal(result.categoryId, 'dev');
  assert.deepEqual(result.reasons.map((r) => r.type), ['domain', 'keywords', 'folder']);
  assert.equal(result.reasons[0].value, 'github.com');
});

test('URL invalides et bookmarklets ne plantent pas', () => {
  assert.equal(categoryOf('pas une url'), FALLBACK_CATEGORY_ID);
  assert.equal(categoryOf('javascript:alert(1)', 'Mon outil'), 'productivite');
  assert.equal(categoryOf('chrome://settings', ''), FALLBACK_CATEGORY_ID);
});

test('une catégorie personnalisée est prise en compte', () => {
  const categories = [
    { id: 'velo', label: 'Vélo', emoji: '🚲', color: '#000000', domains: ['velo-store.fr'], keywords: ['cyclisme'] },
    ...DEFAULT_CATEGORIES,
  ];
  const custom = compileCategories(categories);
  assert.equal(classifyBookmark({ url: 'https://velo-store.fr/x', title: '' }, custom).categoryId, 'velo');
  assert.equal(classifyBookmark({ url: 'https://exemple.fr/', title: 'Cyclisme sur route' }, custom).categoryId, 'velo');
});

test('classifyAll applique les choix manuels', () => {
  const bookmarks = [
    { id: '1', url: 'https://github.com/x', title: 'Repo', folderPath: [], key: 'github.com/x' },
    { id: '2', url: 'https://github.com/y', title: 'Autre', folderPath: [], key: 'github.com/y' },
  ];
  const result = classifyAll(bookmarks, DEFAULT_CATEGORIES, { 'github.com/x': 'jeux', 'github.com/y': 'supprimee' });
  assert.equal(result[0].categoryId, 'jeux');
  assert.equal(result[0].manual, true);
  assert.equal(result[1].categoryId, 'dev', 'une catégorie disparue est ignorée');
  assert.equal(result[1].manual, false);
});

test('urlKey repère les doublons', () => {
  const key = urlKey('https://www.example.com/page/');
  assert.equal(urlKey('http://example.com/page'), key);
  assert.equal(urlKey('https://example.com/page#section'), key);
  assert.equal(urlKey('https://example.com/page?utm_source=x&fbclid=y'), key);
  assert.notEqual(urlKey('https://example.com/page?id=2'), key);
  assert.equal(urlKey('javascript:void(0)'), 'javascript:void(0)');
});

test('flattenTree conserve le chemin des dossiers et l’ordre de Chrome', () => {
  const tree = [
    {
      id: '0',
      title: '',
      children: [
        {
          id: '1',
          title: 'Barre de favoris',
          children: [
            { id: '10', parentId: '1', title: 'GitHub', url: 'https://github.com', dateAdded: 5 },
            { id: '11', title: 'Dev', parentId: '1', children: [{ id: '12', parentId: '11', title: 'MDN', url: 'https://developer.mozilla.org' }] },
          ],
        },
        { id: '2', title: 'Autres favoris', children: [] },
      ],
    },
  ];
  const items = flattenTree(tree);
  assert.equal(items.length, 2);
  assert.deepEqual(items[0].folderPath, ['Barre de favoris']);
  assert.deepEqual(items[1].folderPath, ['Barre de favoris', 'Dev']);
  assert.equal(items[1].folderKey, 'Barre de favoris › Dev');
  assert.equal(items[0].host, 'github.com');
  assert.equal(items[1].folderOrder, 1);
});

test('performance : 10 000 favoris classés en moins d’une seconde', () => {
  const bookmarks = Array.from({ length: 10_000 }, (_, i) => ({
    id: String(i),
    url: `https://site${i % 500}.example.com/article/${i}?ref=x`,
    title: `Article numéro ${i} sur la cuisine et le voyage`,
    folderPath: ['Barre de favoris', `Dossier ${i % 40}`],
  }));
  const start = performance.now();
  classifyAll(bookmarks, DEFAULT_CATEGORIES);
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 1000, `${Math.round(elapsed)} ms`);
});
