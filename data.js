// ===== Onze Carrière : données du jeu (les clubs et les joueurs sont dans reels.js) =====
const POSTES = {
  GB:  { nom: 'Gardien', court: 'GB', x: 50, y: 89 },
  DC:  { nom: 'Défenseur central', court: 'DC', x: 50, y: 75 },
  DL:  { nom: 'Latéral', court: 'DL', x: 15, y: 70, cache: true },
  DG:  { nom: 'Latéral gauche', court: 'DG', x: 13, y: 70, base: 'DL', cote: -1 },
  DD:  { nom: 'Latéral droit', court: 'DD', x: 87, y: 70, base: 'DL', cote: 1 },
  MDC: { nom: 'Milieu défensif', court: 'MDC', x: 50, y: 61.5 },
  MC:  { nom: 'Milieu central', court: 'MC', x: 50, y: 48 },
  MG:  { nom: 'Milieu gauche', court: 'MG', x: 13, y: 48, base: 'AIL', cote: -1, ligne: 'milieu' },
  MD:  { nom: 'Milieu droit', court: 'MD', x: 87, y: 48, base: 'AIL', cote: 1, ligne: 'milieu' },
  MOC: { nom: 'Milieu offensif', court: 'MOC', x: 50, y: 34.5 },
  AIL: { nom: 'Ailier', court: 'AIL', x: 85, y: 26, cache: true },
  AG:  { nom: 'Ailier gauche', court: 'AG', x: 15, y: 22, base: 'AIL', cote: -1 },
  AD:  { nom: 'Ailier droit', court: 'AD', x: 85, y: 22, base: 'AIL', cote: 1 },
  SA:  { nom: 'Second attaquant', court: 'SA', x: 50, y: 21, base: 'MOC', ligne: 'attaque' },
  BU:  { nom: 'Buteur', court: 'BU', x: 50, y: 7.5 }
};
// poste de base (règles, attributs, styles) et poste affiché
const posteBase = k => (POSTES[k] && POSTES[k].base) || k;
const posteAff = p => POSTES[(p && p.var) || (p && p.poste)] || POSTES.MC;

// Attributs : VIT vitesse, TIR tir, PAS passe, DRI dribble, DEF défense, PHY physique,
// PLO plongeon, REF réflexes, POS placement, REL relance (gardien)
const ATTR_NOMS = { VIT:'Vitesse', TIR:'Tir', PAS:'Passe', DRI:'Dribble', DEF:'Défense', PHY:'Physique',
  PLO:'Plongeon', REF:'Réflexes', POS:'Placement', REL:'Relance' };

const POIDS = {
  GB:  { PLO:.25, REF:.25, POS:.2, REL:.15, VIT:.05, PHY:.1 },
  DC:  { DEF:.4, PHY:.25, PAS:.15, VIT:.15, DRI:.05 },
  DL:  { DEF:.3, VIT:.25, PAS:.2, PHY:.1, DRI:.15 },
  MDC: { DEF:.3, PAS:.3, PHY:.2, VIT:.1, DRI:.1 },
  MC:  { PAS:.35, DRI:.2, DEF:.15, PHY:.1, TIR:.1, VIT:.1 },
  MOC: { PAS:.3, DRI:.3, TIR:.25, VIT:.15 },
  AIL: { VIT:.3, DRI:.3, PAS:.15, TIR:.25 },
  BU:  { TIR:.45, VIT:.2, PHY:.15, DRI:.15, PAS:.05 }
};

// Styles de jeu par poste. bonus = attributs ; fx = effets en match
const STYLES = {
  GB: [
    { id:'reflexe', nom:'Réflexes de chat', desc:'Arrêts réflexes sur les tirs de près.', bonus:{REF:8,PLO:4}, fx:{reach:1.18}, tags:['Contre-attaque','Bloc bas'] },
    { id:'libero', nom:'Gardien libéro', desc:'Relance précise, sort loin de sa cage.', bonus:{REL:10,VIT:6}, fx:{relance:1, pass:1.2}, tags:['Possession','Pressing haut'] },
    { id:'commandant', nom:'Commandant de surface', desc:'Placement parfait, gêne les tireurs.', bonus:{POS:9,PHY:5}, fx:{gene:0.75}, tags:['Bloc bas','Jeu direct'] }
  ],
  DC: [
    { id:'stoppeur', nom:'Stoppeur', desc:'Tacles appuyés, gagne ses duels.', bonus:{DEF:8,PHY:4}, fx:{tackle:1.3}, tags:['Bloc bas','Contre-attaque'] },
    { id:'relanceur', nom:'Relanceur', desc:'Casse les lignes à la passe.', bonus:{PAS:10,DRI:4}, fx:{pass:1.25, relance:1}, tags:['Possession'] },
    { id:'tour', nom:'Tour de contrôle', desc:'Physique, coupe toutes les trajectoires.', bonus:{PHY:10,DEF:3}, fx:{intercept:1.4}, tags:['Jeu direct','Jeu sur les ailes'] }
  ],
  DL: [
    { id:'piston', nom:'Piston offensif', desc:'Monte sans cesse, centre et accélère.', bonus:{VIT:8,PAS:5}, fx:{sprint:1.12, attaque:1}, tags:['Jeu sur les ailes','Pressing haut'] },
    { id:'solide', nom:'Latéral solide', desc:'Ferme son couloir.', bonus:{DEF:9,PHY:3}, fx:{tackle:1.25}, tags:['Bloc bas','Contre-attaque'] },
    { id:'inverse', nom:'Latéral inversé', desc:'Rentre au milieu pour construire.', bonus:{PAS:7,DRI:6}, fx:{pass:1.2, relance:1}, tags:['Possession'] }
  ],
  MDC: [
    { id:'sentinelle', nom:'Sentinelle', desc:'Lit le jeu, intercepte tout.', bonus:{DEF:8,PHY:3}, fx:{intercept:1.45}, tags:['Bloc bas','Contre-attaque'] },
    { id:'regista', nom:'Regista', desc:'Dicte le tempo, passes parfaites.', bonus:{PAS:11}, fx:{pass:1.3, relance:1}, tags:['Possession'] },
    { id:'destructeur', nom:'Destructeur', desc:'Harcèle et récupère haut.', bonus:{PHY:8,DEF:5}, fx:{tackle:1.3, endurance:1.2}, tags:['Pressing haut','Jeu direct'] }
  ],
  MC: [
    { id:'b2b', nom:'Box-to-box', desc:'Partout sur le terrain, infatigable.', bonus:{PHY:6,DEF:4,TIR:3}, fx:{endurance:1.35, attaque:1}, tags:['Pressing haut','Jeu direct'] },
    { id:'meneur', nom:'Meneur de jeu', desc:'Vision et passes décisives.', bonus:{PAS:10,DRI:3}, fx:{pass:1.3}, tags:['Possession'] },
    { id:'mezzala', nom:'Mezzala', desc:'Se projette dans la surface.', bonus:{DRI:6,TIR:6}, fx:{attaque:1, shot:1.1}, tags:['Jeu sur les ailes','Contre-attaque'] }
  ],
  MOC: [
    { id:'dix', nom:'Numéro 10', desc:'Créateur, dribble et dernier geste.', bonus:{PAS:7,DRI:7}, fx:{pass:1.25, dribble:1.2}, tags:['Possession'] },
    { id:'faux9', nom:'Faux 9', desc:'Décroche, combine et frappe.', bonus:{TIR:6,PAS:6}, fx:{shot:1.12, pass:1.1}, tags:['Possession','Pressing haut'] },
    { id:'infiltreur', nom:'Infiltreur', desc:'Appels dans la surface, frappe vite.', bonus:{VIT:6,TIR:7}, fx:{shot:1.15, sprint:1.08}, tags:['Contre-attaque','Jeu direct'] }
  ],
  AIL: [
    { id:'dribbleur', nom:'Dribbleur', desc:'Élimine en un contre un.', bonus:{DRI:10,VIT:3}, fx:{dribble:1.4}, tags:['Possession','Jeu sur les ailes'] },
    { id:'deborde', nom:'Ailier de débordement', desc:'Vitesse pure et centres.', bonus:{VIT:9,PAS:5}, fx:{sprint:1.15, pass:1.15}, tags:['Jeu sur les ailes','Contre-attaque'] },
    { id:'inverse', nom:'Ailier inversé', desc:'Repique et frappe enroulée.', bonus:{TIR:9,DRI:4}, fx:{shot:1.2}, tags:['Contre-attaque','Pressing haut'] }
  ],
  BU: [
    { id:'renard', nom:'Renard des surfaces', desc:'Finition clinique dans la surface.', bonus:{TIR:10,POS:0}, fx:{shot:1.25}, tags:['Possession','Jeu sur les ailes'] },
    { id:'pivot', nom:'Pivot', desc:'Dos au but, protège et remise.', bonus:{PHY:10,PAS:3}, fx:{dribble:1.3, pass:1.1}, tags:['Jeu direct','Jeu sur les ailes'] },
    { id:'profondeur', nom:'Attaquant de profondeur', desc:'Appels dans le dos, très rapide.', bonus:{VIT:10,TIR:3}, fx:{sprint:1.15}, tags:['Contre-attaque','Pressing haut'] }
  ]
};

const DIFFS = [
  { id:'tres_simple', nom:'Très simple', desc:'Adversaires lents, visée assistée.', ia:0.62, react:0.55, tacl:0.35, gk:0.5, aide:1, blesse:0.3, sim:1.25 },
  { id:'simple', nom:'Simple', desc:'Pour découvrir le jeu tranquillement.', ia:0.74, react:0.42, tacl:0.5, gk:0.62, aide:0.8, blesse:0.6, sim:1.12 },
  { id:'moyen', nom:'Moyen', desc:'Équilibré.', ia:0.85, react:0.32, tacl:0.7, gk:0.74, aide:0.5, blesse:1, sim:1 },
  { id:'pro', nom:'Pro', desc:'Les défenseurs pressent fort.', ia:0.94, react:0.24, tacl:0.9, gk:0.84, aide:0.25, blesse:1, sim:0.92 },
  { id:'legende', nom:'Légende', desc:'Aucune erreur adverse.', ia:1.02, react:0.17, tacl:1.1, gk:0.93, aide:0, blesse:1.1, sim:0.85 },
  { id:'realiste', nom:'Réaliste', desc:'Vraies stats d\'équipe, événements aléatoires, blessures, fatigue.', ia:0.98, react:0.2, tacl:1, gk:0.9, aide:0, blesse:1.6, sim:1, realiste:true }
];

const TACTIQUES = ['Possession','Contre-attaque','Pressing haut','Bloc bas','Jeu sur les ailes','Jeu direct'];

const NATIONS = ['France','Belgique','Suisse','Maroc','Algérie','Tunisie','Sénégal','Côte d\'Ivoire','Cameroun','Canada','Portugal','Espagne','Italie','Brésil','Autre'];

// ===== Compétitions (noms génériques) =====
const COMPETITIONS = {
  L: { nom: 'Division Élite', court: 'Championnat', ico: '🏆' },
  C: { nom: 'Coupe des Régions', court: 'Coupe nationale', ico: '🥇', tours: ['16es de finale', '8es de finale', 'Quarts de finale', 'Demi-finales', 'Finale'] },
  E: { nom: 'Coupe des Étoiles', court: 'Coupe continentale', ico: '⭐', tours: ['8es de finale', 'Quarts de finale', 'Demi-finales', 'Finale'] },
  I: { nom: 'Match international', court: 'Sélection', ico: '🌍' }
};
// Journées (nombre de journées de championnat déjà jouées) avant lesquelles a lieu chaque tour / match
const AGENDA_COUPE = [5, 11, 19, 25, 31];
const AGENDA_EURO = [7, 14, 21, 28];
const AGENDA_INTER = [9, 17, 27];

// Sélections nationales (niveau, couleurs) : adversaires des matchs internationaux
const SELECTIONS = {
  'France': [85, '#1e3a8a', '#ffffff'], 'Belgique': [82, '#dc2626', '#facc15'], 'Suisse': [78, '#dc2626', '#ffffff'],
  'Maroc': [80, '#b91c1c', '#15803d'], 'Algérie': [76, '#15803d', '#ffffff'], 'Tunisie': [74, '#dc2626', '#ffffff'],
  'Sénégal': [79, '#16a34a', '#facc15'], 'Côte d\'Ivoire': [78, '#f97316', '#ffffff'], 'Cameroun': [76, '#15803d', '#dc2626'],
  'Canada': [74, '#dc2626', '#ffffff'], 'Portugal': [84, '#991b1b', '#15803d'], 'Espagne': [86, '#b91c1c', '#facc15'],
  'Italie': [84, '#1d4ed8', '#ffffff'], 'Brésil': [86, '#facc15', '#15803d'], 'Autre': [70, '#475569', '#ffffff']
};

// Entraînement hebdomadaire : exercices par attribut
const EXOS = { TIR: 'Finition', VIT: 'Sprints', PAS: 'Jeu de passes', DRI: 'Conduite de balle', DEF: 'Duels défensifs', PHY: 'Musculation',
  PLO: 'Plongeons', REF: 'Réflexes', POS: 'Placement', REL: 'Jeu au pied', CPA: 'Coups de pied arrêtés' };

// Onboarding : une bulle par onglet, la première saison
const TUTO = {
  acc: ['Bienvenue dans ta carrière', 'Le grand bouton rose montre toujours ta prochaine étape (pré-saison, championnat, coupe ou sélection). Avant chaque match, choisis un entraînement ou du repos.'],
  sai: ['Saison et compétitions', 'Les onglets en haut de cet écran passent du classement aux coupes, aux meilleurs buteurs et au palmarès.'],
  jou: ['Ton joueur', '100 points d\'expérience = 1 point d\'attribut à placer (ou répartition automatique). Ton style de jeu doit coller à la tactique du club.'],
  mer: ['Mercato et contrat', 'Les offres arrivent surtout l\'été, un peu l\'hiver. Avant de signer, tu négocies salaire, durée, rôle et clause libératoire.']
};
