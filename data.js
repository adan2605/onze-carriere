// ===== Onze Carrière : données du jeu (équipes et joueurs fictifs) =====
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

// Équipes fictives. gf/ga = buts marqués/encaissés la saison passée (34 journées), pb = balles perdues par match
const EQUIPES_BASE = [
  ['Olympique Valmont','OVA','#1d4ed8','#ffffff',86,84,'Possession',78,24,92,210],
  ['Racing Port-Azur','RPA','#0ea5e9','#0b1324',84,80,'Pressing haut',72,30,98,170],
  ['AS Montclair','ASM','#dc2626','#ffffff',82,82,'Contre-attaque',61,27,104,150],
  ['FC Lysandre','FCL','#7c3aed','#facc15',80,77,'Possession',64,35,95,120],
  ['Stade Bellerive','STB','#16a34a','#ffffff',78,79,'Bloc bas',49,31,112,95],
  ['US Corvane','USC','#f97316','#111827',77,74,'Jeu sur les ailes',56,41,108,80],
  ['Sporting Calandre','SPC','#065f46','#fde68a',76,75,'Contre-attaque',50,40,110,70],
  ['Athletic Rocheval','ATR','#b91c1c','#1f2937',74,75,'Jeu direct',46,42,118,55],
  ['FC Duneville','FCD','#eab308','#1e3a8a',73,72,'Pressing haut',47,46,113,50],
  ['Union Saint-Aubrac','USA','#0f766e','#f8fafc',72,73,'Bloc bas',38,40,121,42],
  ['Étoile Vereck','ETV','#be185d','#ffffff',71,70,'Possession',45,49,101,40],
  ['AC Mirabel','ACM','#111827','#f43f5e',70,71,'Contre-attaque',41,47,116,35],
  ['Real Castelmar','RCM','#f5f5f4','#7c2d12',69,68,'Jeu sur les ailes',43,52,114,30],
  ['SC Hautmont','SCH','#4338ca','#f472b6',68,69,'Jeu direct',37,51,123,26],
  ['Dynamo Ferrandi','DYF','#991b1b','#93c5fd',67,67,'Pressing haut',39,55,119,24],
  ['FC Pradelle','FCP','#15803d','#facc15',65,67,'Bloc bas',31,50,127,20],
  ['Inter Solenne','INS','#1e40af','#000000',64,64,'Possession',36,60,111,18],
  ['Vaillante Brissac','VBR','#ca8a04','#14532d',62,63,'Jeu direct',30,63,125,15]
];

const PRENOMS = ['Lucas','Noah','Malik','Yanis','Théo','Enzo','Sami','Ilyes','Hugo','Rayan','Nolan','Adam','Kylian','Mathis','Bilal','Amadou','Ousmane','Diego','Matteo','Jonas','Lenny','Iker','Tiago','Moussa','Evan','Axel','Nabil','Kenzo','Joaquín','Elias'];
const NOMS = ['Moreau','Diallo','Benali','Garnier','Ferreira','Lambert','Traoré','Rousseau','Okafor','Marchal','Haddad','Leroy','Camara','Vidal','Fontaine','Keita','Bernier','Santos','Mercier','Ndiaye','Aubert','Costa','Perrin','Sissoko','Delmas','Rinaldi','Brunet','Kane','Vasseur','Lopes'];
const NATIONS = ['France','Belgique','Suisse','Maroc','Algérie','Tunisie','Sénégal','Côte d\'Ivoire','Cameroun','Canada','Portugal','Espagne','Italie','Brésil','Autre'];

// ===== Compétitions (toutes fictives) =====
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

// Clubs étrangers de la coupe continentale : nom, court, c1, c2, atk, def, tactique
const CLUBS_ETRANGERS = [
  ['Real Valdoria', 'RVD', '#fafafa', '#6d28d9', 88, 85, 'Possession'],
  ['Kingsmoor Athletic', 'KMA', '#0c4a6e', '#fbbf24', 86, 84, 'Pressing haut'],
  ['Rotterhaven SV', 'RSV', '#e11d48', '#ffffff', 85, 82, 'Possession'],
  ['Kaltenberg 04', 'K04', '#facc15', '#111111', 84, 81, 'Pressing haut'],
  ['Atlético Sierra Alta', 'ASA', '#b91c1c', '#ffffff', 82, 85, 'Contre-attaque'],
  ['Calcio Montebruno', 'CMB', '#1e3a8a', '#e5e7eb', 81, 86, 'Bloc bas'],
  ['Sporting Lagoa', 'SLA', '#15803d', '#fde047', 81, 79, 'Contre-attaque'],
  ['Union Brabanteau', 'UBR', '#9333ea', '#ffffff', 80, 79, 'Jeu sur les ailes'],
  ['FK Zelengrad', 'FKZ', '#166534', '#ffffff', 79, 79, 'Jeu direct'],
  ['Dinamo Varnesk', 'DVA', '#7f1d1d', '#93c5fd', 78, 78, 'Pressing haut'],
  ['Dunmore Rovers', 'DRO', '#047857', '#ffffff', 77, 77, 'Jeu direct'],
  ['Panthyreos FC', 'PTH', '#1d4ed8', '#ffffff', 76, 78, 'Bloc bas']
];
// Petits clubs qui entrent en coupe nationale : nom, court, c1, c2, niveau, tactique
const CLUBS_AMATEURS = [
  ['US Prés-Verts', 'UPV', '#16a34a', '#ffffff', 63, 'Bloc bas'], ['AS Saint-Florac', 'SFL', '#2563eb', '#ffffff', 62, 'Contre-attaque'],
  ['Stade Roncière', 'SRO', '#dc2626', '#fde68a', 62, 'Jeu direct'], ['FC Hautes-Combes', 'FHC', '#0f766e', '#ffffff', 61, 'Bloc bas'],
  ['Entente Vallon', 'EVA', '#a16207', '#111827', 60, 'Jeu direct'], ['JS Castelnoir', 'JSC', '#111827', '#f8fafc', 60, 'Contre-attaque'],
  ['Olympique Marnay', 'OMA', '#7c3aed', '#ffffff', 59, 'Jeu sur les ailes'], ['AC Bord-de-Loue', 'ABL', '#0891b2', '#ffffff', 58, 'Bloc bas'],
  ['RC Cévenol', 'RCC', '#b45309', '#ffffff', 58, 'Jeu direct'], ['US Pierrefeu', 'UPF', '#be123c', '#ffffff', 57, 'Contre-attaque'],
  ['FC Trois-Rivières', 'F3R', '#1d4ed8', '#facc15', 57, 'Pressing haut'], ['Avenir Saint-Gond', 'ASG', '#15803d', '#111827', 56, 'Bloc bas'],
  ['Cheminots de Lure', 'CDL', '#4b5563', '#f97316', 55, 'Jeu direct'], ['SA Bréhal-Mer', 'SBM', '#0ea5e9', '#ffffff', 55, 'Jeu sur les ailes']
];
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
