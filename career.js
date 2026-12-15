// ===== Onze Carrière : mode carrière, interface et sauvegarde =====
{
const R = Math.random, cl = (v, a, b) => v < a ? a : v > b ? b : v, $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = a => a[R() * a.length | 0];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const SAVE = 'onze-carriere-v1', SON = 'onze-son', SON_V1 = 'onze-carriere-son', VERSION = 2;
const NB_J = 34;
const ID_ETR = 100, ID_AMA = 200, ID_NAT = 300;
let G = null;          // état de la carrière
let M = null;          // match en cours
let creation = {};     // brouillon de création
let onglet = 'acc', sous = 'lig';

// ---------- utilitaires ----------
const diff = () => DIFFS.find(d => d.id === G.diff) || DIFFS[2];
const team = id => (id >= ID_ETR && id < 1000) ? G.ext[id] : (G.clubs ? G.clubs[id] : G.teams[id]);
const club = () => team(G.j1.club);
const style = (p = G.j1) => STYLES[p.poste].find(s => s.id === p.style) || STYLES[p.poste][0];
// vrais joueurs : effectif d'une équipe, transferts de la carrière compris
const effectif = t => effectifDe(t, G && G.mouv, id => team(id));
const sansNom = (t, num) => 'N° ' + num + ' (' + t.court + ')'; // effectif inconnu : jamais de nom inventé
function buteurDe(t) { // un vrai joueur de l'équipe, les attaquants plus souvent
  const w = { BU: 10, AIL: 6, MOC: 4.5, MC: 2.2, MDC: 1.2, DL: 1, DC: 1.4, GB: 0 }, L = composition(effectif(t), ['DL', 'DC', 'DC', 'DL', 'MDC', 'MC', 'MOC', 'AIL', 'AIL', 'BU', 'BU', 'MC']).filter(Boolean);
  if (!L.length) return sansNom(t, 7 + (R() * 5 | 0));
  let r = R() * L.reduce((s, p) => s + w[p.po], 0); for (const p of L) { r -= w[p.po]; if (r <= 0) return p.nom; } return L[0].nom;
}
const deNom = n => /^Les /.test(n) ? 'des ' + n.slice(4) : /^Le /.test(n) ? 'du ' + n.slice(3) : (/^[AEIOUÀÂÉÈÊÎÔÛİ]/.test(n) ? "d'" : 'de ') + n; // d'Angers, du Havre, de Lens
const anneeCiv = () => (G && G.annee || 2027) - 1;
const ageDe = p => p.an ? anneeCiv() - p.an : 0;
function poisson(l) { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= R(); } while (p > L); return k - 1; }
function attrsEff(p = G.j1) { const a = Object.assign({}, p.at), b = style(p).bonus; for (const k in b) a[k] = Math.min(99, a[k] + b[k]); return a; }
function ovr(p = G.j1) { const a = attrsEff(p), w = POIDS[p.poste]; let s = 0; for (const k in w) s += a[k] * w[k]; return Math.round(s); }
function teamOvr(t) { return Math.round((t.atk + t.def) / 2); }
function fit(t, p = G.j1) { return style(p).tags.includes(t.tac); }
function moyNote(st) { return st.mj ? st.notes / st.mj : 0; }
function valeur(p = G.j1) {
  const mj = (p.stats.mj || 0) + (G.histo || []).reduce((s, h) => s + (h.mj || 0), 0); // matchs pros joués
  let v = valeurMarchande({ q: ovr(p), age: p.age, poste: p.poste, pot: p.pot, preuves: cl(mj / 45, 0, 1), contrat: p.contrat });
  const st = p.stats; if (st.mj > 4) v *= cl(1 + (moyNote(st) - 6.6) * .22, .8, 1.3);
  if (p.inter && p.inter.sel) v *= 1 + Math.min(.15, p.inter.sel * .01);
  return arrondiValeur(v);
}
const valeurStar = s => arrondiValeur(valeurMarchande({ q: s.q, age: s.age, poste: s.poste, pot: s.age < 22 ? s.q + 6 : s.q, preuves: 1, contrat: 3 }));
const eur = m => m >= 1 ? String(Math.round(m * 10) / 10).replace('.', ',') + ' M€' : Math.round(m * 1000) + ' k€';
function news(t, type) { G.news.unshift({ t, type: type || '', s: G.saison, j: G.j }); G.news.length = Math.min(G.news.length, 40); }
function sauver() { try { localStorage.setItem(SAVE, JSON.stringify(G)); } catch (_) {} }
function charger() { try { const s = localStorage.getItem(SAVE); return s ? JSON.parse(s) : null; } catch (_) { return null; } }
function statsVides() { return { mj: 0, tit: 0, min: 0, buts: 0, passD: 0, notes: 0, cs: 0, arrets: 0, encaisses: 0, tacles: 0, interceptions: 0, ballesPerdues: 0, passes: 0, passesOK: 0 }; }
function scVide() { const o = {}; for (const c of ['L', 'C', 'E']) o[c] = { mj: 0, buts: 0, passD: 0, cs: 0, notes: 0 }; return o; }
function logVide() { return { offres: { ete: 0, hiver: 0, fit: 0 }, ia: { n: 0, adapte: 0 }, ligue: { m: 0, b: 0 } }; }
const rang1 = n => n === 1 ? '1er' : n + 'e';
const pluriel = (n, s) => n + ' ' + s + (n > 1 ? 's' : '');

// ---------- son (réglage global, hors sauvegarde de carrière) ----------
// même clé que le moteur (bouton 🔊 en match) ; reprise de l'ancien réglage si besoin
try { const v1 = localStorage.getItem(SON_V1); if (v1 !== null && localStorage.getItem(SON) === null) localStorage.setItem(SON, v1); localStorage.removeItem(SON_V1); } catch (_) {}
function sonActif() { try { return localStorage.getItem(SON) !== '0'; } catch (_) { return true; } }
function appliquerSon() { try { if (typeof Moteur !== 'undefined' && Moteur.setSon) Moteur.setSon(sonActif()); } catch (_) {} }

// ---------- création de la ligue et des compétitions ----------
function nouvellesEquipes() {
  return REELS.FR[0].map((r, i) => clubReel(r, i, 'FR', 0, 70));
}
const gfDe = atk => Math.round(NB_J * 1.33 * Math.pow(atk / 74, 2.1)), gaDe = def => Math.round(NB_J * 1.33 * Math.pow(74 / def, 2.1));
function creerExt() {
  const ext = {};
  // ids 100+ et 200+ : seulement pour les coupes des très anciennes sauvegardes
  const etr = [].concat(...['EN', 'ES', 'IT', 'DE', 'PT', 'NL'].map(c => REELS[c][0].slice(0, 2))), ama = REELS.FR[2].slice(0, 14);
  etr.forEach((r, i) => { const id = ID_ETR + i, c = ['EN', 'ES', 'IT', 'DE', 'PT', 'NL'][i >> 1]; ext[id] = Object.assign(clubReel(r, id, c, 0, 74), { pb: 100, etr: true, gf: gfDe(r[4]), ga: gaDe(r[5]) }); });
  ama.forEach((r, i) => { const id = ID_AMA + i; ext[id] = Object.assign(clubReel(r, id, 'FR', 2, 74), { pb: 130, ama: true, gf: gfDe(r[4]), ga: gaDe(r[5]) }); });
  Object.keys(SELECTIONS).forEach((n, i) => { const s = SELECTIONS[n], id = ID_NAT + i;
    ext[id] = { id, nom: n === 'Autre' ? 'Sélection nationale' : n, court: n === 'Autre' ? 'SEL' : n.normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase(), c1: s[1], c2: s[2], atk: s[0], def: s[0], tac: pick(TACTIQUES), gf: gfDe(s[0]), ga: gaDe(s[0]), pb: 100, nation: n }; });
  return ext;
}
function calendrier() {
  const ids = shuffle(G.teams.map(t => t.id)), n = ids.length, arr = ids.slice(), rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const m = []; for (let i = 0; i < n / 2; i++) { const a = arr[i], b = arr[n - 1 - i]; m.push(r % 2 ? [b, a] : [a, b]); }
    rounds.push(m); arr.splice(1, 0, arr.pop());
  }
  return rounds.concat(rounds.map(m => m.map(([a, b]) => [b, a])));
}
function construireAgenda() {
  const a = [];
  for (let j = 0; j <= NB_J; j++) {
    const c = AGENDA_COUPE.indexOf(j), e = AGENDA_EURO.indexOf(j), i = AGENDA_INTER.indexOf(j);
    if (c >= 0) a.push({ t: 'C', n: c });
    if (e >= 0) a.push({ t: 'E', n: e });
    if (i >= 0) a.push({ t: 'I', n: i });
    if (j < NB_J) a.push({ t: 'L', j });
  }
  return a;
}
function classementVide() { const c = {}; G.teams.forEach(t => c[t.id] = { mj: 0, g: 0, n: 0, p: 0, bp: 0, bc: 0, pts: 0, pb: 0 }); return c; }
function classementTrie() {
  return G.teams.map(t => Object.assign({ id: t.id }, G.cl[t.id])).sort((a, b) => b.pts - a.pts || (b.bp - b.bc) - (a.bp - a.bc) || b.bp - a.bp);
}

// ---------- le monde : 23 pays × 3 divisions ----------
const cleL = (pays, div) => pays + div;
function rrCal(ids) { // calendrier aller-retour déterministe (méthode du cercle), toujours 34 journées quelle que soit la taille de la ligue
  const n = ids.length, arr = ids.slice(), rounds = [];
  for (let r = 0; r < n - 1; r++) { const m = []; for (let i = 0; i < n / 2; i++) { const a = arr[i], b = arr[n - 1 - i]; m.push(r % 2 ? [b, a] : [a, b]); } rounds.push(m); arr.splice(1, 0, arr.pop()); }
  let cal = []; const ar = rounds.concat(rounds.map(m => m.map(([a, b]) => [b, a]))); while (cal.length < NB_J) cal = cal.concat(ar);
  return cal.slice(0, NB_J);
}
function tableVide(ids) { const c = {}; ids.forEach(id => c[id] = { mj: 0, g: 0, n: 0, p: 0, bp: 0, bc: 0, pts: 0, pb: 0 }); return c; }
function nouvelleSaisonMonde() { // ordre de calendrier et classements vierges pour toutes les ligues
  G.ordre = {}; G.clM = {};
  for (const P of PAYS) G.ligues[P.code].forEach((ids, d) => { const k = cleL(P.code, d); G.ordre[k] = shuffle(ids.slice()); G.clM[k] = tableVide(ids); });
}
function activerLigue() {
  const k = cleL(G.pays, G.div);
  G.teams = G.ligues[G.pays][G.div].map(id => G.clubs[id]);
  G.cal = rrCal(G.ordre[k]); G.cl = G.clM[k];
  COMPETITIONS.L.nom = ligueNom(G.pays, G.div); COMPETITIONS.C.nom = 'Coupe nationale · ' + paysDe(G.pays).nom;
}
function trierTable(tab) { return Object.keys(tab).map(Number).map(id => Object.assign({ id }, tab[id])).sort((a, b) => b.pts - a.pts || (b.bp - b.bc) - (a.bp - a.bc) || b.bp - a.bp); }
function simulerMonde(j) { // une journée dans toutes les autres ligues du monde
  const actif = cleL(G.pays, G.div);
  for (const k in G.ordre) {
    if (k === actif) continue;
    const tab = G.clM[k], m = rrCal(G.ordre[k])[j]; if (!m) continue;
    for (const [h, a] of m) {
      const H = G.clubs[h], A = G.clubs[a], bh = poisson(cl(1.33 * Math.pow(H.atk / A.def, 2.1) * 1.1, .2, 4)), ba = poisson(cl(1.33 * Math.pow(A.atk / H.def, 2.1) * .9, .2, 4));
      const X = tab[h], Y = tab[a]; X.mj++; Y.mj++; X.bp += bh; X.bc += ba; Y.bp += ba; Y.bc += bh;
      if (bh > ba) { X.g++; Y.p++; X.pts += 3; } else if (bh < ba) { Y.g++; X.p++; Y.pts += 3; } else { X.n++; Y.n++; X.pts++; Y.pts++; }
    }
  }
}
function coupeIds() { // 32 clubs : 1re division puis les meilleurs des divisions suivantes (ton club est toujours engagé)
  const L = G.ligues[G.pays], tri = d => L[d].slice().sort((a, b) => teamOvr(G.clubs[b]) - teamOvr(G.clubs[a])), moi = G.j1.club;
  let ids = tri(0).concat(tri(1), tri(2));
  if (ids.length < 32) { // Canada : les clubs canadiens de MLS disputent la coupe, comme en vrai
    const pl = Object.values(G.clubs).filter(c => c.pays !== G.pays), can = pl.filter(c => G.pays === 'CA' && /^(Toronto FC|CF Montréal|Vancouver Whitecaps)/.test(c.nom));
    ids = can.concat(pl.filter(c => !can.includes(c) && c.div === 2)).map(c => c.id).slice(0, Math.max(can.length, 32 - ids.length)).concat(ids);
  }
  ids = ids.slice(0, 32);
  if (G.clubs[moi] && G.clubs[moi].pays === G.pays && !ids.includes(moi)) ids[ids.length - 1] = moi;
  return ids;
}
function euroIds(qualifs) { // 4 qualifiés de ton pays + 12 meilleurs clubs des autres pays
  const autres = [];
  for (const P of PAYS) if (P.code !== G.pays) { const top = G.ligues[P.code][0].slice().sort((a, b) => teamOvr(G.clubs[b]) - teamOvr(G.clubs[a])); autres.push(top[0], top[1]); }
  return qualifs.concat(autres.sort((a, b) => teamOvr(G.clubs[b]) - teamOvr(G.clubs[a])).slice(0, 12));
}
function qualifsPays() { const d1 = cleL(G.pays, 0); return (d1 === cleL(G.pays, G.div) ? classementTrie() : trierTable(G.clM[d1])).slice(0, 4).map(x => x.id); }
function changerLigue(pays, div) {
  G.pays = pays; G.div = div; activerLigue();
  G.stars = genererStars(); G.resJ = null;
}
function finSaisonMonde() { // champions, montées et descentes (3 par division), régression des niveaux
  G.champM = {}; const promus = [];
  for (const P of PAYS) {
    const L = G.ligues[P.code], tabs = L.map((_, d) => trierTable(G.clM[cleL(P.code, d)]));
    tabs.forEach((t, d) => { if (t[0] && t[0].mj) G.champM[cleL(P.code, d)] = G.clubs[t[0].id].nom; });
    for (let d = 0; d < 2; d++) {
      const down = tabs[d].slice(-3).map(x => x.id), up = tabs[d + 1].slice(0, 3).map(x => x.id);
      L[d] = L[d].filter(id => !down.includes(id)).concat(up); L[d + 1] = L[d + 1].filter(id => !up.includes(id)).concat(down);
      up.forEach(id => { G.clubs[id].div = d; promus.push(id); }); down.forEach(id => G.clubs[id].div = d + 1);
    }
    tabs.forEach(t => t.forEach(r => { const c = G.clubs[r.id]; if (r.mj) { c.gf = r.bp; c.ga = r.bc; } }));
  }
  for (const id in G.clubs) { const c = G.clubs[id], P = paysDe(c.pays), b = P.base + DIV_OFFS[c.div] + 2;
    c.atk = cl(c.atk + (b - c.atk) * .12 + (R() - .5) * 5, 40, 95); c.def = cl(c.def + (b - c.def) * .12 + (R() - .5) * 5, 40, 95); c.budget = (c.budget || 0) + 10 + teamOvr(c) / 4; }
  return promus;
}
function migrerMonde(s) { // ancienne sauvegarde : la Division Élite devient la 1re division française
  const m = genererMonde(s.teams); s.clubs = m.clubs; s.ligues = m.ligues; s.pays = 'FR'; s.div = 0;
  const clActif = s.cl; G = s; nouvelleSaisonMonde(); G.clM.FR0 = clActif; G.ordre.FR0 = s.teams.map(t => t.id);
  const cal = s.cal; activerLigue(); G.cal = cal; // on garde le calendrier en cours
  for (let j = 0; j < (s.j || 0); j++) simulerMonde(j);
}
// --- coupes à élimination directe ---
function nouvelleCoupe(code, ids) { const c = { code, vivants: ids.slice(), tour: 0, paires: null, res: [], vainqueur: null }; tirage(c); return c; }
function tirage(c) {
  const v = shuffle(c.vivants.slice()), p = [];
  for (let i = 0; i < v.length; i += 2) { let h = v[i], a = v[i + 1]; if (team(a).ama && !team(h).ama) [h, a] = [a, h]; p.push([h, a]); }
  c.paires = p;
}
function tirsAuBut() {
  let a = 0, b = 0;
  for (let i = 0; i < 5; i++) { if (R() < .76) a++; if (R() < .76) b++; }
  while (a === b) { if (R() < .74) a++; if (R() < .74) b++; }
  return [a, b];
}
function jouerTourCoupe(code, resUser) {
  const c = code === 'C' ? G.coupe : G.euro; if (!c || !c.paires) return;
  const tours = COMPETITIONS[code].tours, finale = c.tour === tours.length - 1, res = [];
  for (const [h, a] of c.paires) {
    let bh, ba, tab = null;
    if (resUser && resUser.h === h && resUser.a === a) ({ bh, ba, tab } = resUser);
    else { const [lh, la] = lambdas(h, a, G.j1.club, finale); bh = poisson(lh); ba = poisson(la); if (bh === ba) tab = tirsAuBut(); }
    const w = bh > ba ? h : ba > bh ? a : (tab[0] > tab[1] ? h : a);
    res.push({ h, a, bh, ba, tab, w });
  }
  c.res.push(res); c.vivants = res.map(x => x.w); c.tour++; c.paires = null;
  const moi = G.j1.club, monRes = res.find(x => x.h === moi || x.a === moi);
  if (c.vivants.length === 1) {
    const w = c.vivants[0]; c.vainqueur = w;
    G.palm[code].push({ s: G.saison, annee: G.annee, id: w, nom: team(w).nom });
    if (w === moi) { G.j1.trophees.push({ s: G.saison, annee: G.annee, comp: code, club: team(w).nom }); news(COMPETITIONS[code].ico + ' ' + team(w).nom + ' remporte la ' + COMPETITIONS[code].nom + ' ! Un trophée de plus pour toi.', 'good'); }
    else news(COMPETITIONS[code].ico + ' ' + team(w).nom + ' remporte la ' + COMPETITIONS[code].nom + '.', 'info');
  } else {
    tirage(c);
    if (monRes && monRes.w === moi) { const m = c.paires.find(x => x.includes(moi)); news('🎲 Tirage ' + COMPETITIONS[code].court + ' (' + tours[c.tour] + ') : ' + team(m[0]).nom + ' – ' + team(m[1]).nom + '.', 'info'); }
  }
}
// --- joueurs vedettes simulés de la ligue (classement des buteurs, récompenses) ---
const POSTES_STARS = ['GB', 'DC', 'DL', 'MC', 'MOC', 'AIL', 'BU'];
function espoir(t, poste, pris) { // jeune joueur réel d'un autre club du pays (puis des pays voisins)
  const etoiles = new Set((G.stars || []).map(s => s.nom).concat([...pris])), l = LIGNES[poste], ids = shuffle([].concat(...G.ligues[t.pays]).filter(id => id !== t.id)).concat(shuffle(Object.keys(G.clubs).map(Number)).slice(0, 60));
  for (const id of ids) {
    const p = effectif(G.clubs[id]).find(p => LIGNES[p.po] === l && !etoiles.has(p.nom) && ageDe(p) <= 25 && (ageDe(p) >= 16 || !p.an));
    if (p) { if (G.mouv) G.mouv.push([p.nom, id, t.id]); return p; }
  }
  return null;
}
function nouvelleStar(tid, poste, jeune) {
  const t = team(tid), pris = new Set((G.stars || []).filter(s => s.club === tid).map(s => s.nom)), L = effectif(t).filter(p => !pris.has(p.nom) && !(ageDe(p) > (jeune ? 29 : 36)));
  let r = composition(L, [poste])[0];
  if (jeune && (!r || LIGNES[r.po] !== LIGNES[poste])) r = espoir(t, poste, pris); // plus de jeune à ce poste : le club en recrute un vrai ailleurs
  let age = r && ageDe(r) >= 16 ? ageDe(r) : jeune ? 18 + (R() * 3 | 0) : 21 + (R() * 10 | 0);
  const lvl = teamOvr(t), q = r && r.q && !jeune ? cl(r.q + Math.round((R() - .5) * 2), 55, 94) : Math.round(cl(lvl - (lvl > 80 ? (lvl - 80) * .7 : 0) + (R() - .5) * 6 + (jeune ? -4 : 0), 45, 88));
  const stl = STYLES[poste].find(s => s.tags.includes(t.tac)) || STYLES[poste][0];
  return { id: (G.starId = (G.starId || 0) + 1), nom: r ? r.nom : sansNom(t, { GB: 1, DC: 4, DL: 2, MC: 8, MOC: 10, AIL: 7, BU: 9 }[poste] || 12), age, poste, club: tid, q, style: stl.id, st: { mj: 0, buts: 0, passD: 0, cs: 0, notes: 0 } };
}
function genererStars() {
  G.stars = [];
  for (const t of G.teams) completerStars(t);
  return G.stars;
}
function completerStars(t) { for (const po of POSTES_STARS) if (!(t.id === G.j1.club && po === G.j1.poste) && !G.stars.some(s => s.club === t.id && s.poste === po)) G.stars.push(nouvelleStar(t.id, po)); }
const W_BUT = { GB: 0, DC: .045, DL: .025, MC: .07, MOC: .12, AIL: .15, BU: .27 };
const W_PD = { GB: .01, DC: .02, DL: .08, MC: .14, MOC: .2, AIL: .17, BU: .08 };
function repartir(tid, buts, encaisses, ub, upd, gagne) {
  const S = G.stars.filter(s => s.club === tid); if (!S.length) return;
  const note = new Map(S.map(s => [s, 6.1 + (s.q - 72) / 25 + (R() - .5) * .8 + (gagne > 0 ? .3 : gagne < 0 ? -.25 : 0)]));
  const tire = (W, sauf) => { let r = R(); for (const s of S) { if (s === sauf) continue; r -= W[s.poste] * Math.min(1.2, Math.pow(s.q / 75, 2)); if (r < 0) return s; } return null; };
  for (let i = 0; i < buts; i++) {
    const mien = i < ub, b = mien ? null : tire(W_BUT);
    if (b) { b.st.buts++; note.set(b, note.get(b) + .9); }
    if (!mien && i - ub < upd) continue; // passe décisive du joueur
    if (R() < .72) { const pd = tire(W_PD, b); if (pd) { pd.st.passD++; note.set(pd, note.get(pd) + .5); } }
  }
  for (const s of S) {
    let n = note.get(s);
    if (['GB', 'DC', 'DL'].includes(s.poste)) { n -= encaisses * .2; if (!encaisses) { s.st.cs++; n += .5; } }
    s.st.mj++; s.st.notes += Math.round(cl(n, 4, 10) * 10) / 10;
  }
}
function statsMatchLigue(h, a, bh, ba, r) {
  const moi = G.j1.club, uj = r && r.joue && r.fx && r.fx.comp === 'L';
  const u = side => uj && side === moi ? [r.ev.buts || 0, r.ev.passD || 0] : [0, 0];
  const [ubh, udh] = u(h), [uba, uda] = u(a);
  repartir(h, bh, ba, ubh, udh, bh - ba); repartir(a, ba, bh, uba, uda, ba - bh);
  G.log.ligue.m++; G.log.ligue.b += bh + ba;
}

// ---------- simulation ----------
const MATCHUP = { 'Pressing haut>Possession': 1.08, 'Contre-attaque>Possession': 1.1, 'Jeu sur les ailes>Bloc bas': 1.07, 'Jeu direct>Pressing haut': 1.07, 'Possession>Bloc bas': .95, 'Contre-attaque>Pressing haut': 1.06 };
function lambdas(h, a, moi, neutre) {
  const H = team(h), A = team(a), d = diff();
  const dom = neutre ? 1 : 1.1, ext = neutre ? 1 : .9;
  let lh, la;
  const nh = 1.33 * Math.pow(H.atk / A.def, 2.1) * dom, na = 1.33 * Math.pow(A.atk / H.def, 2.1) * ext;
  if (d.realiste) {
    // vraies stats de la saison passée (buts marqués / encaissés), lissées avec le niveau actuel de l'effectif
    const avg = G.teams.reduce((s, t) => s + t.gf, 0) / G.teams.length / NB_J;
    lh = .6 * (H.gf / NB_J) * (A.ga / NB_J) / avg * dom + .4 * nh; la = .6 * (A.gf / NB_J) * (H.ga / NB_J) / avg * ext + .4 * na;
  } else { lh = nh; la = na; }
  lh *= MATCHUP[H.tac + '>' + A.tac] || 1; la *= MATCHUP[A.tac + '>' + H.tac] || 1;
  if (H.tac === 'Bloc bas' || A.tac === 'Bloc bas') { lh *= .9; la *= .9; }
  if (moi == null) moi = G.j1.club;
  if (h === moi) { lh *= d.sim; la /= d.sim; } if (a === moi) { la *= d.sim; lh /= d.sim; }
  return [cl(lh, .2, 4), cl(la, .2, 4)];
}
function enregistrer(h, a, bh, ba) {
  const H = G.cl[h], A = G.cl[a]; H.mj++; A.mj++; H.bp += bh; H.bc += ba; A.bp += ba; A.bc += bh;
  H.pb += Math.round(team(h).pb * (.85 + R() * .3)); A.pb += Math.round(team(a).pb * (.85 + R() * .3));
  if (bh > ba) { H.g++; A.p++; H.pts += 3; } else if (bh < ba) { A.g++; H.p++; A.pts += 3; } else { H.n++; A.n++; H.pts++; A.pts++; }
}
function simulerAutres(skip, j) {
  const res = [];
  for (const [h, a] of G.cal[j]) {
    if (h === skip || a === skip) continue;
    const [lh, la] = lambdas(h, a); const bh = poisson(lh), ba = poisson(la);
    enregistrer(h, a, bh, ba); statsMatchLigue(h, a, bh, ba); res.push([h, a, bh, ba]);
  }
  return res;
}

// ---------- agenda : prochain match, événements sans le joueur ----------
function fixture() {
  if (!G || !G.agenda) return null;
  const e = G.agenda[G.k]; if (!e) return null; const moi = G.j1.club;
  if (e.t === 'L') { const m = G.cal[e.j].find(x => x.includes(moi)); return m ? { comp: 'L', h: m[0], a: m[1], j: e.j, moi, label: 'Journée ' + (e.j + 1) } : null; }
  if (e.t === 'C' || e.t === 'E') {
    const c = e.t === 'C' ? G.coupe : G.euro; if (!c || c.tour !== e.n || !c.paires || G.j1.libre) return null;
    const m = c.paires.find(x => x.includes(moi)); if (!m) return null;
    const tours = COMPETITIONS[e.t].tours;
    return { comp: e.t, h: m[0], a: m[1], moi, n: e.n, neutre: e.n === tours.length - 1, label: COMPETITIONS[e.t].court + ' · ' + tours[e.n] };
  }
  if (e.t === 'I' && e.conv) return { comp: 'I', h: e.h, a: e.a, moi: e.nat, label: 'Match international', tit: e.tit };
  return null;
}
function natId() { const i = Object.keys(SELECTIONS).indexOf(G.j1.nat); return ID_NAT + (i < 0 ? Object.keys(SELECTIONS).length - 1 : i); }
function convocation(e) {
  const p = G.j1, nat = team(natId());
  const sc = ovr() + (p.forme - 50) / 10 + (p.stats.mj > 3 ? (moyNote(p.stats) - 6.5) * 6 : 0) + (R() - .5) * 3;
  const besoin = nat.atk - 9;
  e.conv = !p.bless && !p.libre && sc >= besoin;
  if (e.conv) {
    const opp = pick(Object.values(G.ext).filter(t => t.nation && t.id !== nat.id && t.nation !== 'Autre'));
    e.nat = nat.id; if (R() < .5) { e.h = nat.id; e.a = opp.id; } else { e.h = opp.id; e.a = nat.id; }
    e.tit = sc >= nat.atk - 3;
    news(p.inter.sel ? '🌍 Convoqué en sélection pour affronter ' + opp.nom + '.' : '🌍 Première convocation en sélection ! Match contre ' + opp.nom + '.', 'good');
    if (!p.inter.sel) p.moral = cl(p.moral + 6, 0, 100);
  } else if (!p.bless && sc >= besoin - 5) news('🌍 Pas retenu en sélection cette fois, mais le sélectionneur te suit.', 'info');
}
function avancer() {
  if (!G || G.pre > 0 || G.fini) return;
  let garde = 0;
  while (G.k < G.agenda.length && garde++ < 60) {
    const e = G.agenda[G.k];
    if (e.t === 'I' && e.conv === undefined) convocation(e);
    if (fixture()) return;
    if (e.t === 'C' && G.coupe && G.coupe.tour === e.n && G.coupe.paires) jouerTourCoupe('C');
    if (e.t === 'E' && G.euro && G.euro.tour === e.n && G.euro.paires) jouerTourCoupe('E');
    G.k++;
  }
}

// ---------- sélection ----------
function selection(fx) {
  const p = G.j1;
  if (p.bless) return 'blesse';
  if (fx.comp === 'I') return fx.tit ? 'titulaire' : 'remplacant';
  const lvl = teamOvr(club());
  let sc = ovr() - (lvl - (p.poste === 'GB' ? 9 : 7)) + (p.forme - 50) / 8 + (p.moral - 50) / 12 + (p.coach - 50) / 10 + (p.cond < 50 ? -4 : 0) + (R() - .5) * 4;
  sc += { Rotation: -1, Titulaire: 1, Indiscutable: 3 }[p.role] || 0;
  if (fx.comp === 'C' && fx.n <= 1) sc += 4; // le coach fait tourner en début de coupe
  if (fx.comp === 'E') sc -= 1;
  return sc >= 0 ? 'titulaire' : sc >= -7 ? (p.poste === 'GB' && R() < .7 ? 'non' : 'remplacant') : 'non';
}

// ---------- match joué ----------
const TYPES = { GB: [['gardien', .6], ['relance', .4]], DC: [['defense', .65], ['relance', .3], ['attaque', .05]], DL: [['defense', .5], ['relance', .2], ['attaque', .3]],
  MDC: [['defense', .5], ['relance', .35], ['attaque', .15]], MC: [['attaque', .4], ['defense', .3], ['relance', .3]], MOC: [['attaque', .85], ['defense', .15]],
  AIL: [['attaque', .85], ['defense', .15]], BU: [['attaque', .95], ['defense', .05]] };
// coups de pied arrêtés : penalty et coup franc seulement si le coach t'a désigné tireur
const CPA_POIDS = { BU: { penalty: .05, coupfranc: .025, corner: .06 }, MOC: { penalty: .045, coupfranc: .05, corner: .02 }, AIL: { penalty: .04, coupfranc: .045, corner: .015 },
  MC: { penalty: .025, coupfranc: .04, corner: .03 }, MDC: { corner: .03 }, DC: { corner: .07 }, DL: { corner: .02 }, GB: { penalty_gb: .035 } };
function typeAction() {
  const p = G.j1, fx = style().fx; const t = TYPES[p.poste].map(x => x.slice());
  if (fx.relance) t.forEach(x => { if (x[0] === 'relance') x[1] += .2; });
  if (fx.attaque) t.forEach(x => { if (x[0] === 'attaque') x[1] += .25; });
  const c = CPA_POIDS[p.poste] || {};
  for (const k in c) { if (k === 'penalty' && !p.tireur.pen) continue; if (k === 'coupfranc' && !p.tireur.cf) continue; t.push([k, c[k]]); }
  const tot = t.reduce((s, x) => s + x[1], 0); let r = R() * tot;
  for (const x of t) { r -= x[1]; if (r <= 0) return x[0]; } return t[0][0];
}
const NOM_ACTION = { attaque: 'Action offensive', defense: 'Action défensive', gardien: 'Arrêt à faire', relance: 'Relance sous pression',
  penalty: 'Penalty à tirer', penalty_gb: 'Penalty adverse à arrêter', coupfranc: 'Coup franc direct', corner: 'Corner : reprise' };
const TYPES_BASE = ['attaque', 'defense', 'gardien', 'relance'];
function typeMoteur(t) {
  if (TYPES_BASE.includes(t)) return t;
  let ok = false;
  // moteur récent (contrat : types penalty, penalty_gb, coupfranc, corner + setSon) ; sinon repli sur un type de base
  try { ok = Array.isArray(Moteur.types) ? Moteur.types.includes(t) : typeof Moteur.supporte === 'function' ? !!Moteur.supporte(t) : typeof Moteur.setSon === 'function' || String(Moteur.demarrer).includes("'" + t + "'"); } catch (_) { ok = false; }
  return ok ? t : (t === 'penalty_gb' ? 'gardien' : 'attaque');
}
// probabilités des actions simulées (servent aussi à garder des scores crédibles)
function probas(at, d, adv) {
  const f = adv ? cl(Math.pow(74 / teamOvr(adv), 1.6), .7, 1.35) : 1; // plus dur de marquer contre un gros
  return { attaque: (at.TIR + at.DRI) / 200 * .13 * d.sim * f, passe: (at.PAS + at.DRI) / 200 * .075 * d.sim * f, penalty: cl(.6 + at.TIR / 100 * .22, .6, .86), coupfranc: .04 + (at.TIR + at.PAS) / 200 * .13,
    corner: .07 + (at.PHY + at.TIR) / 200 * .1, defense: at.DEF / 100 * .8, gardien: .45 + (at.REF + at.PLO) / 200 * .4, penalty_gb: .1 + (at.PLO + at.REF) / 200 * .22 };
}
function espBut(type, P) {
  if (type === 'attaque') return [P.attaque + (1 - P.attaque) * P.passe, 0];
  if (type === 'penalty' || type === 'coupfranc' || type === 'corner') return [P[type], 0];
  if (type === 'defense') return [0, (1 - P.defense) * .35];
  if (type === 'gardien' || type === 'penalty_gb') return [0, 1 - P[type]];
  return [0, 0];
}

function demarrerMatch(sel, fx) {
  const moi = fx.moi, h = fx.h, a = fx.a, dom = h === moi, adv = dom ? a : h;
  const start = sel === 'titulaire' ? 0 : 58 + (R() * 15 | 0);
  const n = sel === 'titulaire' ? 4 + (R() < .5 ? 1 : 0) : 2;
  const mins = []; for (let i = 0; i < n; i++) mins.push(start + 3 + (R() * (88 - start) | 0)); mins.sort((x, y) => x - y);
  const d = diff(), P = probas(attrsEff(), d, team(adv));
  let [lh, la] = lambdas(h, a, moi, fx.neutre);
  const mom = mins.map(mi => ({ min: mi, type: typeAction() }));
  // une partie des buts de ce match vient de tes actions : on la retire du flux simulé
  let ePour = 0, eContre = 0; for (const x of mom) { const [u, v] = espBut(x.type, P); ePour += u; eContre += v; }
  const pen = (d.realiste ? .006 : .002) * .6 * 90 * .76 / 2;
  const lp = dom ? lh : la, lc = dom ? la : lh;
  const lp2 = Math.max(lp * .35, lp - ePour - pen), lc2 = Math.max(lc * .35, lc - eContre - pen);
  if (dom) { lh = lp2; la = lc2; } else { la = lp2; lh = lc2; }
  M = { fx, h, a, dom, adv, sel, start, minute: 0, sh: 0, sa: 0, lh, la, tick: [], mom, idx: 0,
    ev: { buts: 0, passD: 0, tirs: 0, tirsCadres: 0, passes: 0, passesOK: 0, tacles: 0, taclesOK: 0, interceptions: 0, arrets: 0, encaisses: 0, ballesPerdues: 0, relances: 0 },
    bonus: 0, rouge: [0, 0], fini: false };
  M.tick.push([0, fx.label + (fx.neutre ? ' · terrain neutre' : '')]);
  if (sel === 'remplacant') M.tick.push([0, 'Tu commences sur le banc. Entrée prévue vers la ' + start + 'e minute.']);
  if (d.realiste && R() < .25) { M.pluie = true; M.lh *= .88; M.la *= .88; M.tick.push([0, 'Pluie battante : terrain lourd, moins de buts.']); }
  ecran('scrMatch');
  $('mH').textContent = team(h).court; $('mA').textContent = team(a).court;
  $('mH').style.background = team(h).c1; $('mA').style.background = team(a).c1;
  $('mH').style.color = team(h).c2; $('mA').style.color = team(a).c2;
  majScore(); pauseMatch();
}
function majScore() { $('mScore').textContent = M.sh + ' - ' + M.sa; $('mMin').textContent = M.minute + "'"; }
function simuler(jusqua) {
  const d = diff();
  for (let mi = M.minute + 1; mi <= jusqua; mi++) {
    const ph = M.lh / 90 * (M.rouge[0] ? .65 : 1) * (M.rouge[1] ? 1.3 : 1);
    const pa = M.la / 90 * (M.rouge[1] ? .65 : 1) * (M.rouge[0] ? 1.3 : 1);
    if (R() < ph) { M.sh++; M.tick.push([mi, '⚽ But ' + deNom(team(M.h).nom) + ' (' + buteurDe(team(M.h)) + ')']); }
    if (R() < pa) { M.sa++; M.tick.push([mi, '⚽ But ' + deNom(team(M.a).nom) + ' (' + buteurDe(team(M.a)) + ')']); }
    const ev = d.realiste ? .006 : .002;
    if (R() < ev) { const s = R() < .5 ? 0 : 1; if (!M.rouge[s]) { M.rouge[s] = 1; M.tick.push([mi, '🟥 Carton rouge pour ' + team(s ? M.a : M.h).nom]); } }
    if (R() < ev * .8) { M.tick.push([mi, '🩹 Un joueur ' + deNom(team(R() < .5 ? M.h : M.a).nom) + ' sort blessé.']); }
    if (R() < ev * .6) { const s = R() < .5 ? 0 : 1; M.tick.push([mi, '⚠️ Penalty pour ' + team(s ? M.a : M.h).nom + '…']); if (R() < .76) { s ? M.sa++ : M.sh++; M.tick.push([mi, '⚽ Penalty transformé']); } else M.tick.push([mi, 'Penalty manqué !']); }
  }
  M.minute = jusqua; majScore();
}
function pauseMatch() {
  const nx = M.mom[M.idx];
  const lignes = M.tick.slice(-6).reverse().map(([m, t]) => `<li><b>${m}'</b> ${esc(t)}</li>`).join('') || '<li>Coup d\'envoi imminent.</li>';
  $('pause').innerHTML = `
    <div class="pcard">
      <div class="pscore"><span>${esc(team(M.h).nom)}</span><b>${M.sh} - ${M.sa}</b><span>${esc(team(M.a).nom)}</span></div>
      <div class="pmin">${esc(M.fx.label)} · ${M.minute}'${M.pluie ? ' · pluie' : ''}</div>
      <ul class="tick">${lignes}</ul>
      ${nx ? `<div class="pnext">Prochaine action : <b>${NOM_ACTION[nx.type] || 'Action'}</b> vers la ${nx.min}e minute</div>
      <button class="big" id="goAct">Jouer l'action</button>
      <button class="ghost" id="simAct">Simuler cette action</button>` :
      `<button class="big" id="goFin">Voir le résultat</button>`}
      ${nx ? '<button class="link" id="simFin">Simuler la fin du match</button>' : ''}
    </div>`;
  $('pause').hidden = false; $('ctrl').hidden = true;
  if (nx) {
    $('goAct').onclick = () => { simuler(nx.min); lancerAction(nx); };
    $('simAct').onclick = () => { simuler(nx.min); actionSimulee(nx); M.idx++; pauseMatch(); };
    $('simFin').onclick = () => { simulerTout(); };
  } else $('goFin').onclick = () => { simuler(90); finMatch(); };
}
function simulerTout() { while (M.idx < M.mom.length) { const a = M.mom[M.idx]; simuler(a.min); actionSimulee(a); M.idx++; } simuler(90); finMatch(); }
function actionSimulee(a) {
  // résultat probabiliste fondé sur les attributs (moins bien noté qu'en jouant)
  const at = attrsEff(), d = diff(), e = M.ev, P = probas(at, d, team(M.adv)), pour = () => { M.dom ? M.sh++ : M.sa++; }, contre = () => { M.dom ? M.sa++ : M.sh++; };
  let txt;
  if (a.type === 'attaque') { if (R() < P.attaque) { e.tirs++; e.buts++; e.tirsCadres++; pour(); txt = '⚽ Tu marques !'; } else if (R() < P.passe) { e.passD++; e.passes++; e.passesOK++; pour(); txt = '🎯 Passe décisive !'; } else { e.tirs++; txt = 'Ton action ne donne rien.'; } }
  else if (a.type === 'penalty') { e.tirs++; if (R() < P.penalty) { e.buts++; e.tirsCadres++; pour(); txt = '⚽ Penalty transformé !'; } else { if (R() < .6) e.tirsCadres++; txt = 'Penalty manqué…'; M.bonus -= .2; } }
  else if (a.type === 'coupfranc') { e.tirs++; if (R() < P.coupfranc) { e.buts++; e.tirsCadres++; pour(); txt = '⚽ Coup franc direct au fond !'; } else { if (R() < .4) e.tirsCadres++; txt = R() < .5 ? 'Coup franc sur le mur.' : 'Coup franc arrêté par le gardien.'; } }
  else if (a.type === 'corner') { e.tirs++; if (R() < P.corner) { e.buts++; e.tirsCadres++; pour(); txt = '⚽ But de la tête sur corner !'; } else txt = R() < .5 ? 'Ta tête passe au-dessus.' : 'Corner dégagé par la défense.'; }
  else if (a.type === 'defense') { e.tacles++; if (R() < P.defense) { e.taclesOK++; txt = 'Tu récupères le ballon.'; } else if (R() < .35) { contre(); txt = 'L\'adversaire marque malgré toi.'; } else txt = 'Duel perdu, mais pas de but.'; }
  else if (a.type === 'gardien') { if (R() < P.gardien) { e.arrets++; txt = '🧤 Tu fais l\'arrêt.'; } else { e.encaisses++; contre(); txt = 'But encaissé.'; } }
  else if (a.type === 'penalty_gb') { if (R() < P.penalty_gb) { e.arrets++; M.bonus += .6; txt = '🧤 Penalty arrêté !'; } else { e.encaisses++; contre(); txt = 'Penalty transformé par l\'adversaire.'; } }
  else { const p = at.PAS / 100 * .9; e.passes += 3; if (R() < p) { e.passesOK += 3; e.relances++; txt = 'Relance propre.'; } else { e.passesOK += 2; e.ballesPerdues++; txt = 'Ballon perdu à la relance.'; } }
  M.bonus -= .05; M.tick.push([a.min, '(simulé) ' + txt]); majScore();
}
function lancerAction(a) {
  $('pause').hidden = true; $('ctrl').hidden = false;
  const p = G.j1, d = diff(), us = team(M.fx.moi), op = team(M.adv);
  const mult = cl(.85 + p.cond / 100 * .17, .8, 1.03) * (.96 + p.moral / 100 * .04 + p.forme / 100 * .04);
  const at = attrsEff(); for (const k in at) at[k] = Math.round(at[k] * (.94 + p.moral / 100 * .03 + p.forme / 100 * .03));
  const montrerAide = !G.aideVue; G.aideVue = true;
  $('aide').hidden = !montrerAide;
  const type = typeMoteur(a.type);
  const go = () => {
    $('aide').hidden = true;
    Moteur.demarrer({ type, poste: p.poste, at, fx: style().fx, mult, diff: d,
      moi: { nom: p.nom, num: p.num, peau: p.peau },
      nous: { c1: us.c1, c2: us.c2, ovr: teamOvr(us) }, adv: { c1: tenueAdv(us, op)[0], c2: tenueAdv(us, op)[1], ovr: teamOvr(op) } }, res => {
      const e = M.ev; for (const k in res.ev) e[k] = (e[k] || 0) + (res.ev[k] || 0);
      if (res.butPour) { M.dom ? M.sh++ : M.sa++; M.tick.push([a.min, res.ev.buts ? '⚽ BUT ! Tu marques !' : res.ev.passD ? '⚽ But sur ta passe décisive !' : '⚽ But de ton équipe']); }
      else if (res.butContre) { M.dom ? M.sa++ : M.sh++; M.tick.push([a.min, '⚽ But encaissé sur l\'action']); }
      else M.tick.push([a.min, res.titre]);
      const gb = p.poste === 'GB', pen = a.type === 'penalty', bon = { recup: .25, tenu: .1, arret: gb ? (a.type === 'penalty_gb' ? .6 : .2) : pen ? -.2 : 0, relance_ok: .2, ok: .1, perdu: -.15, contre: a.type === 'penalty_gb' ? -.1 : -.3, rate: pen ? -.3 : -.05 }[res.resultat] || 0;
      M.bonus += bon; M.idx++; majScore(); pauseMatch();
    });
  };
  if (montrerAide) $('aideOk').onclick = go; else go();
}

function finMatch() {
  const p = G.j1;
  const nous = M.dom ? M.sh : M.sa, eux = M.dom ? M.sa : M.sh;
  const e = M.ev, def = ['GB', 'DC', 'DL', 'MDC'].includes(p.poste);
  if (p.poste === 'GB') e.encaisses = eux;
  let note = 6.3 + M.bonus + e.buts * 1.1 + e.passD * .7 + e.tirsCadres * .15 - (e.tirs - e.tirsCadres) * .05 + e.passesOK * .05 - (e.passes - e.passesOK) * .12
    + e.taclesOK * .35 - (e.tacles - e.taclesOK) * .08 + e.interceptions * .3 + e.arrets * .5 - e.ballesPerdues * .2 + e.relances * .15
    + (nous > eux ? .3 : nous < eux ? -.3 : 0) + (R() - .5) * .3;
  if (def) note -= eux * (p.poste === 'GB' ? .2 : .1); if (def && eux === 0 && M.sel === 'titulaire') note += .5;
  note = Math.round(cl(note, 3, 10) * 10) / 10;
  const fx = M.fx, r = { joue: true, note, min: 90 - M.start, nous, eux, ev: e, tit: M.sel === 'titulaire', fx };
  M = null;
  cloturer(r);
}
function simulerMonMatch(fx, raison) {
  const [lh, la] = lambdas(fx.h, fx.a, fx.moi, fx.neutre), bh = poisson(lh), ba = poisson(la), dom = fx.h === fx.moi;
  cloturer({ joue: false, raison, nous: dom ? bh : ba, eux: dom ? ba : bh, fx });
}
function cloturer(r) {
  const fx = r.fx, dom = fx.h === fx.moi, sh = dom ? r.nous : r.eux, sa = dom ? r.eux : r.nous;
  r.sh = sh; r.sa = sa; r.autres = [];
  if (fx.comp === 'L') { enregistrer(fx.h, fx.a, sh, sa); statsMatchLigue(fx.h, fx.a, sh, sa, r); r.autres = simulerAutres(fx.moi, fx.j); if (G.ordre) simulerMonde(fx.j); if (!G.resJ || G.resJ.s !== G.saison) G.resJ = { s: G.saison, j: {} }; G.resJ.j[fx.j] = [[fx.h, fx.a, sh, sa]].concat(r.autres); jRound = null; }
  else if (fx.comp === 'C' || fx.comp === 'E') {
    if (sh === sa) r.tab = tirsAuBut();
    const w = sh > sa ? fx.h : sa > sh ? fx.a : (r.tab[0] > r.tab[1] ? fx.h : fx.a);
    r.qualifie = w === fx.moi;
    jouerTourCoupe(fx.comp, { h: fx.h, a: fx.a, bh: sh, ba: sa, tab: r.tab || null });
  }
  apresMatch(r);
}

// ---------- après match : moral, blessures, transferts, événements ----------
function apresMatch(r) {
  const p = G.j1, d = diff(), st = p.stats, c = club(), fx = r.fx, inter = fx.comp === 'I';
  const res = r.nous > r.eux ? 'V' : r.nous < r.eux ? 'D' : (r.tab ? (r.qualifie ? 'V' : 'D') : 'N');
  const rapport = [];
  if (r.joue) {
    if (inter) { p.inter.sel++; p.inter.buts += r.ev.buts || 0; p.inter.passD += r.ev.passD || 0; p.interS.sel++; p.interS.buts += r.ev.buts || 0; }
    else {
      st.mj++; if (r.tit) st.tit++; st.min += r.min; st.notes += r.note;
      for (const k of ['buts', 'passD', 'arrets', 'tacles', 'interceptions', 'ballesPerdues', 'passes', 'passesOK']) st[k] += (k === 'tacles' ? r.ev.taclesOK : r.ev[k]) || 0;
      if (p.poste === 'GB') st.encaisses += r.eux;
      const cs = ['GB', 'DC', 'DL'].includes(p.poste) && r.eux === 0 && r.tit;
      if (cs) st.cs++;
      const sc = p.sc[fx.comp]; sc.mj++; sc.buts += r.ev.buts || 0; sc.passD += r.ev.passD || 0; sc.notes += r.note; if (cs) sc.cs++;
      p.coach = cl(p.coach + (r.note - 6.4) * 3, 0, 100);
      p.bien = cl(p.bien + (r.tit ? 2 : .5) + (fit(c) ? 1 : -1), 0, 100);
      if (!r.tit && p.role === 'Indiscutable') { p.moral = cl(p.moral - 3, 0, 100); }
    }
    p.forme = Math.round(cl(p.forme * .65 + cl(50 + (r.note - 6.3) * 22, 0, 100) * .35, 0, 100));
    p.cond = cl(p.cond - r.min / 90 * 20 / (style().fx.endurance || 1) * (d.realiste ? 1.2 : 1), 0, 100);
    p.xp += Math.max(2, Math.round(6 + (r.note - 6) * 6 + r.min / 18)) + (inter ? 8 : 0);
    p.moral = cl(p.moral + (res === 'V' ? 4 : res === 'D' ? -4 : 0) + (r.note - 6.5) * 3 + (inter ? 3 : 0), 0, 100);
    // blessure
    const risque = .022 * d.blesse * (p.cond < 40 ? 2 : 1) * r.min / 90 / (p.at.PHY / 70);
    if (R() < risque) {
      const g = R(), b = g < .6 ? ['Contracture', 1 + (R() * 2 | 0)] : g < .9 ? ['Entorse de la cheville', 3 + (R() * 4 | 0)] : ['Rupture des ligaments', 10 + (R() * 14 | 0)];
      p.bless = { nom: b[0], sem: b[1] }; p.moral = cl(p.moral - 8 - b[1], 0, 100);
      news('🩹 Blessé : ' + b[0] + ', absent ' + b[1] + ' semaine(s).', 'bad'); rapport.push('🩹 Tu t\'es blessé : ' + b[0] + ' (' + b[1] + ' sem.)');
    }
  } else {
    if (r.raison === 'non') { p.moral = cl(p.moral - 5, 0, 100); p.bien = cl(p.bien - 4, 0, 100); p.coach = cl(p.coach - 1, 0, 100); }
    if (r.raison === 'blesse') { p.bless.sem--; if (p.bless.sem <= 0) { news('✅ Tu es de retour de blessure.', 'good'); p.bless = null; p.cond = 70; } }
    p.xp += 4;
  }
  p.moral = cl(p.moral + (60 - p.moral) * .05 + (p.bien < 30 ? -2 : 0), 0, 100);
  p.cond = cl(p.cond + (d.realiste ? 12 : 16), 0, 100);
  if (p.bien < 25 && R() < .3 && !(G.news[0] && G.news[0].t.startsWith('😞'))) news('😞 Tu ne te sens pas bien à ' + c.nom + '. Pense à demander un transfert.', 'bad');
  niveauXp();
  G.dernier = { h: fx.h, a: fx.a, sh: r.sh, sa: r.sa, nous: r.nous, eux: r.eux, label: fx.label, note: r.joue ? r.note : null, tab: r.tab || null };
  G.derniersRes = r.autres.slice(0, 8);
  if (!inter) { tireurs(rapport); objectifsCheck(rapport); prolongationClub(); }
  if (fx.comp === 'L') {
    G.j++;
    // mercato d'hiver
    if (G.j >= 17 && G.j <= 19) { if (G.mercato !== 'hiver') { G.mercato = 'hiver'; news('❄️ Le mercato d\'hiver est ouvert (3 semaines). Moins de transferts qu\'en été.', 'info'); } semaineMercato(); }
    else if (G.mercato === 'hiver') { G.mercato = null; G.offres = []; news('Le mercato d\'hiver est fermé.', 'info'); }
  }
  G.k++;
  evenementAleatoire();
  avancer();
  sauver();
  modalResultat(r, res, rapport);
}
function niveauXp() { const p = G.j1; while (p.xp >= 100) { p.xp -= 100; p.pts++; } }
// statut de tireur désigné : gagné par la confiance du coach et la qualité de frappe
function tireurs(rapport) {
  const p = G.j1, at = attrsEff(), t = p.tireur;
  const okPen = ['BU', 'MOC', 'AIL', 'MC'].includes(p.poste), okCf = ['BU', 'MOC', 'AIL', 'MC'].includes(p.poste);
  if (okPen && !t.pen && p.coach >= 68 && (at.TIR >= 66 || p.cpa >= 60) && R() < .3) { t.pen = true; news('🎯 Le coach te nomme tireur de penalty !', 'good'); rapport.push('🎯 Tu es maintenant le tireur de penalty de l\'équipe.'); }
  else if (t.pen && p.coach < 42) { t.pen = false; news('Le coach te retire les penaltys.', 'bad'); }
  if (okCf && !t.cf && p.coach >= 66 && ((at.TIR + at.PAS) / 2 >= 64 || p.cpa >= 55) && R() < .25) { t.cf = true; news('🎯 Tu tireras désormais les coups francs directs.', 'good'); rapport.push('🎯 Tu es désigné tireur de coups francs.'); }
  else if (t.cf && p.coach < 40) { t.cf = false; news('Le coach confie les coups francs à un autre joueur.', 'bad'); }
}
function evenementAleatoire() {
  const d = diff(); if (G.evt) return;
  if (R() > (d.realiste ? .3 : .2)) return;
  const c = club();
  const L = [
    { t: 'Un journaliste t\'interroge sur ton temps de jeu.', c: [['Rester humble', { coach: 4, moral: 1 }], ['Réclamer plus de temps de jeu', { coach: -8, moral: 4, bien: -2 }]] },
    { t: 'Accrochage à l\'entraînement avec un coéquipier.', c: [['T\'excuser', { bien: 5, moral: -2 }], ['Ne rien dire', { bien: -8 }]] },
    { t: 'Un sponsor local veut signer avec toi.', c: [['Accepter', { moral: 6, cond: -3 }], ['Refuser pour rester concentré', { forme: 3 }]] },
    { t: 'Une grippe te cloue au lit.', c: [['Se reposer', { cond: -25, moral: -2 }]] },
    { t: 'Le coach te propose une séance supplémentaire.', c: [['Y aller', { xp: 35, cond: -12 }], ['Récupérer', { cond: 8 }]] },
    { t: 'Les supporters scandent ton nom à l\'entraînement.', c: [['Les saluer', { moral: 8, bien: 4 }]] },
    { t: 'Problème personnel : tu as la tête ailleurs.', c: [['Parler au staff', { moral: -3, coach: 3 }], ['Garder ça pour toi', { moral: -8 }]] },
    { t: 'Rumeur de transfert dans la presse.', c: [['Démentir', { coach: 4 }], ['Laisser planer le doute', { coach: -5, rumeur: 1 }]] },
    { t: 'Un ancien du club te propose de travailler les coups de pied arrêtés.', c: [['Accepter', { cpa: 12, cond: -5 }], ['Pas le temps', {}]] },
    { t: c.nom + ' change de tactique cette semaine.', tac: 1, c: [['D\'accord', {}]] }
  ];
  const e = pick(L);
  if (e.tac) { const nt = pick(TACTIQUES.filter(x => x !== c.tac)); c.tac = nt; e.t = c.nom + ' passe en « ' + nt + ' ». ' + (fit(c) ? 'Ça colle à ton style !' : 'Ton style y colle moins bien.'); }
  G.evt = e;
}
function appliquer(eff) {
  const p = G.j1;
  for (const k in eff) {
    if (k === 'xp') p.xp += eff.xp; else if (k === 'rumeur') G.rumeur = 1;
    else p[k] = cl((p[k] || 0) + eff[k], 0, 100);
  }
  niveauXp();
}

// ---------- entraînement hebdomadaire ----------
function exosDispo() {
  const p = G.j1, keys = Object.entries(POIDS[p.poste]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
  if (p.poste !== 'GB' && p.poste !== 'DC') keys.push('CPA');
  return keys;
}
function entrainer(k) {
  const p = G.j1, d = diff();
  if (G.entrSem === G.semaine || p.bless) return;
  G.entrSem = G.semaine;
  if (k === 'repos') { p.cond = cl(p.cond + 14, 0, 100); p.moral = cl(p.moral + 2, 0, 100); G.entrNom = 'Repos'; sauver(); rendre(); return; }
  G.entrNom = EXOS[k];
  p.xp += 6 + Math.round(p.forme / 25);
  p.cond = cl(p.cond - (d.realiste ? 10 : 8), 0, 100);
  if (k === 'CPA') { p.cpa = cl(p.cpa + 6, 0, 100); k = 'TIR'; }
  p.train[k] = (p.train[k] || 0) + (ovr() < p.pot ? 14 : 5);
  if (p.train[k] >= 100) { p.train[k] -= 100; if (p.at[k] < 99) { p.at[k]++; news('📈 Entraînement payant : ' + ATTR_NOMS[k] + ' +1.', 'good'); } }
  if (p.cond < 30 && R() < .08) { p.bless = { nom: 'Contracture à l\'entraînement', sem: 1 }; news('🩹 Contracture à l\'entraînement (1 sem.). Pense au repos quand ta condition est basse.', 'bad'); }
  niveauXp(); sauver(); rendre();
}
function autoPoints() {
  const p = G.j1, w = POIDS[p.poste];
  let garde = 0;
  while (p.pts > 0 && ovr() < p.pot && garde++ < 200) {
    const a = attrsEff(); let best = null, bv = -1;
    for (const k in w) { if (p.at[k] >= 99) continue; const v = w[k] * (100 - a[k]); if (v > bv) { bv = v; best = k; } }
    if (!best) break; p.at[best]++; p.pts--;
  }
}

// ---------- objectifs du coach ----------
const OBJ_LAB = { buts: n => 'Marquer ' + n + ' buts', passD: n => 'Délivrer ' + n + ' passes décisives', cs: n => 'Garder ' + n + ' clean sheets', tacles: n => 'Réussir ' + n + ' tacles', mj: n => 'Jouer ' + n + ' matchs', note: n => 'Note moyenne d\'au moins ' + n.toFixed(1) };
function objectifsSaison() {
  const p = G.j1, o = ovr(), lvl = teamOvr(club()), titu = o >= lvl - 6 && p.coach >= 48, L = [];
  if (!titu) L.push({ k: 'mj', cible: p.age <= 19 ? 12 : 18 });
  const b = { BU: ['buts', 14], AIL: ['buts', 8], MOC: ['passD', 7], MC: ['passD', 5], MDC: ['tacles', 35], DL: ['passD', 4], DC: ['cs', 9], GB: ['cs', 10] }[p.poste];
  const f = cl(.55 + (o - lvl + 8) / 25 + (b[0] === 'cs' ? (lvl - 72) / 30 : 0) - (titu ? 0 : .2), .35, 1.3);
  L.push({ k: b[0], cible: Math.max(2, Math.round(b[1] * f)) });
  L.push({ k: 'note', cible: titu ? 6.7 : 6.4 });
  return L.map(x => Object.assign(x, { lab: OBJ_LAB[x.k](x.cible), fait: false }));
}
function valObj(k) { const st = G.j1.stats; return k === 'note' ? Math.round(moyNote(st) * 100) / 100 : st[k] || 0; }
function objectifsCheck(rapport) {
  const p = G.j1; if (!G.obj) return;
  for (const o of G.obj) if (!o.fait && o.k !== 'note' && valObj(o.k) >= o.cible) {
    o.fait = true; p.moral = cl(p.moral + 8, 0, 100); p.coach = cl(p.coach + 8, 0, 100);
    news('🎯 Objectif atteint : ' + o.lab + ' ! Le coach est ravi.', 'good'); rapport.push('🎯 Objectif atteint : ' + o.lab + ' (moral et confiance en hausse)');
  }
}

// ---------- mercato ----------
function perfJoueur() { const p = G.j1, st = p.stats; return st.mj > 3 ? moyNote(st) - 6.5 : (G.histo.length ? G.histo[G.histo.length - 1].note - 6.5 : 0); }
function semaineMercato() {
  const ete = G.mercato === 'ete', p = G.j1, o = ovr();
  const lvl = o + perfJoueur() * 4 + (p.pot - o) * .15;
  const maxOff = ete ? 4 : 2;
  G.offres = G.offres.filter(x => x.exp > G.semaine);
  const dernier = p.transferts[p.transferts.length - 1], vientDeSigner = dernier && dernier.s === G.saison && dernier.m === G.mercato;
  const monde = Object.values(G.clubs).filter(t => t.id === p.club || (Math.abs(teamOvr(t) - lvl) < 11 && (t.pays === G.pays || R() < .3)));
  const cand = shuffle(monde).slice(0, 40), echelle = Math.min(1, 17 / Math.max(1, cand.length));
  if (!cand.some(t => t.id === p.club) && G.clubs[p.club]) cand.push(G.clubs[p.club]);
  for (const t of vientDeSigner ? [] : cand) {
    if ((t.id === p.club && !p.libre) || G.offres.length >= maxOff || G.offres.some(x => x.club === t.id)) continue;
    const tl = teamOvr(t);
    if (t.id !== p.club && (lvl < tl - 7 || (lvl > tl + 12 && R() < .7))) continue;
    let pr = (ete ? .07 : .02) * (fit(t) ? 1.6 : .7) * (p.demande ? 1.8 : 1) * (G.rumeur ? 1.4 : 1) * (p.bien < 30 ? 1.3 : 1) * (p.libre ? 2.5 : 1) * (p.clause && p.clauseBasse ? 1.3 : 1);
    pr *= echelle * (t.pays === G.pays ? 1.2 : .9);
    if (t.id === p.club) pr = bonJoueur() ? .5 : .15;
    if (R() < pr) {
      const v = valeur();
      G.offres.push({ club: t.id, prix: p.libre ? 0 : arrondiValeur(v * (.85 + R() * .55)), salaire: Math.max(2, Math.round(salaireDe(v) * (1 + R() * .35))), role: tl > o + 3 ? 'Rotation' : 'Titulaire', duree: 2 + (R() * 4 | 0), exp: G.semaine + 3 });
      G.log.offres[ete ? 'ete' : 'hiver']++; if (fit(t)) G.log.offres.fit++;
      news('📩 ' + t.nom + ' (' + ligueNom(t.pays, t.div) + ', ' + t.tac + ') ' + (p.libre ? 'veut te signer libre.' : 'fait une offre pour toi.'), 'good');
    }
  }
  G.rumeur = 0;
  // transferts entre clubs IA (moins en hiver) : ils recrutent des styles adaptés à leur tactique
  const nb = ete ? 2 + (R() * 3 | 0) : (R() < .5 ? 1 : 0);
  for (let i = 0; i < nb; i++) {
    const buyer = pick(G.teams.filter(t => t.id !== p.club)), seller = pick(G.teams.filter(t => t.id !== buyer.id && teamOvr(t) <= teamOvr(buyer) + 3));
    if (!seller) continue;
    const pos = pick(Object.keys(POSTES).filter(k => !POSTES[k].base)), stl = STYLES[pos].find(s => s.tags.includes(buyer.tac)) || STYLES[pos][0];
    // un vrai joueur du club vendeur, payé à peu près sa valeur marchande
    const sv = G.stars.find(x => x.club === seller.id && x.poste === pos), sb = G.stars.find(x => x.club === buyer.id && x.poste === pos), vedette = sv && sb && R() < .35 && sv.q > sb.q - 3;
    const etoiles = new Set(G.stars.map(x => x.nom)), rempl = pick(effectif(seller).filter(p => p.po === pos && !etoiles.has(p.nom) && !(ageDe(p) > 34)));
    if (!vedette && !rempl) continue;
    const cible = vedette ? sv : { q: rempl.q || teamOvr(seller) - 3, age: ageDe(rempl) || 25, poste: pos }, nom = vedette ? sv.nom : rempl.nom;
    const fee = arrondiValeur(valeurStar(cible) * (.85 + R() * .5));
    if (fee > buyer.budget * .8) continue;
    buyer.budget -= fee * .5; seller.budget += fee * .5;
    const gain = .3 + R() * .8; if (['GB', 'DC', 'DL', 'MDC'].includes(pos)) { buyer.def += gain; seller.def -= gain * .5; } else { buyer.atk += gain; seller.atk -= gain * .5; }
    G.log.ia.n++; if (stl.tags.includes(buyer.tac)) G.log.ia.adapte++;
    G.mouv = G.mouv || []; const bouger = (n, de, vers) => G.mouv.push([n, de, vers]);
    bouger(nom, seller.id, buyer.id);
    if (vedette) { bouger(sb.nom, buyer.id, seller.id); sv.club = buyer.id; sb.club = seller.id; sv.style = stl.id; }
    news('🔁 ' + nom + ' (' + POSTES[pos].court + ', ' + stl.nom + ') quitte ' + seller.nom + ' pour ' + buyer.nom + ' : ' + eur(fee) + '.', 'info');
  }
}
function bonJoueur() {
  const p = G.j1, st = p.stats;
  return (st.mj >= 8 && moyNote(st) >= 6.5) || (p.age <= 22 && p.pot >= ovr() + 6 && p.coach >= 45) || p.coach >= 70 || ovr() >= teamOvr(club());
}
function offreProlong() {
  const p = G.j1, v = valeur();
  return { salaire: Math.max(p.salaire, Math.round(salaireDe(v) * 1.1)), duree: p.age >= 31 ? 1 + (R() < .5 ? 1 : 0) : 3 + (R() * 2 | 0), role: ovr() >= teamOvr(club()) - 2 ? 'Titulaire' : 'Rotation' };
}
function prolongationClub() {
  const p = G.j1; if (G.prolong || p.libre) return;
  if ((p.contrat === 1 && G.j >= 8 && bonJoueur()) || (p.contrat === 2 && G.j >= 20 && p.stats.mj >= 10 && moyNote(p.stats) >= 7)) {
    G.prolong = { etat: 'offre', base: offreProlong() };
    news('📝 ' + club().nom + ' te propose une prolongation de contrat. Rendez-vous dans Mercato.', 'good');
  }
}
// négociation : salaire, durée, rôle, clause libératoire
const ROLES = ['Rotation', 'Titulaire', 'Indiscutable'], BUMP = [0, .12, .25, .4], CLAUSES = ['Aucune', 'Élevée', 'Basse'];
function negocier(o) {
  const bR = Math.max(0, ROLES.indexOf(o.base.role));
  const n = { sal: 0, duree: o.base.duree, role: bR, clause: 0, essais: 3 };
  const proba = () => cl(o.envie - (BUMP[n.sal] * 1.5 + Math.max(0, n.role - bR) * .22 + [0, .05, .22][n.clause] + Math.abs(n.duree - o.base.duree) * .05), .03, .97);
  const contrat = (base) => base ? { salaire: o.base.salaire, duree: o.base.duree, role: o.base.role, clause: 0 } : { salaire: Math.round(o.base.salaire * (1 + BUMP[n.sal])), duree: n.duree, role: ROLES[n.role], clause: n.clause };
  const draw = msg => {
    const pr = proba(), L = pr > .7 ? ['élevées', 'var(--ok)'] : pr > .4 ? ['moyennes', 'var(--gold)'] : ['faibles', 'var(--bad)'];
    const opt = (k, vals, labs) => `<div class="opts">${vals.map((v, i) => `<button class="opt ${n[k] === v ? 'on' : ''}" data-n="${k}" data-v="${v}">${labs[i]}</button>`).join('')}</div>`;
    modal(`<h3>${esc(o.titre)}</h3><p class="mut">Proposition : ${o.base.salaire} k€/sem., ${o.base.duree} an(s), ${o.base.role}.</p>${msg ? `<p class="warn">${esc(msg)}</p>` : ''}
      <div class="lab">Salaire : <b>${Math.round(o.base.salaire * (1 + BUMP[n.sal]))} k€/sem.</b></div>${opt('sal', [0, 1, 2, 3], ['Proposé', '+12 %', '+25 %', '+40 %'])}
      <div class="lab">Durée</div>${opt('duree', [1, 2, 3, 4, 5], ['1 an', '2 ans', '3 ans', '4 ans', '5 ans'])}
      <div class="lab">Rôle promis</div>${opt('role', [0, 1, 2], ROLES)}
      <div class="lab">Clause libératoire</div>${opt('clause', [0, 1, 2], CLAUSES)}
      <p class="mut small">Élevée : le club est rassuré. Basse : tu pourras partir facilement si un club la paie.</p>
      <p>Chances d'accord : <b style="color:${L[1]}">${L[0]}</b> · ${pluriel(n.essais, 'tentative')}</p>`,
      [['Proposer ces termes', () => { if (R() < pr) o.ok(contrat(false)); else { n.essais--; if (n.essais > 0) draw('Le club refuse. Revois tes exigences à la baisse.'); else o.ko(false); } }],
       ['Accepter la proposition', () => o.ok(contrat(true)), 'ghost'],
       ['Renoncer', () => o.ko(true), 'ghost']]);
    $('modalBody').querySelectorAll('[data-n]').forEach(b => b.onclick = () => { n[b.dataset.n] = +b.dataset.v; draw(msg); });
  };
  draw('');
}
function appliquerContrat(ct) {
  const p = G.j1;
  p.contrat = ct.duree; p.salaire = ct.salaire; p.role = ct.role;
  p.clause = ct.clause ? arrondiValeur(valeur() * (ct.clause === 1 ? 3 : 1.5)) : null; p.clauseBasse = ct.clause === 2;
}
function accepterOffre(i) {
  const o = G.offres[i], p = G.j1;
  if (!o) return;
  const v = valeur(), t = team(o.club);
  const libreOuClause = p.libre || o.club === p.club || (p.clause && o.prix >= p.clause);
  const ok = libreOuClause || p.demande || o.prix >= v * 1.15 || p.contrat <= 1 || R() < .25;
  if (!ok || (!libreOuClause && p.clause && !p.clauseBasse && o.prix < p.clause * .6 && !p.demande)) {
    p.moral = cl(p.moral - 5, 0, 100); p.bien = cl(p.bien - 8, 0, 100);
    G.offres.splice(i, 1); news('⛔ ' + club().nom + ' refuse l\'offre de ' + t.nom + ' (jugée trop basse).', 'bad'); sauver(); rendre(); return;
  }
  const envie = cl(.85 + (ovr() + perfJoueur() * 4 - teamOvr(t)) / 30 + (fit(t) ? .08 : 0), .5, 1.05);
  negocier({ titre: 'Négociation avec ' + t.nom, base: { salaire: o.salaire, duree: o.duree, role: o.role }, envie,
    ok: ct => signer(o, ct),
    ko: renonce => { const j = G.offres.indexOf(o); if (j >= 0) G.offres.splice(j, 1); news(renonce ? 'Tu as renoncé à l\'offre de ' + t.nom + '.' : '💬 Négociations rompues avec ' + t.nom + '.', 'bad'); sauver(); rendre(); } });
}
function signer(o, ct) {
  const p = G.j1, t = team(o.club), ancien = p.club, memeClub = o.club === p.club;
  if (memeClub) news('✍️ Tu re-signes à ' + t.nom + ' (' + ct.duree + ' an(s), ' + ct.role + ').', 'good');
  else news('✍️ Transfert : tu signes à ' + t.nom + (o.prix ? ' pour ' + eur(o.prix) : ' libre') + ' (' + ct.duree + ' an(s), ' + ct.role + ').', 'good');
  if (!memeClub) {
    G.stars = G.stars.filter(x => !(x.club === o.club && x.poste === p.poste)); // ton concurrent passe sur le banc
    p.club = o.club; if (G.teams.some(x => x.id === ancien)) completerStars(team(ancien)); p.bien = 58; p.transferts.push({ s: G.saison, club: t.nom, prix: o.prix, m: G.mercato });
    if (t.pays && (t.pays !== G.pays || t.div !== G.div)) { changerLigue(t.pays, t.div); news('🌍 Tu découvres un nouveau championnat : ' + ligueNom(t.pays, t.div) + '.', 'info'); }
    if (!fit(t)) news('Conseil : le style « ' + style().nom + ' » colle moins à la tactique de ' + t.nom + '. Tu peux en changer dans Joueur.', 'info');
  }
  appliquerContrat(ct);
  p.coach = memeClub ? Math.max(p.coach, 55) : { Rotation: 50, Titulaire: 62, Indiscutable: 70 }[ct.role];
  p.demande = false; p.libre = false; p.moral = cl(p.moral + 10, 0, 100);
  if (!memeClub) p.tireur = { pen: false, cf: false };
  G.offres = []; G.prolong = null; onglet = 'acc'; sauver(); rendre(); scrollTo(0, 0);
}
function negocierProlong() {
  const p = G.j1, c = club();
  if (!G.prolong || G.prolong.etat !== 'offre') return;
  const envie = cl(.8 + perfJoueur() * .4 + (ovr() - teamOvr(c)) / 25, .45, 1.05);
  negocier({ titre: 'Prolongation à ' + c.nom, base: G.prolong.base, envie,
    ok: ct => { appliquerContrat(ct); G.prolong = { etat: 'signe' }; p.moral = cl(p.moral + 6, 0, 100); p.coach = cl(p.coach + 4, 0, 100); news('✍️ Tu prolonges à ' + c.nom + ' : ' + ct.duree + ' an(s), ' + ct.salaire + ' k€/sem., ' + ct.role + '.', 'good'); sauver(); rendre(); },
    ko: renonce => { G.prolong = renonce ? { etat: 'offre', base: G.prolong.base } : { etat: 'refus' }; if (!renonce) news('💬 Pas d\'accord pour la prolongation. Sans nouveau contrat, tu seras libre en fin de saison.', 'bad'); sauver(); rendre(); } });
}
function demanderProlong() {
  const p = G.j1;
  if (bonJoueur()) { G.prolong = { etat: 'offre', base: offreProlong() }; news('📝 Le club accepte de discuter d\'une prolongation.', 'good'); negocierProlong(); }
  else { G.prolong = { etat: 'refus' }; p.moral = cl(p.moral - 4, 0, 100); news('Le club ne souhaite pas prolonger pour l\'instant. Montre-toi sur le terrain !', 'bad'); sauver(); rendre(); }
}

// ---------- fin de saison ----------
function candidats() {
  const p = G.j1, L = G.stars.map(s => ({ nom: s.nom, age: s.age, poste: s.poste, club: s.club, mj: s.st.mj, buts: s.st.buts, passD: s.st.passD, cs: s.st.cs, note: s.st.mj ? s.st.notes / s.st.mj : 0 }));
  const sc = p.sc.L; L.push({ moi: true, nom: p.nom, age: p.age, poste: p.poste, club: p.club, mj: sc.mj, buts: sc.buts, passD: sc.passD, cs: sc.cs, note: sc.mj ? sc.notes / sc.mj : 0 });
  for (const c of L) c.score = c.note + c.buts * .03 + c.passD * .02 + (['GB', 'DC', 'DL'].includes(c.poste) ? c.cs * .025 : 0) + (c.mj >= 15 ? 0 : -9);
  return L;
}
function recompenses() {
  const C = candidats().sort((a, b) => b.score - a.score), top = f => C.find(f);
  const r = { meilleur: top(() => true), jeune: top(c => c.age <= 21), gardien: top(c => c.poste === 'GB'), buteur: candidats().sort((a, b) => b.buts - a.buts)[0] };
  const quota = [['GB', 1], ['DC', 2], ['DL', 2], ['MDC|MC|MOC', 3], ['AIL|BU', 3]], et = [];
  for (const [ps, n] of quota) et.push(...C.filter(c => ps.split('|').includes(c.poste) && c.mj >= 15).slice(0, n));
  const strip = c => c && { nom: c.nom, club: c.club, poste: c.poste, moi: !!c.moi, buts: c.buts, note: Math.round(c.note * 100) / 100 };
  return { meilleur: strip(r.meilleur), jeune: strip(r.jeune), gardien: strip(r.gardien), buteur: strip(r.buteur), equipe: et.map(strip) };
}
function seuilRetraite() { const o = ovr(); return o >= 86 ? 38 : o >= 80 ? 37 : o >= 74 ? 36 : o >= 68 ? 35 : 34; }
function finSaison() {
  const p = G.j1, st = p.stats, tab = classementTrie(), rang = tab.findIndex(x => x.id === p.club) + 1;
  const champ = team(tab[0].id).nom;
  G.palm.L.push({ s: G.saison, annee: G.annee, id: tab[0].id, nom: champ });
  if (tab[0].id === p.club && !p.libre) p.trophees.push({ s: G.saison, annee: G.annee, comp: 'L', club: champ });
  const trophees = p.trophees.filter(t => t.s === G.saison);
  // récompenses
  const rec = recompenses(); G.recomp = Object.assign({ s: G.saison, annee: G.annee }, rec);
  const mesAwards = [];
  if (rec.meilleur && rec.meilleur.moi) mesAwards.push('Meilleur joueur du championnat');
  if (rec.jeune && rec.jeune.moi) mesAwards.push('Meilleur jeune');
  if (rec.gardien && rec.gardien.moi) mesAwards.push('Meilleur gardien');
  if (rec.buteur && rec.buteur.moi && rec.buteur.buts > 0) mesAwards.push('Meilleur buteur');
  if (rec.equipe.some(x => x.moi)) mesAwards.push('Équipe type de la saison');
  for (const a of mesAwards) p.awards.push({ s: G.saison, annee: G.annee, t: a });
  // objectifs
  const objs = (G.obj || []).map(o => { if (o.k === 'note') o.fait = st.mj >= 10 && valObj('note') >= o.cible; if (!o.fait) p.coach = cl(p.coach - 4, 0, 100); else if (o.k === 'note') p.moral = cl(p.moral + 6, 0, 100); return { lab: o.lab, fait: o.fait, val: valObj(o.k) }; });
  G.histo.push({ s: G.saison, annee: G.annee, club: club().nom, rang, mj: st.mj, tit: st.tit, buts: st.buts, passD: st.passD, note: st.mj ? Math.round(moyNote(st) * 100) / 100 : 0, cs: st.cs, arrets: st.arrets, ovr: ovr(), age: p.age,
    sel: p.interS.sel, butsSel: p.interS.buts, troph: trophees.length, awards: mesAwards.length, objOk: objs.filter(o => o.fait).length, objN: objs.length });
  // journal d'équilibrage (petit) : buteurs, gardiens, buts par match
  const moy = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length * 10) / 10 : 0;
  G.log.saisons = (G.log.saisons || []).slice(-19);
  G.log.saisons.push({ s: G.saison, champ: tab[0].id, top: rec.buteur ? rec.buteur.buts : 0, bu: moy(G.stars.filter(x => x.poste === 'BU').map(x => x.st.buts)),
    gbCs: moy(G.stars.filter(x => x.poste === 'GB').map(x => x.st.cs)), bpm: Math.round(tab.reduce((x, t) => x + t.bp, 0) / Math.max(1, tab.reduce((x, t) => x + t.mj, 0) / 2) * 100) / 100 });
  // les « vraies stats » de la saison deviennent la référence de la suivante
  for (const t of G.teams) { const c = G.cl[t.id]; t.gf = c.bp; t.ga = c.bc; t.pb = Math.round(c.pb / Math.max(1, c.mj)); }
  // progression / vieillissement
  const gains = [];
  p.age++;
  const keys = Object.keys(POIDS[p.poste]);
  const base = p.age <= 19 ? 2 : p.age <= 23 ? 1 : p.age <= 29 ? 0 : p.age <= 32 ? -1 : -2;
  for (const k of keys) {
    let g = base + (R() * 3 | 0) - 1 + (st.mj > 20 && p.age <= 29 ? 1 : 0);
    if (ovr() >= p.pot && g > 0) g = 0;
    p.at[k] = cl(p.at[k] + g, 30, 99); if (g) gains.push(ATTR_NOMS[k] + ' ' + (g > 0 ? '+' : '') + g);
  }
  // équipes : petite régression vers la moyenne ; vedettes : âge et niveau
  for (const t of Object.values(G.ext)) if (t.etr) { t.atk = cl(t.atk + (82 - t.atk) * .1 + (R() - .5) * 3, 70, 92); t.def = cl(t.def + (82 - t.def) * .1 + (R() - .5) * 3, 70, 92); t.gf = gfDe(t.atk); t.ga = gaDe(t.def); }
  G.stars = G.stars.map(s => { s.age++; s.q = cl(s.q + (s.age <= 25 ? 1.5 : s.age >= 31 ? -1.5 : 0) + (R() - .5) * 2, 50, 94); s.st = { mj: 0, buts: 0, passD: 0, cs: 0, notes: 0 }; return s.age >= 35 && R() < .7 ? nouvelleStar(s.club, s.poste, true) : s; });
  // contrat
  p.contrat--; let libre = false;
  if (p.contrat <= 0) { libre = true; p.libre = true; p.contrat = 0; news('📝 Ton contrat est terminé : tu es agent libre ! Les clubs peuvent te signer sans indemnité.', 'bad'); }
  // retraite
  let retraite = null;
  if (p.age >= 33 && !p.seuil) p.seuil = seuilRetraite();
  if (p.seuil && p.age >= p.seuil) retraite = 'force'; else if (p.age >= 34) retraite = 'choix';
  const resume = { rang, champ, st: Object.assign({}, st), gains, note: st.mj ? moyNote(st) : 0, rec, mesAwards, objs, trophees, libre, retraite,
    coupe: G.coupe && G.coupe.vainqueur != null ? team(G.coupe.vainqueur).nom : null, euro: G.euro && G.euro.vainqueur != null ? team(G.euro.vainqueur).nom : null };
  const qualifs = qualifsPays(), divAvant = G.div, promus = finSaisonMonde(), divApres = G.clubs[p.club].pays === G.pays ? G.clubs[p.club].div : G.div;
  if (divApres < divAvant) news('🎉 ' + club().nom + ' monte en ' + ligueNom(G.pays, divApres) + ' !', 'good');
  if (divApres > divAvant) news('📉 ' + club().nom + ' descend en ' + ligueNom(G.pays, divApres) + '.', 'bad');
  resume.montee = divApres < divAvant ? 1 : divApres > divAvant ? -1 : 0;
  G.saison++; G.annee++; G.j = 0; G.k = 0; nouvelleSaisonMonde(); G.div = divApres; activerLigue(); G.resJ = null; p.stats = statsVides(); p.sc = scVide(); p.interS = { sel: 0, buts: 0 };
  if (resume.montee) G.stars = genererStars(); else { const dedans = new Set(G.teams.map(t => t.id)); G.stars = G.stars.filter(x => dedans.has(x.club)); G.teams.forEach(completerStars); } // promus et relégués
  G.agenda = construireAgenda(); G.obj = null; G.prolong = null;
  G.coupe = nouvelleCoupe('C', coupeIds());
  G.euro = nouvelleCoupe('E', euroIds(qualifs));
  if (qualifs.includes(p.club)) news('⭐ ' + club().nom + ' est qualifié pour la ' + COMPETITIONS.E.nom + ' !', 'good');
  G.mercato = 'ete'; G.pre = 3; G.offres = [];
  news('☀️ Mercato d\'été ouvert : c\'est la période où les clubs recrutent le plus.', 'info');
  if (retraite === 'force') G.fini = true;
  sauver();
  return resume;
}
function finPreSaison() {
  const p = G.j1;
  G.mercato = null; G.offres = [];
  if (p.libre) {
    p.libre = false; p.contrat = 1; p.salaire = Math.max(2, Math.round(p.salaire * .8), Math.round(salaireDe(valeur()) * .6)); p.role = 'Rotation'; p.coach = cl(p.coach - 5, 0, 100);
    news('✍️ Faute d\'accord ailleurs, tu re-signes un an à ' + club().nom + ' (contrat court, salaire prudent).', 'info');
  }
  news('Le mercato d\'été est fermé. Place au championnat !', 'info');
  G.obj = objectifsSaison();
  avancer();
}

// ---------- écrans ----------
function ecran(id) { for (const s of document.querySelectorAll('.scr')) s.hidden = s.id !== id; if (id !== 'scrMatch') Moteur.abandon(); else Moteur.resize(); }
function modal(html, boutons) {
  $('modalBody').innerHTML = html;
  $('modalBtns').innerHTML = boutons.map((b, i) => `<button class="${b[2] || (i ? 'ghost' : 'big')}" data-i="${i}">${esc(b[0])}</button>`).join('');
  $('modal').hidden = false;
  $('modalBtns').querySelectorAll('button').forEach(el => el.onclick = () => { $('modal').hidden = true; const f = boutons[+el.dataset.i][1]; f && f(); });
  $('modal').querySelector('.mbox').scrollTop = 0;
}
function modalResultat(r, res, rapport) {
  const dl = G.dernier, H = team(dl.h), A = team(dl.a);
  const col = res === 'V' ? 'var(--ok)' : res === 'D' ? 'var(--bad)' : 'var(--mut)';
  let det = '';
  if (r.joue) {
    const e = r.ev, p = G.j1;
    const items = p.poste === 'GB' ? [['Arrêts', e.arrets], ['Encaissés', r.eux], ['Relances', e.relances]]
      : [['Buts', e.buts], ['Passes déc.', e.passD], ['Passes', e.passesOK + '/' + e.passes], ['Tacles', e.taclesOK + '/' + e.tacles], ['Interceptions', e.interceptions], ['Balles perdues', e.ballesPerdues]];
    det = `<div class="note" style="--n:${(r.note - 3) / 7}">${r.note.toFixed(1)}</div><p class="mut c">Ta note · ${r.min} min jouées</p>
      <div class="kv">${items.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;
  } else det = `<p class="c">${r.raison === 'blesse' ? '🩹 Tu étais blessé.' : '🪑 Tu n\'as pas été convoqué par le coach.'}</p>`;
  const tab = r.tab ? `<p class="c">Tirs au but : <b>${r.tab[0]} - ${r.tab[1]}</b></p>` : '';
  const qual = r.fx.comp === 'C' || r.fx.comp === 'E' ? `<p class="c ${r.qualifie ? 'okt' : 'warn'}">${r.qualifie ? (r.fx.neutre ? '🏆 VICTOIRE EN FINALE !' : '✅ Qualifié pour le tour suivant') : '❌ Éliminé de la ' + esc(COMPETITIONS[r.fx.comp].nom)}</p>` : '';
  const html = `<h3 class="c">${esc(dl.label)}</h3>
    <div class="res"><span>${esc(H.nom)}</span><b style="color:${col}">${dl.sh} - ${dl.sa}</b><span>${esc(A.nom)}</span></div>${tab}${qual}${det}
    ${rapport.map(x => `<p class="warn">${esc(x)}</p>`).join('')}`;
  modal(html, [['Continuer', () => { ecran('scrHub'); if (G.k >= G.agenda.length) bilanSaison(); else montrerEvt(); rendre(); }]]);
}
function montrerEvt() {
  if (!G.evt) return; const e = G.evt;
  modal(`<h3>Événement</h3><p>${esc(e.t)}</p>`, e.c.map(([lab, eff]) => [lab, () => { appliquer(eff); G.evt = null; sauver(); rendre(); }]));
}
function bilanSaison() {
  const r = finSaison(), st = r.st, p = G.j1, rec = r.rec;
  const recL = [['Meilleur joueur', rec.meilleur], ['Meilleur jeune', rec.jeune], ['Meilleur gardien', rec.gardien], ['Meilleur buteur', rec.buteur]]
    .filter(x => x[1]).map(([k, c]) => `<div class="row"><span>${k}</span><b class="${c.moi ? 'gold' : ''}">${esc(c.nom)}${c.moi ? ' (toi !)' : ' · ' + esc(team(c.club).court)}${k === 'Meilleur buteur' ? ' · ' + c.buts : ''}</b></div>`).join('');
  const boutons = r.retraite === 'force' ? [['Voir le bilan de ta carrière', () => finCarriere('Ton corps dit stop à ' + p.age + ' ans.')]]
    : r.retraite === 'choix' ? [['Continuer une saison', () => rendre()], ['Prendre ma retraite', () => finCarriere('Tu raccroches les crampons à ' + p.age + ' ans.'), 'ghost']]
    : [['Commencer le mercato d\'été', () => rendre()]];
  modal(`<h3 class="c">Fin de la saison ${G.saison - 1}</h3>
    <p class="c">Champion : <b>${esc(r.champ)}</b><br>Ton club termine <b>${rang1(r.rang)}</b>.</p>
    ${r.coupe ? `<p class="c mut">${COMPETITIONS.C.ico} ${esc(COMPETITIONS.C.nom)} : ${esc(r.coupe)}${r.euro ? '<br>' + COMPETITIONS.E.ico + ' ' + esc(COMPETITIONS.E.nom) + ' : ' + esc(r.euro) : ''}</p>` : ''}
    ${r.trophees.length ? `<p class="okt c">🏆 Trophées cette saison : ${r.trophees.map(t => esc(COMPETITIONS[t.comp].nom)).join(', ')}</p>` : ''}
    ${r.mesAwards.map(a => `<p class="okt c">🏅 ${esc(a)}</p>`).join('')}
    <div class="kv"><div><span>Matchs</span><b>${st.mj}</b></div><div><span>Note moy.</span><b>${r.note ? r.note.toFixed(2) : '–'}</b></div>
    <div><span>Buts</span><b>${st.buts}</b></div><div><span>Passes déc.</span><b>${st.passD}</b></div>
    <div><span>Clean sheets</span><b>${st.cs}</b></div><div><span>Arrêts</span><b>${st.arrets}</b></div></div>
    ${r.objs.length ? `<h4>Objectifs du coach</h4>${r.objs.map(o => `<div class="row"><span>${esc(o.lab)}</span><b>${o.fait ? '✅' : '❌'} ${o.val}</b></div>`).join('')}` : ''}
    <h4>Récompenses de la ligue</h4>${recL}
    <p class="mut">Évolution (${p.age} ans) : ${esc(r.gains.join(', ') || 'stable')}</p>
    ${r.libre ? '<p class="warn">Tu es agent libre : choisis ton prochain club dans Mercato pendant la pré-saison.</p>' : ''}
    ${r.retraite === 'choix' ? '<p class="warn">À ton âge, tu peux choisir de prendre ta retraite.</p>' : ''}`, boutons);
}
function totaux() {
  const p = G.j1, t = { saisons: G.histo.length, mj: 0, buts: 0, passD: 0, cs: 0, best: 0 };
  for (const h of G.histo) { t.mj += h.mj; t.buts += h.buts; t.passD += h.passD; t.cs += h.cs || 0; if (h.mj >= 10) t.best = Math.max(t.best, h.note); }
  const st = p.stats; if (st.mj) { t.mj += st.mj; t.buts += st.buts; t.passD += st.passD; t.cs += st.cs; }
  return t;
}
function finCarriere(motif) {
  const p = G.j1; G.fini = true; G.motifFin = motif || G.motifFin || 'Fin de carrière.'; sauver();
  const t = totaux(), clubs = [...new Set(G.histo.map(h => h.club))];
  const tro = {}; for (const x of p.trophees) tro[x.comp] = (tro[x.comp] || 0) + 1;
  const aw = {}; for (const x of p.awards) aw[x.t] = (aw[x.t] || 0) + 1;
  $('fin').innerHTML = `<p class="hl">Fin de carrière</p><h2>${esc(p.nom)}</h2><p class="mut">${esc(G.motifFin)} ${esc(posteAff(p).nom)} · ${esc(p.nat)}</p>
    <div class="grid2">${carte()}<div class="pan"><h4>Bilan</h4>
      <div class="row"><span>Saisons</span><b>${t.saisons}</b></div><div class="row"><span>Matchs</span><b>${t.mj}</b></div>
      <div class="row"><span>Buts</span><b>${t.buts}</b></div><div class="row"><span>Passes déc.</span><b>${t.passD}</b></div>
      ${p.poste === 'GB' || p.poste === 'DC' || p.poste === 'DL' ? `<div class="row"><span>Clean sheets</span><b>${t.cs}</b></div>` : ''}
      <div class="row"><span>Sélections</span><b>${p.inter.sel} (${p.inter.buts} buts)</b></div>
      <div class="row"><span>Meilleure note de saison</span><b>${t.best ? t.best.toFixed(2) : '–'}</b></div>
      <div class="row"><span>Gains de carrière</span><b>${eur((p.gains || 0) / 1000)}</b></div></div></div>
    <div class="pan"><h4>Trophées</h4>${Object.keys(tro).length ? Object.entries(tro).map(([c, n]) => `<div class="row"><span>${COMPETITIONS[c].ico} ${esc(COMPETITIONS[c].nom)}</span><b>× ${n}</b></div>`).join('') : '<p class="mut">Aucun trophée collectif.</p>'}</div>
    <div class="pan"><h4>Distinctions</h4>${Object.keys(aw).length ? Object.entries(aw).map(([c, n]) => `<div class="row"><span>🏅 ${esc(c)}</span><b>× ${n}</b></div>`).join('') : '<p class="mut">Aucune distinction individuelle.</p>'}</div>
    <div class="pan"><h4>Clubs</h4><p>${esc(clubs.join(' → ') || club().nom)}</p></div>
    <button class="big" id="finNew">Nouvelle carrière</button>`;
  $('finNew').onclick = () => { creation = {}; ecranCreation(0); };
  ecran('scrFin'); scrollTo(0, 0);
}

// ---------- hub ----------
const ECRANS = { acc: 'Vestiaire', cla: 'Classement', sta: 'Statistiques', pro: 'Progrès', con: 'Contrats', def: 'Défis' };
const TKEY = { acc: 'acc', cla: 'sai', sta: 'sai', pro: 'jou', con: 'mer', def: 'acc' };
const ICO = {
  home: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3 2 11h3v9h5v-6h4v6h5v-9h3z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7 14h3M14 14h3M7 17h3"/></svg>',
  cla: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 6h12M9 12h12M9 18h12M4 6h1M4 12h1M4 18h1"/></svg>',
  sta: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="8" cy="7" r="3.4"/><path d="M2 21c.6-5 3-7.5 6-7.5s5.4 2.5 6 7.5z"/><rect x="15" y="12" width="2.4" height="9" rx="1"/><rect x="18.6" y="8" width="2.4" height="13" rx="1"/></svg>',
  def: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
  agent: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="7" r="4"/><path d="M4 22c.7-6 4-9 8-9s7.3 3 8 9zM11 13h2l1 4-2 2-2-2z"/></svg>',
  train: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M3 12h18M6 8v8M18 8v8M3 10v4M21 10v4"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l7-6 7 6M5 19l7-6 7 6"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><rect x="10.2" y="9" width="3.6" height="12" rx="1.2"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.6 7.6 0 0 0-1.7-1L15 3h-4l-.4 2.7a7.6 7.6 0 0 0-1.7 1l-2.5-1-2 3.5L6.5 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.7c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5z"/><path d="M10 9a2 2 0 1 1 3 1.7c-.8.5-1 1-1 1.8M12 15.5v.5"/></svg>'
};
const AICO = {
  VIT: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', TIR: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/>',
  PAS: '<path d="M3 12h13l-4-4M21 12H8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>', DRI: '<path d="M4 18c3-8 5 4 8-4s5 4 8-4" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  DEF: '<path d="M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5z"/>', PHY: '<path d="M2 10h3v4H2zM19 10h3v4h-3zM6 7h3v10H6zM15 7h3v10h-3zM9 11h6v2H9z"/>',
  PLO: '<path d="M6 21V10a2 2 0 0 1 4 0V4a2 2 0 0 1 4 0v6a2 2 0 0 1 4 0v5c0 3-2 6-6 6z"/>', REF: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3" stroke="currentColor" stroke-width="2"/>',
  POS: '<circle cx="12" cy="10" r="3"/><path d="M12 22s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" fill="none" stroke="currentColor" stroke-width="2"/>', REL: '<path d="M4 20 20 4M20 4h-7M20 4v7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>'
};
const aIco = k => `<svg viewBox="0 0 24 24" fill="currentColor">${AICO[k] || ''}</svg>`;
let selAttr = null, jRound = null;
function lookJoueur(p) { if (!p.look) p.look = { ch: R(), bt: R(), sh: R() * .88, st: R() }; return p.look; }
function natCourt(n) { return String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase(); }
function natPill(p) { const s = SELECTIONS[p.nat]; return `<span class="flag"><i style="background:linear-gradient(90deg,${s ? s[1] : '#888'} 50%,${s ? s[2] : '#fff'} 50%)"></i>${natCourt(p.nat)}</span>`; }
function scene3d(cls) { return `<div class="stage3d ${cls || ''}" id="stage3d"><div class="stagefb">${avatar(G.j1)}</div></div>`; }
function monterVitrine() {
  const el = $('stage3d'); if (!el || typeof Match3D === 'undefined' || !Match3D.vitrine || !Match3D.dispo()) return;
  const p = G.j1, c = p.libre ? { c1: '#e2e8f0', c2: '#1e3a8a' } : club();
  requestAnimationFrame(() => { Match3D.vitrine(el, { c1: c.c1, c2: c.c2, peau: p.peau, gk: p.poste === 'GB', num: p.num, look: lookJoueur(p), dy: el.classList.contains('sm') ? -.05 : .2 }); el.classList.add('on'); });
}
function rendre() {
  if (!G) return;
  if (G.fini) { finCarriere(); return; }
  if (G.pre <= 0 && G.k < G.agenda.length && !fixture()) { avancer(); sauver(); }
  if (!ECRANS[onglet]) onglet = 'acc';
  const p = G.j1, c = club();
  $('topClub').textContent = onglet === 'acc' ? (p.libre ? 'Agent libre' : c.nom) : ECRANS[onglet]; $('topClub').style.setProperty('--c', p.libre ? '#94a3b8' : c.c1);
  const fx = fixture();
  $('topInfo').textContent = 'Saison ' + G.saison + ' · ' + (G.pre > 0 ? 'Pré-saison' : fx ? fx.label : 'Fin de saison') + ' · ' + diff().nom;
  $('topPts').textContent = p.pts ? p.pts + ' pt' + (p.pts > 1 ? 's' : '') : eur(valeur());
  const v = $('vue');
  v.className = 'v-' + onglet;
  const f = { acc: vueAccueil, cla: vueClassement, sta: vueStats, pro: vueProgres, con: vueContrats, def: vueDefis }[onglet];
  v.innerHTML = bulleTuto() + f();
  $('barre').innerHTML = barre();
  lier();
  if ($('mPays')) $('mPays').onchange = e => { vPays = e.target.value; rendre(); };
  if ($('stage3d')) monterVitrine();
}
function ctaPrincipal() {
  const p = G.j1, fx = fixture();
  if (G.evt) return ['📣 Événement', 'evt'];
  if (G.pre > 0) return ['Semaine suivante', 'semaine'];
  if (fx) return [p.bless ? 'Simuler (blessé)' : fx.comp === 'I' ? 'Rejoindre la sélection' : 'Jouer', 'match'];
  return ['Bilan de la saison', 'bilan'];
}
function barre() {
  const [lab, a] = ctaPrincipal();
  const gauche = onglet === 'acc' ? `<button class="bb home on" aria-label="Vestiaire">${ICO.home}</button>` : `<button class="bb" data-a="go" data-o="acc" aria-label="Retour au vestiaire">${ICO.back}</button>`;
  return `${gauche}<div class="bmid"></div><button class="cta" data-a="${a}">${a === 'match' ? ICO.cal : ''}<span>${lab}</span></button>`;
}
function bulleTuto() {
  const k = TKEY[onglet];
  if (!G.tuto || G.tuto.off || (G.saison > 1 && !G.tuto.force) || G.tuto.vu[k] || !TUTO[k]) return '';
  const [t, x] = TUTO[k];
  return `<div class="tuto" role="note"><b>💡 ${esc(t)}</b><p>${esc(x)}</p><div class="ob"><button class="ghost" data-a="tutoOk">Compris</button><button class="ghost" data-a="tutoOff">Passer le tutoriel</button></div></div>`;
}
function jauge(nom, val) { const col = val > 65 ? 'var(--ok)' : val > 35 ? '#ffc94d' : 'var(--bad)'; return `<div class="jg"><span>${nom}</span><i><b style="width:${val}%;background:${col}"></b></i><em>${Math.round(val)}</em></div>`; }
function carte(p = G.j1) {
  const a = attrsEff(p), b = style(p).bonus, keys = cles6(p);
  return `<div class="card"><div class="cg"><div class="co"><b>${ovr(p)}</b><span>${posteAff(p).court}</span></div>
    <div class="cav">${avatar(p)}</div></div>
    <div class="cn">${esc(p.nom)}</div><div class="cs">${esc(style(p).nom)}</div>
    <div class="ca">${keys.map(k => `<div><b>${a[k]}</b><span>${k}${b[k] ? '<i>+' + b[k] + '</i>' : ''}</span></div>`).join('')}</div></div>`;
}
function cles6(p = G.j1) { return p.poste === 'GB' ? ['PLO', 'REF', 'POS', 'REL', 'VIT', 'PHY'] : ['TIR', 'VIT', 'PAS', 'DRI', 'DEF', 'PHY']; }
function avatar(p) {
  const c = G ? club() : { c1: '#1d4ed8', c2: '#fff' };
  const sh = p.poste === 'GB' ? '#a3e635' : c.c1;
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="av" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sh}"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient></defs>
    <path d="M14 100c2-22 16-32 36-32s34 10 36 32z" fill="${sh}"/><path d="M14 100c2-22 16-32 36-32s34 10 36 32z" fill="url(#av)"/>
    <path d="M40 68l10 10 10-10" fill="none" stroke="${p.poste === 'GB' ? '#111' : c.c2}" stroke-width="4"/>
    <rect x="42" y="52" width="16" height="16" rx="6" fill="${p.peau}"/><circle cx="50" cy="40" r="17" fill="${p.peau}"/>
    <path d="M33 38c0-13 8-19 17-19s17 6 17 19c-4-6-9-8-17-8s-13 2-17 8z" fill="#1c1917"/></svg>`;
}
function ecusson(t) { return `<i class="ecu" style="--a:${t.c1};--b:${t.c2}"><span>${esc(t.court)}</span></i>`; }
function hexa(n, cls) { return `<div class="hexa ${cls || ''}"><svg viewBox="0 0 100 100"><polygon points="50,4 92,27 92,73 50,96 8,73 8,27"/><polygon class="in" points="50,16 81,33 81,67 50,84 19,67 19,33"/></svg><b>${n}</b></div>`; }
function idJoueur(p) {
  const coach = p.coach, role = coach >= 75 ? 'Joueur clé' : coach >= 55 ? 'Titulaire' : coach >= 35 ? 'Rotation' : 'Remplaçant';
  return `<div class="vid"><h2>${esc(p.nom)}</h2><div class="pills">${natPill(p)}<span class="pp">${posteAff(p).court}</span><span class="pp ov">${ovr(p)}</span></div>
    <div class="role"><span>${role}</span><i><b style="width:${coach}%"></b></i><button class="ib" data-a="etat" aria-label="État du joueur">${ICO.info}</button></div></div>`;
}
function vueAccueil() {
  const p = G.j1, c = club(), fx = fixture(), pre = G.pre > 0, d = G.dernier;
  const rang = classementTrie().findIndex(x => x.id === c.id) + 1;
  let match;
  if (pre) match = `<div class="tmatch"><div class="tmh"><b>Pré-saison</b><span>Saison ${G.saison}</span></div>
    <p class="tmbig">Encore ${pluriel(G.pre, 'semaine')}</p><p class="tmsub">${p.libre ? 'Agent libre : accepte une offre dans Contrats.' : G.offres.length ? pluriel(G.offres.length, 'offre') + ' t\'attendent.' : 'Les clubs recrutent surtout maintenant.'}</p></div>`;
  else if (fx) {
    const H = team(fx.h), A = team(fx.a), K = COMPETITIONS[fx.comp];
    const tag = fx.neutre ? 'Terrain neutre' : fx.comp === 'I' ? (fx.tit ? 'Titulaire annoncé' : 'Dans le groupe') : (fx.h === fx.moi ? 'Domicile' : 'Extérieur');
    match = `<div class="tmatch c${fx.comp}"><div class="tmh"><b>${K.ico} ${esc(fx.comp === 'I' ? 'Sélection nationale' : K.nom)}</b><span>Saison ${G.saison}<em>Salaire ${p.salaire} k€/sem.</em></span></div>
      <p class="tmd">${esc(fx.label)} · ${tag}${G.mercato === 'hiver' ? ' · mercato d\'hiver' : ''}</p>
      <div class="tvs"><div>${ecusson(H)}<span class="ov">${teamOvr(H)}</span><b>${esc(H.nom)}</b></div><strong>VS</strong><div>${ecusson(A)}<span class="ov">${teamOvr(A)}</span><b>${esc(A.nom)}</b></div></div></div>`;
  } else match = `<div class="tmatch"><div class="tmh"><b>Saison ${G.saison}</b></div><p class="tmbig">Saison terminée</p><p class="tmsub">Ouvre le bilan pour la suite.</p></div>`;
  const objF = (G.obj || []).filter(o => o.fait).length, objN = (G.obj || []).length, o1 = (G.obj || []).find(o => !o.fait);
  const fait = G.entrSem === G.semaine;
  return `<div class="vest">
    <div class="vstage">${scene3d()}${idJoueur(p)}${G.evt ? `<button class="evt" data-a="evt">📣 Un événement t'attend</button>` : ''}${p.bless ? `<p class="warn">🩹 ${esc(p.bless.nom)} : encore ${p.bless.sem} sem.</p>` : ''}</div>
    <div class="vgrid">
      ${match}
      <div class="t3">
        <button class="tile" data-a="go" data-o="cla" data-s="cal">${ICO.cal}<span>Calendrier</span></button>
        <button class="tile" data-a="go" data-o="cla" data-s="lig">${ICO.cla}<span>Classement</span>${G.cl[c.id] && G.cl[c.id].mj ? `<em>${rang1(rang)}</em>` : ''}</button>
        <button class="tile" data-a="go" data-o="sta" data-s="ape">${ICO.sta}<span>Statistiques</span></button>
      </div>
      <button class="tile tdef" data-a="go" data-o="def"><div class="tt">${ICO.def}<span>${o1 ? esc(o1.lab) : objN ? 'Tous les défis réussis !' : 'Défis de la saison'}</span></div><em>${objF}/${objN}</em><i class="pg"><b style="width:${objN ? objF / objN * 100 : 0}%"></b></i></button>
      <button class="tile tpro" data-a="go" data-o="pro"><span class="tl">Progrès</span>${hexa(ovr())}${p.pts ? `<i class="badge">${p.pts}</i>` : ''}<span class="ts">${p.pts ? pluriel(p.pts, 'point') + ' à placer' : 'XP ' + p.xp + '/100'}</span></button>
      <button class="tile tag" data-a="go" data-o="con">${ICO.agent}<div><span class="tl">Agent</span><span class="ts">${G.offres.length ? pluriel(G.offres.length, 'offre') + ' reçue' + (G.offres.length > 1 ? 's' : '') : G.prolong && G.prolong.etat === 'offre' ? 'Offre de prolongation' : G.mercato ? 'Mercato ouvert' : 'Contrat : ' + (p.libre ? 'libre' : p.contrat + ' an(s)')}</span></div>${G.offres.length || (G.prolong && G.prolong.etat === 'offre') ? '<i class="badge">!</i>' : ''}</button>
      <button class="tile ttr" data-a="go" data-o="pro" data-s="train">${ICO.train}<div><span class="tl">Entraînement</span><span class="ts">${p.bless ? 'Soins' : fait ? '✓ ' + esc(G.entrNom || 'fait') : 'Séance à choisir'}</span></div></button>
    </div></div>
    ${d && d.h != null && team(d.h) ? `<div class="lastres"><span>Dernier match</span><b>${esc(team(d.h).court)} ${d.sh} - ${d.sa} ${esc(team(d.a).court)}</b>${d.note ? `<em>${d.note.toFixed(1)}</em>` : ''}</div>` : ''}`;
}
function modalEtat() {
  const p = G.j1, c = club(), rang = classementTrie().findIndex(x => x.id === c.id) + 1;
  modal(`<h3>${esc(p.nom)}</h3><p class="mut">${esc(style().nom)} · ${p.age} ans · ${esc(p.libre ? 'Agent libre' : c.nom)}</p>
    ${jauge('Moral', p.moral)}${jauge('Forme', p.forme)}${jauge('Condition', p.cond)}${jauge('Intégration', p.bien)}${jauge('Confiance du coach', p.coach)}
    <div class="row"><span>Classement du club</span><b>${G.cl[c.id] && G.cl[c.id].mj ? rang1(rang) + ' / ' + G.teams.length : '–'}</b></div>
    <div class="row"><span>Tactique du club</span><b>${esc(c.tac)} ${fit(c) ? '✓' : '✗'}</b></div>
    ${p.tireur.pen || p.tireur.cf ? `<div class="row"><span>Tireur désigné</span><b>${[p.tireur.pen ? 'Penaltys' : '', p.tireur.cf ? 'Coups francs' : ''].filter(Boolean).join(' · ')}</b></div>` : ''}
    <h4>Actualités</h4><ul class="news">${G.news.slice(0, 8).map(n => `<li class="${n.type}">${esc(n.t)}</li>`).join('') || '<li>Rien pour le moment.</li>'}</ul>`, [['Fermer', null]]);
}
function panObjectifs() {
  if (!G.obj || !G.obj.length) return '<p class="mut">Les défis arrivent au début de la saison.</p>';
  return G.obj.map(o => { const v = valObj(o.k), pc = cl(o.k === 'note' ? (v ? (v - 5.5) / (o.cible - 5.5) : 0) : v / o.cible, 0, 1) * 100;
    return `<div class="defi ${o.fait ? 'ok' : ''}"><div><b>${esc(o.lab)}</b><i class="pg"><b style="width:${pc}%"></b></i></div><span class="rw">Moral +8<br>Coach +8</span><em>${o.fait ? '✓' : o.k === 'note' ? (v ? v.toFixed(2) : '–') : v + '/' + o.cible}</em></div>`; }).join('');
}
function panEntrainement() {
  const p = G.j1, fait = G.entrSem === G.semaine;
  if (p.bless) return `<div class="pan" id="train"><h4>${ICO.train} Entraînement</h4><p class="mut">Blessé : soins uniquement cette semaine.</p></div>`;
  if (fait) return `<div class="pan trd" id="train"><span>Séance de la semaine</span><b>✓ ${esc(G.entrNom || '')}</b></div>`;
  const ex = exosDispo().map(k => { const pr = k === 'CPA' ? p.cpa : (p.train[k] || 0); return `<button class="exo" data-a="train" data-k="${k}"><b>${esc(EXOS[k])}</b><span>${k === 'CPA' ? 'Penaltys, coups francs' : ATTR_NOMS[k]} · ${Math.round(pr)}%</span></button>`; }).join('');
  return `<div class="pan" id="train"><h4>Entraînement de la semaine</h4><p class="mut small">Une séance : +XP et progrès sur l'attribut, mais −8 de condition (condition actuelle ${Math.round(p.cond)}).</p>
    <div class="exos">${ex}<button class="exo repos" data-a="train" data-k="repos"><b>Repos</b><span>+14 condition, +2 moral</span></button></div></div>`;
}
function onglets(list) { return `<div class="tabs" role="tablist">${list.map(([k, l]) => `<button role="tab" aria-selected="${sous === k}" class="${sous === k ? 'on' : ''}" data-a="seg" data-s="${k}">${l}</button>`).join('')}</div>`; }
function vueClassement() {
  if (!['lig', 'cal', 'but', 'cou', 'pal', 'mon'].includes(sous)) sous = 'lig';
  const t = onglets([['lig', 'Ligue'], ['cal', 'Calendrier'], ['but', 'Buteurs'], ['cou', 'Coupes'], ['mon', 'Monde'], ['pal', 'Palmarès']]);
  return `<div class="wm">${sous === 'cal' ? 'Calendrier' : sous === 'but' ? 'Meilleurs joueurs' : sous === 'cou' ? 'Coupes' : sous === 'pal' ? 'Palmarès' : sous === 'mon' ? 'Ligues du monde' : esc(COMPETITIONS.L.nom)}</div>` + t + ({ lig: vueLigue, cal: vueCalendrier, but: vueButeurs, cou: vueCoupes, pal: vuePalmares, mon: vueMonde }[sous])();
}
function tableLigue(compact) {
  const t = classementTrie(), moi = G.j1.club;
  const div = G.div || 0, nq = div ? 3 : 4;
  const rows = t.map((r, i) => { const tm = team(r.id); return `<tr class="${r.id === moi ? 'me' : ''} ${i < nq ? 'qe' : ''} ${i >= t.length - 3 && div < 2 ? 'rl' : ''}"><td>${i + 1}</td><td class="tn">${ecusson(tm)}${esc(tm.nom)}</td><td>${r.mj}</td>${compact ? '' : `<td>${r.g}</td><td>${r.n}</td><td>${r.p}</td><td>${r.bp}</td><td>${r.bc}</td>`}<td>${r.bp - r.bc > 0 ? '+' : ''}${r.bp - r.bc}</td><td><b>${r.pts}</b></td></tr>`; }).join('');
  return `<div class="wt"><table class="tb tw"><thead><tr><th>Pos.</th><th>Club</th><th>J</th>${compact ? '' : '<th>G</th><th>N</th><th>P</th><th>BP</th><th>BC</th>'}<th>Diff</th><th>Pts</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="legend"><i class="lq"></i>${div ? 'Montée en division supérieure' : 'Qualifiés pour la ' + esc(COMPETITIONS.E.nom)} ${div < 2 ? '<i class="lr"></i>Descente' : ''}</p>`;
}
function vueLigue() {
  const R0 = G.resJ && G.resJ.s === G.saison ? G.resJ.j : {}, faites = Object.keys(R0).map(Number).sort((a, b) => a - b);
  if (jRound == null || !R0[jRound]) jRound = faites.length ? faites[faites.length - 1] : null;
  const moi = G.j1.club;
  const rd = jRound != null ? `<div class="round"><div class="rh"><button data-a="rd" data-d="-1" aria-label="Journée précédente" ${faites.indexOf(jRound) <= 0 ? 'disabled' : ''}>‹</button><b>Journée ${jRound + 1}</b><button data-a="rd" data-d="1" aria-label="Journée suivante" ${faites.indexOf(jRound) >= faites.length - 1 ? 'disabled' : ''}>›</button></div>
    ${R0[jRound].map(([h, a, x, y]) => `<div class="rm ${h === moi || a === moi ? 'me' : ''}"><span>${esc(team(h).court)}</span>${ecusson(team(h))}<b>${x} - ${y}</b>${ecusson(team(a))}<span>${esc(team(a).court)}</span></div>`).join('')}</div>` : '';
  return `<div class="lig ${rd ? 'avec' : ''}">${rd}${tableLigue(false)}</div>
    <details class="pan"><summary>Statistiques des équipes</summary><p class="mut">Buts marqués, encaissés et balles perdues par match. En mode Réaliste, ces chiffres pilotent les résultats.</p>
      <div class="wt"><table class="tb tw"><thead><tr><th>Club</th><th>BP</th><th>BC</th><th>Perdus/m</th><th>Tactique</th></tr></thead><tbody>${classementTrie().map(r => { const tm = team(r.id); return `<tr><td class="tn">${esc(tm.court)}</td><td>${r.bp}</td><td>${r.bc}</td><td>${r.mj ? Math.round(r.pb / r.mj) : tm.pb}</td><td>${esc(tm.tac)}</td></tr>`; }).join('')}</tbody></table></div></details>`;
}
let vPays = null, vDiv = 0;
function vueMonde() {
  if (!G.clM) return '<p class="mut">Indisponible.</p>';
  if (!vPays) { vPays = G.pays; vDiv = G.div; }
  const k = cleL(vPays, vDiv), tab = trierTable(G.clM[k]), moi = G.j1.club, champ = G.champM && G.champM[k];
  const rows = tab.map((r, i) => { const tm = G.clubs[r.id]; return `<tr class="${r.id === moi ? 'me' : ''} ${i < (vDiv ? 3 : 4) ? 'qe' : ''} ${i >= tab.length - 3 && vDiv < 2 ? 'rl' : ''}"><td>${i + 1}</td><td class="tn">${ecusson(tm)}${esc(tm.nom)}</td><td>${r.mj}</td><td>${r.bp - r.bc > 0 ? '+' : ''}${r.bp - r.bc}</td><td>${teamOvr(tm)}</td><td><b>${r.pts}</b></td></tr>`; }).join('');
  return `<div class="pan mondeSel"><label>Pays<select id="mPays">${PAYS.map(x => `<option value="${x.code}" ${x.code === vPays ? 'selected' : ''}>${esc(x.nom)}</option>`).join('')}</select></label>
    <div class="opts">${LIGUE_NOMS.map((n, d) => `<button class="opt ${d === vDiv ? 'on' : ''}" data-a="mDiv" data-d="${d}">${n}</button>`).join('')}</div>
    ${champ ? `<p class="small mut">Champion la saison passée : <b>${esc(champ)}</b></p>` : ''}</div>
    <div class="wt"><h4 class="wh">${esc(ligueNom(vPays, vDiv))}</h4><table class="tb tw"><thead><tr><th>Pos.</th><th>Club</th><th>J</th><th>Diff</th><th>Niv.</th><th>Pts</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="legend">23 pays, 3 divisions, 34 journées. 3 montées et 3 descentes par saison. Vrais clubs et effectifs de décembre 2026 (source : Wikipédia). Quand un championnat a plusieurs groupes, seule une partie des clubs est reprise. Jeu non officiel, sans lien avec les clubs ni les joueurs.</p>`;
}
function vueCalendrier() {
  const moi = G.j1.club, R0 = G.resJ && G.resJ.s === G.saison ? G.resJ.j : {};
  return `<ul class="cal">${G.agenda.map((e, i) => {
    const cls = i < G.k ? 'done' : i === G.k && G.pre <= 0 ? 'now' : '';
    if (e.t === 'L') { const x = G.cal[e.j].find(y => y.includes(moi)); if (!x) return ''; const dom = x[0] === moi, a = team(dom ? x[1] : x[0]); const r = R0[e.j] && R0[e.j].find(m => m[0] === moi || m[1] === moi);
      const sc = r ? (dom ? r[2] + ' - ' + r[3] : r[3] + ' - ' + r[2]) : ''; const res = r ? ((dom ? r[2] - r[3] : r[3] - r[2]) > 0 ? 'w' : (dom ? r[2] - r[3] : r[3] - r[2]) < 0 ? 'l' : 'd') : '';
      return `<li class="${cls} ${res}"><small>J${e.j + 1} · ${dom ? 'Domicile' : 'Extérieur'}</small>${ecusson(a)}<b>${esc(a.nom)}</b>${sc ? `<em>${sc}</em>` : ''}</li>`; }
    const nom = e.t === 'I' ? 'Trêve internationale' : COMPETITIONS[e.t].tours[e.n];
    return `<li class="${cls} ev"><small>${e.t === 'I' ? '🌍' : COMPETITIONS[e.t].ico} ${e.t === 'I' ? 'Sélections' : esc(COMPETITIONS[e.t].court)}</small><b>${esc(nom)}</b></li>`;
  }).join('')}</ul>`;
}
function etatCoupe(code) {
  const c = code === 'C' ? G.coupe : G.euro, moi = G.j1.club, tours = COMPETITIONS[code].tours;
  if (!c) return 'Pas disputée cette saison.';
  const engage = c.res.length ? c.res[0].some(x => x.h === moi || x.a === moi) : c.vivants.includes(moi);
  if (!engage) return code === 'E' ? 'Ton club n\'est pas qualifié cette saison (top 4 de la saison précédente).' : 'Ton club ne participe pas.';
  if (c.vainqueur === moi) return '🏆 Ton club a remporté la compétition !';
  for (let i = 0; i < c.res.length; i++) { const m = c.res[i].find(x => x.h === moi || x.a === moi); if (m && m.w !== moi) return '❌ Éliminé en ' + tours[i].toLowerCase() + ' par ' + team(m.w).nom + '.'; }
  if (c.paires) { const m = c.paires.find(x => x.includes(moi)); if (m) return '✅ En lice · ' + tours[c.tour] + ' : ' + team(m[0]).nom + ' – ' + team(m[1]).nom; }
  return 'En lice.';
}
function vueCoupe(code) {
  const c = code === 'C' ? G.coupe : G.euro, moi = G.j1.club, K = COMPETITIONS[code];
  const lst = (arr, fn) => `<ul class="news">${arr.map(fn).join('')}</ul>`;
  const mt = x => `<li class="${x.h === moi || x.a === moi ? 'me' : ''}">${esc(team(x.h).nom)} <b>${x.bh}-${x.ba}</b>${x.tab ? ' (tab ' + x.tab[0] + '-' + x.tab[1] + ')' : ''} ${esc(team(x.a).nom)}</li>`;
  let corps = `<p>${esc(etatCoupe(code))}</p>`;
  if (c) {
    if (c.paires && c.vainqueur == null) corps += `<h4>${K.tours[c.tour]} (à venir)</h4>` + lst(c.paires, ([h, a]) => `<li class="${h === moi || a === moi ? 'me' : ''}">${esc(team(h).nom)} – ${esc(team(a).nom)}</li>`);
    for (let i = c.res.length - 1; i >= 0; i--) corps += `<details class="sub"><summary>${K.tours[i]}</summary>${lst(c.res[i], mt)}</details>`;
  }
  return `<div class="pan"><h4>${K.ico} ${esc(K.nom)}</h4><p class="mut small">${code === 'C' ? '32 clubs du pays, toutes divisions confondues, élimination directe, tirs au but en cas d\'égalité, finale sur terrain neutre.' : '16 clubs (top 4 national + 12 clubs étrangers), élimination directe sur un match.'}</p>${corps}</div>`;
}
function vueCoupes() {
  const p = G.j1;
  return `<div class="duo">${vueCoupe('C')}${vueCoupe('E')}</div><div class="pan"><h4>🌍 Sélection nationale</h4>
    <p>${esc(team(natId()).nom)} · niveau ${teamOvr(team(natId()))}</p>
    <div class="kv"><div><span>Sélections</span><b>${p.inter.sel}</b></div><div><span>Buts internationaux</span><b>${p.inter.buts}</b></div><div><span>Cette saison</span><b>${p.interS.sel}</b></div></div>
    <p class="mut small">Le sélectionneur regarde ta note globale, ta forme et ta note moyenne. Trêves internationales : après les journées ${AGENDA_INTER.join(', ')}.</p></div>`;
}
function classementJoueurs(k, n) {
  const C = candidats().filter(c => k !== 'cs' || c.poste === 'GB').sort((a, b) => b[k] - a[k] || a.mj - b.mj);
  const moi = C.findIndex(c => c.moi);
  const row = (c, i) => `<tr class="${c.moi ? 'me' : ''}"><td>${i + 1}</td><td class="tn">${esc(c.nom)}</td><td>${esc(team(c.club).court)}</td><td><b>${c[k]}</b></td></tr>`;
  let html = C.slice(0, n).map(row).join('');
  if (moi >= n) html += row(C[moi], moi).replace('<tr class="me">', '<tr class="me pin">');
  return `<table class="tb tw"><thead><tr><th>#</th><th>Joueur</th><th>Équipe</th><th>${{ buts: 'Buts', passD: 'Passes D.', cs: 'Clean sh.' }[k]}</th></tr></thead><tbody>${html}</tbody></table>`;
}
function vueButeurs() {
  const p = G.j1, V = G.stars.map(x => ({ nom: x.nom, age: x.age, club: x.club, v: valeurStar(x) })).concat({ moi: true, nom: p.nom, age: p.age, club: p.club, v: valeur() }).sort((a, b) => b.v - a.v), im = V.findIndex(x => x.moi);
  const lv = (x, i) => `<tr class="${x.moi ? 'me' : ''}"><td>${i + 1}</td><td class="tn">${esc(x.nom)}</td><td>${esc(team(x.club).court)}</td><td>${x.age}</td><td><b>${eur(x.v)}</b></td></tr>`;
  const valeurs = `<div class="wt"><h4 class="wh">Valeurs marchandes</h4><table class="tb tw"><thead><tr><th>#</th><th>Joueur</th><th>Équipe</th><th>Âge</th><th>Valeur</th></tr></thead><tbody>${V.slice(0, 10).map(lv).join('')}${im >= 10 ? lv(V[im], im) : ''}</tbody></table></div>`;
  return `<div class="duo"><div class="wt"><h4 class="wh">Meilleurs buteurs</h4>${classementJoueurs('buts', 8)}</div><div class="wt"><h4 class="wh">Meilleures passes décisives</h4>${classementJoueurs('passD', 8)}</div></div>
    <div class="wt"><h4 class="wh">Clean sheets (gardiens)</h4>${classementJoueurs('cs', 6)}</div>${valeurs}<p class="legend">Championnat uniquement. Valeurs estimées par le jeu.</p>`;
}
function vuePalmares() {
  const p = G.j1, rc = G.recomp;
  const tro = p.trophees.map(t => `<li>${COMPETITIONS[t.comp].ico} ${esc(COMPETITIONS[t.comp].nom)} ${t.annee} · ${esc(t.club)}</li>`).join('');
  const aw = p.awards.map(a => `<li>🏅 ${esc(a.t)} ${a.annee}</li>`).join('');
  const saisons = [...new Set([...G.palm.L, ...G.palm.C, ...G.palm.E].map(x => x.annee))].sort((a, b) => b - a);
  const qui = (k, an) => { const x = G.palm[k].find(y => y.annee === an); return x ? esc(x.nom) : '–'; };
  const compte = {}; for (const k of ['L', 'C', 'E']) for (const x of G.palm[k]) { compte[x.nom] = compte[x.nom] || { L: 0, C: 0, E: 0 }; compte[x.nom][k]++; }
  const cTab = Object.entries(compte).sort((a, b) => (b[1].L * 3 + b[1].E * 2 + b[1].C) - (a[1].L * 3 + a[1].E * 2 + a[1].C)).slice(0, 10)
    .map(([n, c]) => `<tr><td class="tn">${esc(n)}</td><td>${c.L}</td><td>${c.C}</td><td>${c.E}</td></tr>`).join('');
  return `<div class="duo"><div class="pan"><h4>🏆 Ton palmarès</h4>${tro ? `<ul class="news">${tro}</ul>` : '<p class="mut">Pas encore de trophée collectif.</p>'}
      <h4>Distinctions individuelles</h4>${aw ? `<ul class="news">${aw}</ul>` : '<p class="mut">Pas encore de distinction. Vise l\'équipe type !</p>'}</div>
    ${rc ? `<div class="pan"><h4>Récompenses ${rc.annee}</h4>
      ${[['Meilleur joueur', rc.meilleur], ['Meilleur jeune', rc.jeune], ['Meilleur gardien', rc.gardien], ['Meilleur buteur', rc.buteur]].filter(x => x[1]).map(([k, c]) => `<div class="row"><span>${k}</span><b class="${c.moi ? 'gold' : ''}">${esc(c.nom)} · ${esc(team(c.club).court)}</b></div>`).join('')}
      <h4>Équipe type</h4><ul class="news">${rc.equipe.map(c => `<li class="${c.moi ? 'me' : ''}">${POSTES[c.poste].court} · ${esc(c.nom)} (${esc(team(c.club).court)}, ${c.note.toFixed(2)})</li>`).join('')}</ul></div>` : '<div class="pan"><h4>Récompenses</h4><p class="mut">Remises en fin de saison.</p></div>'}</div>
    ${saisons.length ? `<div class="wt"><h4 class="wh">Palmarès des compétitions</h4><table class="tb tw"><thead><tr><th>Année</th><th>Champion</th><th>Coupe</th><th>Étoiles</th></tr></thead><tbody>${saisons.map(an => `<tr><td>${an}</td><td>${qui('L', an)}</td><td>${qui('C', an)}</td><td>${qui('E', an)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${cTab ? `<div class="wt"><h4 class="wh">Titres par club</h4><table class="tb tw"><thead><tr><th>Club</th><th>Ch.</th><th>Coupe</th><th>Ét.</th></tr></thead><tbody>${cTab}</tbody></table></div>` : ''}`;
}
function vueStats() {
  if (!['ape', 'sai', 'car'].includes(sous)) sous = 'ape';
  const p = G.j1, st = p.stats, gk = p.poste === 'GB', t = totaux();
  const big = (l, v) => `<div><span>${l}</span><b>${v}</b></div>`;
  let corps;
  if (sous === 'ape') corps = `<div class="bigst">${big('Note', st.mj ? moyNote(st).toFixed(1) : '–')}${big('Matchs', st.mj)}${big('Titularisations', st.tit)}${big('Minutes', st.min)}
      ${gk ? big('Clean sheets', st.cs) + big('Arrêts', st.arrets) + big('Encaissés', st.encaisses) : big('Buts', st.buts) + big('Passes déc.', st.passD) + big('Tirs', st.tirs || 0)}${big('Passes', st.passes ? Math.round(st.passesOK / st.passes * 100) + '%' : '–')}</div>
      <div class="troph"><div><b>${p.awards.filter(a => /buteur/i.test(a.t)).length}</b><span>Soulier d'or</span></div><div><b>${p.trophees.length}</b><span>Trophées</span></div><div><b>${p.inter.sel}</b><span>Sélections</span></div><div><b>${eur(valeur())}</b><span>Valeur</span></div></div>`;
  else if (sous === 'sai') corps = `<div class="bigst">${big('Tacles réussis', st.tacles)}${big('Interceptions', st.interceptions)}${big('Balles perdues', st.ballesPerdues)}${big('Passes réussies', st.passesOK + '/' + st.passes)}</div>
      <div class="wt"><table class="tb tw"><thead><tr><th>Compétition</th><th>MJ</th><th>Buts</th><th>PD</th><th>Note</th></tr></thead><tbody>${['L', 'C', 'E'].map(c => `<tr><td class="tn">${esc(COMPETITIONS[c].court)}</td><td>${p.sc[c].mj}</td><td>${p.sc[c].buts}</td><td>${p.sc[c].passD}</td><td>${p.sc[c].mj ? (p.sc[c].notes / p.sc[c].mj).toFixed(2) : '–'}</td></tr>`).join('')}</tbody></table></div>`;
  else {
    const histo = G.histo.map(h => `<tr><td>${h.annee}</td><td class="tn">${esc(h.club)}</td><td>${h.mj}</td><td>${gk ? h.cs : h.buts}</td><td>${gk ? h.arrets : h.passD}</td><td>${h.note || '–'}</td></tr>`).join('');
    corps = `<div class="bigst">${big('Saisons', t.saisons + 1)}${big('Matchs', t.mj)}${gk ? big('Clean sheets', t.cs) : big('Buts', t.buts) + big('Passes déc.', t.passD)}${big('Meilleure note', t.best ? t.best.toFixed(2) : '–')}</div>
      ${histo ? `<div class="wt"><table class="tb tw"><thead><tr><th>An</th><th>Club</th><th>MJ</th><th>${gk ? 'CS' : 'Buts'}</th><th>${gk ? 'Arr.' : 'PD'}</th><th>Note</th></tr></thead><tbody>${histo}</tbody></table></div>` : '<p class="mut">Ta première saison est en cours.</p>'}
      ${p.transferts.length ? '<div class="pan"><h4>Transferts</h4><ul class="news">' + p.transferts.map(x => `<li>Saison ${x.s} : ${esc(x.club)} (${x.prix ? eur(x.prix) : 'libre'})</li>`).join('') + '</ul></div>' : ''}`;
  }
  return `<div class="wm">Statistiques</div><div class="split"><div class="sside">${scene3d('sm')}<div class="sname"><b>${esc(p.nom)}</b><span>${natPill(p)} ${posteAff(p).court} · ${p.age} ans</span></div></div>
    <div class="smain">${onglets([['ape', 'Aperçu'], ['sai', 'Saison'], ['car', 'Carrière']])}<div class="bluep">${corps}</div></div></div>`;
}
function radar(p) {
  const keys = cles6(p), a = attrsEff(p), pt = (i, r) => { const an = -Math.PI / 2 + i * Math.PI / 3; return [50 + Math.cos(an) * r, 50 + Math.sin(an) * r]; };
  const poly = r => keys.map((_, i) => pt(i, r).join(',')).join(' ');
  const val = keys.map((k, i) => pt(i, 8 + a[k] / 99 * 34).join(',')).join(' ');
  return `<svg class="radar" viewBox="-14 -8 128 116" aria-label="Profil du joueur"><polygon class="g" points="${poly(42)}"/><polygon class="g" points="${poly(28)}"/><polygon class="g" points="${poly(14)}"/>
    <polygon class="v" points="${val}"/>${keys.map((k, i) => { const [x, y] = pt(i, 52); return `<text x="${x}" y="${y + 3}">${k}</text>`; }).join('')}</svg>`;
}
function vueProgres() {
  const p = G.j1, a = attrsEff(p), base = p.at, b = style().bonus, cap = ovr() >= p.pot;
  const keys = cles6(p), autres = (p.poste === 'GB' ? ['PAS', 'DEF', 'DRI', 'TIR'] : ['PLO', 'REF', 'POS', 'REL']);
  if (!keys.includes(selAttr)) selAttr = null;
  const carteA = k => `<button class="acard ${selAttr === k ? 'on' : ''} ${POIDS[p.poste][k] ? 'key' : ''}" data-a="sel" data-k="${k}"><span class="ac1">${aIco(k)}<small>${k}</small></span><span class="ac2"><small>MAX ${p.pot}</small><b>${a[k]}</b>${b[k] ? `<i>+${b[k]}</i>` : ''}</span></button>`;
  const peut = p.pts && !cap && selAttr && base[selAttr] < 99;
  const stl = STYLES[p.poste].map(s => `<button class="sty ${s.id === p.style ? 'on' : ''}" data-a="style" data-s="${s.id}"><b>${esc(s.nom)}</b><span>${esc(s.desc)}</span><em>Idéal : ${s.tags.join(', ')}</em></button>`).join('');
  return `<div class="wm">Progrès</div><div class="split up"><div class="sside">${radar(p)}${scene3d('sm')}</div>
    <div class="smain"><div class="ovrb">${hexa(ovr(), 'big')}<div><b>Potentiel ${p.pot}</b><span>XP ${p.xp}/100 · ${pluriel(p.pts, 'point')} à placer</span><i class="pg"><b style="width:${p.xp}%"></b></i></div></div>
      ${cap && p.pts ? '<p class="mut">Tu as atteint ton potentiel actuel : continue à jouer pour le faire monter.</p>' : ''}
      <div class="acards">${keys.map(carteA).join('')}</div>
      <div class="upbar"><button class="ghost sq" data-a="auto" ${p.pts && !cap ? '' : 'disabled'}>${ICO.up} Auto</button><span class="cost"><b>${p.pts}</b> pt${p.pts > 1 ? 's' : ''}</span><button class="cta sm" data-a="upSel" ${peut ? '' : 'disabled'}>${selAttr ? 'Améliorer ' + selAttr : 'Choisis une carte'}</button></div>
      <details class="pan"><summary>Autres attributs</summary><div class="kv">${autres.map(k => `<div><span>${ATTR_NOMS[k]}</span><b>${a[k]}</b></div>`).join('')}</div></details>
    </div></div>
    ${panEntrainement()}
    <details class="pan"><summary>Style de jeu : ${esc(style().nom)}</summary><p class="mut">Changer de style est possible entre les matchs. Un style adapté à la tactique du club aide ton intégration et attire les bons recruteurs.</p><div class="stys">${stl}</div></details>`;
}
function vueContrats() {
  const p = G.j1, c = club();
  const etat = G.mercato === 'ete' ? '☀️ Mercato d\'été ouvert' : G.mercato === 'hiver' ? '❄️ Mercato d\'hiver ouvert' : '🔒 Mercato fermé';
  const pr = G.prolong;
  let prol = '';
  if (p.libre) prol = '<p class="warn">Agent libre : aucune indemnité à payer pour les clubs.</p>';
  else if (pr && pr.etat === 'offre') prol = `<button class="cta sm" data-a="negP">Négocier la prolongation</button>`;
  else if (pr && pr.etat === 'signe') prol = '<p class="okt small">Prolongation signée cette saison.</p>';
  else if (pr && pr.etat === 'refus') prol = '<p class="mut small">Le club ne prolongera pas pour l\'instant.</p>';
  else if (p.contrat <= 2) prol = '<button class="ghost" data-a="prol">Demander une prolongation</button>';
  const off = G.offres.map((o, i) => { const t = team(o.club); return `<div class="ocard"><div class="oh">${ecusson(t)}<div><b>${esc(t.nom)}</b><span>${esc(t.tac)} · ${teamOvr(t)}${fit(t) ? ' · style idéal ✓' : ''}</span></div></div>
    <div class="okv"><span>Indemnité <b>${o.prix ? eur(o.prix) : 'Libre'}</b></span><span>Salaire <b>${o.salaire} k€</b></span><span>Rôle <b>${o.role}</b></span><span>Contrat <b>${o.duree} ans</b></span></div>
    <div class="ob"><button class="cta sm" data-a="acc" data-i="${i}">Négocier</button><button class="ghost" data-a="ref" data-i="${i}">Refuser</button></div></div>`; });
  while (off.length < 4) off.push(`<div class="ocard vide">${ICO.shield}</div>`);
  const cibles = G.teams.filter(t => t.id !== p.club && fit(t)).map(t => t.nom).slice(0, 5).join(', ');
  return `<div class="wm">Contrats</div><div class="split con"><div class="sside"><h4 class="ch">${p.libre ? 'Statut' : 'Ton contrat'}</h4>
      <div class="ccard"><div class="cct"><span>${esc(COMPETITIONS.L.court || 'Ligue')}</span>${pr && pr.etat === 'signe' ? '<i>✓</i>' : ''}</div>${p.libre ? `<div class="cce">${ICO.agent}</div><b>Agent libre</b>` : `${ecusson(c)}<b>${esc(c.nom)}</b><span>${p.demande ? 'Transfert demandé' : 'Sous contrat · ' + p.contrat + ' an(s)'}</span>`}
        <div class="ccs">${p.salaire}<small>k€/sem.</small></div>
        <div class="ccr"><span>Rôle <b>${esc(p.role)}</b></span><span>Clause <b>${p.clause ? eur(p.clause) : 'aucune'}</b></span><span>Valeur <b>${eur(valeur())}</b></span></div></div>
      ${prol}${p.libre ? '' : `<button class="ghost" data-a="dem">${p.demande ? 'Retirer ma demande' : 'Demander un transfert'}</button>`}</div>
    <div class="smain"><h4 class="ch">${etat} · offres (${G.offres.length})</h4><div class="ogrid">${off.join('')}</div>
      <p class="legend">Les clubs recrutent des joueurs dont le style colle à leur tactique et regardent tes stats de la saison. Été : pré-saison. Hiver : journées 18 à 20. Clubs adaptés à ton style : ${esc(cibles || 'aucun pour l\'instant')}.</p></div></div>`;
}
function vueDefis() {
  const p = G.j1, objF = (G.obj || []).filter(o => o.fait).length, objN = (G.obj || []).length;
  return `<div class="wm">Défis</div><div class="split def"><div class="sside"><h4 class="ch">Saison ${G.saison}</h4>
      <div class="ccard"><div class="cct"><span>Objectifs du coach</span>${objN && objF === objN ? '<i>✓</i>' : ''}</div>${hexa(objF + '/' + objN)}<b>${esc(p.libre ? 'Agent libre' : club().nom)}</b><span>Confiance du coach</span><i class="pg"><b style="width:${p.coach}%"></b></i></div></div>
    <div class="smain"><h4 class="ch">Défis de la saison</h4>${panObjectifs()}<p class="legend">Objectif raté en fin de saison : confiance du coach −4.</p>
      <div class="pan"><h4>Actualités</h4><ul class="news">${G.news.slice(0, 10).map(n => `<li class="${n.type}">${esc(n.t)}</li>`).join('') || '<li>Rien pour le moment.</li>'}</ul></div>
      ${G.derniersRes && G.derniersRes.length ? `<details class="pan"><summary>Autres résultats</summary><ul class="news">${G.derniersRes.map(([h, a, x, y]) => `<li>${esc(team(h).nom)} ${x}-${y} ${esc(team(a).nom)}</li>`).join('')}</ul></details>` : ''}</div></div>`;
}
function lier() {
  document.querySelectorAll('#vue [data-a], #barre [data-a]').forEach(el => el.onclick = () => {
    const a = el.dataset.a, p = G.j1;
    if (a === 'match') allerMatch();
    if (a === 'semaine') {
      G.semaine++; p.gains = (p.gains || 0) + p.salaire;
      if (p.bless && --p.bless.sem <= 0) { p.bless = null; news('✅ Tu es de retour de blessure.', 'good'); }
      p.cond = cl(p.cond + 10, 0, 100);
      semaineMercato(); G.pre--;
      if (G.pre <= 0) { finPreSaison(); sauver(); rendre(); montrerObjectifs(); return; }
      evenementAleatoire(); sauver(); rendre(); montrerEvt();
    }
    if (a === 'bilan') bilanSaison();
    if (a === 'evt') montrerEvt();
    if (a === 'etat') modalEtat();
    if (a === 'go') { onglet = el.dataset.o; if (el.dataset.s && el.dataset.s !== 'train') sous = el.dataset.s; rendre(); scrollTo(0, 0); if (el.dataset.s === 'train' && $('train')) $('train').scrollIntoView({ block: 'center' }); }
    if (a === 'sel') { selAttr = el.dataset.k; rendre(); }
    if (a === 'upSel') { const k = selAttr; if (k && p.pts && p.at[k] < 99) { p.at[k] = Math.min(99, p.at[k] + 1); p.pts--; sauver(); rendre(); } }
    if (a === 'auto') { autoPoints(); sauver(); rendre(); }
    if (a === 'style') { p.style = el.dataset.s; p.bien = cl(p.bien + (fit(club()) ? 3 : -3), 0, 100); sauver(); rendre(); }
    if (a === 'acc') accepterOffre(+el.dataset.i);
    if (a === 'ref') { G.offres.splice(+el.dataset.i, 1); sauver(); rendre(); }
    if (a === 'dem') { p.demande = !p.demande; if (p.demande) { p.coach = cl(p.coach - 12, 0, 100); news('📢 Tu as demandé à être transféré.', 'bad'); } sauver(); rendre(); }
    if (a === 'prol') demanderProlong();
    if (a === 'negP') negocierProlong();
    if (a === 'train') entrainer(el.dataset.k);
    if (a === 'seg') { sous = el.dataset.s; rendre(); }
    if (a === 'mDiv') { vDiv = +el.dataset.d; rendre(); }
    if (a === 'rd') { const R0 = G.resJ.j, f = Object.keys(R0).map(Number).sort((x, y) => x - y), i = f.indexOf(jRound) + +el.dataset.d; if (f[i] != null) jRound = f[i]; rendre(); }
    if (a === 'tutoOk') { G.tuto.vu[TKEY[onglet]] = 1; sauver(); rendre(); }
    if (a === 'tutoOff') { G.tuto.off = true; sauver(); rendre(); }
  });
}
function montrerObjectifs() {
  if (!G.obj) return;
  modal(`<h3>Objectifs de la saison ${G.saison}</h3><p class="mut">Le coach ${esc(deNom(club().nom))} attend de toi :</p>${G.obj.map(o => `<div class="row"><span>🎯</span><b>${esc(o.lab)}</b></div>`).join('')}
    <p class="mut small">Chaque objectif atteint : moral +8 et confiance du coach +8. Raté en fin de saison : confiance −4.</p>`, [['C\'est noté', () => montrerEvt()]]);
}
function duree3d() { try { return +localStorage.getItem('onze-duree3d') || 8; } catch (_) { return 8; } }
function tenueAdv(us, op) { // l'adversaire change de maillot si les couleurs réelles se ressemblent trop
  const rvb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), ecart = (a, b) => { const x = rvb(a), y = rvb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  return ecart(op.c1, us.c1) < 130 ? [[op.c2, '#f8fafc', '#111827'].find(c => ecart(c, us.c1) >= 130), op.c1] : [op.c1, op.c2];
}
function jouer3D(sel, fx) {
  const p = G.j1, d = diff(), moi = fx.moi, dom = fx.h === moi, us = team(moi), op = team(dom ? fx.a : fx.h);
  const [lh, la] = lambdas(fx.h, fx.a, moi, fx.neutre), lp = dom ? lh : la, lc = dom ? la : lh;
  const debut = sel === 'titulaire' ? 0 : 58 + (R() * 15 | 0);
  const si = debut ? [poisson(lp * debut / 90), poisson(lc * debut / 90)] : [0, 0];
  const mult = cl(.85 + p.cond / 100 * .17, .8, 1.03) * (.96 + p.moral / 100 * .04 + p.forme / 100 * .04);
  const at = attrsEff(); for (const k in at) at[k] = Math.round(at[k] * (.94 + p.moral / 100 * .03 + p.forme / 100 * .03));
  const [a1, a2] = tenueAdv(us, op);
  const eq = (t, c1, c2) => ({ nom: t.nom, court: t.court, c1, c2, ovr: teamOvr(t), tac: t.tac || 'Possession', compo: postes => composition(effectif(t), postes), titre: n => sansNom(t, n) });
  const ok = typeof Match3D !== 'undefined' && Match3D.dispo() && Match3D.jouer({
    nous: eq(us, us.c1, us.c2), adv: eq(op, a1, a2), dom, poste: p.poste, var: p.var, at, fx: style().fx, mult, diff: d,
    moi: { nom: p.nom, num: p.num, peau: p.peau, look: lookJoueur(p) }, jour: fx.comp === 'L' ? R() < .55 : R() < .2, debut, scoreInit: si, duree: duree3d(), lam: [lp, lc], tireur: !!(p.tireur && p.tireur.pen), label: fx.label
  }, r => {
    const e = r.ev; if (p.poste === 'GB') e.encaisses = r.contre;
    cloturer({ joue: true, note: r.note, min: cl(r.min, 1, 90), nous: r.pour, eux: r.contre, ev: e, tit: sel === 'titulaire', fx });
  });
  if (!ok) { modal('<h3>3D indisponible</h3><p>Ton appareil ne peut pas afficher la 3D. Le match se joue en temps forts.</p>', [['OK', () => demarrerMatch(sel, fx)]]); }
}
function allerMatch() {
  if (G.evt) { montrerEvt(); return; }
  const fx = fixture(); if (!fx) { avancer(); sauver(); rendre(); return; }
  const p = G.j1;
  G.semaine++; p.gains = (p.gains || 0) + p.salaire;
  const sel = selection(fx);
  if (sel === 'blesse' || sel === 'non') { simulerMonMatch(fx, sel); return; }
  if (window.__onzeTest) { demarrerMatch(sel, fx); simulerTout(); return; } // tests automatiques uniquement
  const H = team(fx.h), A = team(fx.a);
  const premier = !G.tuto || !G.tuto.match;
  if (G.tuto) G.tuto.match = 1;
  modal(`<p class="hl c">${COMPETITIONS[fx.comp].ico} ${esc(fx.label)}</p><h3 class="c">${sel === 'titulaire' ? 'Tu es titulaire !' : 'Tu commences sur le banc'}</h3>
    <p class="c mut">${esc(H.nom)} – ${esc(A.nom)}${fx.neutre ? ' (terrain neutre)' : ''}</p>
    <p class="c">Match en 3D : tu contrôles ton joueur du coup d'envoi au coup de sifflet final (${duree3d()} min de jeu réel${sel === 'titulaire' ? '' : ', entrée en cours de match'}).</p>
    ${premier ? '<p class="tuto small">💡 La caméra suit ton joueur (bouton caméra en haut pour changer). Attends-toi à des imprévus : pluie, vent, blessures, envahisseur…</p>' : ''}`,
    [['Jouer le match en 3D', () => jouer3D(sel, fx)]]);
}

// ---------- création ----------
function ecranCreation(step) {
  creation.step = step;
  const c = creation, z = $('crea');
  $('creaStep').innerHTML = [0, 1, 2, 3, 4].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('');
  if (step === 0) {
    z.innerHTML = `<h2>Ton joueur</h2>
      <label>Nom<input id="cNom" maxlength="22" value="${esc(c.nom || '')}" placeholder="Ex. Adan Moreau" autocomplete="off"></label>
      <label>Nationalité<select id="cNat">${NATIONS.map(n => `<option ${n === c.nat ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      <label>Numéro<input id="cNum" type="number" min="1" max="99" value="${c.num || 10}"></label>
      <div class="lab">Teint</div><div class="skins">${['#f1c7a5', '#e8b896', '#d9a47a', '#a8714a', '#7a4a2a', '#5a3620'].map(s => `<button data-s="${s}" style="background:${s}" class="${s === (c.peau || '#d9a47a') ? 'on' : ''}" aria-label="Teint"></button>`).join('')}</div>
      <button class="big" id="cNext">Choisir le poste</button>`;
    z.querySelectorAll('.skins button').forEach(b => b.onclick = () => { c.peau = b.dataset.s; z.querySelectorAll('.skins button').forEach(x => x.classList.toggle('on', x === b)); });
    $('cNext').onclick = () => { c.nom = $('cNom').value.trim() || 'Joueur'; c.nat = $('cNat').value; c.num = cl(+$('cNum').value || 10, 1, 99); c.peau = c.peau || '#d9a47a'; ecranCreation(1); };
  }
  if (step === 1) {
    z.innerHTML = `<h2>Ton poste</h2><p class="mut">Touche un poste sur le terrain. Tu peux incarner n'importe quel poste, gardien compris.</p>
      <div class="mini">${Object.entries(POSTES).filter(([k, v]) => !v.cache).map(([k, v]) => `<button data-p="${k}" style="left:${v.x}%;top:${v.y}%" class="${c.poste === k ? 'on' : ''}">${v.court}</button>`).join('')}</div>
      <p class="c" id="cPosNom">${c.poste ? POSTES[c.poste].nom : 'Aucun poste choisi'}</p>
      <button class="big" id="cNext" ${c.poste ? '' : 'disabled'}>Choisir le style de jeu</button><button class="link" id="cBack">Retour</button>`;
    z.querySelectorAll('.mini button').forEach(b => b.onclick = () => { c.poste = b.dataset.p; c.style = null; ecranCreation(1); });
    $('cNext').onclick = () => ecranCreation(2); $('cBack').onclick = () => ecranCreation(0);
  }
  if (step === 2) {
    z.innerHTML = `<h2>Style de jeu · ${POSTES[c.poste].nom}</h2><p class="mut">Ton style donne des bonus d'attributs et des facilités en match.</p>
      ${STYLES[posteBase(c.poste)].map(s => `<button class="sty ${c.style === s.id ? 'on' : ''}" data-s="${s.id}"><b>${esc(s.nom)}</b><span>${esc(s.desc)}</span>
        <em>${Object.entries(s.bonus).filter(x => x[1]).map(([k, v]) => ATTR_NOMS[k] + ' +' + v).join(' · ')} — idéal : ${s.tags.join(', ')}</em></button>`).join('')}
      <button class="big" id="cNext" ${c.style ? '' : 'disabled'}>Choisir la difficulté</button><button class="link" id="cBack">Retour</button>`;
    z.querySelectorAll('.sty').forEach(b => b.onclick = () => { c.style = b.dataset.s; ecranCreation(2); });
    $('cNext').onclick = () => ecranCreation(3); $('cBack').onclick = () => ecranCreation(1);
  }
  if (step === 3) {
    z.innerHTML = `<h2>Difficulté</h2>
      ${DIFFS.map(d => `<button class="sty ${c.diff === d.id ? 'on' : ''}" data-d="${d.id}"><b>${esc(d.nom)}</b><span>${esc(d.desc)}</span></button>`).join('')}
      <button class="big" id="cNext" ${c.diff ? '' : 'disabled'}>Voir les offres de clubs</button><button class="link" id="cBack">Retour</button>`;
    z.querySelectorAll('.sty').forEach(b => b.onclick = () => { c.diff = b.dataset.d; ecranCreation(3); });
    $('cNext').onclick = () => ecranCreation(4); $('cBack').onclick = () => ecranCreation(2);
  }
  if (step === 4) {
    if (!c.monde) { c.monde = genererMonde(nouvellesEquipes()); const pn = PAYS.find(x => x.nat === c.nat); c.pays = pn ? pn.code : 'FR'; c.clubs = null; }
    if (!c.clubs) { const L = c.monde.ligues[c.pays], tri = ids => ids.slice().sort((a, b) => teamOvr(c.monde.clubs[a]) - teamOvr(c.monde.clubs[b]));
      c.clubs = [pick(tri(L[0]).slice(0, 8)), pick(tri(L[1]).slice(L[1].length / 3 | 0)), pick(tri(L[2]).slice(L[2].length >> 1))]; c.club = null; }
    c.teams = c.monde.clubs;
    z.innerHTML = `<h2>Ton premier contrat</h2><label>Pays où tu commences<select id="cPays">${PAYS.map(x => `<option value="${x.code}" ${x.code === c.pays ? 'selected' : ''}>${esc(x.nom)}</option>`).join('')}</select></label>
      <p class="mut">Trois clubs de ce pays veulent te lancer chez les pros (une 1re division, une 2e et une 3e). Les clubs dont la tactique colle à ton style t'intégreront plus vite.</p>
      ${c.clubs.map(id => { const t = c.teams[id], ok = STYLES[posteBase(c.poste)].find(s => s.id === c.style).tags.includes(t.tac); return `<button class="sty clubc ${c.club === id ? 'on' : ''}" data-c="${id}"><i style="background:${t.c1};color:${t.c2}">${t.court}</i><b>${esc(t.nom)}</b><span>${esc(ligueNom(t.pays, t.div))} · ${esc(t.tac)} · niveau ${teamOvr(t)} ${ok ? '· idéal pour ton style ✓' : ''}</span></button>`; }).join('')}
      <button class="big" id="cNext" ${c.club != null ? '' : 'disabled'}>Signer et commencer</button><button class="link" id="cBack">Retour</button>`;
    z.querySelectorAll('.clubc').forEach(b => b.onclick = () => { c.club = +b.dataset.c; ecranCreation(4); });
    $('cPays').onchange = e => { c.pays = e.target.value; c.clubs = null; ecranCreation(4); };
    $('cNext').onclick = nouvelleCarriere; $('cBack').onclick = () => ecranCreation(3);
  }
  ecran('scrCreate');
}
function historiquePalmares() {
  // quelques saisons passées simulées pour donner de la profondeur au palmarès
  const tirerPondere = ids => { const w = ids.map(id => Math.pow(Math.max(1, teamOvr(team(id)) - 55), 3)), s = w.reduce((a, b) => a + b, 0); let r = R() * s; for (let i = 0; i < ids.length; i++) { r -= w[i]; if (r <= 0) return ids[i]; } return ids[0]; };
  const lig = G.teams.map(t => t.id), etr = G.euro ? G.euro.vivants.filter(id => G.clubs[id] && G.clubs[id].pays !== G.pays) : [];
  for (let an = G.annee - 5; an < G.annee; an++) {
    const s = an - G.annee + 1, l = tirerPondere(lig), c = tirerPondere(lig), e = tirerPondere(etr.concat(lig.slice(0, 4)));
    G.palm.L.push({ s, annee: an, id: l, nom: team(l).nom }); G.palm.C.push({ s, annee: an, id: c, nom: team(c).nom }); G.palm.E.push({ s, annee: an, id: e, nom: team(e).nom });
  }
}
function nouvelleCarriere() {
  const c = creation, at = {};
  const w = POIDS[posteBase(c.poste)];
  for (const k of Object.keys(ATTR_NOMS)) {
    const prim = w[k] ? 53 + w[k] * 25 : (c.poste === 'GB' ? 30 : (['PLO', 'REF', 'POS', 'REL'].includes(k) ? 22 : 46));
    at[k] = Math.round(cl(prim + (R() - .5) * 8, 15, 80));
  }
  G = { v: VERSION, diff: c.diff, saison: 1, annee: 2027, j: 0, k: 0, semaine: 0, clubs: c.monde.clubs, ligues: c.monde.ligues, pays: c.monde.clubs[c.club].pays, div: c.monde.clubs[c.club].div, news: [], offres: [], mercato: 'ete', pre: 2, histo: [], evt: null,
    j1: { nom: c.nom, nat: c.nat, num: c.num, peau: c.peau, age: 17, poste: posteBase(c.poste), var: POSTES[c.poste].base ? c.poste : undefined, style: c.style, at, pot: 82 + (R() * 12 | 0),
      moral: 70, forme: 55, cond: 95, bien: 55, coach: 52, bless: null, club: c.club, salaire: 4, contrat: 3, xp: 0, pts: 0, demande: false, stats: statsVides(), transferts: [],
      sc: scVide(), inter: { sel: 0, buts: 0, passD: 0 }, interS: { sel: 0, buts: 0 }, tireur: { pen: false, cf: false }, role: 'Rotation', clause: null, clauseBasse: false,
      trophees: [], awards: [], train: {}, cpa: 30, gains: 0, libre: false },
    ext: creerExt(), palm: { L: [], C: [], E: [] }, log: logVide(), tuto: { vu: {}, off: false }, obj: null, prolong: null, mouv: [], reel: 1 };
  nouvelleSaisonMonde(); activerLigue(); G.agenda = construireAgenda(); G.stars = genererStars();
  G.coupe = nouvelleCoupe('C', coupeIds());
  G.euro = nouvelleCoupe('E', euroIds(G.ligues[G.pays][0].slice().sort((a, b) => teamOvr(G.clubs[b]) - teamOvr(G.clubs[a])).slice(0, 4)));
  historiquePalmares();
  news('✍️ Tu signes ton premier contrat pro à ' + club().nom + ' !', 'good');
  news('☀️ Mercato d\'été ouvert : 2 semaines de pré-saison.', 'info');
  sauver(); creation = {}; onglet = 'acc'; sous = 'lig'; ecran('scrHub'); rendre(); scrollTo(0, 0);
}

// ---------- compatibilité : migration d'une ancienne sauvegarde ----------
// sauvegarde d'avant les vrais noms : chaque club inventé devient un vrai club du même pays, de la même division et de rang comparable
function vraisNoms(s) {
  if (s.reel) return; s.reel = 1; s.mouv = [];
  const noms = new Map(), niv = id => teamOvr(s.clubs[id]);
  for (const P of PAYS) {
    const L = s.ligues[P.code], dispo = REELS[P.code].map(x => x.slice()), pris = new Set();
    L.forEach((ids, d) => ids.slice().sort((a, b) => niv(b) - niv(a)).forEach(id => {
      const c = s.clubs[id], r = dispo[d].shift() || (dispo[d + 1] || []).shift() || (dispo.find(x => x.length) || []).shift();
      const base = r || [].concat(...REELS[P.code]).find(x => !pris.has(x[0] + ' B')), nom = r ? r[0] : base[0] + ' B'; // petits pays : équipes réserves
      pris.add(nom); noms.set(c.nom, nom); c.nom = nom; c.court = base[1]; c.c1 = base[2]; c.c2 = base[3];
    }));
  }
  const nv = creerExt(); for (const id in s.ext) if (id < ID_NAT && nv[id]) { noms.set(s.ext[id].nom, nv[id].nom); for (const k of ['nom', 'court', 'c1', 'c2', 'pays', 'div']) s.ext[id][k] = nv[id][k]; }
  const G0 = s.stars; s.stars = [];
  for (const x of G0) { const t = team(x.club); if (!t) continue; const n = nouvelleStar(x.club, x.poste); noms.set(x.nom, n.nom); s.stars.push(Object.assign(x, { nom: n.nom, age: n.age, q: n.q })); }
  // anciens noms dans les actualités, le palmarès et l'historique (en une passe, les plus longs d'abord)
  const cles = [...noms.keys()].sort((a, b) => b.length - a.length).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), re = new RegExp('(?<![\\p{L}])(?:' + cles.join('|') + ')(?![\\p{L}])', 'gu');
  const refaire = o => { for (const k in o) { if (typeof o[k] === 'string') o[k] = o[k].replace(re, m => noms.get(m)); else if (o[k] && typeof o[k] === 'object') refaire(o[k]); } };
  for (const o of [s.news, s.palm, s.histo, s.champM, s.j1.trophees, s.j1.awards, s.j1.transferts]) if (o) refaire(o);
  s.j1.salaire = Math.max(2, Math.min(s.j1.salaire, Math.round(salaireDe(valeur(s.j1)) * 1.4)));
  news('🌍 Nouveau : les vrais clubs et les vrais joueurs sont arrivés ! Ton club devient ' + club().nom + '.', 'good');
}
function migrer(s) {
  if (!s || !s.j1 || !Array.isArray(s.teams) || !s.cal || !s.cl || !POSTES[s.j1.poste]) throw new Error('sauvegarde invalide');
  if (s.v >= VERSION && s.agenda && s.ext && s.stars) { if (!s.clubs) { migrerMonde(s); news('🌍 Nouveau : 23 pays et 3 divisions par pays. Ta ligue devient l\'Élite France.', 'info'); } else { G = s; const cal = s.cal; activerLigue(); if (cal) G.cal = cal; } vraisNoms(s); return s; }
  G = s; const p = s.j1;
  p.stats = Object.assign(statsVides(), p.stats || {});
  p.sc = p.sc || scVide(); p.inter = p.inter || { sel: 0, buts: 0, passD: 0 }; p.interS = p.interS || { sel: 0, buts: 0 };
  p.tireur = p.tireur || { pen: false, cf: false }; p.role = p.role || 'Titulaire'; if (p.clause === undefined) p.clause = null;
  p.trophees = p.trophees || []; p.awards = p.awards || []; p.train = p.train || {}; p.cpa = p.cpa || 30; p.gains = p.gains || 0; p.libre = !!p.libre;
  p.transferts = p.transferts || []; p.contrat = Math.max(1, p.contrat || 1);
  if (!STYLES[p.poste].some(x => x.id === p.style)) p.style = STYLES[p.poste][0].id;
  s.news = s.news || []; s.offres = s.offres || []; s.histo = s.histo || []; s.semaine = s.semaine || 0; s.j = s.j || 0;
  s.ext = creerExt(); s.palm = s.palm || { L: [], C: [], E: [] }; s.log = s.log || logVide(); s.tuto = s.tuto || { vu: {}, off: true, match: 1 };
  s.stars = genererStars(); s.obj = s.obj || null; s.prolong = s.prolong || null;
  s.agenda = construireAgenda();
  s.coupe = nouvelleCoupe('C', s.teams.map(t => t.id).concat(Object.keys(s.ext).map(Number).filter(i => s.ext[i].ama)));
  s.euro = nouvelleCoupe('E', classementTrie().slice(0, 4).map(x => x.id).concat(Object.keys(s.ext).map(Number).filter(i => s.ext[i].etr)));
  let k = s.agenda.findIndex(e => e.t === 'L' && e.j >= s.j); if (k < 0) k = s.agenda.length;
  for (let i = 0; i < k; i++) { const e = s.agenda[i]; if (e.t === 'C') jouerTourCoupe('C'); if (e.t === 'E') jouerTourCoupe('E'); if (e.t === 'I') e.conv = false; }
  s.k = k; if (s.pre == null) s.pre = 0;
  if (!s.obj && s.pre <= 0) s.obj = objectifsSaison();
  s.v = VERSION; migrerMonde(s); s.reel = 1; s.stars = genererStars();
  news('🔄 Sauvegarde mise à jour : coupes, sélection, contrats, objectifs et palmarès sont arrivés !', 'info');
  return s;
}
function ouvrirSauvegarde() {
  const s = charger(); if (!s) return;
  try { G = migrer(s); sauver(); }
  catch (e) {
    G = null;
    modal('<h3>Sauvegarde incompatible</h3><p>Cette sauvegarde vient d\'une ancienne version et ne peut pas être reprise. Tu peux la réinitialiser pour commencer une nouvelle carrière.</p>',
      [['Réinitialiser et recommencer', () => { try { localStorage.removeItem(SAVE); } catch (_) {} creation = {}; ecranCreation(0); }]]);
    return;
  }
  onglet = 'acc'; sous = 'lig';
  if (G.fini) { finCarriere(); return; }
  ecran('scrHub'); rendre(); montrerEvt();
}

// ---------- démarrage ----------
function accueil() { // pas d'écran titre : on reprend la carrière, sinon on crée son joueur
  const s = charger();
  if (s) ouvrirSauvegarde(); else { creation = {}; ecranCreation(0); }
}
function nouvelleCarriereConfirm() { modal('<h3>Nouvelle carrière ?</h3><p>Ta carrière actuelle sera remplacée.</p>', [['Oui, recommencer', () => { creation = {}; ecranCreation(0); }], ['Annuler', null]]); }
function menu() {
  const p = G && G.j1, son = sonActif();
  const b = [['Reprendre', null], ['Son : ' + (son ? 'activé' : 'coupé'), () => { try { localStorage.setItem(SON, son ? '0' : '1'); } catch (_) {} appliquerSon(); menu(); }, 'ghost']];
  const DUR = [6, 8, 12, 18], du = duree3d();
  b.push(['Durée d\'un match 3D : ' + du + ' min', () => { const n = DUR[(DUR.indexOf(du) + 1) % DUR.length]; try { localStorage.setItem('onze-duree3d', n); } catch (_) {} menu(); }, 'ghost']);
  if (G && !G.fini) b.push(['Revoir le tutoriel', () => { G.tuto = { vu: {}, off: false, match: 0, force: 1 }; sauver(); rendre(); }, 'ghost']);
  if (p && !G.fini && p.age >= 33) b.push(['Prendre ma retraite', () => modal('<h3>Prendre ta retraite ?</h3><p>Ta carrière s\'arrête maintenant et tu verras ton bilan.</p>', [['Oui, raccrocher les crampons', () => finCarriere('Tu raccroches les crampons à ' + p.age + ' ans.')], ['Annuler', null]]), 'ghost']);
  b.push(['Nouvelle carrière', nouvelleCarriereConfirm, 'ghost'], ['Supprimer la carrière', () => modal('<h3>Supprimer la carrière ?</h3><p>Action définitive.</p>', [['Supprimer', () => { try { localStorage.removeItem(SAVE); } catch (_) {} G = null; creation = {}; ecranCreation(0); }, 'ghost danger'], ['Annuler', null]]), 'ghost danger']);
  modal('<h3>Menu</h3><p class="mut">Ta partie est sauvegardée automatiquement sur cet appareil.</p>', b);
}
$('menuBtn').onclick = menu;
$('quitMatch').onclick = () => {
  if (!M) return;
  if (Moteur.pause) Moteur.pause(true); // l'action en cours attend la réponse
  modal('<h3>Quitter le match ?</h3><p>Le reste du match sera simulé.</p>', [['Simuler la fin', () => { Moteur.abandon(); if (M) simulerTout(); }], ['Continuer à jouer', () => { if (Moteur.pause) Moteur.pause(false); }]]);
};
appliquerSon();
accueil();
}
