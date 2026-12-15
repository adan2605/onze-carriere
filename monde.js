// ===== Onze Carrière : le monde (22 pays, 3 divisions chacun) =====
// Les vrais clubs et effectifs sont dans reels.js ; le niveau moyen de chaque championnat suit la hiérarchie réelle des ligues.
// base = niveau moyen de la 1re division (la 1re division française vaut ~70).
const PAYS = [
  { code: 'FR', nom: 'France', nat: 'France', base: 70, sel: [85, '#1e3a8a', '#ffffff'] },
  { code: 'EN', nom: 'Angleterre', nat: 'Angleterre', base: 75, sel: [86, '#ffffff', '#1e3a8a'] },
  { code: 'ES', nom: 'Espagne', nat: 'Espagne', base: 74, sel: [86, '#b91c1c', '#facc15'] },
  { code: 'IT', nom: 'Italie', nat: 'Italie', base: 73, sel: [84, '#1d4ed8', '#ffffff'] },
  { code: 'DE', nom: 'Allemagne', nat: 'Allemagne', base: 73, sel: [85, '#ffffff', '#111111'] },
  { code: 'PT', nom: 'Portugal', nat: 'Portugal', base: 68, sel: [84, '#991b1b', '#15803d'] },
  { code: 'NL', nom: 'Pays-Bas', nat: 'Pays-Bas', base: 67, sel: [83, '#f97316', '#ffffff'] },
  { code: 'BE', nom: 'Belgique', nat: 'Belgique', base: 66, sel: [82, '#dc2626', '#facc15'] },
  { code: 'TR', nom: 'Turquie', nat: 'Turquie', base: 65, sel: [80, '#dc2626', '#ffffff'] },
  { code: 'SC', nom: 'Écosse', nat: 'Écosse', base: 61, sel: [76, '#1e3a8a', '#ffffff'] },
  { code: 'CH', nom: 'Suisse', nat: 'Suisse', base: 61, sel: [78, '#dc2626', '#ffffff'] },
  { code: 'BR', nom: 'Brésil', nat: 'Brésil', base: 68, sel: [86, '#facc15', '#15803d'] },
  { code: 'AR', nom: 'Argentine', nat: 'Argentine', base: 66, sel: [87, '#7dd3fc', '#ffffff'] },
  { code: 'SA', nom: 'Arabie saoudite', nat: 'Arabie saoudite', base: 64, sel: [74, '#15803d', '#ffffff'] },
  { code: 'MX', nom: 'Mexique', nat: 'Mexique', base: 64, sel: [79, '#15803d', '#ffffff'] },
  { code: 'US', nom: 'États-Unis', nat: 'États-Unis', base: 63, sel: [78, '#ffffff', '#1e3a8a'] },
  { code: 'CA', nom: 'Canada', nat: 'Canada', base: 53, sel: [74, '#dc2626', '#ffffff'] },
  { code: 'JP', nom: 'Japon', nat: 'Japon', base: 62, sel: [80, '#1e3a8a', '#ffffff'] },
  { code: 'KR', nom: 'Corée du Sud', nat: 'Corée du Sud', base: 61, sel: [79, '#dc2626', '#ffffff'] },
  { code: 'CN', nom: 'Chine', nat: 'Chine', base: 58, sel: [70, '#dc2626', '#facc15'] },
  { code: 'EG', nom: 'Égypte', nat: 'Égypte', base: 58, sel: [76, '#dc2626', '#111111'] },
  { code: 'IL', nom: 'Israël', nat: 'Israël', base: 57, sel: [72, '#1d4ed8', '#ffffff'] },
  { code: 'ZA', nom: 'Afrique du Sud', nat: 'Afrique du Sud', base: 56, sel: [72, '#facc15', '#15803d'] },
];
const DIV_OFFS = [0, -7, -12];
const LIGUE_NOMS = ['Élite', 'Division 2', 'Division 3'];
const paysDe = code => PAYS.find(p => p.code === code);
function ligueNom(code, div) { const P = paysDe(code); return LIGUE_NOMS[div] + ' ' + (P ? P.nom : ''); }
// ---------- vrais clubs et vrais joueurs (reels.js) ----------
const TACTIQUES_CLUBS = { 'Paris Saint-Germain': 'Possession', 'Barcelona': 'Possession', 'Manchester City': 'Possession', 'Bayern Munich': 'Pressing haut', 'Arsenal': 'Possession', 'Liverpool': 'Pressing haut',
  'Real Madrid': 'Contre-attaque', 'Atlético Madrid': 'Bloc bas', 'Getafe': 'Bloc bas', 'Inter Milan': 'Jeu direct', 'Napoli': 'Possession', 'Juventus': 'Contre-attaque', 'Marseille': 'Possession', 'Lens': 'Pressing haut',
  'Lille': 'Contre-attaque', 'Lyon': 'Possession', 'Monaco': 'Pressing haut', 'Rennes': 'Jeu sur les ailes', 'Borussia Dortmund': 'Contre-attaque', 'Athletic Bilbao': 'Jeu sur les ailes' };
const hacher = t => { let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; };
const butsDe = (atk, base) => Math.round(34 * 1.33 * Math.pow(atk / base, 2.1));
function clubReel(r, id, code, div, base) {
  const niv = (r[4] + r[5]) / 2, al = () => (Math.random() - .5) * 1.6, TAC = ['Possession', 'Pressing haut', 'Contre-attaque', 'Bloc bas', 'Jeu sur les ailes', 'Jeu direct'];
  return { id, nom: r[0], court: r[1], c1: r[2], c2: r[3], atk: Math.round((r[4] + al()) * 10) / 10, def: Math.round((r[5] + al()) * 10) / 10, tac: TACTIQUES_CLUBS[r[0]] || TAC[hacher(code + r[0]) % 6],
    gf: r[6] || butsDe(r[4], base), ga: r[7] || butsDe(base, r[5]), pb: 100 + (hacher(r[0]) % 30), budget: Math.round(20 * Math.exp((niv - 60) / 9)), pays: code, div };
}
// Génère tous les clubs du monde. La 1re division française garde les ids 0 à 17.
function genererMonde(baseFR) {
  const clubs = {}, ligues = {}; let id = 1000;
  for (const P of PAYS) {
    ligues[P.code] = [];
    for (let d = 0; d < 3; d++) {
      if (P.code === 'FR' && d === 0 && baseFR) { baseFR.forEach(t => { t.pays = 'FR'; t.div = 0; clubs[t.id] = t; }); ligues.FR.push(baseFR.map(t => t.id)); continue; }
      ligues[P.code].push(REELS[P.code][d].map(r => { clubs[id] = clubReel(r, id, P.code, d, P.base + DIV_OFFS[d]); return id++; }));
    }
  }
  return { clubs, ligues };
}
// Effectif réel d'un club : [{ num, l (G, D, M, F), an (naissance), nom, q (niveau si vedette), po (poste) }]
const EFFECTIFS = {}; let INDEX_REELS = null;
function lireJoueurs(txt) {
  return txt ? txt.split(';').map(x => { const m = x.match(/^(\d{0,3})([GDMF])(\d\d)?(.+?)(?::(\d\d)([A-Z]+))?$/); if (!m) return null;
    const p = { num: +m[1] || 0, l: m[2], an: m[3] ? (+m[3] > 30 ? 1900 : 2000) + +m[3] : 0, nom: m[4], q: +m[5] || 0 }; p.po = m[6] || posteProbable(p); return p; }).filter(Boolean) : [];
}
function posteProbable(p) { // Wikipédia ne donne que gardien, défenseur, milieu ou attaquant : on précise avec le numéro
  const h = hacher(p.nom) % 100, n = p.num;
  if (p.l === 'G') return 'GB';
  if (p.l === 'D') return n === 2 || n === 3 ? 'DL' : n === 4 || n === 5 || n === 6 ? 'DC' : h < 45 ? 'DL' : 'DC';
  if (p.l === 'M') return n === 10 ? 'MOC' : n === 7 || n === 11 ? 'AIL' : n === 6 || n === 5 ? 'MDC' : n === 8 ? 'MC' : h < 45 ? 'MC' : h < 70 ? 'MDC' : 'MOC';
  return n === 9 ? 'BU' : n === 7 || n === 11 || n === 10 ? 'AIL' : h < 50 ? 'BU' : 'AIL';
}
function joueursReels(pays, nom) {
  if (!INDEX_REELS) { INDEX_REELS = {}; for (const c in REELS) for (const L of REELS[c]) for (const r of L) INDEX_REELS[c + '|' + r[0]] = r[8]; }
  const k = pays + '|' + nom; return EFFECTIFS[k] || (EFFECTIFS[k] = lireJoueurs(pays === 'SEL' ? REELS_SELECTIONS[nom] : INDEX_REELS[k]));
}
// Effectif actuel d'une équipe (club ou sélection), transferts de la carrière compris. mouv = [[nom, id du club quitté, id du nouveau club], ...]
function effectifDe(t, mouv, trouver) {
  if (!t) return [];
  if (t.nation) return joueursReels('SEL', t.nation);
  let L = joueursReels(t.pays, t.nom);
  for (const [nom, de, vers] of mouv || []) {
    if (de === t.id) L = L.filter(p => p.nom !== nom);
    if (vers === t.id && !L.some(p => p.nom === nom)) { const o = trouver(de), j = o && joueurPartout(o, nom, mouv, trouver); if (j) L = L.concat(j); }
  }
  return L;
}
function joueurPartout(t, nom) { const d = joueursReels(t.pays, t.nom).find(p => p.nom === nom); if (d) return d; for (const k in EFFECTIFS) { const x = EFFECTIFS[k].find(p => p.nom === nom); if (x) return x; } return null; }
const LIGNES = { GB: 'G', DC: 'D', DL: 'D', MDC: 'M', MC: 'M', MOC: 'M', AIL: 'F', BU: 'F' };
// plus la note est haute, plus le joueur a de chances d'être titulaire à ce poste
function noteTitulaire(p, po) {
  const L = LIGNES[po]; if ((p.l === 'G') !== (L === 'G')) return -99;
  const proche = { MC: ['MDC', 'MOC'], MDC: ['MC', 'DC'], MOC: ['MC', 'AIL'], AIL: ['MOC', 'BU'], BU: ['AIL'], DC: ['DL', 'MDC'], DL: ['DC'] }[po] || [];
  return (p.po === po ? 40 : proche.includes(p.po) ? 22 : p.l === L ? 12 : -10) + (p.q ? p.q - 55 : 0) + (p.num && p.num <= 11 ? 8 : p.num && p.num <= 25 ? 4 : 0) + (p.an ? 4 : 0);
}
function composition(L, postes, pris) { // un joueur différent pour chaque poste
  const vus = new Set(pris || []);
  return postes.map(po => { let b = null, bn = -50; for (const p of L) if (!vus.has(p.nom)) { const n = noteTitulaire(p, po); if (n > bn) { bn = n; b = p; } } if (b) vus.add(b.nom); return b; });
}

// ---------- valeur marchande (barème proche de Transfermarkt, en M€) ----------
const BAREME = [[40, .02], [48, .05], [53, .1], [58, .25], [62, .7], [66, 2], [70, 5.5], [74, 13], [78, 25], [82, 45], [85, 68], [88, 105], [91, 160], [94, 200], [99, 220]];
function bareme(q) {
  if (q <= BAREME[0][0]) return BAREME[0][1];
  for (let i = 1; i < BAREME.length; i++) if (q <= BAREME[i][0]) { const [a, x] = BAREME[i - 1], [b, y] = BAREME[i]; return x * Math.pow(y / x, (q - a) / (b - a)); }
  return BAREME[BAREME.length - 1][1];
}
const COTE_POSTE = { GB: .6, DC: .88, DL: .85, MDC: .95, MC: 1, MOC: 1.08, AIL: 1.12, BU: 1.1 };
const COTE_AGE = [[17, 1.15], [20, 1.25], [23, 1.2], [25, 1.08], [27, .95], [28, .85], [29, .72], [30, .58], [31, .46], [32, .35], [33, .26], [34, .18], [35, .12], [37, .06], [40, .03]];
function coteAge(a) { if (a <= 17) return COTE_AGE[0][1]; for (let i = 1; i < COTE_AGE.length; i++) if (a <= COTE_AGE[i][0]) { const [x, u] = COTE_AGE[i - 1], [y, v] = COTE_AGE[i]; return u + (v - u) * (a - x) / (y - x); } return .03; }
function arrondiValeur(v) { const pas = v >= 100 ? 5 : v >= 20 ? 1 : v >= 5 ? .5 : v >= 1 ? .1 : v >= .1 ? .025 : .01; return Math.max(.01, Math.round(Math.round(v / pas) * pas * 1000) / 1000); }
function valeurMarchande({ q, age, poste, pot, preuves = 1, contrat = 3 }) {
  // le potentiel d'un jeune compte, mais surtout quand il a déjà fait ses preuves
  const attente = age < 24 ? Math.max(0, (pot || q) - q) * (.12 + .18 * preuves) * (24 - age) / 7 : 0;
  const v = bareme(q + attente) * (COTE_POSTE[poste] || 1) * coteAge(age) * (.25 + .75 * preuves) * (contrat <= 1 ? .7 : contrat === 2 ? .9 : 1);
  return v > 170 ? 170 + (v - 170) * .35 : v; // presque personne ne dépasse 200 M€
}
const salaireDe = v => Math.max(1, Math.round(7 * Math.pow(v, .79))); // k€ par semaine

// sélections nationales et nationalités des nouveaux pays
for (const P of PAYS) if (!SELECTIONS[P.nat]) SELECTIONS[P.nat] = P.sel;
for (const P of PAYS) if (!NATIONS.includes(P.nat)) NATIONS.splice(NATIONS.indexOf('Autre'), 0, P.nat);
