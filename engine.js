// ===== Onze Carrière : moteur des actions de match (canvas 2.5D, tactile, sons WebAudio synthétisés) =====
// Convention : l'équipe 0 (la tienne) attaque toujours vers le haut (y = 0), l'équipe 1 vers le bas (y = L).
// Types d'action : attaque, defense, gardien, relance, penalty, penalty_gb, coupfranc, corner.
// API : Moteur.demarrer(cfg, cb), Moteur.abandon(), Moteur.resize(), Moteur.setSon(bool), Moteur.son (lecture).
const Moteur = (() => {
  'use strict';
  const W = 68, L = 105, GX0 = 34 - 3.66, GX1 = 34 + 3.66, GH = 2.44, K = 0.9, HZ = 0.95;
  const LIM = { attaque: 20, defense: 20, gardien: 14, relance: 20, penalty: 16, penalty_gb: 12, coupfranc: 18, corner: 13 };
  const ATT = { attaque: 1, penalty: 1, coupfranc: 1, corner: 1 };
  const DEFT = { defense: 1, gardien: 1, penalty_gb: 1 };
  let cv, ctx, S = null, raf = 0, last = 0, cw = 0, ch = 0, dpr = 1, sc = 10, bound = false, sid = 0;
  let paused = false, overlay = null, grassPat = null, crowdPat = null, crowdKey = '', lastBar = -1;
  const inp = { jx: 0, jy: 0, jid: null, ox: 0, oy: 0, b1: 0, b2: 0, b3: 0, e1: 0, e2: 0, r2: 0, t2: 0, hold2: 0, keys: {} };
  const dbg = { fast: 1, bot: null, get S() { return S; }, inp };
  const R = Math.random, cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const gauss = () => (R() + R() + R() - 1.5) / 1.5;
  const SKINS = ['#f1c7a5', '#d9a47a', '#a8714a', '#7a4a2a', '#5a3620', '#e8b896'];
  const $ = id => document.getElementById(id);
  const vib = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (_) {} };

  // ---------- sons synthétisés (aucun fichier audio) ----------
  const Son = (() => {
    let on = true, ac = null, master = null, nbuf = null, crowd = null, crowdG = null, touched = false;
    try { on = localStorage.getItem('onze-son') !== '0'; } catch (_) {}
    const mark = () => { touched = true; if (S && on) { init(); ambiance(true); } };
    try { addEventListener('pointerdown', mark, true); addEventListener('keydown', mark, true); } catch (_) {}
    function init() {
      if (!on || !touched) return false;
      try {
        if (!ac) {
          const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
          ac = new AC(); master = ac.createGain(); master.gain.value = .75;
          const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination);
          const n = ac.sampleRate * 2 | 0; nbuf = ac.createBuffer(1, n, ac.sampleRate); const d = nbuf.getChannelData(0);
          let b0 = 0, b1 = 0, b2 = 0;
          for (let i = 0; i < n; i++) { const w = R() * 2 - 1; b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * .1848) * .18; }
        }
        if (ac.state === 'suspended' && ac.resume) ac.resume().catch(() => {});
        return true;
      } catch (_) { ac = null; return false; }
    }
    const ok = () => on && ac && ac.state !== 'closed';
    function env(g, t, a, peak, d) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
    function bruit(t, dur, f, q, type, peak, att, f2) {
      const s = ac.createBufferSource(); s.buffer = nbuf; s.loop = true;
      const fl = ac.createBiquadFilter(); fl.type = type || 'bandpass'; fl.frequency.setValueAtTime(f, t);
      if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q;
      const g = ac.createGain(); env(g, t, att || .005, peak, dur);
      s.connect(fl); fl.connect(g); g.connect(master); s.start(t, R() * 1.5); s.stop(t + (att || .005) + dur + .05);
    }
    function ton(t, f, f2, dur, type, peak, att) {
      const o = ac.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      const g = ac.createGain(); env(g, t, att || .004, peak, dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + (att || .004) + dur + .05);
    }
    function crowdTo(v, tc, delay) { if (!crowdG) return; const t = ac.currentTime + (delay || 0); try { crowdG.gain.setTargetAtTime(v, t, tc); } catch (_) {} }
    function ambiance(start) {
      if (!ok()) return;
      try {
        if (start && !crowd) {
          crowd = ac.createBufferSource(); crowd.buffer = nbuf; crowd.loop = true;
          const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = .5;
          const f2 = ac.createBiquadFilter(); f2.type = 'lowshelf'; f2.frequency.value = 300; f2.gain.value = 4;
          crowdG = ac.createGain(); crowdG.gain.value = .0001; crowd.connect(f); f.connect(f2); f2.connect(crowdG); crowdG.connect(master);
          crowd.start(); crowdTo(.07, .4);
        } else if (!start && crowd) {
          const c = crowd; crowdTo(.0001, .15); try { c.stop(ac.currentTime + .8); } catch (_) {}
          crowd = null; crowdG = null;
        }
      } catch (_) {}
    }
    const safe = fn => (...a) => { if (!ok()) return; try { fn(ac.currentTime, ...a); } catch (_) {} };
    return {
      get on() { return on; },
      set(v) { on = !!v; try { localStorage.setItem('onze-son', on ? '1' : '0'); } catch (_) {} if (!on) ambiance(false); if (master) master.gain.value = on ? .75 : 0; if (on && S) { touched = true; init(); ambiance(true); } },
      init, ambiance,
      frappe: safe((t, p) => { ton(t, 170, 50, .13, 'sine', .25 + .45 * p); bruit(t, .035, 2600, .9, 'bandpass', .12 + .2 * p); }),
      passe: safe(t => { ton(t, 210, 90, .08, 'sine', .22); bruit(t, .02, 3000, 1, 'bandpass', .07); }),
      rebond: safe((t, p) => { ton(t, 120, 70, .07, 'sine', .08 + .12 * p); }),
      sifflet: safe((t, n) => {
        for (let i = 0; i < n; i++) {
          const t0 = t + i * .3, dur = i === n - 1 && n > 1 ? .55 : .22;
          const o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain();
          o.type = 'sine'; o.frequency.value = 2850; l.frequency.value = 32; lg.gain.value = 140; l.connect(lg); lg.connect(o.frequency);
          env(g, t0, .01, .1, dur); o.connect(g); g.connect(master); o.start(t0); l.start(t0); o.stop(t0 + dur + .06); l.stop(t0 + dur + .06);
        }
      }),
      filet: safe(t => { bruit(t, .45, 1100, .7, 'bandpass', .3, .01, 380); bruit(t, .2, 4000, .5, 'highpass', .06); }),
      poteau: safe(t => { ton(t, 930, 900, .6, 'triangle', .22); ton(t, 1480, 1450, .4, 'sine', .1); }),
      arret: safe(t => { ton(t, 140, 60, .12, 'sine', .4); bruit(t, .08, 900, .8, 'bandpass', .18); crowdTo(.3, .08); crowdTo(.07, .6, 1.2); }),
      tacle: safe(t => { bruit(t, .18, 700, .8, 'lowpass', .2, .01, 250); }),
      monte: safe((t, x) => { crowdTo(.07 + x * .2, .2); crowdTo(.07, .7, 1.3); }),
      clameur: safe(t => {
        crowdTo(.5, .06); crowdTo(.09, 1.1, 2.6);
        bruit(t, 2.4, 950, 1.2, 'bandpass', .22, .12, 700); bruit(t, 2, 2200, .9, 'bandpass', .07, .15);
        for (let i = 0; i < 3; i++) ton(t + .5 + i * .45, 233, 233, .32, 'sawtooth', .05, .03);
      }),
      deception: safe(t => { bruit(t, 1.3, 520, 1.6, 'bandpass', .22, .25, 260); crowdTo(.05, .5); crowdTo(.07, .8, 1.5); })
    };
  })();

  // ---------- entrées ----------
  function bind() {
    if (bound) return; bound = true;
    cv = $('pitch'); ctx = cv.getContext('2d');
    const zone = $('joyZone'), base = $('joyBase'), knob = $('joyKnob');
    inp.base = base; inp.knob = knob;
    const showJoy = on => { base.style.opacity = on ? 1 : .35; };
    zone.addEventListener('pointerdown', e => {
      inp.jid = e.pointerId; inp.ox = e.clientX; inp.oy = e.clientY; inp.jx = inp.jy = 0;
      const r = zone.getBoundingClientRect();
      base.style.left = (e.clientX - r.left) + 'px'; base.style.top = (e.clientY - r.top) + 'px';
      knob.style.transform = 'translate(-50%,-50%)'; showJoy(true);
      try { zone.setPointerCapture(e.pointerId); } catch (_) {}
      e.preventDefault();
    });
    zone.addEventListener('pointermove', e => {
      if (e.pointerId !== inp.jid) return;
      let dx = e.clientX - inp.ox, dy = e.clientY - inp.oy; const m = Math.hypot(dx, dy), max = 42;
      if (m > max) { // la base suit le pouce : changements de direction instantanés
        const ex = m - max; inp.ox += dx / m * ex; inp.oy += dy / m * ex; dx *= max / m; dy *= max / m;
        const r = zone.getBoundingClientRect(); base.style.left = (inp.ox - r.left) + 'px'; base.style.top = (inp.oy - r.top) + 'px';
      }
      inp.jx = dx / max; inp.jy = dy / max;
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    });
    const up = e => { if (e.pointerId !== inp.jid) return; inp.jid = null; inp.jx = inp.jy = 0; knob.style.transform = 'translate(-50%,-50%)'; showJoy(false); };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up); zone.addEventListener('lostpointercapture', up);
    const btn = (id, k) => {
      const el = $(id);
      el.addEventListener('pointerdown', e => {
        e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) {}
        inp[k] = 1; el.classList.add('on'); if (k === 'b1') inp.e1 = 1; if (k === 'b2') { inp.e2 = 1; inp.t2 = performance.now(); }
        vib(8);
      });
      const rel = () => { if (!inp[k]) return; inp[k] = 0; el.classList.remove('on'); if (k === 'b2') { inp.r2 = 1; inp.hold2 = (performance.now() - inp.t2) / 1000; } };
      el.addEventListener('pointerup', rel); el.addEventListener('pointercancel', rel); el.addEventListener('lostpointercapture', rel);
      el.addEventListener('contextmenu', e => e.preventDefault());
    };
    btn('btn1', 'b1'); btn('btn2', 'b2'); btn('btn3', 'b3');
    // clavier (ordinateur) : flèches/ZQSD, J = action 1, K = action 2 (maintenir = puissance), Espace = sprint
    addEventListener('keydown', e => {
      if (!S) return; const k = e.key.toLowerCase();
      if (k.startsWith('arrow') || k === ' ') e.preventDefault();
      if (inp.keys[k]) return; inp.keys[k] = 1;
      if (k === 'j') { inp.b1 = 1; inp.e1 = 1; }
      if (k === 'k') { inp.b2 = 1; inp.e2 = 1; inp.t2 = performance.now(); }
      if (k === ' ') inp.b3 = 1;
    });
    addEventListener('keyup', e => {
      const k = e.key.toLowerCase(); inp.keys[k] = 0;
      if (k === 'j') inp.b1 = 0;
      if (k === 'k' && inp.b2) { inp.b2 = 0; inp.r2 = 1; inp.hold2 = (performance.now() - inp.t2) / 1000; }
      if (k === ' ') inp.b3 = 0;
    });
    addEventListener('resize', resize);
    const sb = $('sonMatch');
    if (sb) { majSonBtn(); sb.addEventListener('click', e => { e.preventDefault(); setSon(!Son.on); }); }
  }
  function majSonBtn() { const sb = $('sonMatch'); if (sb) { sb.textContent = Son.on ? '🔊' : '🔇'; sb.setAttribute('aria-label', Son.on ? 'Couper le son' : 'Activer le son'); } }
  function setSon(v) { Son.set(v); majSonBtn(); }
  function resetInp() {
    inp.jx = inp.jy = 0; inp.jid = null; inp.b1 = inp.b2 = inp.b3 = inp.e1 = inp.e2 = inp.r2 = 0; inp.hold2 = 0; inp.keys = {};
    if (inp.knob) { inp.knob.style.transform = 'translate(-50%,-50%)'; inp.base.style.opacity = .35; }
    for (const id of ['btn1', 'btn2', 'btn3']) { const el = $(id); if (el) el.classList.remove('on'); }
  }
  function keyAxes() {
    const k = inp.keys; let x = 0, y = 0;
    if (k['arrowleft'] || k['q'] || k['a']) x -= 1; if (k['arrowright'] || k['d']) x += 1;
    if (k['arrowup'] || k['z'] || k['w']) y -= 1; if (k['arrowdown'] || k['s']) y += 1;
    const m = Math.hypot(x, y); return m ? [x / m, y / m] : null;
  }
  function joy() { let jx = inp.jx, jy = inp.jy; const ka = keyAxes(); if (ka) { jx = ka[0]; jy = ka[1]; } return [jx, jy, Math.hypot(jx, jy)]; }
  function resize() {
    if (!cv) return;
    dpr = Math.min(2, devicePixelRatio || 1);
    cw = cv.clientWidth || innerWidth; ch = cv.clientHeight || innerHeight;
    cv.width = cw * dpr; cv.height = ch * dpr;
    const vw = cw < ch ? 25 : 46; sc = cw / vw;
    // calque lumière des projecteurs + vignette (pré-calculé une fois)
    overlay = document.createElement('canvas'); overlay.width = Math.max(1, cw); overlay.height = Math.max(1, ch);
    const o = overlay.getContext('2d');
    const v = o.createRadialGradient(cw / 2, ch * .45, Math.min(cw, ch) * .35, cw / 2, ch * .45, Math.max(cw, ch) * .8);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,8,4,.5)'); o.fillStyle = v; o.fillRect(0, 0, cw, ch);
    for (const x of [0, cw]) {
      const g = o.createRadialGradient(x, -ch * .04, 0, x, -ch * .04, cw * 1.05);
      g.addColorStop(0, 'rgba(255,246,214,.22)'); g.addColorStop(.35, 'rgba(255,246,214,.07)'); g.addColorStop(1, 'rgba(255,246,214,0)');
      o.fillStyle = g; o.fillRect(0, 0, cw, ch);
    }
    if (!grassPat) {
      const t = document.createElement('canvas'); t.width = t.height = 64; const x = t.getContext('2d');
      for (let i = 0; i < 420; i++) { x.fillStyle = R() < .5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)'; x.fillRect(R() * 64 | 0, R() * 64 | 0, 1, 2 + R() * 2 | 0); }
      grassPat = ctx.createPattern(t, 'repeat');
    }
  }
  function buildCrowd(c1, c2) {
    const key = c1 + c2; if (crowdPat && crowdKey === key) return; crowdKey = key;
    const t = document.createElement('canvas'); t.width = 72; t.height = 48; const x = t.getContext('2d');
    for (let r = 0; r < 4; r++) {
      x.fillStyle = r % 2 ? '#152033' : '#111a2a'; x.fillRect(0, r * 12, 72, 12);
      x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(0, r * 12 + 10, 72, 2);
      for (let i = 0; i < 10; i++) {
        const cx = (i * 7.2 + 3 + (r % 2) * 3.6 + (R() - .5) * 2 + 72) % 72, cy = r * 12 + 5;
        x.fillStyle = [c1, c1, c1, c2, '#e2e8f0', '#64748b', '#facc15', c2][R() * 8 | 0]; x.fillRect(cx - 2.6, cy + 1, 5.2, 4);
        x.fillStyle = SKINS[R() * SKINS.length | 0]; x.beginPath(); x.arc(cx, cy - .5, 1.9, 0, 7); x.fill();
      }
    }
    crowdPat = ctx.createPattern(t, 'repeat');
  }

  // ---------- création ----------
  function mk(team, x, y, o) {
    return Object.assign({ team, x, y, vx: 0, vy: 0, tvx: 0, tvy: 0, fx: 0, fy: team === 0 ? -1 : 1, gk: false, user: false,
      stun: 0, dive: 0, dvx: 0, dvy: 0, lay: 0, tk: 0, slide: 0, sl: 0, svx: 0, svy: 0, tkw: 0, tkc: null, stay: 0, jump: 0, jz: 0,
      dec: R() * .4, run: R() * 6, ax: 0, ay: 0, hx: x, hy: y,
      num: 2 + (R() * 20 | 0), skin: SKINS[R() * SKINS.length | 0], reacted: false,
      at: { VIT: 70, TIR: 65, PAS: 68, DRI: 66, DEF: 66, PHY: 68, PLO: 70, REF: 70, POS: 70, REL: 65 } }, o || {});
  }
  function attrsEquipe(ovr, jit) {
    const a = {}; for (const k of ['VIT', 'TIR', 'PAS', 'DRI', 'DEF', 'PHY', 'PLO', 'REF', 'POS', 'REL']) a[k] = cl(ovr + (R() - .5) * (jit || 12), 35, 97);
    return a;
  }
  function newBall(x, y) { return { x, y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, shot: false, shotTeam: -1, shotT: 0, lastKick: null, recv: null, noPick: null, noPickT: 0, trail: [], spx: 0, spy: 0, gm: 1, rot: 0, skipGK: null }; }

  function demarrer(cfg, cb) {
    bind(); resize(); resetInp(); paused = false;
    const D = Object.assign({ ia: .85, react: .32, tacl: .7, gk: .74, aide: .5 }, cfg.diff || {});
    const pos = cfg.poste; let t = cfg.type;
    if (!LIM[t]) t = 'attaque';
    if (pos === 'GB' && t === 'defense') t = 'gardien'; // un gardien ne court pas au milieu du terrain
    cfg.nous = cfg.nous || { c1: '#2563eb', c2: '#ffffff', ovr: 70 }; cfg.adv = cfg.adv || { c1: '#dc2626', c2: '#ffffff', ovr: 70 };
    cfg.moi = cfg.moi || { nom: 'Joueur', num: 9 }; cfg.at = cfg.at || {}; cfg.mult = cfg.mult || 1;
    S = { id: ++sid, cfg, cb, D, t: 0, over: false, overT: 0, players: [], type: t, ctype: cfg.type, lim: LIM[t], msg: '', sub: '', sub2: '',
      ball: newBall(34, 50), cam: { x: 34, y: 50, z: 1, base: 1 },
      ev: { buts: 0, passD: 0, tirs: 0, tirsCadres: 0, passes: 0, passesOK: 0, tacles: 0, taclesOK: 0, interceptions: 0, arrets: 0, encaisses: 0, ballesPerdues: 0, relances: 0 },
      req: false, reqT: 0, assistCand: null, hint: null, labels: '', butPour: 0, butContre: 0, saved: false, resultat: '',
      ts: 1, slowT: 0, slowTo: 1, zoomT: 0, focusT: 0, shake: 0, fl: '', flT: 0, grace: 0, sp: null, gkTouch: false, gkTouchT: 0, cadre: false,
      mur: false, poteau: false, contre: false, parts: [], conf: [], cheer: 0, goalNet: null, crowdT: 0, wasShot: false, txt: '' };
    const me = cfg.moi, opp = cfg.adv, us = cfg.nous;
    const myA = Object.assign({ VIT: 65, TIR: 60, PAS: 62, DRI: 60, DEF: 55, PHY: 62, PLO: 60, REF: 60, POS: 60, REL: 60 }, cfg.at);
    const usA = () => attrsEquipe(us.ovr - 3), opA = () => attrsEquipe(opp.ovr * (0.88 + D.ia * 0.12));
    const P = S.players, b = S.ball;
    const U = (x, y, gk) => { const u = mk(0, x, y, { user: true, gk: !!gk, at: myA, num: me.num || 10, nom: me.nom || '', skin: me.peau || SKINS[1] }); S.user = u; P.push(u); return u; };
    const deco = (team, x, y, o) => { const p = mk(team, x, y, Object.assign({ at: team ? opA() : usA(), deco: true }, o || {})); P.push(p); return p; };
    const jit = (v, j) => v + (R() - .5) * j;
    buildCrowd(us.c1, opp.c1);
    if (t === 'attaque') {
      const ux = { BU: 34, AIL: R() < .5 ? 54 : 14, MOC: 34, MC: 42, DL: 58, DC: 30, MDC: 36, GB: 34 }[pos] || 34;
      const uy = { BU: 26, AIL: 30, MOC: 33, MC: 36, DL: 34, DC: 30, MDC: 38, GB: 34 }[pos] || 30;
      const u = U(jit(ux, 6), jit(uy, 5));
      const m1 = mk(0, jit(pos === 'BU' ? 48 : 30, 8), jit(40, 6), { at: usA() }), m2 = mk(0, jit(pos === 'AIL' ? 34 : 16, 8), jit(30, 6), { at: usA() }), m3 = mk(0, jit(52, 6), jit(26, 6), { at: usA() });
      P.push(m1, m2, m3);
      [m1, m2, m3].forEach((m, i) => { m.ax = m.x - 34; m.ay = -6 - i * 2; });
      P.push(mk(1, 34, 1.5, { gk: true, at: opA(), skill: D.gk }));
      for (let i = 0; i < 4; i++) P.push(mk(1, 18 + i * 10.5 + (R() - .5) * 4, 15 + R() * 6, { at: opA() }));
      if (R() < .55) { give(u); S.sub = 'Action offensive : élimine et marque !'; } else { give(m1); S.sub = 'Ton coéquipier a le ballon : APPELER pour le recevoir !'; }
    } else if (t === 'defense') {
      const ux = { DC: 30, DL: R() < .5 ? 58 : 10, MDC: 34, MC: 40, MOC: 36, AIL: 52, BU: 34 }[pos] || 34;
      const uy = { DC: 86, DL: 82, MDC: 76, MC: 72, MOC: 68, AIL: 70, BU: 66 }[pos] || 80;
      U(jit(ux, 5), jit(uy, 4));
      P.push(mk(0, jit(40, 4), 88, { at: usA() }), mk(0, jit(24, 4), 86, { at: usA() }));
      P.push(mk(0, 34, 103.5, { gk: true, at: usA(), skill: 0.8 }));
      const c = mk(1, jit(34, 18), jit(62, 6), { at: opA() }); P.push(c);
      const a1 = mk(1, jit(20, 6), jit(72, 6), { at: opA() }), a2 = mk(1, jit(50, 6), jit(70, 6), { at: opA() }); P.push(a1, a2);
      [a1, a2].forEach((m, i) => { m.ax = m.x - 34; m.ay = 5 + i * 2; });
      P.push(mk(1, 34, 50, { at: opA(), ax: 6, ay: -8 }));
      give(c); S.sub = 'Défends : TACLE quand tu es au contact du porteur !';
    } else if (t === 'gardien') {
      U(34, 103.4, true);
      P.push(mk(0, jit(38, 6), 90, { at: usA() }), mk(0, jit(28, 6), 92, { at: usA() }));
      const c = mk(1, jit(34, 22), jit(74, 6), { at: opA() }); P.push(c);
      const a1 = mk(1, jit(22, 6), 80, { at: opA() }), a2 = mk(1, jit(48, 6), 82, { at: opA() }); P.push(a1, a2);
      [a1, a2].forEach((m, i) => { m.ax = m.x - 34; m.ay = 4 + i * 2; });
      give(c); S.sub = 'Gardien : place-toi, puis PLONGER (vers le joystick) sur la frappe !';
    } else if (t === 'relance') {
      const ux = { GB: 34, DC: 28, DL: 60, MDC: 34, MC: 38 }[pos] || 34;
      const uy = { GB: 101, DC: 90, DL: 84, MDC: 80, MC: 76 }[pos] || 82;
      const u = U(jit(ux, 3), uy, pos === 'GB');
      const mates = [mk(0, 12, 80, { at: usA() }), mk(0, 56, 78, { at: usA() }), mk(0, 34, 68, { at: usA() }), mk(0, 40, 58, { at: usA() })];
      if (pos !== 'GB') mates.push(mk(0, 34, 103.5, { gk: true, at: usA(), skill: .8 }));
      mates.forEach(m => { P.push(m); m.hx = m.x; m.hy = m.y; });
      for (let i = 0; i < 4; i++) P.push(mk(1, 14 + i * 13 + (R() - .5) * 4, uy - 12 - R() * 10, { at: opA() }));
      P.push(mk(1, 34, uy - 26, { at: opA() }));
      give(u); S.goalY = pos === 'GB' ? 64 : 54; S.sub = 'Relance : passe la ligne médiane sans perdre le ballon.';
    } else if (t === 'penalty') {
      const u = U(34.8, 13.7); u.fx = -.2; u.fy = -1;
      b.x = 34; b.y = 11;
      P.push(mk(1, 34, .35, { gk: true, at: opA(), skill: D.gk, fy: 1 }));
      deco(0, 22, 19.5); deco(0, 46, 19.8); deco(1, 26, 18.8); deco(1, 42, 19.2);
      S.sp = { k: 'pen', phase: 'aim', ax: R() < .5 ? -.55 : .55, ay: .3, pw: 0, spin: 0, wob: wobble(myA), rt: 0, ft: 0 };
      S.sub = 'Penalty : vise au joystick, maintiens TIRER, relâche !';
      S.cam.base = 1.4;
    } else if (t === 'penalty_gb') {
      const u = U(34, L - .45, true); u.fx = 0; u.fy = -1;
      const sh = mk(1, 33.3, L - 14.3, { at: opA(), tireur: true }); P.push(sh);
      b.x = 34; b.y = L - 11;
      deco(0, 24, L - 19.5); deco(0, 44, L - 19); deco(1, 28, L - 20); deco(1, 40, L - 19.6);
      S.sp = { k: 'pgb', phase: 'wait', wt: 1.5 + R() * 1.2, rt: .6, ft: 0, shooter: sh };
      S.sub = 'Penalty adverse : joystick + PLONGER au moment de la frappe !';
      S.cam.base = 1.15;
    } else if (t === 'coupfranc') {
      const d = 20 + R() * 8; const bx = 34 + (R() - .5) * 22; let by = Math.sqrt(Math.max(0, d * d - (bx - 34) * (bx - 34))); if (by < 18.5) by = 18.5;
      b.x = bx; b.y = by;
      let gx = 34 - bx, gy = -by; const gm = Math.hypot(gx, gy); gx /= gm; gy /= gm;
      const u = U(bx - gx * 2.3 + .3, by - gy * 2.3); u.fx = gx; u.fy = gy;
      const near = Math.abs(bx - 34) < 3 ? 34 : (bx < 34 ? GX0 + 1.1 : GX1 - 1.1);
      let ax = near - bx, ay = -by; const am = Math.hypot(ax, ay); ax /= am; ay /= am;
      const n = d < 24 ? 4 : 3, wc = { x: bx + ax * 9.15, y: by + ay * 9.15 }, px = -ay, py = ax;
      S.wall = [];
      for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * .64; S.wall.push(deco(1, wc.x + px * o, wc.y + py * o, { wall: true, fixed: true, fx: -ax, fy: -ay })); }
      const side = bx < 34 ? 1 : -1;
      P.push(mk(1, 34 + side * .9, .6, { gk: true, at: opA(), skill: D.gk, hx: 34 + side * .9, hy: .6 }));
      deco(0, 30, 12.5); deco(0, 41, 13.5); deco(1, 31.5, 11.5); deco(1, 39, 12.5);
      S.sp = { k: 'cf', phase: 'aim', ax: side * .7, ay: .8, pw: 0, spin: 0, wob: wobble(myA), ft: 0, bx, by };
      S.sub = 'Coup franc : vise au joystick, puis maintiens TIRER.';
    } else { // corner
      const side = R() < .5 ? -1 : 1, cx = side < 0 ? .4 : W - .4;
      b.x = cx; b.y = .4;
      const tk = deco(0, side < 0 ? -1.3 : W + 1.3, 1.8, { taker: true }); tk.fx = -side; tk.fy = 0;
      const u = U(34 - side * 2 + (R() - .5) * 6, 13 + R() * 3);
      deco(0, 28, 11.5); deco(0, 41, 9.5); deco(0, 34, 22);
      deco(1, u.x + side * .5, u.y - 1, { mark: true });
      deco(1, 30.5, 5.2, { zone: true }); deco(1, 37.5, 5.2, { zone: true }); deco(1, 34 + side * 5, 9, { zone: true }); deco(1, 34 - side * 6, 12, { zone: true });
      P.push(mk(1, 34 + side * .8, .8, { gk: true, at: opA(), skill: D.gk, hx: 34 + side * .8, hy: .8 }));
      S.sp = { k: 'cor', phase: 'setup', ct: 2.8, side, buf: 0, cool: 0, tgt: null, ft: 0, taker: tk };
      S.sub = 'Corner : démarque-toi, TIR quand le centre arrive !';
      S.cam.base = .78;
    }
    S.cam.z = S.cam.base;
    camera(1, true);
    setTxt(S.sub);
    lastBar = -1;
    Son.init(); Son.ambiance(true); Son.sifflet(1);
    cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
  }
  function wobble(a) { return (1 - cl(a.TIR, 30, 99) / 100) * .28; }
  function give(p) { const b = S.ball; b.owner = p; b.x = p.x + p.fx * .55; b.y = p.y + p.fy * .55; b.z = 0; b.vx = b.vy = b.vz = 0; b.recv = null; b.shot = false; b.spx = b.spy = 0; b.gm = 1; }
  function setTxt(t) { if (S.txt === t) return; S.txt = t; const el = $('momentTxt'); if (el) el.textContent = t; }

  // ---------- boucle ----------
  function loop(now) {
    if (!S) return;
    const id = S.id;
    let rdt = (now - last) / 1000; last = now; if (rdt > .05) rdt = .05; if (rdt < 0) rdt = 0;
    if (paused) { raf = requestAnimationFrame(loop); return; } // action figée (menu « Quitter le match ? » ouvert)
    const reps = dbg.fast || 1;
    for (let r = 0; r < reps; r++) {
      if (!S || S.id !== id) return;
      if (S.slowT > 0) { S.slowT -= rdt; S.ts += (S.slowTo - S.ts) * Math.min(1, rdt * 14); }
      else S.ts += (1 - S.ts) * Math.min(1, rdt * 5);
      const dt = rdt * S.ts;
      for (let i = 0; i < 2; i++) { if (!S || S.id !== id) return; step(dt / 2, rdt / 2); }
    }
    if (!S || S.id !== id) return;
    draw(rdt);
    raf = requestAnimationFrame(loop);
  }
  function slow(to, dur, zoom) {
    S.slowTo = to; S.slowT = dur;
    if (zoom) { S.zoomZ = zoom; S.zoomT = dur + .5; S.focusT = dur + .5; }
  }
  function step(dt, rdt) {
    const b = S.ball;
    S.t += dt;
    if (S.over) {
      S.overT -= rdt;
      for (const p of S.players) { p.tvx *= .9; p.tvy *= .9; move(p, dt); }
      ballStep(dt, true);
      camera(rdt);
      if (S.overT <= 0) finir();
      return;
    }
    if (dbg.bot) { try { dbg.bot(S, inp, dt); } catch (e) { console.log('bot', e.message); } }
    if (S.sp) spCtl(dt); else userCtl(dt);
    if (S.over) { camera(rdt); return; }
    for (const p of S.players) if (!p.user) ai(p, dt);
    for (const p of S.players) move(p, dt);
    separate();
    slideCheck();
    if (S.over) { camera(rdt); return; }
    ballStep(dt, false);
    if (S.sp && !S.over) spPost(dt);
    if (!S.over && S.t > S.lim) {
      if (DEFT[S.type]) fin('tenu', 'Danger écarté', 'Tu as tenu bon');
      else fin('temps', 'Action terminée', 'Le temps de l\'action est écoulé');
    }
    // ambiance : la foule monte quand une équipe approche du but
    S.crowdT -= dt;
    if (S.crowdT <= 0 && !S.sp) {
      const own = b.owner ? b.owner.team : -1;
      if (own === 0 && b.y < 26) { Son.monte(.35); S.crowdT = 2.5; }
      else if (own === 1 && b.y > L - 26) { Son.monte(.25); S.crowdT = 2.5; }
    }
    camera(rdt);
  }
  function camera(rdt, snap) {
    const b = S.ball, u = S.user, sp = S.sp, cam = S.cam;
    let tx, ty, z = cam.base;
    if (S.focusT > 0) { S.focusT -= rdt; tx = b.x; ty = b.y; }
    else if (sp && sp.k === 'pen') { tx = 34; ty = (ch * .17) / (sc * z * K); } // but à 25 % de la hauteur
    else if (sp && sp.k === 'pgb') { tx = 34; ty = L - (ch * .14) / (sc * z * K); } // but à 56 %
    else if (sp && sp.k === 'cf') {
      z = cl(ch * .37 / (sp.by * sc * K), .55, 1.05); cam.base = z;
      tx = sp.bx * .45 + 34 * .55; ty = (ch * .17) / (sc * z * K);
    } else if (sp && sp.k === 'cor') {
      if (sp.phase !== 'setup') z = .9;
      tx = sp.phase === 'setup' ? b.x * .3 + u.x * .7 : b.x * .5 + u.x * .5; ty = (ch * .16) / (sc * z * K);
    } else {
      const tg = b.owner || b; tx = tg.x * .65 + u.x * .35; ty = tg.y * .65 + u.y * .35;
      if (u.gk && DEFT[S.type]) ty = ty * .75 + (L - 9) * .25;
      if (S.type === 'corner') z = 1;
    }
    if (S.zoomT > 0) { S.zoomT -= rdt; z = S.zoomZ; }
    const k = snap ? 1 : Math.min(1, rdt * 4.5);
    cam.z += (z - cam.z) * (snap ? 1 : Math.min(1, rdt * 3));
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
    const s = sc * cam.z, hw = cw / s / 2;
    cam.x = cl(cam.x, Math.min(34, hw - 5), Math.max(34, W - hw + 5));
    const top = (ch * .42) / (s * K);
    if (sp) cam.y = cl(cam.y, -8, L + 8);
    else cam.y = cl(cam.y, Math.min(top - 10, 30), L - 4);
  }

  function spd(p) {
    let s = 5.1 + p.at.VIT * .031;
    if (p.team === 1) s *= S.D.ia * (0.94 + (S.cfg.adv.ovr - 70) / 300);
    else if (!p.user) s *= .93;
    else s *= S.cfg.mult;
    if (S.ball.owner === p) s *= .9;
    return s;
  }
  function steer(p, tx, ty, s) {
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    if (d < .2) { p.tvx = p.tvy = 0; return; }
    const v = Math.min(s, d * 3); p.tvx = dx / d * v; p.tvy = dy / d * v;
  }
  function move(p, dt) {
    if (p.jump > 0) { p.jump -= dt; p.jz = Math.max(0, Math.sin(cl(1 - p.jump / .5, 0, 1) * Math.PI) * .5); } else p.jz = 0;
    if (p.stay > 0) p.stay -= dt;
    if (p.fixed) return;
    if (p.dive > 0) {
      p.dive -= dt; p.x += p.dvx * dt; p.y += p.dvy * dt; p.vx = p.dvx; p.vy = p.dvy;
      if (p.dive <= 0) { p.lay = .55; p.stun = .55; p.vx = p.vy = 0; }
      p.x = cl(p.x, -1.5, W + 1.5); p.y = cl(p.y, -1.5, L + 1.5);
      return;
    }
    if (p.lay > 0) p.lay -= dt;
    if (p.slide > 0) p.slide -= dt;
    if (p.tk > 0) p.tk -= dt;
    if (p.sl > 0) { // glissade (tacle) : élan puis freinage
      p.sl -= dt; p.x += p.svx * dt; p.y += p.svy * dt; const f = Math.exp(-3.2 * dt); p.svx *= f; p.svy *= f; p.vx = p.svx; p.vy = p.svy;
      if (p.sl <= 0 && p.user && !p.tkDone) p.stun = Math.max(p.stun, .3);
    } else if (p.stun > 0) { p.stun -= dt; p.vx *= .9; p.vy *= .9; p.x += p.vx * dt; p.y += p.vy * dt; }
    else {
      const k = Math.min(1, dt * (p.user ? 15 : 8)); p.vx += (p.tvx - p.vx) * k; p.vy += (p.tvy - p.vy) * k;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > .4 && p.sl <= 0) { const k = Math.min(1, dt * 14); p.fx += (p.vx / sp - p.fx) * k; p.fy += (p.vy / sp - p.fy) * k; const m = Math.hypot(p.fx, p.fy) || 1; p.fx /= m; p.fy /= m; }
    p.run += sp * dt * 2.4;
    p.x = cl(p.x, -1.5, W + 1.5); p.y = cl(p.y, -1.5, L + 1.5);
  }
  function separate() {
    const P = S.players;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]; if (a.dive > 0 || b.dive > 0) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 0 && d < .75) {
        const k = (.75 - d) / 2 / d;
        if (a.fixed && b.fixed) continue;
        if (a.fixed) { b.x += dx * k * 2; b.y += dy * k * 2; } else if (b.fixed) { a.x -= dx * k * 2; a.y -= dy * k * 2; }
        else { a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; }
      }
    }
  }

  // ---------- contrôle joueur (jeu ouvert) ----------
  function mode() {
    const u = S.user, b = S.ball, has = b.owner === u;
    if (u.gk) return has ? ['PASSE', 'DÉGAGER'] : ['PLONGER', 'SORTIR'];
    if (has) return S.type === 'relance' ? ['PASSE', 'LONGUE'] : ['PASSE', 'TIR'];
    if (b.owner && b.owner.team === 0) return ['APPELER', 'COURSE'];
    return ['TACLE', 'PRESSER'];
  }
  function setLabels(a, b, c3) {
    const lab = a + '|' + b + '|' + c3; if (lab === S.labels) return; S.labels = lab;
    const b1 = $('btn1'), b2 = $('btn2'), b3 = $('btn3');
    b1.textContent = a || '·'; b2.textContent = b || '·'; b3.textContent = c3 === '' ? '·' : 'SPRINT';
    b1.style.opacity = a ? '' : '.35'; b2.style.opacity = b ? '' : '.35'; b3.style.opacity = c3 === '' ? '.35' : '';
  }
  function resetBtns() {
    const ids = ['btn1', 'btn2', 'btn3'], tx = ['PASSE', 'TIR', 'SPRINT'];
    ids.forEach((id, i) => { const el = $(id); if (el) { el.style.opacity = ''; el.textContent = tx[i]; el.classList.remove('on'); } });
  }
  function pwHold(h) { return cl(.45 + h * .78, .45, 1.12); }
  function moveUser(u, jx, jy, jm, s) {
    const k = jm > .12 ? Math.min(1, (jm - .12) / .7) : 0;
    u.tvx = jm ? jx / jm * k * s : 0; u.tvy = jm ? jy / jm * k * s : 0;
    return k;
  }
  function userCtl(dt) {
    const u = S.user, b = S.ball, fx = S.cfg.fx || {}, D = S.D;
    const [jx, jy, jm] = joy();
    const md = mode(); setLabels(md[0], md[1]);
    if (u.stun > 0 || u.dive > 0 || u.sl > 0 || u.tkw > 0) { inp.e1 = 0; inp.e2 = 0; if (!inp.b2) inp.r2 = 0; S.hint = null; S.charge = 0; return; }
    const s = spd(u) * (inp.b3 ? 1.24 * (fx.sprint || 1) : 1);
    const k = moveUser(u, jx, jy, jm, s);
    const has = b.owner === u;
    if (u.gk && !has) {
      if (u.y < L - 17) u.tvy = Math.max(u.tvy, 0);
      if (k === 0 && !inp.b2) { const g = gkSpot(u); steer(u, g[0], g[1], s * (.35 + D.aide * .55)); } // placement assisté
      gkAssist(u);
    }
    const dirx = jm > .25 ? jx / jm : u.fx, diry = jm > .25 ? jy / jm : u.fy;
    S.hint = has && md[0] === 'PASSE' ? choisirCible(u, dirx, diry) : null;
    if (inp.b2 && md[1] === 'PRESSER') { const tg = b.owner || b; steer(u, tg.x, tg.y + (tg.team === 1 ? .9 : 0), s * 1.05); }
    if (inp.b2 && md[1] === 'SORTIR') steer(u, b.x, b.y, s);
    if (inp.b2 && md[1] === 'COURSE') { u.tvx = jm > .25 ? jx * s : 0; u.tvy = -s * 1.08; }
    S.charge = has && inp.b2 && md[1] === 'TIR' ? pwHold((performance.now() - inp.t2) / 1000) : 0;
    S.aimX = has && md[1] === 'TIR' ? viser(u, jx, jm) : null;
    inp.e2 = 0;
    if (inp.e1) {
      inp.e1 = 0;
      if (md[0] === 'PASSE' && has) { const t = S.hint; if (t) { passe(u, t, false); S.ev.passes++; } }
      else if (md[0] === 'APPELER') { S.req = true; S.reqT = S.t; flash('Appel de balle !'); }
      else if (md[0] === 'TACLE') tacleUser();
      else if (md[0] === 'PLONGER') { S.autoDone = true; plongeon(u, jm > .25 ? [jx, jy] : null); }
    }
    if (inp.r2) {
      inp.r2 = 0;
      if (has && md[1] === 'TIR') { const pw = pwHold(inp.hold2); tir(u, pw, S.aimX); S.ev.tirs++; S.charge = 0; }
      else if (has && md[1] === 'LONGUE') { const t = choisirCible(u, dirx, diry, true); if (t) { passe(u, t, true); S.ev.passes++; } }
      else if (has && md[1] === 'DÉGAGER') degager(u);
    }
  }
  function viser(u, jx, jm) {
    if (jm > .25 && Math.abs(jx) > .18) {
      let ax = 34 + cl(jx * 1.25, -1, 1) * 3.2;
      const corner = 34 + Math.sign(jx) * 2.9; ax += (corner - ax) * S.D.aide * .4; // aimant vers le coin
      return ax;
    }
    const gk = S.players.find(q => q.gk && q.team === 1);
    const side = gk ? (gk.x < 34 ? 1 : -1) : (u.x < 34 ? 1 : -1);
    return 34 + side * 2.8;
  }
  function gkSpot() {
    const b = S.ball, gy = L, ax = b.x - 34, ay = b.y - gy, am = Math.hypot(ax, ay) || 1;
    const off = cl(1 + am / 14, 1, 4.2);
    return [cl(34 + ax / am * off, GX0 + .3, GX1 - .3), gy + ay / am * off];
  }
  function impact(gy) { // point où le ballon franchit la ligne y = gy
    const b = S.ball; if (Math.abs(b.vy) < 1) return null;
    const tt = (gy - b.y) / b.vy; if (tt <= 0 || tt > 3) return null;
    return { x: b.x + b.vx * tt + .5 * b.spx * tt * tt, z: b.z + b.vz * tt - 4.9 * b.gm * tt * tt, tt };
  }
  function gkAssist(u) {
    const b = S.ball;
    if (!b.shot || b.shotTeam !== 1 || u.dive > 0 || u.lay > 0 || S.autoDone || !S.autoDive) return;
    const im = impact(u.y); if (!im) return;
    if (im.tt < .3) { S.autoDone = true; plongeon(u, null); }
  }
  function choisirCible(p, dx, dy, loin) {
    let best = null, bs = -1e9;
    for (const m of S.players) {
      if (m === p || m.team !== p.team || m.gk || m.deco) continue;
      const vx = m.x - p.x, vy = m.y - p.y, d = Math.hypot(vx, vy); if (d < 2) continue;
      const cos = (vx * dx + vy * dy) / d;
      let sc2 = cos * 3 - Math.abs(d - (loin ? 25 : 12)) / 12;
      const opp = nearestOpp(m); if (opp && dist(opp, m) < 2.5) sc2 -= .8;
      if (!laneOpen(p, m)) sc2 -= .6;
      if (cos < -.1) sc2 -= 3;
      if (sc2 > bs) { bs = sc2; best = m; }
    }
    return best;
  }
  function tacleUser() {
    const u = S.user, b = S.ball;
    S.ev.tacles++;
    let dx = u.fx, dy = u.fy;
    const tg = b.owner && b.owner.team === 1 ? b.owner : (!b.owner ? b : null);
    if (tg && dist(u, tg) < 5) { // assistance : la glissade part vers le ballon
      const tx = b.x + (tg.vx || 0) * .12, ty = b.y + (tg.vy || 0) * .12; dx = tx - u.x; dy = ty - u.y;
      const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
    }
    u.sl = .34; u.svx = dx * 10; u.svy = dy * 10; u.slide = .5; u.tkDone = false; u.fx = dx; u.fy = dy;
    Son.tacle(); vib(15);
  }
  function slideCheck() {
    const u = S.user, b = S.ball;
    if (!(u.sl > 0) || u.tkDone) return;
    const c = b.owner, fx = S.cfg.fx || {}, D = S.D;
    if (c && c.team === 1 && Math.hypot(u.x - b.x, u.y - b.y) < 1.2) {
      u.tkDone = true;
      const p = cl(.36 + (u.at.DEF * (fx.tackle || 1) - c.at.DRI) / 80 + D.aide * .25 - (D.tacl - .7) * .15, .15, .9);
      if (R() < p) { S.ev.taclesOK++; c.stun = .7; c.sl = 0; prendre(u, true); u.sl = Math.min(u.sl, .12); flash('Tacle réussi !'); vib(30); puff(b.x, b.y, 8); }
      else { u.stun = .7; flash('Raté !'); const m = Math.hypot(c.vx, c.vy) || 1; c.vx += c.vx / m * 2; c.vy += c.vy / m * 2; } // le dribbleur s'échappe
    } else if (!c && Math.hypot(u.x - b.x, u.y - b.y) < 1.25 && b.z < 1) {
      u.tkDone = true; S.ev.taclesOK++; prendre(u, true); u.sl = Math.min(u.sl, .1);
    }
  }
  function plongeon(g, dir) {
    const b = S.ball, D = S.D, vmax = 6.4 + (g.at.PLO || 70) * .03;
    const im = b.shot && b.shotTeam !== g.team ? impact(g.y) : null;
    let dx, dy = 0, v = vmax;
    if (dir && Math.abs(dir[0]) > .22) {
      dx = Math.sign(dir[0]); dy = cl(dir[1], -1, 1) * .25;
      g.diveH = dir[1] < -.45 ? 'haut' : 'mi';
      if (im && Math.sign(im.x - g.x) === dx) { const need = Math.abs(im.x - g.x) / Math.max(.2, im.tt) + .8; v = vmax + (cl(need, 3, vmax) - vmax) * D.aide; }
    } else if (dir && dir[1] < -.4 && !b.shot) { // sortie plongeante dans les pieds
      dx = b.x - g.x; dy = b.y - g.y; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m; v = vmax * .9; g.diveH = 'mi';
    } else {
      // plongeon assisté vers le point d'impact prévu (précision selon l'aide)
      if (!im) { g.stay = .6; return; }
      const cx = im.x + gauss() * (1 - D.aide) * 1.4;
      const ddx = cx - g.x;
      if (Math.abs(ddx) < .55) { g.stay = .7; return; }
      dx = Math.sign(ddx); v = cl(Math.abs(ddx) / Math.max(.2, im.tt) + .8, 3, vmax); g.diveH = im.z > 1.6 ? 'haut' : 'mi';
    }
    g.dive = .55; g.dvx = dx * v; g.dvy = dy * v * .6; g.stay = 0;
    vib(12);
  }

  // ---------- actions ballon ----------
  function passe(p, t, lob) {
    const b = S.ball, fx = p.user ? (S.cfg.fx || {}) : {};
    const d = dist(p, t);
    const lead = Math.min(1.1, d / 20) * (p.user ? 1 + S.D.aide * .2 : 1);
    const tx = t.x + t.vx * lead, ty = t.y + t.vy * lead;
    const acc = cl((p.at.PAS * (fx.pass || 1)) / 108 + (p.user ? S.D.aide * .12 : 0), .3, .99);
    const ang = Math.atan2(ty - p.y, tx - p.x) + gauss() * (1 - acc) * .35;
    const dd = Math.hypot(tx - p.x, ty - p.y);
    b.owner = null; b.x = p.x + p.fx * .5; b.y = p.y + p.fy * .5; b.spx = b.spy = 0; b.gm = 1;
    if (lob) { const T = cl(dd / 18, .8, 1.8); const h = dd / T; b.vx = Math.cos(ang) * h * 1.08; b.vy = Math.sin(ang) * h * 1.08; b.vz = 9.8 * T / 2; b.z = .1; }
    else { const v = cl(7 + dd * .85, 9, 27); b.vx = Math.cos(ang) * v; b.vy = Math.sin(ang) * v; b.vz = 0; }
    b.recv = t; b.lastKick = p; b.noPick = p; b.noPickT = .25; b.shot = false;
    if (p.team === 0 && t === S.user) S.req = false;
    Son.passe();
  }
  function traj(x0, y0, z0, tx, gy, tz, v, spin, gm) {
    let dx = tx - x0, dy = gy - y0; const dd = Math.hypot(dx, dy) || 1, T = dd / v;
    const px = -dy / dd, py = dx / dd, off = .5 * spin * T * T;
    dx = tx - px * off - x0; dy = gy - py * off - y0; const d2 = Math.hypot(dx, dy) || 1;
    return { vx: dx / d2 * v, vy: dy / d2 * v, vz: (tz - z0) / T + 4.9 * gm * T, spx: px * spin, spy: py * spin, T };
  }
  function frappe(p, tx, gy, tz, v, spin, gm, shot) {
    const b = S.ball; gm = gm || 1; spin = spin || 0;
    b.owner = null; b.z = Math.max(b.z, .05);
    const tr = traj(b.x, b.y, b.z, tx, gy, tz, v, spin, gm);
    b.vx = tr.vx; b.vy = tr.vy; b.vz = tr.vz; b.spx = tr.spx; b.spy = tr.spy; b.gm = gm;
    b.lastKick = p; b.noPick = p; b.noPickT = .3; b.recv = null; b.shot = !!shot; b.skipGK = null;
    if (shot) { b.shotTeam = p.team; b.shotT = S.t; for (const q of S.players) q.reacted = false; S.wasShot = true; }
    Son.frappe(cl(v / 28, .3, 1)); puff(b.x, b.y, 5);
    if (p.user) vib(18);
  }
  function tir(p, pw, aimX) {
    const fx = p.user ? (S.cfg.fx || {}) : {}, D = S.D;
    const gy = p.team === 0 ? 0 : L;
    const gk = S.players.find(q => q.gk && q.team !== p.team);
    if (aimX == null) {
      const side = gk ? (gk.x < 34 ? 1 : -1) : (R() < .5 ? 1 : -1);
      aimX = 34 + side * (p.user ? 2.8 : 1.4 + R() * 2);
    }
    const d = Math.hypot(34 - p.x, gy - p.y);
    const opp = nearestOpp(p), press = opp && dist(opp, p) < 2 ? .7 : 0;
    const skill = cl(p.at.TIR * (fx.shot || 1) / 100, .2, .99);
    let err = (1 - skill) * 3.2 * (.5 + d / 22) + press + Math.max(0, pw - .95) * 3;
    if (p.user) err *= (1 - D.aide * .45);
    if (p.team === 1 && S.user.gk && S.cfg.fx && S.cfg.fx.gene) err /= S.cfg.fx.gene;
    if (p.team === 1) err *= (1.25 - D.gk * .35);
    const tx = aimX + gauss() * err;
    const tz = cl(.3 + R() * 1.15 + (pw - .75) * 2.4 + gauss() * err * .3, .1, 3.8);
    const v = 16 + pw * 13 + (p.at.TIR - 60) * .06;
    frappe(p, tx, gy, tz, v, 0, 1, true);
    if (p.team === 1 && S.user.gk && DEFT[S.type]) { S.autoDive = R() < D.aide * .75; S.autoDone = false; slow(.5 + (1 - D.aide) * .25, .45); Son.monte(.6); }
    if (p.team === 0) Son.monte(.6);
  }
  function degager(g) {
    const b = S.ball; b.owner = null;
    const ang = -Math.PI / 2 + (R() - .5) * .5; const v = 24 + g.at.REL * .06;
    b.vx = Math.cos(ang) * v; b.vy = Math.sin(ang) * v; b.vz = 11; b.z = .2; b.lastKick = g; b.noPick = g; b.noPickT = .5; b.recv = null; b.spx = b.spy = 0; b.gm = 1;
    Son.frappe(.9);
    S.ev.relances++; fin('ok', 'Dégagement', 'Le danger est écarté');
  }
  function prendre(p, parTacle) {
    const b = S.ball, prev = b.lastKick, wasOwner = b.owner, etaitTir = b.shot;
    const prevTeam = wasOwner ? wasOwner.team : (prev ? prev.team : -1);
    b.owner = p; b.recv = null; b.shot = false; b.vx = b.vy = b.vz = 0; b.z = 0; b.spx = b.spy = 0; b.gm = 1;
    const u = S.user, ev = S.ev;
    if (p === u) S.grace = S.t + .55;
    if (!wasOwner && prev === u) {
      if (p.team === 0 && p !== u) { ev.passesOK++; S.assistCand = u; }
      if (p.team === 1 && !etaitTir) ev.ballesPerdues++;
    }
    if (wasOwner === u && p.team === 1) ev.ballesPerdues++;
    if (p === u && prevTeam === 1 && !parTacle && !u.gk) ev.interceptions++;
    if (!wasOwner && prev && prev.team === 0 && prev !== u && p.team === 0 && p !== u) S.assistCand = null;
    const t = S.type;
    if (ATT[t] && p.team === 1) {
      if (p.gk) fin('arret', t === 'penalty' ? 'Penalty arrêté' : 'Arrêt du gardien', 'Le gardien adverse capte le ballon');
      else fin('perdu', t === 'corner' ? 'Dégagé par la défense' : 'Ballon perdu', 'L\'adversaire récupère');
    }
    if (DEFT[t] && p.team === 0) {
      if (p.gk && p === u) { ev.arrets += S.saved ? 0 : (prev && prev.team === 1 && S.wasShot ? 1 : 0); fin('arret', t === 'penalty_gb' ? 'PENALTY ARRÊTÉ !' : 'Ballon capté !', 'Superbe sécurité'); }
      else if (p === u) fin('recup', 'Ballon récupéré !', 'Tu relances ton équipe');
      else fin('recup', 'Danger écarté', 'Ton équipe récupère le ballon');
    }
    if (t === 'relance' && p.team === 1) fin('perdu', 'Ballon perdu', 'Pressing adverse réussi');
  }

  function ballStep(dt, quiet) {
    const b = S.ball;
    if (b.noPickT > 0) b.noPickT -= dt;
    if (b.owner) {
      const p = b.owner, sp = Math.hypot(p.vx, p.vy);
      const lead = .5 + Math.min(.3, sp * .03) + Math.sin(p.run * 3) * .07 * Math.min(1, sp / 4);
      const tx = p.x + p.fx * lead, ty = p.y + p.fy * lead, k = Math.min(1, dt * 22);
      b.x += (tx - b.x) * k; b.y += (ty - b.y) * k; b.z = 0; b.vx = p.vx; b.vy = p.vy; b.rot += sp * dt * 2;
      if (!quiet && S.type === 'relance' && p.team === 0 && p.y < S.goalY) { S.ev.relances++; fin('relance_ok', 'Relance réussie !', 'Ton équipe s\'installe dans le camp adverse'); }
      return;
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.spx || b.spy) { b.vx += b.spx * dt; b.vy += b.spy * dt; }
    if (b.z <= 0 && b.vz <= 0) { // contact avec le sol : rebond amorti
      const imp = -b.vz; b.z = 0; b.spx = b.spy = 0; b.gm = 1;
      if (imp > 1.2) { b.vz = imp * .45; if (b.vz < 1.2) b.vz = 0; b.vx *= .8; b.vy *= .8; if (imp > 2.2 && !quiet) Son.rebond(cl(imp / 10, .2, 1)); }
      else b.vz = 0;
    }
    if (b.z > 0 || b.vz > 0) b.vz -= 9.8 * b.gm * dt;
    else { const f = Math.exp(-.6 * dt); b.vx *= f; b.vy *= f; }
    const spd2 = Math.hypot(b.vx, b.vy);
    b.rot += spd2 * dt * 2;
    b.trail.push(b.x, b.y, b.z); if (b.trail.length > 36) b.trail.splice(0, 3);
    if (quiet) { // ballon au fond des filets
      if (b.inNet) { const yl = b.inNet < 0 ? -1.85 : L + 1.85; if ((b.inNet < 0 && b.y < yl) || (b.inNet > 0 && b.y > yl)) { b.y = yl; b.vy = 0; b.vx *= .5; } b.x = cl(b.x, GX0 + .2, GX1 - .2); if (b.z > GH * .8) { b.z = GH * .8; b.vz = 0; } }
      return;
    }
    if (b.shot && saveCheck()) return;
    if (S.wall && b.shot) for (const w of S.wall) {
      if (Math.abs(b.y - w.y) < .4 && Math.abs(b.x - w.x) < .45 && b.z < 1.85 + w.jz) {
        b.vy = Math.abs(b.vy) * .3 + 2; b.vx = b.vx * .3 + (R() - .5) * 9; b.vz = 2 + R() * 3; b.shot = false; b.spx = b.spy = 0; b.gm = 1;
        b.lastKick = w; S.mur = true; S.murT = S.t; flash('DANS LE MUR'); Son.rebond(1); Son.deception(); vib(20); puff(b.x, b.y, 6);
        break;
      }
    }
    // but / poteaux / sortie
    if (b.y < 0 || b.y > L) {
      const top = b.y < 0, inside = b.x > GX0 && b.x < GX1;
      const post = Math.min(Math.abs(b.x - GX0), Math.abs(b.x - GX1)) < .2 && b.z < GH + .1;
      const bar = inside && b.z > GH - .12 && b.z < GH + .22;
      if ((post || bar) && Math.abs(b.y - (top ? 0 : L)) < 1) {
        b.y = top ? .05 : L - .05; b.vy = -b.vy * .5;
        if (bar) b.vz = -Math.abs(b.vz) * .4 - 1; else b.vx = -b.vx * .4 + (R() - .5) * 5;
        b.shot = false; b.spx = b.spy = 0; b.gm = 1; S.poteau = true; S.poteauT = S.t;
        flash(bar ? 'LA BARRE !' : 'POTEAU !'); Son.poteau(); Son.deception(); vib(25);
        return;
      }
      if (inside && b.z < GH) {
        b.inNet = top ? -1 : 1; S.goalNet = { top, x: b.x, t: 1 };
        Son.filet();
        if (top) {
          S.butPour = 1; const sh = b.lastKick;
          if (sh === S.user) { S.ev.buts++; S.cadre = true; } else if (S.assistCand === S.user) S.ev.passD++;
          fin('but', 'BUUUT !', sh === S.user ? (S.type === 'penalty' ? 'Penalty transformé !' : S.type === 'coupfranc' ? 'Coup franc direct !' : 'Quelle frappe !') : (S.assistCand === S.user ? 'Passe décisive !' : 'Ton équipe marque'));
          celebrer();
        } else {
          S.butContre = 1; if (S.user.gk) S.ev.encaisses++;
          fin('contre', 'But encaissé', S.type === 'penalty_gb' ? 'Le tireur ne t\'a laissé aucune chance' : 'L\'adversaire marque');
          Son.deception(); S.shake = .25;
        }
        b.vx *= .45; b.vy *= .45;
        return;
      }
      if (top) {
        if (DEFT[S.type]) fin('tenu', 'Danger écarté', '');
        else if (S.gkTouch && b.lastKick && b.lastKick.gk) fin('arret', 'Parade du gardien', 'Il détourne en corner');
        else if (S.mur) fin('rate', 'Dans le mur !', 'Le mur a renvoyé ta frappe');
        else if (S.poteau) fin('rate', 'Sur le poteau !', 'Si près du but…');
        else if (S.type === 'relance') fin('perdu', 'Ballon sorti', '');
        else { fin('rate', b.lastKick && b.lastKick.team === 0 && S.wasShot ? 'Tir non cadré' : 'Sortie de but', ''); Son.deception(); }
      } else {
        if (S.user.gk && S.saved) fin('arret', 'Arrêt décisif !', '');
        else if (S.type === 'penalty_gb') fin('tenu', 'Penalty manqué !', 'Le tireur a raté le cadre');
        else fin('tenu', 'Tir à côté', 'Le danger est passé');
      }
      b.vx *= .2; b.vy *= .2; return;
    }
    if (b.x < 0 || b.x > W) {
      const lk = b.lastKick;
      if (S.type === 'attaque' || S.type === 'relance' || S.type === 'corner') fin(lk && lk.team === 1 ? 'tenu' : 'perdu', 'Sortie en touche', '');
      else if (S.type === 'penalty' || S.type === 'coupfranc') fin(S.gkTouch ? 'arret' : 'rate', S.gkTouch ? 'Arrêt du gardien' : 'Raté', '');
      else fin('tenu', 'Sortie en touche', 'Le danger est écarté');
      return;
    }
    if (b.shot && spd2 < 6) b.shot = false;
    if (S.sp && S.sp.k !== 'cor') return; // coups de pied arrêtés : la suite est scriptée
    // prise de balle
    let best = null, bd = 9;
    for (const p of S.players) {
      if (p.stun > 0 || p.dive > 0 || p.deco && !(S.sp && b.shot && p.team === 1)) continue;
      if (p === b.noPick && b.noPickT > 0) continue;
      const d = Math.hypot(p.x - b.x, p.y - b.y), r = p.user ? 1.2 : (p.gk ? 1.1 : .95);
      if (d < r && b.z < (p.gk ? 2.5 : 1.5) && d < bd) { bd = d; best = p; }
    }
    if (best) {
      const p = best;
      if (b.shot && p.gk) return; // géré par l'arrêt
      if (b.shot) { // contre
        if (p.team !== b.shotTeam && R() < .4) { b.vx *= -.3; b.vy *= -.3; b.vx += (R() - .5) * 8; b.shot = false; b.lastKick = p; b.noPick = p; b.noPickT = .3; S.contre = true; flash('Contré !'); Son.rebond(.8); }
        else { b.noPick = p; b.noPickT = .3; }
        return;
      }
      if (S.sp) return;
      let ok = p === b.recv || spd2 < 11 || p.user;
      if (!ok) {
        const ic = p.team === 0 ? .55 : .35 * S.D.ia;
        ok = R() < ic * (p.at.DEF / 75) * ((p.user && S.cfg.fx && S.cfg.fx.intercept) || 1);
        if (!ok) { b.noPick = p; b.noPickT = .35; }
      }
      if (ok) prendre(p);
    }
  }
  function saveCheck() {
    const b = S.ball;
    for (const g of S.players) {
      if (!g.gk || g.team === b.shotTeam || g === b.skipGK) continue;
      if (g.stun > 0 && g.dive <= 0 && g.lay <= 0) continue;
      const diving = g.dive > 0;
      let reach = diving ? 1.45 : g.lay > 0 ? .85 : (g.stay > 0 ? 1.25 : 1.0);
      const zMax = diving ? (g.diveH === 'haut' ? 2.5 : 2.3) : g.lay > 0 ? .7 : 2.6;
      if (b.z > zMax) continue;
      if (diving && b.z > 1.75 && g.diveH !== 'haut') reach *= .78;
      if (g.user) reach *= (S.cfg.fx && S.cfg.fx.reach) || 1;
      else if (g.team === 1) reach *= .85 + S.D.gk * .2;
      const d = Math.hypot(g.x - b.x, g.y - b.y);
      if (d >= reach) continue;
      const sp = Math.hypot(b.vx, b.vy), userShot = b.lastKick === S.user;
      S.gkTouch = true; S.gkTouchT = S.t;
      // ballon effleuré du bout des gants : il peut filer quand même
      if (d > reach * .8 && sp > 22 && R() < .4) {
        b.skipGK = g; b.vx *= .85; b.vy *= .8; b.vx += (b.x < g.x ? -1 : 1) * 1.2; flash('Effleuré…'); return false;
      }
      if (userShot) S.cadre = true;
      if (g.user) { S.ev.arrets++; S.saved = true; }
      const sk = g.user ? (g.at.REF + g.at.PLO) / 200 : (g.skill || .75);
      const catchP = cl(.22 + sk * .55 - (sp - 22) * .02 + (g.user ? S.D.aide * .1 : 0), .1, .88);
      Son.arret(); vib(g.user ? 40 : 15);
      if (g.user || userShot) slow(.3, g.user ? .6 : .45, 1.22);
      if (R() < catchP) { if (g.user) flash('ARRÊT !'); prendre(g); if (!S.over) fin('arret', 'Arrêt !', ''); return true; }
      b.shot = false; b.vy = -b.vy * .3; b.vx = (b.x < g.x ? -1 : 1) * (5 + R() * 7); b.vz = 2 + R() * 3; b.spx = b.spy = 0; b.gm = 1;
      b.lastKick = g; b.noPick = g; b.noPickT = .4;
      flash(g.user ? 'PARADE !' : 'Parade du gardien');
      S.parT = S.t; return true;
    }
    return false;
  }

  // ---------- IA ----------
  function nearestOpp(p) { let b = null, d = 1e9; for (const q of S.players) if (q.team !== p.team && !q.deco) { const e = dist(p, q); if (e < d) { d = e; b = q; } } return b; }
  function laneOpen(a, t) {
    const dx = t.x - a.x, dy = t.y - a.y, L2 = dx * dx + dy * dy || 1;
    for (const q of S.players) {
      if (q.team === a.team) continue;
      const u = ((q.x - a.x) * dx + (q.y - a.y) * dy) / L2; if (u < 0 || u > 1) continue;
      const px = a.x + dx * u, py = a.y + dy * u; if (Math.hypot(q.x - px, q.y - py) < 1.6) return false;
    }
    return true;
  }
  function ai(p, dt) {
    const b = S.ball;
    if (p.tkw > 0) { // tacle en cours d'exécution : il faut encore être au contact
      p.tkw -= dt;
      if (p.tkw <= 0) {
        const c = p.tkc; p.tkc = null;
        if (c && b.owner === c && Math.hypot(p.x - b.x, p.y - b.y) < 1.35) {
          const fx = c.user ? (S.cfg.fx || {}) : {};
          const prot = c.at.DRI * (fx.dribble || 1) + (c.user ? c.at.PHY * .15 : 0);
          const ps = cl(.5 + (p.at.DEF - prot) / 90 - (c.user ? S.D.aide * .25 : 0), .08, .85);
          if (R() < ps) { c.stun = .45; prendre(p, true); if (c.user) { flash('Tacle subi'); vib(30); } puff(b.x, b.y, 6); Son.tacle(); }
          else p.stun = .5;
        } else p.stun = .45;
      }
      return;
    }
    if (p.stun > 0 || p.dive > 0 || p.sl > 0) return;
    if (p.gk) return aiGK(p, dt);
    if (S.sp) return aiSP(p, dt);
    if (b.owner === p) return aiPorteur(p, dt);
    const s = spd(p);
    if (b.recv === p) { steer(p, b.x + b.vx * .3, b.y + b.vy * .3, s * 1.1); return; }
    if (!b.owner) {
      // le plus proche de chaque équipe va au ballon (le joueur humain compte pour son équipe)
      let nearest = true; const d = dist(p, b);
      for (const q of S.players) if (q !== p && q.team === p.team && !q.gk && !q.deco && dist(q, b) < d) { nearest = false; break; }
      if (nearest) { steer(p, b.x + b.vx * .25, b.y + b.vy * .25, s * 1.1); return; }
    }
    const own = b.owner ? b.owner.team : (b.lastKick ? b.lastKick.team : -1);
    if (own === p.team) {
      const ref = b.owner || b;
      let tx, ty;
      if (S.type === 'relance' && p.team === 0) { tx = p.hx; ty = Math.min(p.hy, ref.y + 4) - 6 + Math.sin(S.t + p.num) * 2; }
      else { tx = 34 + p.ax + Math.sin(S.t * .8 + p.num) * 3; ty = ref.y + p.ay + Math.cos(S.t * .6 + p.num) * 1.5; }
      if (p.team === 0) ty = Math.max(ty, 7); else ty = Math.min(ty, L - 7);
      steer(p, cl(tx, 3, W - 3), cl(ty, 2, L - 2), s * .85);
    } else {
      const c = b.owner, ownGoalY = p.team === 0 ? L : 0, tgt = c || b;
      let presser = null, pd = 1e9;
      for (const q of S.players) if (q.team === p.team && !q.gk && !q.user && !q.deco) { const e = dist(q, tgt); if (e < pd) { pd = e; presser = q; } }
      if (presser === p) {
        const gx = 34 - tgt.x, gy = ownGoalY - tgt.y, gm = Math.hypot(gx, gy) || 1;
        steer(p, tgt.x + gx / gm * .8, tgt.y + gy / gm * .8, s * (p.team === 1 ? 1 : .95));
        if (c && dist(p, c) < 1.6 && p.tk <= 0) aiTacle(p, c);
      } else {
        let m = null, md = 1e9;
        for (const q of S.players) if (q.team !== p.team && q !== c && !q.gk && !q.deco) { const e = dist(p, q); if (e < md) { md = e; m = q; } }
        if (m) { const gx = 34 - m.x, gy = ownGoalY - m.y, gm = Math.hypot(gx, gy) || 1; steer(p, m.x + gx / gm * 2, m.y + gy / gm * 2, s * .9); }
        else p.tvx = p.tvy = 0;
      }
    }
  }
  function aiTacle(p, c) {
    const D = S.D;
    p.tk = .9 + R() * .7;
    if (c.user && S.t < S.grace) return; // ballon tout juste reçu : temps de contrôle
    const rate = p.team === 1 ? D.tacl * .75 : .6;
    if (R() > rate) return;
    // tacle visible : petite glissade d'élan, résolu seulement si le contact a lieu
    const dx = S.ball.x - p.x, dy = S.ball.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.tkw = .2; p.tkc = c; p.slide = .45; p.sl = .2; p.svx = dx / d * 6.5; p.svy = dy / d * 6.5;
  }
  function aiPorteur(p, dt) {
    const s = spd(p);
    const gy = p.team === 0 ? 0 : L;
    const dG = Math.hypot(34 - p.x, gy - p.y);
    const near = nearestOpp(p), pr = near ? dist(p, near) : 99;
    p.dec -= dt;
    if (p.dec <= 0) {
      p.dec = .25 + R() * .35;
      if (p.team === 0 && S.req && S.user !== p && S.t - S.reqT < 3) { passe(p, S.user, dist(p, S.user) > 26); return; }
      if (p.team === 0 && S.type !== 'relance' && R() < .12 && laneOpen(p, S.user) && S.user.y < p.y) { passe(p, S.user, false); return; }
      if (dG < 23 && (R() < (dG < 14 ? .55 : .2) || (pr < 1.8 && dG < 18))) { tir(p, .7 + R() * .3); return; }
      if (pr < 3 && R() < .5) {
        let t = null, bs = -1e9;
        for (const m of S.players) if (m.team === p.team && m !== p && !m.gk && !m.deco && laneOpen(p, m)) { const sc2 = -Math.abs(m.y - gy) / 5 - dist(m, p) / 20 + (m.user ? .5 : 0); if (sc2 > bs) { bs = sc2; t = m; } }
        if (t) { passe(p, t, false); return; }
      }
    }
    const tx = 34 + (p.x - 34) * .5, ty = gy;
    let dx = tx - p.x, dy = ty - p.y; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
    if (near && pr < 5) { const ax = p.x - near.x, ay = p.y - near.y, am = Math.hypot(ax, ay) || 1; dx += ax / am * .7 * (5 - pr) / 5; dy += ay / am * .3; }
    const mm = Math.hypot(dx, dy) || 1;
    const sprint = dG < 30 ? 1.05 : .95;
    p.tvx = dx / mm * s * sprint; p.tvy = dy / mm * s * sprint;
  }
  function aiGK(g) {
    const b = S.ball, D = S.D, sp = S.sp;
    const gy = g.team === 0 ? L : 0;
    if (b.owner === g) { g.tvx = g.tvy = 0; return; }
    if (sp) {
      if (sp.k === 'pen') { g.tvx = g.tvy = 0; return; }
      if (sp.k === 'cor' && sp.phase === 'cross' && sp.claim) { steer(g, sp.tgt.x, sp.tgt.y, 6.8); return; }
      if (!b.shot) { steer(g, g.hx, g.hy, 4); return; }
    }
    if (b.shot && b.shotTeam !== g.team && !g.reacted) {
      const delay = g.team === 1 ? D.react * (1.3 - D.gk * .5) * (sp && sp.k === 'cf' ? .95 : 1) : .2;
      if (S.t - b.shotT > delay) {
        g.reacted = true;
        if (Math.abs(b.vy) > 1) {
          const tt = (g.y - b.y) / b.vy;
          if (tt > 0) {
            const know = g.team === 1 ? D.gk * (sp && sp.k === 'cf' ? .8 : .6) : .5;
            const cx = b.x + b.vx * tt + .5 * b.spx * tt * tt * know, dx = cx - g.x;
            const cz = b.z + b.vz * tt - 4.9 * b.gm * tt * tt;
            if (Math.abs(dx) > .8) {
              const maxV = g.team === 1 ? 5 + D.gk * 4 : 7.5;
              const v = Math.min(maxV, Math.abs(dx) / Math.max(.25, Math.min(tt, .55)) + 1);
              g.dive = .5; g.dvx = Math.sign(dx) * v; g.dvy = 0; g.diveH = cz > 1.7 && D.gk > .8 ? 'haut' : 'mi';
            }
          }
        }
      }
      return;
    }
    const dB = Math.hypot(b.x - 34, b.y - gy);
    if (!b.owner && dB < 9 && !b.shot && !sp) { steer(g, b.x, b.y, 6.5); return; }
    const off = cl(1 + dB / 14, 1, 4.5);
    const ax = b.x - 34, ay = b.y - gy, am = Math.hypot(ax, ay) || 1;
    steer(g, cl(34 + ax / am * off, GX0 + .3, GX1 - .3), gy + ay / am * off, 5.5);
  }

  // ---------- coups de pied arrêtés ----------
  function aiSP(p, dt) {
    const sp = S.sp, b = S.ball, u = S.user;
    p.tvx = p.tvy = 0;
    if (sp.k === 'pgb' && p === sp.shooter) {
      if (sp.phase === 'run') steer(p, b.x + .45, b.y - .55, 4.6);
      return;
    }
    if (sp.k === 'cor') {
      if (p.taker) { if (sp.phase === 'setup' && sp.ct < .75) steer(p, b.x + (sp.side < 0 ? -.5 : .5), b.y + .5, 3.5); return; }
      if (p.team === 1 && p.mark) {
        if (p.lag > 0) { p.lag -= dt; return; }
        if (sp.phase === 'cross') { steer(p, sp.tgt.x + sp.side * .4, sp.tgt.y - .3, spd(p) * .95); return; }
        p.rt = (p.rt || 0) - dt;
        if (p.rt <= 0) { p.rt = .28; p.mx = u.x + sp.side * .55; p.my = u.y - .9; }
        steer(p, p.mx, p.my, spd(p) * .92); return;
      }
      if (p.team === 1 && p.zone) {
        if (sp.phase === 'cross' && Math.hypot(p.hx - sp.tgt.x, p.hy - sp.tgt.y) < 5) steer(p, sp.tgt.x, sp.tgt.y, spd(p) * .85);
        else steer(p, p.hx, p.hy, 3);
        return;
      }
      if (p.team === 0 && sp.phase === 'setup') { // les partenaires bougent pour créer des espaces
        steer(p, p.hx + Math.sin(S.t * 1.3 + p.num) * 1.5, p.hy + Math.cos(S.t + p.num) * 1.2, 2.5);
      }
    }
  }
  function spCtl(dt) {
    const sp = S.sp; const [jx, jy, jm] = joy();
    if (sp.k === 'pen' || sp.k === 'cf') spTir(dt, jx, jy);
    else if (sp.k === 'pgb') spPgb(dt, jx, jy);
    else spCorner(dt, jx, jy, jm);
  }
  function spTir(dt, jx, jy) {
    const sp = S.sp, u = S.user, b = S.ball, pen = sp.k === 'pen';
    if (sp.phase === 'aim' || sp.phase === 'charge') {
      setLabels(pen ? 'PIQUÉ' : '', 'TIRER', '');
      u.tvx = u.tvy = 0;
      if (sp.phase === 'aim') {
        const kx = Math.abs(jx) > .12 ? jx : 0, ky = Math.abs(jy) > .12 ? jy : 0;
        sp.ax = cl(sp.ax + kx * dt * 1.9, -1.05, 1.05); sp.ay = cl(sp.ay - ky * dt * 1.5, 0, 1.05);
        if (inp.e2 || inp.b2) { inp.e2 = 0; sp.phase = 'charge'; sp.pw = .3; sp.spin = 0; setTxt(pen ? 'Relâche TIRER pour frapper !' : 'Effet : joystick ← / →, puis relâche TIRER !'); }
        else if (pen && inp.e1) { inp.e1 = 0; sp.chip = true; sp.pw = .5; sp.phase = 'run'; sp.rt = .55; }
        else if (S.t > S.lim - 2) { sp.pw = .75; sp.phase = 'run'; sp.rt = .55; }
      } else {
        sp.pw = Math.min(1.15, sp.pw + dt * .95);
        if (!pen) sp.spin += ((Math.abs(jx) > .12 ? cl(jx * 1.2, -1, 1) : 0) - sp.spin) * Math.min(1, dt * 9);
        if (!inp.b2 || inp.r2) { inp.r2 = 0; sp.phase = 'run'; sp.rt = .55; }
      }
      inp.e1 = 0; if (!inp.b2) inp.r2 = 0;
    } else if (sp.phase === 'run') {
      const px = pen ? b.x + .3 : b.x, py = b.y + .5;
      steer(u, px, py, 4.2); sp.rt -= dt;
      if (Math.hypot(u.x - px, u.y - py) < .3 || sp.rt <= 0) spKick();
    } else { u.tvx *= .9; u.tvy *= .9; }
  }
  function spKick() {
    const sp = S.sp, u = S.user, pen = sp.k === 'pen', fx = S.cfg.fx || {}, D = S.D;
    const ax = sp.ax + Math.sin(S.t * 2.1) * sp.wob, ay = sp.ay + Math.cos(S.t * 1.7) * sp.wob * .6;
    let tx = 34 + ax * 3.35, tz = .15 + ay * 2.15, v, spin = 0, gm = 1;
    const skill = cl(u.at.TIR * (fx.shot || 1) / 100, .2, .99);
    let err = (1 - skill) * (pen ? .85 : 1.8) * (1 - D.aide * .45) + .06;
    if (sp.chip) { v = 11.5; tz = 1.6; err *= .5; }
    else {
      const pw = sp.pw;
      v = pen ? 15 + pw * 15 : 18 + pw * 11;
      if (pw > .95) { err += (pw - .95) * 2.5; tz += (pw - .95) * 7; }
      if (!pen) { spin = sp.spin * 10; gm = 1.55; err += Math.abs(sp.spin) * .2; }
    }
    tx += gauss() * err; tz = Math.max(.05, tz + gauss() * err * .5);
    u.fx = 0; u.fy = -1;
    frappe(u, tx, 0, tz, v, spin, gm, true);
    S.ev.tirs++; sp.phase = 'flight'; sp.ft = 0; sp.kx = tx; sp.kz = tz;
    Son.monte(.7); setTxt('');
    if (pen) { // le gardien choisit son côté au moment de la frappe
      const zone = tx < 33 ? -1 : tx > 35 ? 1 : 0;
      let s;
      if (R() < .3 + D.gk * .25) s = zone;
      else { const o = [-1, 0, 1].filter(z => z !== zone); s = o.includes(0) ? (R() < .25 ? 0 : o.find(z => z)) : o[R() * 2 | 0]; }
      sp.gkS = s; sp.gkT = .03 + R() * .05; sp.gkGo = false; sp.gkHigh = R() < .35;
    } else if (S.wall) for (const w of S.wall) w.jump = .5 + R() * .08;
  }
  function spPgb(dt, jx, jy) {
    const sp = S.sp, u = S.user, b = S.ball, D = S.D, sh = sp.shooter;
    setLabels('PLONGER', 'RESTER', '');
    if (u.dive <= 0 && u.lay <= 0 && u.stun <= 0) {
      u.tvx = Math.abs(jx) > .15 ? jx * 3.2 : 0; u.tvy = (L - .45 - u.y) * 4;
      if (u.x < 31.6 && u.tvx < 0 || u.x > 36.4 && u.tvx > 0) u.tvx = 0;
    }
    if (inp.e1) { inp.e1 = 0; if (!sp.dived && u.dive <= 0) { sp.dived = S.t; S.autoDone = true; plongeon(u, Math.abs(jx) > .22 ? [jx, jy] : null); } }
    if (inp.e2) { inp.e2 = 0; if (!sp.dived) { u.stay = 1.2; sp.stayed = true; S.autoDone = true; flash('Je reste !'); } }
    inp.r2 = 0;
    if (sp.phase === 'wait') { sp.wt -= dt; if (sp.wt <= 0) { sp.phase = 'run'; setTxt('Il s\'élance… PLONGER au bon moment !'); } }
    else if (sp.phase === 'run') {
      sp.rt -= dt;
      if (sp.rt <= 0 || Math.hypot(sh.x - (b.x + .45), sh.y - (b.y - .55)) < .25) {
        // le tireur choisit : s'il voit le gardien partir trop tôt, il prend l'autre côté
        const commit = u.dive > 0 ? Math.sign(u.dvx) : (Math.abs(u.x - 34) > .9 ? Math.sign(u.x - 34) : 0);
        let side;
        if (commit && R() < .45 + D.ia * .35) side = -commit; else side = R() < .1 ? 0 : (R() < .5 ? -1 : 1);
        let tx = 34 + side * (2.1 + R() * 1.3), tz = .2 + R() * 2;
        const err = .22 + (1 - D.gk) * .5; tx += gauss() * err; tz = Math.max(.05, tz + gauss() * err * .6);
        sh.fx = 0; sh.fy = 1;
        frappe(sh, tx, L, tz, 22 + R() * 5 + D.ia * 3, 0, 1, true);
        sp.phase = 'flight'; sp.ft = 0; S.autoDive = R() < D.aide * .7; S.autoDone = !!sp.dived || !!sp.stayed;
        slow(.55 + (1 - D.aide) * .35, .5); Son.monte(.8); setTxt('');
      }
    } else gkAssist(u);
  }
  function spCorner(dt, jx, jy, jm) {
    const sp = S.sp, u = S.user, b = S.ball, fx = S.cfg.fx || {};
    const near = sp.phase === 'cross' && Math.hypot(u.x - b.x, u.y - b.y) < 4;
    setLabels('FEINTE', near && b.z > 1.1 ? 'TÊTE' : 'TIR');
    if (u.stun > 0) { inp.e1 = inp.e2 = inp.r2 = 0; return; }
    const s = spd(u) * (inp.b3 ? 1.24 * (fx.sprint || 1) : 1);
    moveUser(u, jx, jy, jm, s);
    if (sp.cool > 0) sp.cool -= dt;
    if (inp.e1) { // feinte : crochet sec qui fait décrocher le marqueur
      inp.e1 = 0;
      if (sp.cool <= 0) {
        const dx = jm > .2 ? jx / jm : (u.x < 34 ? 1 : -1), dy = jm > .2 ? jy / jm : 0;
        u.vx = dx * s * 1.5; u.vy = dy * s * 1.5; sp.cool = .9;
        for (const p of S.players) if (p.mark && dist(p, u) < 3) p.lag = .5;
        flash('Feinte !');
      }
    }
    if (inp.e2) { inp.e2 = 0; if (sp.phase !== 'flight' && sp.buf <= 0) { sp.buf = .4; u.jump = .5; } }
    inp.r2 = 0;
    if (sp.phase === 'setup') {
      sp.ct -= dt;
      if (sp.ct <= 0) centre();
    }
  }
  function centre() {
    const sp = S.sp, u = S.user, b = S.ball, D = S.D, tk = sp.taker;
    let tx = u.x + u.vx * .6, ty = u.y + u.vy * .6;
    const acc = cl(tk.at.PAS / 100, .4, .95), e = (1 - acc) * 3 * (1 - D.aide * .4) + .35;
    tx = cl(tx + gauss() * e, 25, 43); ty = cl(ty + gauss() * e * .7, 3.5, 15.5);
    const dx = tx - b.x, dy = ty - b.y, dd = Math.hypot(dx, dy), T = cl(dd / 22, .95, 1.5);
    b.z = .1; b.vx = dx / T; b.vy = dy / T; b.vz = (1.65 - .1) / T + 4.9 * T; b.gm = 1; b.spx = b.spy = 0;
    b.owner = null; b.lastKick = tk; b.recv = u; b.shot = false;
    sp.phase = 'cross'; sp.tgt = { x: tx, y: ty, T, t0: S.t };
    sp.claim = ty < 5.8 && Math.abs(tx - 34) < 9.5;
    Son.frappe(.6); Son.monte(.5);
    setTxt('TIR quand le ballon arrive sur toi !');
  }
  function reprise(auto) {
    const sp = S.sp, u = S.user, b = S.ball, D = S.D, fx = S.cfg.fx || {};
    const [jx, , jm] = joy();
    const head = b.z > 1.1;
    const gk = S.players.find(q => q.gk && q.team === 1);
    let aimX = jm > .25 && Math.abs(jx) > .2 ? 34 + cl(jx * 1.2, -1, 1) * 3.1 : 34 + (gk && gk.x < 34 ? 1 : -1) * 2.6;
    const dq = Math.hypot(u.x - b.x, u.y - b.y), d = Math.hypot(34 - u.x, u.y);
    const opp = nearestOpp(u), press = opp && dist(opp, u) < 1.2 ? .55 : 0;
    const skill = cl((head ? (u.at.TIR * .5 + u.at.PHY * .5) : u.at.TIR) * (fx.shot || 1) / 100, .2, .99);
    const err = ((1 - skill) * 2.1 * (.6 + d / 18) + dq * .4 + press) * (1 - D.aide * .45) + (auto ? .45 : 0);
    const v = head ? 15 + u.at.PHY * .05 : 21 + u.at.TIR * .05;
    let tz = head ? .3 + R() * 1.1 : .5 + R() * 1.3;
    aimX += gauss() * err; tz = Math.max(.05, tz + gauss() * err * .4);
    u.jump = Math.max(u.jump, .3);
    frappe(u, aimX, 0, tz, v, 0, 1, true);
    S.ev.tirs++; sp.phase = 'flight'; sp.ft = 0; sp.buf = 0;
    flash(head ? 'TÊTE !' : 'REPRISE !'); slow(.45, .3); Son.monte(.8);
    setTxt('');
  }
  function spPost(dt) {
    const sp = S.sp, b = S.ball, u = S.user, D = S.D;
    if (sp.k === 'pen' && sp.phase === 'flight' && !sp.gkGo && sp.ft >= sp.gkT) {
      sp.gkGo = true; const g = S.players.find(q => q.gk && q.team === 1);
      if (sp.gkS) { const v = 6.45 * (.8 + D.gk * .3); g.dive = .6; g.dvx = sp.gkS * v; g.dvy = .7; g.diveH = sp.gkHigh ? 'haut' : 'mi'; }
      else g.stay = 1;
    }
    if (sp.k === 'cor' && sp.phase === 'cross') {
      sp.ft += dt;
      const du = Math.hypot(u.x - b.x, u.y - b.y);
      if (sp.buf > 0) { sp.buf -= dt; if (du < 1.5 && b.z > .15 && b.z < 2.8) { reprise(false); return; } }
      else if (D.aide >= .8 && du < 1 && b.z > .2 && b.z < 2.4) { reprise(true); return; }
      for (const p of S.players) {
        if (p.team !== 1) continue;
        const d = Math.hypot(p.x - b.x, p.y - b.y);
        if (p.gk && sp.claim && d < 1.3 && b.z < 2.9) {
          if (R() < .55 + D.gk * .35) { flash('Sortie du gardien'); prendre(p); return; }
          b.vx = (R() - .5) * 10; b.vy = 14; b.vz = 6; b.lastKick = p; Son.arret();
          fin('arret', 'Le gardien boxe le ballon', 'Belle sortie aérienne'); return;
        }
        if (!p.gk && d < .85 && b.z < 2.5 && b.z > .25 && du > d) {
          b.vx = (b.x - 34) * .6 + (R() - .5) * 8; b.vy = 16 + R() * 6; b.vz = 7; b.lastKick = p; p.jump = .5; Son.frappe(.5);
          fin('perdu', 'Dégagé de la tête', 'La défense repousse le centre'); return;
        }
      }
      if (b.z <= 0 && b.vz < 2 && sp.ft > .4) { // le centre retombe : le jeu continue
        S.sp = null; for (const p of S.players) p.deco = false;
        S.lim = Math.min(S.lim, S.t + 6); setTxt('Ballon dans la surface : à toi de jouer !');
        return;
      }
    }
    if (sp.phase === 'flight') {
      sp.ft += dt;
      const spd2 = Math.hypot(b.vx, b.vy);
      if (S.over) return;
      const after = t0 => t0 && S.t - t0 > .7;
      if (sp.ft > 3.2 || (sp.ft > .5 && !b.shot && spd2 < 4 && b.z < .3) || after(S.murT) || (S.gkTouch && after(S.gkTouchT)) || after(S.poteauT) || (S.contre && sp.ft > 1.2)) {
        if (sp.k === 'pgb') { if (S.gkTouch) fin('arret', 'PENALTY ARRÊTÉ !', 'Tu as deviné le bon côté'); else fin('tenu', 'Penalty manqué !', ''); }
        else if (S.mur) fin('rate', 'Dans le mur !', 'Le mur a renvoyé ta frappe');
        else if (S.gkTouch) fin('arret', sp.k === 'pen' ? 'Penalty arrêté' : 'Arrêt du gardien', 'Le gardien s\'est bien détendu');
        else if (S.poteau) fin('rate', 'Sur le poteau !', 'Si près du but…');
        else if (S.contre) fin('rate', 'Frappe contrée', '');
        else fin('rate', 'Raté', '');
      }
    }
  }

  // ---------- fin d'action ----------
  function fin(code, titre, sous) {
    if (S.over) return;
    S.over = true; S.overT = code === 'but' ? 2.6 : code === 'contre' ? 1.9 : 1.6; S.resultat = code; S.msg = titre; S.sub2 = sous || ''; S.msgT = 0;
    S.hint = null; S.charge = 0;
    if (code === 'but') vib([60, 40, 140]);
    else if (code === 'contre') vib(80);
    if (code !== 'but' && code !== 'contre') Son.sifflet(code === 'arret' && S.user.gk ? 1 : 2);
  }
  function celebrer() {
    slow(.3, 1, 1.38); S.shake = .35; S.cheer = 3; Son.clameur();
    const cols = [S.cfg.nous.c1, S.cfg.nous.c2, '#facc15', '#ffffff', '#34d399'];
    for (let i = 0; i < 140; i++) S.conf.push({ x: R() * cw, y: -10 - R() * ch * .4, vx: (R() - .5) * 60, vy: 60 + R() * 120, r: R() * 6, vr: (R() - .5) * 10, w: 4 + R() * 5, h: 2 + R() * 3, c: cols[R() * cols.length | 0], life: 3 + R() * 1.5 });
  }
  function puff(x, y, n) { if (!S) return; for (let i = 0; i < (n || 4); i++) S.parts.push({ x, y, z: .1, vx: (R() - .5) * 3, vy: (R() - .5) * 3, vz: 1 + R() * 1.5, life: .45 + R() * .3 }); }
  function flash(t) { if (t && S) { S.fl = t; S.flT = 1; } }
  function finir() {
    const s = S; S = null; cancelAnimationFrame(raf);
    resetBtns(); resetInp(); Son.ambiance(false);
    const ev = s.ev;
    if (s.cadre) ev.tirsCadres++;
    s.cb({ type: s.ctype, resultat: s.resultat, butPour: s.butPour, butContre: s.butContre, ev, titre: s.msg });
  }
  function pause(v) { paused = !!v; if (paused) resetInp(); }
  function abandon() { paused = false; if (S) { S = null; cancelAnimationFrame(raf); resetBtns(); resetInp(); Son.ambiance(false); } }

  // ---------- rendu ----------
  function draw(rdt) {
    if (!S) return;
    const c = ctx, cam = S.cam, s = sc * cam.z;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    let shx = 0, shy = 0; if (S.shake > 0) { S.shake -= rdt; const a = S.shake * 16; shx = (R() - .5) * a; shy = (R() - .5) * a; }
    const ox = cw / 2 + shx, oy = ch * .42 + shy;
    const X = x => (x - cam.x) * s + ox, Y = y => (y - cam.y) * s * K + oy;
    if (S.cheer > 0) S.cheer -= rdt;
    terrain(X, Y, s);
    but(X, Y, s, 0, -1);
    const b = S.ball, u = S.user;
    // ligne de passe indicative
    if (S.hint && b.owner === u) {
      const t = S.hint, lead = Math.min(1.1, dist(u, t) / 20);
      const tx = X(t.x + t.vx * lead), ty = Y(t.y + t.vy * lead);
      c.save(); c.strokeStyle = 'rgba(125,211,252,.75)'; c.lineWidth = 2.5; c.setLineDash([5, 7]); c.lineDashOffset = -S.t * 30;
      c.beginPath(); c.moveTo(X(b.x), Y(b.y)); c.lineTo(tx, ty); c.stroke(); c.setLineDash([]);
      c.strokeStyle = 'rgba(56,189,248,.95)'; c.beginPath(); c.ellipse(X(t.x), Y(t.y), s * .85, s * .34, 0, 0, 7); c.stroke(); c.restore();
    }
    // zone de réception du corner (le cercle blanc se resserre = timing)
    const sp = S.sp;
    if (sp && sp.k === 'cor' && sp.phase === 'cross') {
      const rem = Math.max(0, sp.tgt.T - (S.t - sp.tgt.t0)), x = X(sp.tgt.x), y = Y(sp.tgt.y);
      c.save(); c.strokeStyle = 'rgba(250,204,21,.9)'; c.lineWidth = 2.5;
      c.beginPath(); c.ellipse(x, y, s * 1.4, s * 1.4 * .45, 0, 0, 7); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; const rr2 = 1.4 + rem * 3;
      c.beginPath(); c.ellipse(x, y, s * rr2, s * rr2 * .45, 0, 0, 7); c.stroke(); c.restore();
    }
    // entités triées en profondeur
    const ents = S.players.slice().sort((p, q) => p.y - q.y);
    let ballDrawn = false;
    for (const p of ents) {
      if (!ballDrawn && b.y < p.y) { balle(X, Y, s); ballDrawn = true; }
      joueur(p, X(p.x), Y(p.y), s);
    }
    if (!ballDrawn && b.y <= L) { balle(X, Y, s); ballDrawn = true; }
    but(X, Y, s, L, 1);
    if (!ballDrawn) balle(X, Y, s);
    // particules (poussière d'herbe)
    for (let i = S.parts.length - 1; i >= 0; i--) {
      const p = S.parts[i]; p.life -= rdt; if (p.life <= 0) { S.parts.splice(i, 1); continue; }
      p.x += p.vx * rdt; p.y += p.vy * rdt; p.z = Math.max(0, p.z + p.vz * rdt); p.vz -= 6 * rdt;
      c.fillStyle = 'rgba(190,230,170,' + Math.min(1, p.life * 1.4).toFixed(2) + ')'; c.fillRect(X(p.x) - 1.5, Y(p.y) - p.z * s - 1.5, 3, 3);
    }
    hud(X, Y, s);
    c.drawImage(overlay, 0, 0, cw, ch);
    // confettis
    for (let i = S.conf.length - 1; i >= 0; i--) {
      const p = S.conf[i]; p.life -= rdt; if (p.life <= 0 || p.y > ch + 20) { S.conf.splice(i, 1); continue; }
      p.x += p.vx * rdt + Math.sin(p.life * 4 + p.r) * .6; p.y += p.vy * rdt; p.r += p.vr * rdt;
      const hh = p.h * Math.abs(Math.cos(p.r * 1.7)) + 1;
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.c; c.fillRect(-p.w / 2, -hh / 2, p.w, hh); c.restore();
    }
    // flèches hors écran
    fleche(X(b.x), Y(b.y) - b.z * s * HZ, '#ffffff');
    fleche(X(u.x), Y(u.y) - s, '#facc15');
    if (S.fl && S.flT > 0) {
      S.flT -= rdt; const a = Math.min(1, S.flT * 2.5), k = 1 + Math.max(0, S.flT - .8) * 1.5;
      c.save(); c.globalAlpha = a; c.textAlign = 'center'; c.font = `800 ${Math.round(26 * k)}px "Barlow Condensed",system-ui,sans-serif`;
      c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText(S.fl, cw / 2, ch * .25); c.fillStyle = '#fff'; c.fillText(S.fl, cw / 2, ch * .25); c.restore();
    }
    if (S.over) banner(rdt);
    const bar = Math.round(cl(100 - S.t / S.lim * 100, 0, 100) * 2) / 2;
    if (bar !== lastBar) { lastBar = bar; const el = $('momentTime'); if (el) el.style.width = bar + '%'; }
  }
  function terrain(X, Y, s) {
    const c = ctx;
    c.fillStyle = '#0b1420'; c.fillRect(0, 0, cw, ch);
    // tribunes stylisées (motif de public)
    if (crowdPat) {
      c.save(); const jump = S.cheer > 0 ? Math.abs(Math.sin(S.t * 14)) * 3 : 0;
      c.translate(X(0), Y(0) - jump); c.fillStyle = crowdPat;
      const yT = -45 * s * K, hT = (L + 90) * s * K;
      c.fillRect(-70 * s, yT, (70 - 6) * s, hT); c.fillRect((W + 6) * s, yT, 70 * s, hT);
      c.fillRect(-70 * s, yT, (W + 140) * s, (45 - 6.5) * s * K); c.fillRect(-70 * s, (L + 6.5) * s * K, (W + 140) * s, 45 * s * K);
      c.restore();
      if (S.cheer > 0) { c.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 8; i++) { const x = R() * cw, y = R() * ch; if (x < X(-6) || x > X(W + 6) || y < Y(-6.5) || y > Y(L + 6.5)) c.fillRect(x, y, 2, 2); } }
    }
    // pelouse et bandes de tonte (seulement celles visibles)
    c.fillStyle = '#27783a'; c.fillRect(X(-6), Y(-6.5), (W + 12) * s, (L + 13) * s * K);
    const yTop = S.cam.y - (ch * .42) / (s * K), i0 = Math.max(-1, Math.floor(yTop / 5.25) - 1), i1 = Math.min(20, i0 + Math.ceil(ch / (5.25 * s * K)) + 3);
    for (let i = i0; i <= i1; i++) { c.fillStyle = i % 2 ? '#2f8a3f' : '#35964a'; c.fillRect(X(-3), Y(i * 5.25), (W + 6) * s, 5.25 * s * K + 1); }
    if (grassPat) { c.fillStyle = grassPat; c.fillRect(X(-6), Y(-6.5), (W + 12) * s, (L + 13) * s * K); }
    // panneaux publicitaires
    const bh = 1.5 * s * K;
    c.fillStyle = '#0f172a'; c.fillRect(X(-5.2), Y(-6), 1.1 * s, (L + 12) * s * K); c.fillRect(X(W + 4.1), Y(-6), 1.1 * s, (L + 12) * s * K);
    c.fillRect(X(-5.2), Y(-5.6), (W + 10.4) * s, bh); c.fillRect(X(-5.2), Y(L + 4.6), (W + 10.4) * s, bh);
    c.fillStyle = S.cfg.nous.c1;
    for (let x = -3; x < W + 3; x += 14) { c.fillRect(X(x), Y(-5.6) + 2, 6 * s, bh - 4); c.fillRect(X(x + 7), Y(L + 4.6) + 2, 6 * s, bh - 4); }
    if (s > 8) {
      c.fillStyle = '#e2e8f0'; c.font = `800 ${Math.round(s * .9)}px "Barlow Condensed",system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let x = -3; x < W + 3; x += 14) { c.fillText('ONZE', X(x + 10), Y(-5.6) + bh / 2); c.fillText('ONZE', X(x + 3), Y(L + 4.6) + bh / 2); }
      c.textBaseline = 'alphabetic';
    }
    // lignes
    c.strokeStyle = 'rgba(255,255,255,.88)'; c.lineWidth = Math.max(1.5, s * .12);
    const rect = (x0, y0, x1, y1) => c.strokeRect(X(x0), Y(y0), (x1 - x0) * s, (y1 - y0) * s * K);
    rect(0, 0, W, L);
    c.beginPath(); c.moveTo(X(0), Y(L / 2)); c.lineTo(X(W), Y(L / 2)); c.stroke();
    c.beginPath(); c.ellipse(X(34), Y(L / 2), 9.15 * s, 9.15 * s * K, 0, 0, 7); c.stroke();
    rect(13.84, 0, 54.16, 16.5); rect(24.84, 0, 43.16, 5.5);
    rect(13.84, L - 16.5, 54.16, L); rect(24.84, L - 5.5, 43.16, L);
    c.fillStyle = '#fff';
    for (const yy of [11, L - 11, L / 2]) { c.beginPath(); c.arc(X(34), Y(yy), Math.max(1.5, s * .15), 0, 7); c.fill(); }
    c.beginPath(); c.ellipse(X(34), Y(11), 9.15 * s, 9.15 * s * K, 0, .93, Math.PI - .93); c.stroke();
    c.beginPath(); c.ellipse(X(34), Y(L - 11), 9.15 * s, 9.15 * s * K, 0, Math.PI + .93, 2 * Math.PI - .93); c.stroke();
    for (const [x, y, a0] of [[0, 0, 0], [W, 0, Math.PI / 2], [0, L, -Math.PI / 2], [W, L, Math.PI]]) { c.beginPath(); c.ellipse(X(x), Y(y), s, s * K, 0, a0, a0 + Math.PI / 2); c.stroke(); }
    // drapeaux de coin
    for (const [x, y] of [[0, 0], [W, 0], [0, L], [W, L]]) {
      const px = X(x), py = Y(y); if (px < -20 || px > cw + 20 || py < -40 || py > ch + 20) continue;
      c.strokeStyle = '#e5e7eb'; c.lineWidth = 2; c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - 1.5 * s); c.stroke();
      c.fillStyle = '#facc15'; c.beginPath(); c.moveTo(px, py - 1.5 * s); c.lineTo(px + (x ? -1 : 1) * .7 * s, py - 1.3 * s); c.lineTo(px, py - 1.1 * s); c.fill();
    }
  }
  function but(X, Y, s, gy, dir) {
    const c = ctx, zs = s * HZ, yb = gy + dir * 2, zb = GH * .8;
    const P = (x, y, z) => [X(x), Y(y) - z * zs];
    const net = S.goalNet && S.goalNet.top === (dir < 0) ? S.goalNet : null;
    if (net && net.t > 0) net.t -= 1 / 90;
    const bul = net ? Math.max(0, net.t) : 0;
    c.save(); c.lineWidth = 1; c.strokeStyle = 'rgba(255,255,255,.42)';
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); const q0 = P(GX0, gy, 0), q1 = P(GX1, gy, 0), q2 = P(GX1, yb, 0), q3 = P(GX0, yb, 0);
    c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); c.lineTo(q2[0], q2[1]); c.lineTo(q3[0], q3[1]); c.fill();
    const seg = pts => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.stroke(); };
    for (let i = 0; i <= 14; i++) {
      const x = GX0 + (GX1 - GX0) * i / 14, bump = net ? bul * 1.1 * Math.exp(-((x - net.x) * (x - net.x)) / 2) : 0;
      seg([P(x, gy, GH), P(x, yb + dir * bump, zb), P(x, yb + dir * bump * .6, 0)]);
    }
    for (let j = 1; j <= 5; j++) { const z = zb * j / 6; seg([P(GX0, yb, z), P(GX1, yb, z)]); }
    for (let j = 1; j <= 2; j++) { const t = j / 3, z = GH - (GH - zb) * t; seg([P(GX0, gy + dir * 2 * t, z), P(GX1, gy + dir * 2 * t, z)]); }
    for (const x of [GX0, GX1]) seg([P(x, gy, GH), P(x, yb, zb), P(x, yb, 0)]);
    c.strokeStyle = '#fff'; c.lineWidth = Math.max(2.5, s * .16); c.lineCap = 'round';
    seg([P(GX0, gy, 0), P(GX0, gy, GH), P(GX1, gy, GH), P(GX1, gy, 0)]);
    c.restore();
  }
  function joueur(p, x, y, s) {
    const c = ctx, h = 2.05 * s * HZ;
    const tm = p.team === 0 ? S.cfg.nous : S.cfg.adv;
    let c1 = tm.c1, c2 = tm.c2;
    if (p.gk) { c1 = p.team === 0 ? '#a3e635' : '#f59e0b'; c2 = '#111827'; }
    const jz = (p.jz || 0) * s * HZ;
    // ombres croisées des projecteurs
    c.fillStyle = 'rgba(0,0,0,.14)';
    c.beginPath(); c.ellipse(x - s * .42, y + s * .04, s * .6, s * .15, -.32, 0, 7); c.fill();
    c.beginPath(); c.ellipse(x + s * .42, y + s * .04, s * .6, s * .15, .32, 0, 7); c.fill();
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, y, s * .42, s * .17, 0, 0, 7); c.fill();
    if (p.user) {
      const pul = 1 + Math.sin(S.t * 6) * .06;
      c.strokeStyle = '#facc15'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, s * .85 * pul, s * .34 * pul, 0, 0, 7); c.stroke();
    }
    if (S.ball.owner === p && !p.user) { c.strokeStyle = p.team === 1 ? 'rgba(248,113,113,.85)' : 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, s * .72, s * .29, 0, 0, 7); c.stroke(); }
    c.save(); c.translate(x, y - jz);
    if (p.dive > 0 || p.lay > 0) { const hi = p.diveH === 'haut' && p.dive > 0; c.translate(0, -(hi ? h * .5 : h * .25) * (p.dive > 0 ? 1 : .2)); c.rotate((p.dvx >= 0 ? 1 : -1) * 1.35); }
    else if (p.slide > 0) c.rotate((p.fx >= 0 ? 1 : -1) * .95);
    const ph = Math.sin(p.run * 3), lw = Math.max(2.2, s * .19);
    c.lineCap = 'round';
    c.strokeStyle = '#1f2937'; c.lineWidth = lw * 1.05;
    c.beginPath(); c.moveTo(-s * .13, -h * .45); c.lineTo(-s * .15 + ph * s * .24, -h * .03); c.stroke();
    c.beginPath(); c.moveTo(s * .13, -h * .45); c.lineTo(s * .15 - ph * s * .24, -h * .03); c.stroke();
    c.strokeStyle = p.skin; c.lineWidth = lw * .8;
    c.beginPath(); c.moveTo(-s * .13, -h * .45); c.lineTo(-s * .14 + ph * s * .14, -h * .26); c.stroke();
    c.beginPath(); c.moveTo(s * .13, -h * .45); c.lineTo(s * .14 - ph * s * .14, -h * .26); c.stroke();
    c.fillStyle = p.team === 0 ? '#0f172a' : '#f1f5f9'; if (p.gk) c.fillStyle = '#111827';
    rr(-s * .28, -h * .56, s * .56, h * .15, s * .06); c.fill();
    const g = c.createLinearGradient(-s * .34, 0, s * .34, 0); g.addColorStop(0, c1); g.addColorStop(1, shade(c1, -38));
    c.fillStyle = g; rr(-s * .34, -h * .87, s * .68, h * .35, s * .13); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = c2; c.fillRect(-s * .34, -h * .76, s * .68, h * .045);
    c.strokeStyle = c1; c.lineWidth = lw * .9;
    const up = p.dive > 0 || p.jump > 0, hy = -h * (up ? 1.08 : .58);
    c.beginPath(); c.moveTo(-s * .31, -h * .8); c.lineTo(-s * .44 - (up ? 0 : ph * s * .12), hy); c.stroke();
    c.beginPath(); c.moveTo(s * .31, -h * .8); c.lineTo(s * .44 + (up ? 0 : ph * s * .12), hy); c.stroke();
    if (p.gk) { c.fillStyle = '#f8fafc'; c.beginPath(); c.arc(-s * .44, hy, s * .09, 0, 7); c.arc(s * .44, hy, s * .09, 0, 7); c.fill(); }
    c.fillStyle = p.skin; c.beginPath(); c.arc(0, -h * .96, s * .21, 0, 7); c.fill();
    c.fillStyle = '#1c1917'; c.beginPath(); c.arc(0, -h * 1.0, s * .21, Math.PI * 1.05, Math.PI * 1.95); c.fill();
    if (s > 9) { c.fillStyle = c2; c.font = `800 ${Math.round(s * .34)}px "Barlow Condensed",system-ui,sans-serif`; c.textAlign = 'center'; c.fillText(p.num, 0, -h * .6); }
    c.restore();
  }
  function balle(X, Y, s) {
    const c = ctx, b = S.ball, x = X(b.x), y = Y(b.y), r = Math.max(3.3, s * .23);
    const sp = Math.hypot(b.vx, b.vy), tr = b.trail;
    if (!b.owner && sp > 8 && tr.length >= 9) { // traînée
      const n = tr.length / 3, a0 = Math.min(1, (sp - 8) / 12);
      c.lineCap = 'round';
      for (let i = 1; i < n; i++) {
        const k = i / n; c.strokeStyle = b.shot ? `rgba(255,236,170,${(k * .5 * a0).toFixed(3)})` : `rgba(255,255,255,${(k * .35 * a0).toFixed(3)})`;
        c.lineWidth = r * 1.6 * k;
        c.beginPath(); c.moveTo(X(tr[i * 3 - 3]), Y(tr[i * 3 - 2]) - tr[i * 3 - 1] * s * HZ - r * .7); c.lineTo(X(tr[i * 3]), Y(tr[i * 3 + 1]) - tr[i * 3 + 2] * s * HZ - r * .7); c.stroke();
      }
    }
    const k = 1 / (1 + Math.max(0, b.z) * .22);
    c.fillStyle = `rgba(0,0,0,${(.38 * k).toFixed(3)})`; c.beginPath(); c.ellipse(x + b.z * s * .18, y, r * 1.1 * k, r * .45 * k, 0, 0, 7); c.fill();
    const by = y - b.z * s * HZ - r * .7;
    const g = c.createRadialGradient(x - r * .35, by - r * .35, r * .1, x, by, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#b8c2d0');
    c.fillStyle = g; c.beginPath(); c.arc(x, by, r, 0, 7); c.fill();
    c.fillStyle = '#111827';
    for (let i = 0; i < 3; i++) { const a = b.rot + i * 2.1; if (Math.sin(a) < -.2) continue; c.beginPath(); c.arc(x + Math.cos(a) * r * .5, by + Math.sin(a * .7) * r * .25, r * .26, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(15,23,42,.5)'; c.lineWidth = 1; c.beginPath(); c.arc(x, by, r, 0, 7); c.stroke();
  }
  function hud(X, Y, s) {
    const c = ctx, u = S.user, b = S.ball, sp = S.sp, D = S.D;
    // nom du joueur au-dessus de lui
    const ux = X(u.x), uy = Y(u.y) - 2.05 * s * HZ - (u.jz || 0) * s - s * .5;
    const nm = nomCourt(u.nom);
    c.font = '700 12px Barlow,system-ui,sans-serif'; c.textAlign = 'center';
    const w = c.measureText(nm).width + 12;
    c.fillStyle = 'rgba(2,6,23,.72)'; rr(ux - w / 2, uy - 26, w, 17, 8); c.fill();
    c.fillStyle = '#facc15'; c.fillText(nm, ux, uy - 13.5);
    c.beginPath(); c.moveTo(ux - 5, uy - 8); c.lineTo(ux + 5, uy - 8); c.lineTo(ux, uy - 2); c.fill();
    // tir en jeu ouvert : viseur sur le but + jauge de puissance
    if (!sp && b.owner === u && S.aimX != null && Math.hypot(34 - u.x, u.y) < 34) {
      const pw = S.charge || .75, tz = cl(.3 + .55 + (pw - .75) * 2.4, .15, 3.2);
      viseur(X(S.aimX), Y(0) - tz * s * HZ, s, S.charge > 0 ? 1 : .45);
      if (S.charge > 0) {
        c.save(); c.strokeStyle = 'rgba(255,255,255,.45)'; c.setLineDash([3, 6]); c.lineWidth = 2;
        const dx = S.aimX - b.x, dy = -b.y, dm = Math.hypot(dx, dy) || 1, l = Math.min(dm, 9);
        c.beginPath(); c.moveTo(X(b.x), Y(b.y)); c.lineTo(X(b.x + dx / dm * l), Y(b.y + dy / dm * l)); c.stroke(); c.restore();
        jauge(ux, Y(u.y), s, S.charge);
      }
    }
    if (sp && (sp.k === 'pen' || sp.k === 'cf') && sp.phase !== 'flight') {
      const ax = sp.ax + Math.sin(S.t * 2.1) * sp.wob, ay = sp.ay + Math.cos(S.t * 1.7) * sp.wob * .6;
      const tx = 34 + ax * 3.35, tz = .15 + ay * 2.15;
      // trajectoire prévue (plus ou moins longue selon l'aide)
      const pw = sp.phase === 'charge' ? sp.pw : .75, pen = sp.k === 'pen';
      const v = pen ? 15 + pw * 15 : 18 + pw * 11, spin = pen ? 0 : sp.spin * 10, gm = pen ? 1 : 1.55;
      const trj = traj(b.x, b.y, .05, tx, 0, tz, v, spin, gm), frac = D.aide >= .5 ? 1 : D.aide > 0 ? .55 : .3, n = 22;
      c.fillStyle = 'rgba(255,255,255,.8)';
      for (let i = 1; i <= n * frac; i++) {
        const t = trj.T * i / n, px = b.x + trj.vx * t + .5 * trj.spx * t * t, py = b.y + trj.vy * t + .5 * trj.spy * t * t, pz = .05 + trj.vz * t - 4.9 * gm * t * t;
        c.beginPath(); c.arc(X(px), Y(py) - pz * s * HZ, 2.2, 0, 7); c.fill();
      }
      viseur(X(tx), Y(0) - tz * s * HZ, s, 1);
      if (sp.phase === 'charge') jauge(ux, Y(u.y), s, sp.pw);
      if (!pen && sp.phase === 'charge' && Math.abs(sp.spin) > .05) { c.fillStyle = '#facc15'; c.font = '800 14px "Barlow Condensed",system-ui'; c.fillText(sp.spin < 0 ? '↺ EFFET' : 'EFFET ↻', ux, Y(u.y) + 20); }
    }
    // gardien : flèches de plongeon et point d'impact (difficultés faciles)
    if (u.gk && DEFT[S.type]) {
      if (sp && sp.k === 'pgb' && sp.phase !== 'flight' && u.dive <= 0) {
        c.fillStyle = 'rgba(255,255,255,.6)'; const yy = Y(u.y) - s * 1.1;
        for (const d of [-1, 1]) { const xx = ux + d * s * 1.5; c.beginPath(); c.moveTo(xx + d * 9, yy); c.lineTo(xx - d * 2, yy - 9); c.lineTo(xx - d * 2, yy + 9); c.fill(); }
      }
      if (D.aide >= .8 && b.shot && b.shotTeam === 1) {
        const im = impact(L); if (im && im.x > GX0 - 2 && im.x < GX1 + 2) {
          const px = X(im.x), py = Y(L) - cl(im.z, 0, 3) * s * HZ;
          c.strokeStyle = '#f87171'; c.lineWidth = 2.5; c.beginPath(); c.arc(px, py, s * .45, 0, 7); c.stroke();
          c.beginPath(); c.moveTo(px - s * .7, py); c.lineTo(px + s * .7, py); c.moveTo(px, py - s * .7); c.lineTo(px, py + s * .7); c.stroke();
        }
      }
    }
  }
  function nomCourt(n) { n = (n || '').trim(); if (!n) return 'TOI'; if (n.length <= 12) return n.toUpperCase(); const p = n.split(/\s+/); return (p.length > 1 ? p[0][0] + '. ' + p[p.length - 1] : n.slice(0, 12)).toUpperCase(); }
  function viseur(x, y, s, a) {
    const c = ctx, r = Math.max(7, s * .42), pul = 1 + Math.sin(S.t * 8) * .08;
    c.save(); c.globalAlpha = a; c.strokeStyle = '#facc15'; c.lineWidth = 2.5;
    c.beginPath(); c.arc(x, y, r * pul, 0, 7); c.stroke();
    c.beginPath(); c.moveTo(x - r * 1.6, y); c.lineTo(x - r * .5, y); c.moveTo(x + r * .5, y); c.lineTo(x + r * 1.6, y); c.moveTo(x, y - r * 1.6); c.lineTo(x, y - r * .5); c.moveTo(x, y + r * .5); c.lineTo(x, y + r * 1.6); c.stroke();
    c.fillStyle = '#facc15'; c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); c.restore();
  }
  function jauge(x, y, s, pw) {
    const c = ctx, H = 54, Wd = 10, bx = x + s * .9 + 6, by = y - 2.05 * s * HZ;
    c.fillStyle = 'rgba(2,6,23,.75)'; rr(bx - 2, by - 2, Wd + 4, H + 4, 5); c.fill();
    const f = cl((pw - .3) / (1.15 - .3), 0, 1);
    c.fillStyle = pw < .6 ? '#38bdf8' : pw <= .95 ? '#4ade80' : '#f87171';
    c.fillRect(bx, by + H * (1 - f), Wd, H * f);
    const ty = by + H * (1 - (.95 - .3) / .85); c.fillStyle = '#fff'; c.fillRect(bx - 3, ty - 1, Wd + 6, 2);
  }
  function fleche(px, py, col) {
    const m = 16, top = 78, c = ctx;
    if (px >= 0 && px <= cw && py >= top - 10 && py <= ch) return;
    const cx = cl(px, m, cw - m), cy = cl(py, top, ch - m), a = Math.atan2(py - cy, px - cx);
    c.save(); c.translate(cx, cy); c.rotate(a); c.fillStyle = col; c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(13, 0); c.lineTo(-7, -9); c.lineTo(-2, 0); c.lineTo(-7, 9); c.closePath(); c.stroke(); c.fill(); c.restore();
  }
  function banner(rdt) {
    const c = ctx; S.msgT += rdt; const k = Math.min(1, S.msgT * 4);
    const good = S.resultat === 'recup' || S.resultat === 'relance_ok' || S.resultat === 'tenu' || S.resultat === 'ok' || (S.resultat === 'arret' && S.user.gk);
    const col = S.resultat === 'but' ? '#facc15' : S.resultat === 'contre' ? '#f87171' : good ? '#4ade80' : '#ffffff';
    const y0 = ch * .3, hB = 86;
    const g = c.createLinearGradient(0, y0, 0, y0 + hB); g.addColorStop(0, 'rgba(2,6,23,0)'); g.addColorStop(.25, `rgba(2,6,23,${(.7 * k).toFixed(3)})`); g.addColorStop(.75, `rgba(2,6,23,${(.7 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(2,6,23,0)');
    c.fillStyle = g; c.fillRect(0, y0, cw, hB);
    c.fillStyle = col; c.fillRect(cw / 2 - 60 * k, y0 + 14, 120 * k, 3);
    c.save(); c.textAlign = 'center'; c.globalAlpha = k;
    c.font = `800 ${Math.round(30 + 14 * k)}px "Barlow Condensed",system-ui,sans-serif`; c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.5)';
    c.strokeText(S.msg, cw / 2, y0 + 55); c.fillStyle = col; c.fillText(S.msg, cw / 2, y0 + 55);
    c.font = '600 15px Barlow,system-ui,sans-serif'; c.fillStyle = '#e2e8f0'; c.fillText(S.sub2, cw / 2, y0 + 77); c.restore();
  }
  function rr(x, y, w, h, r) { const c = ctx; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function shade(hex, p) {
    if (!hex || hex[0] !== '#') return hex || '#888';
    if (hex.length === 4) hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
    const n = parseInt(hex.slice(1), 16), r = (n >> 16) + p, g = (n >> 8 & 255) + p, b = (n & 255) + p;
    return 'rgb(' + cl(r, 0, 255) + ',' + cl(g, 0, 255) + ',' + cl(b, 0, 255) + ')';
  }
  return { demarrer, abandon, pause, resize, setSon, types: ['attaque','defense','gardien','relance','penalty','penalty_gb','coupfranc','corner'], get son() { return Son.on; }, _dbg: dbg };
})();
