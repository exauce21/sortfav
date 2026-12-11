/**
 * Catégories proposées par défaut.
 *
 * domains  : correspondance sur le nom de domaine, sous-domaines inclus.
 *            "amazon.*"        → toutes les extensions (amazon.fr, amazon.co.uk…)
 *            "google.com/maps" → domaine + début du chemin
 *            "ai"              → toute l'extension .ai
 * keywords : mots cherchés dans le titre, l'adresse et le nom des dossiers.
 *            Accents et majuscules ignorés, pluriels en -s / -x acceptés.
 *
 * L'ordre compte : en cas d'égalité de score, la première catégorie gagne.
 * L'utilisateur peut tout modifier depuis le tableau de bord.
 */
export const FALLBACK_CATEGORY_ID = 'autres';

export const DEFAULT_CATEGORIES = [
  {
    id: 'dev',
    label: 'Développement',
    emoji: '💻',
    color: '#6366f1',
    domains: [
      'github.com', 'gitlab.com', 'bitbucket.org', 'stackoverflow.com', 'stackexchange.com',
      'developer.mozilla.org', 'npmjs.com', 'pypi.org', 'dev.to', 'codepen.io', 'codesandbox.io',
      'jsfiddle.net', 'replit.com', 'vercel.com', 'netlify.com', 'heroku.com', 'docker.com',
      'kubernetes.io', 'aws.amazon.com', 'cloud.google.com', 'console.cloud.google.com',
      'firebase.google.com', 'portal.azure.com', 'learn.microsoft.com', 'w3schools.com',
      'css-tricks.com', 'caniuse.com', 'regex101.com', 'readthedocs.io', 'readthedocs.org',
      'python.org', 'nodejs.org', 'react.dev', 'vuejs.org', 'angular.dev', 'svelte.dev',
      'tailwindcss.com', 'supabase.com', 'postman.com', 'sentry.io', 'cloudflare.com',
      'digitalocean.com', 'jetbrains.com', 'code.visualstudio.com', 'localhost', '127.0.0.1',
    ],
    keywords: [
      'dev', 'api', 'sdk', 'docs', 'documentation', 'developer', 'developpeur', 'code', 'coding',
      'programming', 'programmation', 'javascript', 'typescript', 'python', 'react', 'git',
      'devops', 'framework', 'library', 'librairie', 'backend', 'frontend', 'regex', 'css',
      'html', 'sql', 'database', 'docker',
    ],
  },
  {
    id: 'ia',
    label: 'Intelligence artificielle',
    emoji: '🤖',
    color: '#8b5cf6',
    domains: [
      'ai', 'openai.com', 'chatgpt.com', 'anthropic.com', 'gemini.google.com',
      'aistudio.google.com', 'notebooklm.google.com', 'huggingface.co', 'mistral.ai',
      'midjourney.com', 'copilot.microsoft.com', 'poe.com', 'replicate.com', 'kaggle.com',
      'elevenlabs.io', 'runwayml.com', 'deepseek.com', 'grok.com',
    ],
    keywords: [
      'ia', 'gpt', 'chatgpt', 'llm', 'chatbot', 'machine learning', 'deep learning', 'prompt',
      'intelligence artificielle', 'artificial intelligence', 'neural',
    ],
  },
  {
    id: 'social',
    label: 'Réseaux sociaux',
    emoji: '💬',
    color: '#ec4899',
    domains: [
      'facebook.com', 'fb.com', 'instagram.com', 'twitter.com', 'x.com', 'threads.net',
      'threads.com', 'bsky.app', 'linkedin.com', 'reddit.com', 'tiktok.com', 'pinterest.*',
      'snapchat.com', 'discord.com', 'discord.gg', 'mastodon.social', 'tumblr.com',
      'whatsapp.com', 'telegram.org', 't.me', 'messenger.com', 'quora.com',
    ],
    keywords: ['social', 'reseau social', 'forum', 'communaute', 'community'],
  },
  {
    id: 'video',
    label: 'Vidéo & streaming',
    emoji: '🎬',
    color: '#ef4444',
    domains: [
      'youtube.com', 'youtu.be', 'netflix.com', 'primevideo.com', 'disneyplus.com', 'twitch.tv',
      'vimeo.com', 'dailymotion.com', 'canalplus.com', 'mycanal.fr', 'crunchyroll.com', 'max.com',
      'tv.apple.com', 'arte.tv', 'france.tv', 'molotov.tv', '6play.fr', 'paramountplus.com',
      'plex.tv', 'allocine.fr', 'imdb.com', 'letterboxd.com', 'senscritique.com', 'justwatch.com',
    ],
    keywords: [
      'video', 'film', 'movie', 'serie', 'streaming', 'cinema', 'trailer', 'bande annonce',
      'documentaire', 'replay',
    ],
  },
  {
    id: 'musique',
    label: 'Musique & podcasts',
    emoji: '🎧',
    color: '#14b8a6',
    domains: [
      'spotify.com', 'deezer.com', 'soundcloud.com', 'music.apple.com', 'podcasts.apple.com',
      'music.youtube.com', 'bandcamp.com', 'tidal.com', 'qobuz.com', 'last.fm', 'genius.com',
      'radiofrance.fr', 'shazam.com', 'discogs.com', 'songsterr.com', 'ultimate-guitar.com',
    ],
    keywords: [
      'musique', 'music', 'podcast', 'playlist', 'album', 'radio', 'chanson', 'song', 'concert',
      'guitare', 'guitar', 'piano',
    ],
  },
  {
    id: 'actu',
    label: 'Actualités & blogs',
    emoji: '📰',
    color: '#f59e0b',
    domains: [
      'lemonde.fr', 'lefigaro.fr', 'liberation.fr', 'leparisien.fr', 'francetvinfo.fr',
      'franceinfo.fr', '20minutes.fr', 'ouest-france.fr', 'lesechos.fr', 'latribune.fr',
      'mediapart.fr', 'huffingtonpost.fr', 'lexpress.fr', 'lepoint.fr', 'nouvelobs.com',
      'bfmtv.com', 'tf1info.fr', 'rfi.fr', 'france24.com', 'courrierinternational.com',
      'lequipe.fr', 'numerama.com', '01net.com', 'frandroid.com', 'korben.info',
      'journaldugeek.com', 'theverge.com', 'techcrunch.com', 'wired.com', 'arstechnica.com',
      'bbc.com', 'bbc.co.uk', 'cnn.com', 'nytimes.com', 'washingtonpost.com', 'theguardian.com',
      'reuters.com', 'apnews.com', 'bloomberg.com', 'ft.com', 'economist.com', 'news.google.com',
      'news.ycombinator.com', 'feedly.com', 'substack.com', 'medium.com',
    ],
    keywords: [
      'actualite', 'actu', 'news', 'journal', 'presse', 'magazine', 'newsletter', 'blog',
      'editorial', 'chronique',
    ],
  },
  {
    id: 'shopping',
    label: 'Shopping',
    emoji: '🛍️',
    color: '#f97316',
    domains: [
      'amazon.*', 'ebay.*', 'cdiscount.com', 'fnac.com', 'darty.com', 'boulanger.com',
      'leboncoin.fr', 'vinted.*', 'aliexpress.com', 'temu.com', 'shein.com', 'etsy.com',
      'zalando.*', 'asos.com', 'ikea.com', 'leroymerlin.fr', 'castorama.fr', 'decathlon.*',
      'carrefour.fr', 'auchan.fr', 'rakuten.*', 'backmarket.*', 'ldlc.com', 'materiel.net',
      'apple.com/shop', 'store.google.com', 'sephora.*', 'zara.com', 'hm.com', 'uniqlo.com',
      'manomano.fr', 'idealo.fr', 'dealabs.com',
    ],
    keywords: [
      'shop', 'shopping', 'boutique', 'store', 'achat', 'acheter', 'promo', 'soldes', 'panier',
      'cart', 'commande', 'bon plan', 'deal', 'wishlist',
    ],
  },
  {
    id: 'productivite',
    label: 'Productivité & outils',
    emoji: '🧰',
    color: '#0ea5e9',
    domains: [
      'notion.so', 'notion.site', 'trello.com', 'asana.com', 'monday.com', 'clickup.com',
      'todoist.com', 'airtable.com', 'slack.com', 'zoom.us', 'teams.microsoft.com',
      'meet.google.com', 'mail.google.com', 'outlook.live.com', 'outlook.office.com',
      'office.com', 'microsoft365.com', 'onedrive.live.com', 'docs.google.com',
      'drive.google.com', 'calendar.google.com', 'keep.google.com', 'dropbox.com', 'box.com',
      'icloud.com', 'evernote.com', 'obsidian.md', 'miro.com', 'deepl.com',
      'translate.google.com', 'wetransfer.com', 'smallpdf.com', 'ilovepdf.com', 'calendly.com',
      'typeform.com', 'zapier.com', 'make.com', 'ifttt.com', '1password.com', 'bitwarden.com',
      'proton.me',
    ],
    keywords: [
      'outil', 'tool', 'productivite', 'productivity', 'todo', 'agenda', 'calendrier', 'calendar',
      'notes', 'email', 'mail', 'pdf', 'convertisseur', 'converter', 'traduction', 'translate',
      'generateur', 'generator', 'template',
    ],
  },
  {
    id: 'design',
    label: 'Design & création',
    emoji: '🎨',
    color: '#d946ef',
    domains: [
      'figma.com', 'canva.com', 'dribbble.com', 'behance.net', 'awwwards.com', 'unsplash.com',
      'pexels.com', 'pixabay.com', 'freepik.com', 'flaticon.com', 'fonts.google.com',
      'fontshare.com', 'dafont.com', 'coolors.co', 'adobe.com', 'mobbin.com', 'lottiefiles.com',
      'iconify.design', 'framer.com', 'webflow.com', 'spline.design', 'remove.bg',
      'photopea.com', 'excalidraw.com',
    ],
    keywords: [
      'design', 'designer', 'ui', 'ux', 'inspiration', 'inspi', 'typographie', 'font', 'police',
      'icone', 'icon', 'illustration', 'palette', 'logo', 'mockup', 'maquette', 'graphisme',
      'graphic',
    ],
  },
  {
    id: 'voyage',
    label: 'Voyages & sorties',
    emoji: '✈️',
    color: '#10b981',
    domains: [
      'booking.com', 'airbnb.*', 'expedia.*', 'tripadvisor.*', 'skyscanner.*', 'kayak.*',
      'google.com/travel', 'google.com/maps', 'maps.google.com', 'sncf-connect.com', 'sncf.com',
      'ouigo.com', 'trainline.*', 'blablacar.*', 'airfrance.*', 'easyjet.com', 'ryanair.com',
      'vueling.com', 'transavia.com', 'hotels.com', 'trivago.*', 'lonelyplanet.com',
      'routard.com', 'ratp.fr', 'citymapper.com', 'uber.com', 'getyourguide.*', 'viator.com',
      'thefork.*',
    ],
    keywords: [
      'voyage', 'travel', 'vacances', 'hotel', 'vol', 'flight', 'train', 'billet', 'avion',
      'sejour', 'trip', 'tourisme', 'itineraire', 'randonnee', 'camping', 'map',
    ],
  },
  {
    id: 'cuisine',
    label: 'Cuisine & recettes',
    emoji: '🍳',
    color: '#ca8a04',
    domains: [
      'marmiton.org', 'cuisineaz.com', '750g.com', 'cuisineactuelle.fr', 'ptitchef.com',
      'chefsimon.com', 'allrecipes.com', 'bbcgoodfood.com', 'seriouseats.com', 'hellofresh.*',
      'ubereats.com', 'deliveroo.*', 'just-eat.fr', 'quitoque.fr', 'jow.fr',
    ],
    keywords: [
      'recette', 'recipe', 'cuisine', 'cooking', 'cuisiner', 'gateau', 'dessert', 'patisserie',
      'restaurant', 'ingredient', 'vegan', 'vegetarien', 'boulangerie', 'apero',
    ],
  },
  {
    id: 'jeux',
    label: 'Jeux vidéo',
    emoji: '🎮',
    color: '#65a30d',
    domains: [
      'steampowered.com', 'steamcommunity.com', 'epicgames.com', 'gog.com', 'itch.io',
      'jeuxvideo.com', 'gamekult.com', 'millenium.org', 'ign.com', 'gamespot.com', 'polygon.com',
      'pcgamer.com', 'xbox.com', 'playstation.com', 'nintendo.*', 'battle.net', 'blizzard.com',
      'ea.com', 'ubisoft.com', 'riotgames.com', 'leagueoflegends.com', 'chess.com',
      'lichess.org', 'roblox.com', 'minecraft.net', 'curseforge.com', 'nexusmods.com',
      'speedrun.com', 'howlongtobeat.com', 'protondb.com', 'instant-gaming.com',
    ],
    keywords: [
      'jeu', 'game', 'gaming', 'gamer', 'gameplay', 'esport', 'walkthrough', 'soluce', 'mod',
      'nintendo', 'playstation', 'xbox', 'steam',
    ],
  },
  {
    id: 'sante',
    label: 'Santé & sport',
    emoji: '🏃',
    color: '#0891b2',
    domains: [
      'doctolib.fr', 'vidal.fr', 'doctissimo.fr', 'passeportsante.net', 'sante.fr', 'who.int',
      'mayoclinic.org', 'webmd.com', 'strava.com', 'garmin.com', 'myfitnesspal.com',
      'fitbit.com', 'yuka.io', 'headspace.com', 'petitbambou.com', 'calm.com',
    ],
    keywords: [
      'sante', 'health', 'medecin', 'docteur', 'doctor', 'medical', 'medicament', 'sport',
      'fitness', 'musculation', 'running', 'course a pied', 'yoga', 'meditation', 'nutrition',
      'workout', 'entrainement', 'velo', 'marathon', 'bien etre', 'wellness',
    ],
  },
  {
    id: 'finance',
    label: 'Finance & banque',
    emoji: '💳',
    color: '#15803d',
    domains: [
      'paypal.com', 'revolut.com', 'n26.com', 'qonto.com', 'boursorama.com', 'boursobank.com',
      'credit-agricole.fr', 'societegenerale.fr', 'sg.fr', 'bnpparibas', 'bnpparibas.com',
      'labanquepostale.fr', 'lcl.fr', 'creditmutuel.fr', 'cic.fr', 'caisse-epargne.fr',
      'banquepopulaire.fr', 'fortuneo.fr', 'hellobank.fr', 'monabanq.com', 'ing.fr', 'shine.fr',
      'lydia-app.com', 'sumeria.eu', 'wise.com', 'binance.com', 'coinbase.com', 'kraken.com',
      'ledger.com', 'tradingview.com', 'investing.com', 'zonebourse.com', 'morningstar.*',
      'finance.yahoo.com', 'finary.com', 'linxea.com', 'abcbourse.com', 'moneyvox.fr',
    ],
    keywords: [
      'banque', 'bank', 'banking', 'finance', 'bourse', 'crypto', 'bitcoin', 'ethereum',
      'investissement', 'invest', 'investing', 'epargne', 'budget', 'credit', 'trading', 'etf',
      'assurance vie', 'wallet',
    ],
  },
  {
    id: 'admin',
    label: 'Administratif',
    emoji: '🏛️',
    color: '#64748b',
    domains: [
      'gouv.fr', 'service-public.fr', 'ameli.fr', 'caf.fr', 'urssaf.fr', 'laposte.fr',
      'info-retraite.fr', 'lassuranceretraite.fr', 'msa.fr', 'edf.fr', 'engie.fr',
      'totalenergies.fr', 'free.fr', 'orange.fr', 'sfr.fr', 'bouyguestelecom.fr', 'gov.uk',
      'usa.gov', 'europa.eu',
    ],
    keywords: [
      'administratif', 'administration', 'demarche', 'taxe', 'mairie', 'prefecture',
      'assurance', 'mutuelle', 'facture', 'contrat', 'retraite', 'declaration', 'attestation',
      'papiers', 'abonnement', 'impot',
    ],
  },
  {
    id: 'apprentissage',
    label: 'Apprentissage & savoir',
    emoji: '📚',
    color: '#3b82f6',
    domains: [
      'wikipedia.org', 'wikimedia.org', 'wiktionary.org', 'larousse.fr', 'lerobert.com',
      'cnrtl.fr', 'coursera.org', 'udemy.com', 'edx.org', 'openclassrooms.com',
      'khanacademy.org', 'freecodecamp.org', 'duolingo.com', 'babbel.com', 'memrise.com',
      'quizlet.com', 'ankiweb.net', 'ted.com', 'fun-mooc.fr', 'skillshare.com', 'masterclass.com',
      'linkedin.com/learning', 'scholar.google.com', 'arxiv.org', 'researchgate.net', 'jstor.org',
      'cairn.info', 'persee.fr', 'hal.science', 'sciencedirect.com', 'nature.com',
      'brilliant.org', 'codecademy.com', 'goodreads.com', 'babelio.com', 'gutenberg.org',
      'archive.org',
    ],
    keywords: [
      'cours', 'course', 'tuto', 'tutoriel', 'tutorial', 'apprendre', 'learn', 'learning',
      'formation', 'education', 'ecole', 'universite', 'university', 'mooc', 'wiki',
      'dictionnaire', 'dictionary', 'encyclopedie', 'science', 'research', 'livre', 'book',
      'lecture', 'langue', 'language',
    ],
  },
  {
    id: 'emploi',
    label: 'Emploi & carrière',
    emoji: '💼',
    color: '#a16207',
    domains: [
      'welcometothejungle.com', 'indeed.*', 'glassdoor.*', 'monster.fr', 'apec.fr',
      'hellowork.com', 'cadremploi.fr', 'jobteaser.com', 'francetravail.fr', 'pole-emploi.fr',
      'choisirleservicepublic.gouv.fr', 'linkedin.com/jobs', 'malt.*', 'upwork.com',
      'fiverr.com', 'freelancer.com', 'comeup.com', 'codeur.com', 'wellfound.com',
      'remoteok.com', 'weworkremotely.com',
    ],
    keywords: [
      'emploi', 'job', 'carriere', 'career', 'recrutement', 'offre d emploi', 'candidature', 'cv',
      'entretien', 'freelance', 'alternance', 'salaire', 'salary', 'hiring', 'boulot', 'taf',
    ],
  },
  {
    id: FALLBACK_CATEGORY_ID,
    label: 'Autres',
    emoji: '📁',
    color: '#94a3b8',
    domains: [],
    keywords: [],
  },
];
