# Favoris Classés - extension Chrome

![Apercu tableau de bord](image-1.png)
![Apercu mode sombre](image-2.png)

Affiche **tous vos favoris Chrome** sur une seule page et les **classe automatiquement par catégorie** (Développement, IA, Vidéo, Shopping, Cuisine, Administratif…). Vous pouvez reclasser un favori en un clic, créer vos propres catégories et exporter le tout.

Tout reste sur votre ordinateur : aucune requête réseau, aucun compte, aucune donnée envoyée.

---

## Installation (2 minutes)

1. Décompressez `favoris-classes.zip`.
2. Dans Chrome, ouvrez **`chrome://extensions`**.
3. Activez le **Mode développeur** (interrupteur en haut à droite).
4. Cliquez sur **Charger l'extension non empaquetée** et choisissez le dossier **`extension`**.
5. Le tableau de bord s'ouvre tout seul. Ensuite : clic sur l'icône de l'extension (épinglez-la via l'icône puzzle 🧩) ou **Alt + Maj + B**.

> Compatible Chrome 104+ et les navigateurs Chromium (Edge, Brave, Arc, Opera).

## Fonctionnalités

| | |
|---|---|
| **Classement automatique** | 17 catégories prêtes à l'emploi, près de 480 sites reconnus, plus de 260 mots-clés en français et en anglais. |
| **Pourquoi ce classement ?** | Survolez l'étiquette d'un favori : « détecté par site github.com + dossier Dev ». |
| **Reclasser** | Clic sur l'étiquette → « Classer dans… », ou glisser-déposer sur une catégorie de la barre latérale. Annulation possible. Le choix est mémorisé (📌). |
| **Vos catégories** | Bouton **+** : nom, emoji, couleur, sites, mots-clés. Vos catégories passent avant celles par défaut. Celles par défaut sont modifiables (crayon ✎). |
| **Deux vues** | Par **catégorie** ou par **dossier** (l'arborescence Chrome). |
| **Recherche instantanée** | Touche `/`. Sans accents ni majuscules, sur le titre, l'adresse, le dossier et la catégorie. Résultats surlignés. |
| **Doublons** | Repère la même adresse enregistrée plusieurs fois (en ignorant `www`, `#ancre`, `utm_*`…). |
| **Récents** | Favoris ajoutés ces 30 derniers jours. |
| **Export CSV** | La vue affichée, prête pour Excel (séparateur `;`, accents OK). |
| **Temps réel** | Un favori ajouté, renommé ou supprimé dans Chrome apparaît immédiatement. |
| **Thème clair / sombre** | Suit le réglage du système. Interface utilisable au clavier. |

## Comment fonctionne le classement

Chaque catégorie reçoit un score pour chaque favori :

| Indice | Points |
|---|---|
| Site reconnu (`github.com`, `amazon.*`, `google.com/maps`, extension `.ai`…) | **+10** (le motif le plus précis gagne : `music.youtube.com` → Musique, `youtube.com` → Vidéo) |
| Nom d'un dossier parent (« Recettes », « Dev »…) | **+4** |
| Mot-clé dans le nom de domaine | **+4** |
| Mot-clé dans le titre | **+3** |
| Mot-clé dans le chemin de l'adresse | **+2** |

La catégorie au meilleur score gagne si elle atteint **3 points**, sinon le favori va dans **Autres**. Un choix manuel passe toujours avant le calcul.

Pour améliorer le classement, ajoutez des sites ou des mots-clés à une catégorie (crayon ✎) : tous les favoris sont reclassés instantanément.

## Permissions demandées

| Permission | Pourquoi |
|---|---|
| `bookmarks` | Lire vos favoris (l'extension ne les modifie jamais). |
| `storage` | Mémoriser vos catégories, vos choix manuels et vos préférences, en local. |
| `favicon` | Afficher l'icône de chaque site depuis le cache de Chrome, sans requête réseau. |

## Structure du projet

```
favoris-classes/
├── extension/                 ← dossier à charger dans Chrome
│   ├── manifest.json          Manifest V3
│   ├── background.js          ouvre / remet au premier plan le tableau de bord
│   ├── dashboard.html
│   ├── css/dashboard.css      thème clair/sombre, responsive
│   ├── icons/
│   └── js/
│       ├── categories.js      catégories et règles par défaut
│       ├── classifier.js      moteur de classement (pur, testé, indexé)
│       ├── bookmarks.js       lecture de l'arbre, doublons, mises à jour en direct
│       ├── store.js           chrome.storage.local
│       ├── ui.js              DOM sûr (aucun innerHTML avec des données), utilitaires
│       └── dashboard.js       interface : rendu, filtres, menu, glisser-déposer, éditeur
├── tests/classifier.test.js   18 tests (node --test)
└── package.json
```

Choix techniques :
- **Aucune dépendance, aucune étape de build.** Modules ES natifs, ce qui respecte la CSP stricte de Manifest V3.
- **Sécurité** : les titres et adresses ne passent jamais par `innerHTML`. L'export CSV neutralise les formules (`=`, `+`, `@`…).
- **Performance** : règles indexées par suffixe de domaine et par mot. 10 000 favoris sont classés en ~120 ms. Affichage paginé (60 par section).
- **Choix manuels indexés par URL normalisée** : ils survivent à un déplacement, une suppression ou une réimportation du favori.

## Développement

```bash
npm test          # 18 tests du moteur de classement (Node 20+)
npm run zip       # crée favoris-classes.zip prêt pour le Chrome Web Store
```

Après une modification, cliquez sur ↻ dans `chrome://extensions` pour recharger l'extension.

### Publier sur le Chrome Web Store (optionnel)
1. `npm run zip`
2. Compte développeur sur https://chrome.google.com/webstore/devconsole (frais unique de 5 $).
3. Téléversez le zip, ajoutez des captures d'écran et une politique de confidentialité (« aucune donnée collectée »).

## Pistes d'évolution
- Synchroniser les catégories entre ordinateurs (`chrome.storage.sync`, quota limité).
- Option « Remplacer la page Nouvel onglet ».
- Vérification des liens morts (nécessiterait une permission d'accès aux sites).
- Bouton « Ranger dans Chrome » qui crée réellement un dossier par catégorie.
# sortfav
