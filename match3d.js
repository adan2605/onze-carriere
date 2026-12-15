// ===== Onze Carrière : match complet en 3D (Three.js) =====
// Tu contrôles ton joueur pendant tout le match ; les 21 autres sont gérés par l'IA.
// Repère : x = longueur (-52.5..52.5), z = largeur (-34..34), y = hauteur. T[t].dir = sens d'attaque (+1/-1).
const Match3D = (() => {
  const HL = 52.5, HW = 34, GW2 = 3.66, GH = 2.44;
  const R = Math.random, cl = (v, a, b) => v < a ? a : v > b ? b : v, gs = () => (R() + R() + R() - 1.5) / 1.5;
  const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  let built = false, ren, scene, cam, view, S = null, raf = 0, last = 0, W = 0, H = 0, bound = false;
  const G3 = {}, look = { x: 0, y: 0, z: 0 };
  let ballMesh, ballShadow, userRing, targetRing, label, labelCtx, labelTex, crowdTex, flash;
  const inp = { jx: 0, jy: 0, jid: null, ox: 0, oy: 0, b: { a: 0, b: 0, c: 0, d: 0 }, e: { a: 0, b: 0, c: 0, d: 0 }, rb: 0, rc: 0, tb: 0, hold: 0, keys: {}, idle: 0 };
  const dispo = () => typeof THREE !== 'undefined';

  // ---------- sons (WebAudio synthétisé) ----------
  const Son = { ctx: null, crowd: null,
    on() { try { return localStorage.getItem('onze-son') !== '0'; } catch (_) { return true; } },
    init() { if (this.ctx || !this.on()) return; try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.foule(); } catch (_) { this.ctx = null; } },
    bruit(dur) { const c = this.ctx, b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; return s; },
    foule() { const c = this.ctx; const s = this.bruit(2); s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = .6; const g = c.createGain(); g.gain.value = .035; s.connect(f); f.connect(g); g.connect(c.destination); s.start(); this.crowd = g; },
    clameur(v, t) { if (!this.ctx || !this.crowd || !this.on()) return; const g = this.crowd.gain, n = this.ctx.currentTime; g.cancelScheduledValues(n); g.setValueAtTime(g.value, n); g.linearRampToValueAtTime(v, n + .3); g.linearRampToValueAtTime(.035, n + t); },
    frappe(f) { if (!this.ctx || !this.on()) return; const c = this.ctx, s = this.bruit(.08), fl = c.createBiquadFilter(), g = c.createGain(); fl.type = 'lowpass'; fl.frequency.value = 600 + f * 900; g.gain.setValueAtTime(.5 * f + .15, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + .08); s.connect(fl); fl.connect(g); g.connect(c.destination); s.start(); },
    sifflet(n) { if (!this.ctx || !this.on()) return; const c = this.ctx; for (let i = 0; i < (n || 1); i++) { const o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain(), t0 = c.currentTime + i * .45; o.frequency.value = 2900; l.frequency.value = 28; lg.gain.value = 120; l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.12, t0 + .02); g.gain.setValueAtTime(.12, t0 + (n > 1 && i === n - 1 ? .8 : .3)); g.gain.linearRampToValueAtTime(0, t0 + (n > 1 && i === n - 1 ? .85 : .35)); o.connect(g); g.connect(c.destination); o.start(t0); l.start(t0); o.stop(t0 + 1); l.stop(t0 + 1); } },
    stop() { try { if (this.ctx) this.ctx.close(); } catch (_) {} this.ctx = null; this.crowd = null; }
  };

  // ---------- textures ----------
  // ---------- rendu graphique (v2 : PBR, ombres, stade en cuvette) ----------
  const Q = { haut: (() => { try { const v = localStorage.getItem('onze-gfx'); if (v) return v === 'haut'; } catch (_) {} return !((navigator.hardwareConcurrency || 8) <= 4 && /Android/i.test(navigator.userAgent)); })() };
  let keyLight = null, ledTex = [], userMarker = null;
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function lin(c) { const k = new THREE.Color(c); k.convertSRGBToLinear(); return k; }
  function M(c, o) { return Q.haut ? new THREE.MeshStandardMaterial(Object.assign({ color: lin(c), roughness: .78, metalness: 0 }, o || {})) : new THREE.MeshLambertMaterial(Object.assign({ color: lin(c) }, o ? Object.fromEntries(['map', 'side', 'transparent', 'opacity'].filter(k => o[k] !== undefined).map(k => [k, o[k]])) : {})); }
  function MB(c, o) { return new THREE.MeshBasicMaterial(Object.assign({ color: lin(c), toneMapped: false }, o || {})); }
  function srgb(t) { t.encoding = THREE.sRGBEncoding; return t; }
  function texPelouse() {
    const c = canvas(2048, 1442), g = c.getContext('2d'), k = 2048 / 125, X = x => (x + 62.5) * k, Y = z => (z + 44) * k;
    g.fillStyle = '#25692b'; g.fillRect(0, 0, c.width, c.height);
    // bandes de tonte (longueur) + damier léger (largeur)
    for (let i = 0; i < 24; i++) { const x0 = -62.5 + i * 5.25; const gr = g.createLinearGradient(X(x0), 0, X(x0 + 5.25), 0); const a = i % 2 ? ['#2f7a33', '#2c7531'] : ['#24672a', '#226327']; gr.addColorStop(0, a[0]); gr.addColorStop(1, a[1]); g.fillStyle = gr; g.fillRect(X(x0), 0, 5.25 * k + 1, c.height); }
    for (let j = 0; j < 9; j++) { g.fillStyle = j % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.03)'; g.fillRect(0, Y(-44 + j * 9.8), c.width, 9.8 * k); }
    // brins d'herbe
    for (let i = 0; i < 60000; i++) { const x = R() * c.width, y = R() * c.height, l = R() < .5; g.strokeStyle = l ? `rgba(190,255,170,${R() * .07})` : `rgba(0,30,0,${R() * .1})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - .5) * 2, y - 2 - R() * 3); g.stroke(); }
    // usure devant les buts et au rond central
    const usure = (x, z, r) => { const gr = g.createRadialGradient(X(x), Y(z), 0, X(x), Y(z), r * k); gr.addColorStop(0, 'rgba(120,105,60,.22)'); gr.addColorStop(1, 'rgba(120,105,60,0)'); g.fillStyle = gr; g.fillRect(X(x) - r * k, Y(z) - r * k, 2 * r * k, 2 * r * k); };
    usure(-50, 0, 6); usure(50, 0, 6); usure(-41.5, 0, 3); usure(41.5, 0, 3); usure(0, 0, 4);
    // lignes
    g.strokeStyle = 'rgba(250,250,245,.95)'; g.lineWidth = .12 * k; g.fillStyle = 'rgba(250,250,245,.95)';
    const rect = (x, z, w, h) => g.strokeRect(X(x), Y(z), w * k, h * k);
    rect(-52.5, -34, 105, 68);
    g.beginPath(); g.moveTo(X(0), Y(-34)); g.lineTo(X(0), Y(34)); g.stroke();
    g.beginPath(); g.arc(X(0), Y(0), 9.15 * k, 0, 7); g.stroke();
    g.beginPath(); g.arc(X(0), Y(0), .25 * k, 0, 7); g.fill();
    for (const s of [-1, 1]) {
      const xb = s * 52.5;
      rect(Math.min(xb, xb - s * 16.5), -20.16, 16.5, 40.32); rect(Math.min(xb, xb - s * 5.5), -9.16, 5.5, 18.32);
      const sx = s * (52.5 - 11); g.beginPath(); g.arc(X(sx), Y(0), .25 * k, 0, 7); g.fill();
      g.save(); g.beginPath(); g.rect(s < 0 ? X(-36) : 0, 0, s < 0 ? c.width : X(36), c.height); g.clip();
      g.beginPath(); g.arc(X(sx), Y(0), 9.15 * k, 0, 7); g.stroke(); g.restore();
      for (const zz of [-34, 34]) { g.beginPath(); g.arc(X(xb), Y(zz), 1 * k, zz < 0 ? (s < 0 ? 0 : Math.PI / 2) : (s < 0 ? -Math.PI / 2 : Math.PI), zz < 0 ? (s < 0 ? Math.PI / 2 : Math.PI) : (s < 0 ? 0 : Math.PI * 1.5)); g.stroke(); }
    }
    const t = srgb(new THREE.CanvasTexture(c)); t.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy()); return t;
  }
  function texDetail() {
    const c = canvas(256, 256), g = c.getContext('2d');
    for (let i = 0; i < 2600; i++) { const x = R() * 256, y = R() * 256; g.strokeStyle = R() < .75 ? `rgba(0,20,0,${.25 + R() * .3})` : `rgba(120,200,110,${.1 + R() * .12})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - .5) * 2, y - 3 - R() * 3); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(90, 64); t.anisotropy = 4; return t;
  }
  function texFoule(a, b2) {
    const c = canvas(512, 512), g = c.getContext('2d');
    g.fillStyle = '#10141c'; g.fillRect(0, 0, 512, 512);
    const sieges = [a, b2, '#1f2937'];
    const hab = ['#e5e7eb', '#d6453d', '#2d63c8', '#f2c94c', '#111827', '#6b7280', '#3fae5a', a, a, b2, '#f97316', '#7c3aed'];
    const peaux = ['#f1c7a5', '#d9a47a', '#a8714a', '#7a4a2a', '#e8b896'];
    for (let y = 0; y < 512; y += 16) {
      g.fillStyle = '#0b0f16'; g.fillRect(0, y + 13, 512, 3);
      for (let x = 0; x < 512; x += 10) {
        g.fillStyle = sieges[((x / 10 | 0) + (y / 16 | 0) * 3) % 23 < 18 ? 2 : (x / 40 | 0) % 2]; g.fillRect(x + 1, y + 7, 8, 6);
        if (R() < .14) continue;
        const ox = x + (R() - .5) * 2, oy = y + (R() - .5) * 2;
        g.fillStyle = hab[R() * hab.length | 0]; g.beginPath(); g.ellipse(ox + 5, oy + 10, 4.2, 4.5, 0, 0, 7); g.fill();
        g.fillStyle = peaux[R() * peaux.length | 0]; g.beginPath(); g.arc(ox + 5, oy + 4, 2.6, 0, 7); g.fill();
        if (R() < .08) { g.fillStyle = a; g.fillRect(ox + 1, oy - 4, 8, 3); }
      }
    }
    const t = srgb(new THREE.CanvasTexture(c)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  }
  function texLED() {
    const c = canvas(2048, 64), g = c.getContext('2d');
    const m = [['ONZE CARRIÈRE', '#06142b', '#ffd23f'], ['VOLTA ÉNERGIE', '#c81e3a', '#ffffff'], ['NORDIC AIR', '#0e7490', '#ffffff'], ['KIWIX', '#15803d', '#ffffff'], ['ORBITA MOBILE', '#1e1b4b', '#38bdf8'], ['BRASSERIE DU NORD', '#78350f', '#fde68a'], ['ONZE', '#111827', '#ffd23f'], ['PIXELSPORT', '#9d174d', '#ffffff']];
    m.forEach((x, i) => { g.fillStyle = x[1]; g.fillRect(i * 256, 0, 256, 64); g.fillStyle = 'rgba(255,255,255,.06)'; for (let y = 0; y < 64; y += 3) g.fillRect(i * 256, y, 256, 1); g.fillStyle = x[2]; g.font = '800 32px "Barlow Condensed",Arial'; g.textAlign = 'center'; g.fillText(x[0], i * 256 + 128, 44); });
    const t = srgb(new THREE.CanvasTexture(c)); t.wrapS = THREE.RepeatWrapping; return t;
  }
  function texVitres() {
    const c = canvas(512, 64), g = c.getContext('2d'); g.fillStyle = '#0d1320'; g.fillRect(0, 0, 512, 64);
    for (let x = 4; x < 512; x += 16) { g.fillStyle = R() < .8 ? `rgba(255,${220 + R() * 30 | 0},${160 + R() * 60 | 0},${.5 + R() * .5})` : '#1a2234'; g.fillRect(x, 14, 12, 34); }
    const t = srgb(new THREE.CanvasTexture(c)); t.wrapS = THREE.RepeatWrapping; return t;
  }
  function texBallon() {
    const c = canvas(512, 256), g = c.getContext('2d'); g.fillStyle = '#f8fafc'; g.fillRect(0, 0, 512, 256);
    const pent = (x, y, r) => { g.fillStyle = '#0f172a'; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 - 1.57; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); };
    for (let i = 0; i < 5; i++) { pent(51 + i * 102, 50, 22); pent(i * 102, 128, 26); pent(102 + i * 102, 128, 26); pent(51 + i * 102, 206, 22); }
    pent(0, 0, 40); pent(256, 0, 40); pent(512, 0, 40); pent(0, 256, 40); pent(256, 256, 40); pent(512, 256, 40);
    g.strokeStyle = 'rgba(15,23,42,.25)'; g.lineWidth = 2; for (let x = 0; x < 512; x += 51) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 25, 256); g.stroke(); }
    return srgb(new THREE.CanvasTexture(c));
  }
  function texRond(col, soft) {
    const c = canvas(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, col); gr.addColorStop(soft ? .15 : .55, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  function texMaillot(c1, c2, num, gk) {
    const c = canvas(256, 128), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, c1); gr.addColorStop(1, c1); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    g.fillStyle = 'rgba(0,0,0,.12)'; for (let x = 0; x < 256; x += 8) g.fillRect(x, 0, 3, 128);
    g.fillStyle = c2; g.fillRect(0, 0, 256, 8); g.fillRect(30, 0, 8, 128); g.fillRect(154, 0, 8, 128); // col + bandes latérales
    g.globalAlpha = .9; g.font = '800 64px "Barlow Condensed",Arial'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.35)';
    g.strokeText(num, 192, 98); g.fillStyle = c2; g.fillText(num, 192, 98);
    g.font = '800 26px "Barlow Condensed",Arial'; g.fillText(num, 76, 52);
    g.beginPath(); g.arc(50, 40, 7, 0, 7); g.fill(); g.globalAlpha = 1;
    const t = srgb(new THREE.CanvasTexture(c)); return t;
  }

  // ---------- construction du stade ----------
  function quad(len, run, rise, y0, d0, mat, rx, ry) {
    const g = new THREE.BufferGeometry(), h = len / 2;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-h, y0, d0, h, y0, d0, h, y0 + rise, d0 + run, -h, y0 + rise, d0 + run], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, rx, 0, rx, ry, 0, ry], 2));
    g.setIndex([0, 2, 1, 0, 3, 2]); g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }
  function construire() {
    view = document.getElementById('v3d');
    ren = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    ren.setPixelRatio(Math.min(devicePixelRatio || 1, Q.haut ? 1.6 : 1));
    ren.outputEncoding = THREE.sRGBEncoding; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = .92;
    ren.shadowMap.enabled = Q.haut; ren.shadowMap.type = THREE.PCFShadowMap;
    view.appendChild(ren.domElement);
    scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x0a1222, 170, 460);
    cam = new THREE.PerspectiveCamera(32, 1, .3, 900);
    // ciel nocturne
    const ciel = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: new THREE.Color(0x01030a) }, b: { value: new THREE.Color(0x1a2a4a) } },
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 a; uniform vec3 b; varying float h; void main(){ gl_FragColor = vec4(mix(b, a, smoothstep(-0.05, 0.5, h)), 1.0); }' }));
    scene.add(ciel); G3.ciel = ciel;
    const sp = []; for (let i = 0; i < 500; i++) { const t = R() * 6.283, p = .15 + R() * 1.3, r = 560; sp.push(Math.cos(t) * Math.cos(p) * r, Math.sin(p) * r, Math.sin(t) * Math.cos(p) * r); }
    const etoiles = new THREE.BufferGeometry(); etoiles.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    G3.etoiles = new THREE.Points(etoiles, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .7 })); scene.add(G3.etoiles);
    // lumières
    G3.hemi = new THREE.HemisphereLight(0xcfe0ff, 0x264d2a, .42); scene.add(G3.hemi);
    keyLight = new THREE.DirectionalLight(0xfff3dd, 1.45); keyLight.position.set(-25, 70, 35);
    if (Q.haut) { keyLight.castShadow = true; keyLight.shadow.mapSize.set(1536, 1536); const sc = keyLight.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 10; sc.far = 160; keyLight.shadow.bias = -.0006; keyLight.shadow.normalBias = .02; }
    scene.add(keyLight); scene.add(keyLight.target);
    const fill = new THREE.DirectionalLight(0xbcd2ff, .45); fill.position.set(30, 50, -40); scene.add(fill); G3.fill = fill;
    // pelouse
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(220, 170), M('#24572a', { roughness: 1 })); sol.rotation.x = -Math.PI / 2; sol.position.y = -.03; sol.receiveShadow = Q.haut; scene.add(sol);
    const pel = new THREE.Mesh(new THREE.PlaneGeometry(125, 88), M('#ffffff', { map: texPelouse(), roughness: .92 })); pel.rotation.x = -Math.PI / 2; pel.receiveShadow = Q.haut; scene.add(pel);
    if (Q.haut) { const det = new THREE.Mesh(new THREE.PlaneGeometry(125, 88), new THREE.MeshBasicMaterial({ map: texDetail(), transparent: true, opacity: .4, depthWrite: false })); det.rotation.x = -Math.PI / 2; det.position.y = .005; scene.add(det); }
    // piste autour
    const piste = new THREE.Mesh(new THREE.RingGeometry(1, 2, 4), M('#1a1f29')); piste.visible = false;
    // tribunes en cuvette
    const coulA = '#c81e3a', coulB = '#f8fafc';
    const foule = texFoule(coulA, coulB);
    const mf = (rx, ry) => { const t = foule.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return M('#ffffff', { map: t, roughness: .95, side: THREE.DoubleSide }); };
    G3.foules = [];
    const IX = HL + 8, IZ = HW + 8;
    const cote = (len, ry, px, pz) => {
      const g = new THREE.Group();
      const m1 = mf(len / 7, 3), m2 = mf(len / 7, 4); G3.foules.push(m1.map, m2.map);
      g.add(quad(len, 13, 10.5, 1.2, 0, m1, 1, 1));
      const vip = new THREE.Mesh(new THREE.BoxGeometry(len, 3.6, .4), [M('#111827'), M('#111827'), M('#111827'), M('#111827'), M('#111827'), MB('#ffffff', { map: (() => { const t = texVitres(); t.repeat.set(len / 10, 1); return t; })() })]);
      vip.position.set(0, 13.5, 13.4); g.add(vip);
      const led = texLED(); led.repeat.set(len / 60, 1); ledTex.push(led);
      const ruban = new THREE.Mesh(new THREE.PlaneGeometry(len, .9), MB('#ffffff', { map: led })); ruban.position.set(0, 11.9, 13.05); ruban.rotation.y = Math.PI; g.add(ruban);
      g.add(quad(len, 16, 14, 15.3, 13.6, m2, 1, 1));
      const mur = new THREE.Mesh(new THREE.BoxGeometry(len, 1.4, .4), M('#1e293b')); mur.position.set(0, .7, -.1); g.add(mur);
      // toit
      const toit = new THREE.Mesh(new THREE.BoxGeometry(len + 2, .6, 26), M('#0f172a', { roughness: .6, metalness: .3 })); toit.position.set(0, 34.5, 20); toit.rotation.x = .05; g.add(toit);
      const bord = new THREE.Mesh(new THREE.BoxGeometry(len + 2, 1.4, .6), M('#cbd5e1', { roughness: .4, metalness: .5 })); bord.position.set(0, 33.8, 7); g.add(bord);
      for (let x = -len / 2 + 6; x < len / 2; x += 11) { const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.6, .5, .3), MB('#fffbe8')); lamp.position.set(x, 33, 7.3); g.add(lamp); const s = new THREE.Sprite(G3.glow); s.scale.set(9, 9, 1); s.position.set(x, 33, 6.8); g.add(s); }
      for (let x = -len / 2; x <= len / 2; x += len / 5) { const col = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 34, 8), M('#334155', { metalness: .4, roughness: .5 })); col.position.set(x, 17, 30); g.add(col); }
      const dos = new THREE.Mesh(new THREE.PlaneGeometry(len, 34), M('#0b1220', { side: THREE.DoubleSide })); dos.position.set(0, 17, 30.5); g.add(dos);
      g.position.set(px, 0, pz); g.rotation.y = ry; scene.add(g);
    };
    G3.glow = new THREE.SpriteMaterial({ map: texRond('rgba(255,248,225,1)', true), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false });
    cote(2 * IX, 0, 0, IZ); cote(2 * IX, Math.PI, 0, -IZ); cote(2 * IZ, Math.PI / 2, IX, 0); cote(2 * IZ, -Math.PI / 2, -IX, 0);
    // angles (segments de cône)
    const coin = (sx, sz) => {
      const th = sx > 0 ? (sz > 0 ? 0 : Math.PI / 2) : (sz < 0 ? Math.PI : Math.PI * 1.5);
      const m1 = mf(3, 3), m2 = mf(4, 4); G3.foules.push(m1.map, m2.map);
      const c1 = new THREE.Mesh(new THREE.CylinderGeometry(13, .3, 10.5, 16, 1, true, th, Math.PI / 2), m1); c1.position.set(sx * IX, 1.2 + 5.25, sz * IZ); scene.add(c1);
      const c2 = new THREE.Mesh(new THREE.CylinderGeometry(29.6, 13.6, 14, 16, 1, true, th, Math.PI / 2), m2); c2.position.set(sx * IX, 15.3 + 7, sz * IZ); scene.add(c2);
      const rt = sx > 0 ? (sz > 0 ? Math.PI * 1.5 : 0) : (sz < 0 ? Math.PI / 2 : Math.PI);
      const toit = new THREE.Mesh(new THREE.RingGeometry(7, 33, 16, 1, rt, Math.PI / 2), M('#0f172a', { side: THREE.DoubleSide, roughness: .6, metalness: .3 })); toit.rotation.x = -Math.PI / 2; toit.position.set(sx * IX, 34.8, sz * IZ); scene.add(toit);
      const s = new THREE.Sprite(G3.glow); s.scale.set(16, 16, 1); s.position.set(sx * (IX + 4), 34, sz * (IZ + 4)); scene.add(s);
    };
    coin(1, 1); coin(1, -1); coin(-1, 1); coin(-1, -1);
    // panneaux LED au bord du terrain
    const pub = (len, x, z, ry) => { const t = texLED(); t.repeat.set(len / 30, 1); ledTex.push(t); const m = new THREE.Mesh(new THREE.BoxGeometry(len, .95, .25), [M('#0b1220'), M('#0b1220'), M('#0b1220'), M('#0b1220'), MB('#ffffff', { map: t }), M('#0b1220')]); m.position.set(x, .48, z); m.rotation.y = ry; scene.add(m); };
    pub(108, 0, -(HW + 4), 0); pub(108, 0, HW + 4, Math.PI); pub(30, -(HL + 4.5), -22, Math.PI / 2); pub(30, -(HL + 4.5), 22, Math.PI / 2); pub(30, HL + 4.5, -22, -Math.PI / 2); pub(30, HL + 4.5, 22, -Math.PI / 2);
    // bancs de touche
    for (const s of [-1, 1]) { const bk = new THREE.Group(); const abri = new THREE.Mesh(new THREE.BoxGeometry(9, 2.2, 2.2), new THREE.MeshStandardMaterial({ color: 0x9ccff0, transparent: true, opacity: .35, roughness: .1, metalness: .2 })); abri.position.y = 1.1; bk.add(abri); const banc = new THREE.Mesh(new THREE.BoxGeometry(8.4, .5, .7), M('#1e293b')); banc.position.set(0, .45, -.5); bk.add(banc); bk.position.set(s * 9, 0, -(HW + 6.3)); scene.add(bk); }
    // buts
    for (const s of [-1, 1]) {
      const g = new THREE.Group(), wm = M('#ffffff', { roughness: .3 });
      for (const z of [-GW2, GW2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, GH, 12), wm); p.position.set(0, GH / 2, z); p.castShadow = Q.haut; g.add(p); }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, GW2 * 2 + .12, 12), wm); bar.rotation.x = Math.PI / 2; bar.position.set(0, GH, 0); bar.castShadow = Q.haut; g.add(bar);
      const filet = new THREE.Group(), pts = [], D = 2, Hb = 1.6;
      for (let z = -GW2; z <= GW2 + .01; z += .16) { pts.push(0, GH, z, s * D, Hb, z, s * D, Hb, z, s * D, 0, z); }
      for (let y = 0; y <= Hb + .01; y += .16) pts.push(s * D, y, -GW2, s * D, y, GW2);
      for (let t = 0; t <= 1.001; t += .08) { const x = s * D * t, y = GH + (Hb - GH) * t; pts.push(x, y, -GW2, x, y, GW2); }
      for (const z of [-GW2, GW2]) { for (let t = 0; t <= 1.001; t += .08) { const x = s * D * t; pts.push(x, 0, z, x, GH + (Hb - GH) * t, z); } for (let y = 0; y <= GH; y += .16) { const xm = s * D * (y <= Hb ? 1 : (GH - y) / (GH - Hb)); pts.push(0, y, z, xm, y, z); } }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      filet.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xf1f5f9, transparent: true, opacity: .55 }))); g.add(filet);
      const sup = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, GW2 * 2), wm); sup.position.set(s * D, 0, 0); g.add(sup);
      g.position.x = s * HL; scene.add(g); G3['net' + s] = filet;
      for (const z of [-HW, HW]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1.5, 6), M('#e5e7eb')); f.position.set(s * HL, .75, z); scene.add(f); const fl = new THREE.Mesh(new THREE.PlaneGeometry(.45, .3), M('#ffd23f', { side: THREE.DoubleSide })); fl.position.set(s * HL, 1.35, z + .22); scene.add(fl); }
    }
    geoJoueurs();
    // ballon
    ballMesh = new THREE.Mesh(new THREE.SphereGeometry(.2, 24, 16), M('#ffffff', { map: texBallon(), roughness: .35 })); ballMesh.castShadow = Q.haut; scene.add(ballMesh);
    ballShadow = new THREE.Mesh(G3.ombre, G3.ombreM); ballShadow.rotation.x = -Math.PI / 2; ballShadow.scale.set(.5, .5, 1); scene.add(ballShadow);
    userRing = new THREE.Mesh(new THREE.RingGeometry(.6, .8, 32), MB('#ffd23f', { transparent: true, opacity: .95, depthWrite: false })); userRing.rotation.x = -Math.PI / 2; userRing.position.y = .04; scene.add(userRing);
    targetRing = new THREE.Mesh(new THREE.RingGeometry(.52, .68, 28), MB('#38bdf8', { transparent: true, opacity: .9, depthWrite: false })); targetRing.rotation.x = -Math.PI / 2; targetRing.position.y = .04; scene.add(targetRing);
    G3.ligneHJ = new THREE.Mesh(new THREE.PlaneGeometry(.14, 68), MB('#ffd23f', { transparent: true, opacity: .45, depthWrite: false })); G3.ligneHJ.rotation.x = -Math.PI / 2; G3.ligneHJ.position.y = .03; scene.add(G3.ligneHJ);
    userMarker = new THREE.Mesh(new THREE.ConeGeometry(.22, .4, 4), MB('#ffd23f')); userMarker.rotation.x = Math.PI; scene.add(userMarker);
    const lc = canvas(256, 64); labelCtx = lc.getContext('2d'); labelTex = new THREE.CanvasTexture(lc);
    label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex, depthTest: false, transparent: true, toneMapped: false })); label.scale.set(5.2, 1.3, 1); label.renderOrder = 10; scene.add(label);
    crowdTex = foule;
    built = true;
  }
  function ambiance(jour) {
    if (!G3.ciel) return; G3.jour = jour;
    const u = G3.ciel.material.uniforms;
    u.a.value.set(jour ? 0x2f6fd0 : 0x01030a); u.b.value.set(jour ? 0xd6e8f7 : 0x1a2a4a);
    G3.etoiles.visible = !jour; scene.fog.color.set(jour ? 0xb9cfe6 : 0x0a1222);
    G3.hemi.color.set(jour ? 0xdcebff : 0xcfe0ff); G3.hemi.intensity = jour ? .62 : .42;
    keyLight.color.set(jour ? 0xfff6e6 : 0xfff3dd); keyLight.intensity = jour ? 1.9 : 1.45; G3.fill.intensity = jour ? .3 : .45;
    G3.glow.opacity = jour ? .12 : 1; ren.toneMappingExposure = jour ? .88 : .92;
  }
  function etiquette(txt) {
    const g = labelCtx; g.clearRect(0, 0, 256, 64); g.font = '700 30px "Barlow Condensed",Arial'; g.textAlign = 'center';
    g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(txt, 128, 42); g.fillStyle = '#fff'; g.fillText(txt, 128, 42); labelTex.needsUpdate = true;
  }
  function setGraphismes(haut) {
    try { localStorage.setItem('onze-gfx', haut ? 'haut' : 'eco'); } catch (_) {}
  }

  // ---------- joueurs ----------
  function geoJoueurs() {
    const C = (rt, rb, h, s) => new THREE.CylinderGeometry(rt, rb, h, s || 12);
    const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n || 14);
    Object.assign(G3, {
      // torse en V : taille fine, poitrine et épaules larges (profil de révolution, aplati en profondeur)
      torse: lathe([[.001, -.29], [.15, -.285], [.152, -.2], [.158, -.08], [.185, .06], [.2, .15], [.195, .22], [.16, .27], [.08, .3], [.001, .305]], 20),
      epaule: new THREE.SphereGeometry(.078, 14, 10), cou: C(.05, .06, .13, 10),
      tete: new THREE.SphereGeometry(.112, 20, 16), machoire: new THREE.SphereGeometry(.088, 14, 10), oreille: new THREE.SphereGeometry(.026, 8, 6),
      cap: new THREE.SphereGeometry(.123, 20, 10, 0, 6.283, 0, 1.5), afro: new THREE.SphereGeometry(.15, 16, 12), nuque: new THREE.SphereGeometry(.105, 14, 8, 0, 6.283, 0, 1.2),
      short: lathe([[.001, -.12], [.19, -.12], [.185, 0], [.17, .1], [.165, .12], [.001, .12]], 18),
      cuisseS: C(.098, .11, .18, 14),
      cuisse: lathe([[.001, 0], [.094, 0], [.099, -.06], [.093, -.16], [.078, -.3], [.062, -.4], [.058, -.43], [.001, -.43]], 14),
      genou: new THREE.SphereGeometry(.05, 10, 8),
      tibia: lathe([[.001, 0], [.058, 0], [.066, -.08], [.067, -.14], [.056, -.24], [.043, -.36], [.04, -.44], [.001, -.44]], 14),
      bande: C(.06, .06, .05, 14),
      semelle: new THREE.BoxGeometry(.27, .028, .095), botte: new THREE.SphereGeometry(.07, 14, 10),
      manche: lathe([[.001, .03], [.064, .03], [.068, -.03], [.062, -.15], [.001, -.15]], 14),
      bras: lathe([[.001, 0], [.055, 0], [.058, -.05], [.053, -.13], [.045, -.2], [.001, -.2]], 12),
      avant: lathe([[.001, 0], [.046, 0], [.05, -.06], [.044, -.15], [.035, -.25], [.001, -.25]], 12),
      main: new THREE.SphereGeometry(.042, 10, 8), gant: new THREE.SphereGeometry(.06, 10, 8),
      nez: new THREE.ConeGeometry(.02, .05, 8), oeil: new THREE.SphereGeometry(.013, 8, 6), sourcil: new THREE.BoxGeometry(.012, .008, .04),
      ombre: new THREE.PlaneGeometry(1.2, 1.2), ombreM: new THREE.MeshBasicMaterial({ map: texRond('rgba(0,0,0,.5)'), transparent: true, depthWrite: false }) });
    G3.cheveux = ['#1c1917', '#3b2416', '#6b4423', '#d4a017', '#0a0a0a'].map(c => M(c, { roughness: .85 }));
    G3.chaussures = ['#111111', '#f8fafc', '#f97316', '#22d3ee', '#facc15', '#ef4444'].map(c => M(c, { roughness: .35, metalness: Q.haut ? .1 : undefined }));
    G3.noir = M('#0b0b0b'); G3.blanc = M('#f8fafc'); G3.semelleM = M('#e5e7eb', { roughness: .6 });
  }
  function contraste(a, b) { const x = new THREE.Color(a), y = new THREE.Color(b); return Math.abs((x.r * .3 + x.g * .59 + x.b * .11) - (y.r * .3 + y.g * .59 + y.b * .11)); }
  const CHEV_C = ['#1c1917', '#3b2416', '#6b4423', '#d4a017', '#0a0a0a'], BOTTES = ['#111111', '#f8fafc', '#f97316', '#22d3ee', '#facc15', '#ef4444'];
  function motifClub(c1, c2) { let h = 7; for (const ch of String(c1) + String(c2)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const k = h % 9; return k === 1 ? 1 : k === 2 ? 2 : k === 3 ? 3 : 0; }
  function modele(c1, c2, peau, gk, num, fix, opt) {
    const kit = gk ? (gk === 1 ? '#9be15d' : '#f59e0b') : c1, acc = gk ? '#111827' : (contraste(c1, c2) > .25 ? c2 : (contraste(c1, '#ffffff') > .4 ? '#ffffff' : '#111111'));
    if (opt && opt.humain && window.Humain && Humain.etat.pret) {
      try {
        const st = fix ? fix.st : R(), ch = fix ? fix.ch : R(), bt = fix ? fix.bt : R(), sh = fix ? fix.sh : R();
        const H = (opt.ailier && Humain.ailier && Humain.ailier.pret ? Humain.creerAilier : Humain.creer)({ kit, acc, short: gk ? '#111827' : (st < .5 ? acc : kit), sock: gk ? '#111827' : kit, boot: gk ? '#111827' : BOTTES[bt * BOTTES.length | 0],
          peau, gk: !!gk, num, sh, cheveux: CHEV_C[ch * CHEV_C.length | 0], motif: gk ? 0 : motifClub(c1, c2), numC: gk ? '#f8fafc' : acc, ombres: Q.haut || opt.detail, detail: opt.detail, lod: opt.lod });
        if (H) {
          const om = new THREE.Mesh(G3.ombre, G3.ombreM); om.rotation.x = -Math.PI / 2; om.position.y = .02; om.scale.setScalar(Q.haut ? .7 : 1); H.o.add(om);
          H.o.scale.setScalar(1.06); scene.add(H.o); return H;
        }
      } catch (e) { console.warn('humain', e); }
    }
    const shirt = M('#ffffff', { map: texMaillot(kit, acc, String(num), gk), roughness: .7 }), manche = M(kit, { roughness: .7 });
    const short = M(gk ? '#111827' : ((fix ? fix.st : R()) < .5 ? acc : kit), { roughness: .7 }), chaus = M(gk ? '#111827' : kit, { roughness: .8 }), sk = M(peau, { roughness: .55 });
    const ch = G3.cheveux[(fix ? fix.ch : R()) * G3.cheveux.length | 0], bt = G3.chaussures[(fix ? fix.bt : R()) * G3.chaussures.length | 0];
    const ombres = Q.haut, mk = (g, m, x, y, z, par) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = ombres; par.add(o); return o; };
    const o = new THREE.Group(), b = new THREE.Group(); o.add(b);
    const t = mk(G3.torse, shirt, 0, 1.3, 0, b); t.scale.set(.62, 1, 1);
    for (const z of [-.185, .185]) mk(G3.epaule, manche, 0, 1.49, z, b).scale.set(.85, .8, .85);
    mk(G3.cou, sk, 0, 1.63, 0, b);
    const tete = new THREE.Group(); tete.position.y = 1.77; b.add(tete);
    const tt = mk(G3.tete, sk, 0, 0, 0, tete); tt.scale.set(1, 1.1, .92);
    mk(G3.machoire, sk, .018, -.045, 0, tete).scale.set(1, .9, .9);
    for (const z of [-.103, .103]) mk(G3.oreille, sk, -.005, -.005, z, tete).scale.set(.6, 1, .5);
    const style = fix ? fix.sh : R();
    if (style < .15) mk(G3.afro, ch, -.015, .05, 0, tete);
    else if (style < .9) { const c = mk(G3.cap, ch, -.012, .006, 0, tete); c.scale.set(1.02, style < .5 ? 1.12 : .98, .98); c.rotation.z = .42; }
    if (Q.haut) {
      const n = mk(G3.nez, sk, .113, -.012, 0, tete); n.rotation.z = -Math.PI / 2; n.castShadow = false;
      for (const z of [-.038, .038]) { const e = mk(G3.oeil, G3.noir, .1, .022, z, tete); e.castShadow = false; const so = mk(G3.sourcil, ch, .103, .05, z, tete); so.castShadow = false; }
    }
    mk(G3.short, short, 0, .99, 0, b).scale.set(.7, 1, 1);
    const jambe = (z) => {
      const hip = new THREE.Group(); hip.position.set(0, .96, z); b.add(hip);
      mk(G3.cuisseS, short, 0, -.08, 0, hip); mk(G3.cuisse, sk, 0, -.01, 0, hip);
      const kn = new THREE.Group(); kn.position.y = -.42; hip.add(kn);
      if (Q.haut) mk(G3.genou, sk, .01, 0, 0, kn);
      mk(G3.tibia, chaus, 0, 0, 0, kn); mk(G3.bande, gk ? G3.noir : (contraste(kit, '#ffffff') > .3 ? G3.blanc : G3.noir), 0, -.04, 0, kn);
      const pied = new THREE.Group(); pied.position.set(.05, -.445, 0); kn.add(pied);
      mk(G3.semelle, G3.semelleM, 0, -.012, 0, pied); mk(G3.botte, bt, .02, .012, 0, pied).scale.set(1.85, .62, .72);
      return { hip, kn };
    };
    const bras = (z) => {
      const sh = new THREE.Group(); sh.position.set(0, 1.49, z); b.add(sh);
      mk(G3.manche, manche, 0, 0, 0, sh); mk(G3.bras, gk ? manche : sk, 0, -.1, 0, sh);
      const el = new THREE.Group(); el.position.y = -.29; sh.add(el);
      mk(G3.avant, gk ? manche : sk, 0, 0, 0, el); mk(gk ? G3.gant : G3.main, gk ? M('#f8fafc') : sk, 0, -.285, 0, el).scale.set(.75, 1.15, .95);
      return { sh, el };
    };
    const L1 = jambe(-.092), L2 = jambe(.092), A1 = bras(-.245), A2 = bras(.245);
    const om = new THREE.Mesh(G3.ombre, G3.ombreM); om.rotation.x = -Math.PI / 2; om.position.y = .02; om.scale.setScalar(Q.haut ? .7 : 1); o.add(om);
    o.scale.setScalar(1.12);
    scene.add(o);
    return { o, b, tete, L1, L2, A1, A2 };
  }
  function animer(p, dt) {
    const m = p.m, sp = p.run, a = Math.min(1, sp / 7.5), ph = p.phase * 1.25;
    const s1 = Math.sin(ph), s2 = Math.sin(ph + Math.PI);
    m.b.rotation.set(0, 0, -.16 * a); m.b.position.set(0, Math.abs(Math.sin(ph)) * .05 * a, 0);
    m.L1.hip.rotation.set(0, 0, s1 * .85 * a); m.L2.hip.rotation.set(0, 0, s2 * .85 * a);
    m.L1.kn.rotation.z = -(Math.max(0, -Math.cos(ph)) * 1.5 * a + .08); m.L2.kn.rotation.z = -(Math.max(0, -Math.cos(ph + Math.PI)) * 1.5 * a + .08);
    m.A1.sh.rotation.set(-.12, 0, s2 * .75 * a); m.A2.sh.rotation.set(.12, 0, s1 * .75 * a);
    m.A1.el.rotation.z = .25 + 1.05 * a; m.A2.el.rotation.z = .25 + 1.05 * a;
    if (a < .1) { const br = Math.sin(S.clock * 2 + p.i) * .006; m.b.position.y = br; }
    // regarde le ballon
    const bx = S.ball.x - p.x, bz = S.ball.z - p.z, ang = Math.atan2(-bz, bx) - Math.atan2(-p.fz, p.fx);
    m.tete.rotation.y = cl(Math.atan2(Math.sin(ang), Math.cos(ang)), -.9, .9);
    if (p.kick > 0) { const k = 1 - p.kick / .32; const L = m.L2; L.hip.rotation.z = -.7 + k * 2.1; L.kn.rotation.z = -(1 - k) * 1.3; m.A1.sh.rotation.x = -.6; m.A2.sh.rotation.x = .6; m.b.rotation.z = .05; }
    if (p.dive > 0 || p.lay > 0) {
      const s = Math.sign(p.dvz || 1) * -Math.sign(p.fx || 1);
      m.b.rotation.set(s * 1.4, 0, 0); m.b.position.y = p.dive > 0 ? .55 : .12;
      m.A1.sh.rotation.set(0, 0, 3); m.A2.sh.rotation.set(0, 0, 3); m.A1.el.rotation.z = m.A2.el.rotation.z = .1;
      m.L1.hip.rotation.z = .2; m.L2.hip.rotation.z = -.1; m.L1.kn.rotation.z = m.L2.kn.rotation.z = -.2;
    } else if (p.slide > 0) {
      m.b.rotation.set(0, 0, 1.05); m.b.position.y = -.42; m.L2.hip.rotation.z = 1.5; m.L2.kn.rotation.z = -.05; m.L1.hip.rotation.z = .4; m.L1.kn.rotation.z = -1.4; m.A1.sh.rotation.z = m.A2.sh.rotation.z = -.6;
    } else if (S.state === 'but' && p.team === S.butPar && !p.gk) {
      const w = Math.sin(S.clock * 9 + p.i) * .25; m.A1.sh.rotation.set(-.3, 0, 2.7 + w); m.A2.sh.rotation.set(.3, 0, 2.7 - w); m.A1.el.rotation.z = m.A2.el.rotation.z = .2;
    }
      if (m.sync) m.sync();
  }
  const FORM = {
    '433': [['GB', -.97, 0], ['DL', -.62, -.78], ['DC', -.7, -.27], ['DC', -.7, .27], ['DL', -.62, .78], ['MDC', -.4, 0], ['MC', -.18, -.38], ['MC', -.18, .38], ['AIL', .2, -.72], ['BU', .3, 0], ['AIL', .2, .72]],
    '442': [['GB', -.97, 0], ['DL', -.62, -.78], ['DC', -.7, -.27], ['DC', -.7, .27], ['DL', -.62, .78], ['AIL', -.25, -.72], ['MC', -.3, -.22], ['MC', -.3, .22], ['AIL', -.25, .72], ['BU', .18, -.2], ['BU', .2, .2]]
  };
  const FORM_TAC = { 'Possession': '433', 'Pressing haut': '433', 'Jeu sur les ailes': '433', 'Contre-attaque': '442', 'Bloc bas': '442', 'Jeu direct': '442' };
  function attrsRole(ovr, role) {
    const a = {}, j = () => (R() - .5) * 10;
    for (const k of ['VIT', 'TIR', 'PAS', 'DRI', 'DEF', 'PHY', 'PLO', 'REF', 'POS', 'REL']) a[k] = ovr - 8 + j();
    const up = { GB: ['PLO', 'REF', 'POS', 'REL'], DC: ['DEF', 'PHY'], DL: ['DEF', 'VIT'], MDC: ['DEF', 'PAS'], MC: ['PAS', 'DRI'], MOC: ['PAS', 'DRI', 'TIR'], AIL: ['VIT', 'DRI'], BU: ['TIR', 'VIT'] }[role] || [];
    for (const k of up) a[k] += 12;
    for (const k in a) a[k] = cl(Math.round(a[k]), 30, 97); return a;
  }
  function equipe(t, info, form, gkCol) {
    const F = FORM[form], ps = [];
    F.forEach(([role, f, l], i) => {
      const gk = role === 'GB';
      const p = { team: t, i, role, f, l, gk, x: 0, z: 0, vx: 0, vz: 0, fx: 1, fz: 0, tx: 0, tz: 0, at: attrsRole(info.ovr, role),
        stun: 0, dive: 0, dvx: 0, dvz: 0, dy: 0, slide: 0, tk: 0, wind: 0, dec: R(), rep: R() * .3, phase: R() * 6, run: 0, user: false, carton: 0,
        num: gk ? 1 : i + 1, nom: (PRENOMS[R() * PRENOMS.length | 0][0]) + '. ' + NOMS[R() * NOMS.length | 0] };
      p.peau = ['#f1c7a5', '#d9a47a', '#a8714a', '#7a4a2a', '#5a3620'][R() * 5 | 0]; p.m = modele(info.c1, info.c2, p.peau, gk ? gkCol : 0, p.num, null, { humain: Q.haut, lod: true });
      ps.push(p);
    });
    return ps;
  }
  const hex = c => parseInt(String(c).replace('#', ''), 16);

  // ---------- événements aléatoires en cours de match ----------
  const EVTS = {
    pluie: { p: 3, ok: () => !S.pluie },
    vent: { p: 2, ok: () => !S.vent },
    blesseAdv: { p: 3, ok: () => true },
    blesseCo: { p: 2, ok: () => true },
    crampe: { p: 2, ok: () => !S.user.gk && S.min > 55 && !S.expulse },
    envahisseur: { p: 2, ok: () => S.state === 'jeu' },
    projecteur: { p: 2, ok: () => !G3.jour },
    ferveur: { p: 3, ok: () => !(S.ferveur > 0) }
  };
  function planEvenements() {
    const D = S.D, n = (D.realiste ? 3 : 2) + (R() < .35 ? 1 : 0), d0 = Math.max(S.min, 4), plan = [];
    for (let i = 0; i < n; i++) plan.push(d0 + 3 + R() * (86 - d0));
    S.evts = plan.sort((a, c) => a - c); S.evFaits = {};
  }
  function tirerEvt() {
    const L = Object.keys(EVTS).filter(k => !S.evFaits[k] && EVTS[k].ok()); if (!L.length) return null;
    let t = L.reduce((a, k) => a + EVTS[k].p, 0) * R();
    for (const k of L) { t -= EVTS[k].p; if (t <= 0) return k; } return L[0];
  }
  function evenements(dt) {
    if (S.ferveur > 0) S.ferveur -= dt; if (S.noir > 0) S.noir -= dt; if (S.crampe > 0) S.crampe -= dt;
    if (S.vent && S.ball.y > .6 && !S.ball.owner) { S.ball.vx += S.vent.x * dt; S.ball.vz += S.vent.z * dt; }
    if (!S.evts || !S.evts.length || S.state !== 'jeu' || S.ball.shot || S.min < S.evts[0]) return;
    S.evts.shift(); const k = tirerEvt(); if (!k) return; S.evFaits[k] = 1;
    const vivants = t => S.T[t].ps.filter(p => !p.user && !p.gk && p.x < 500 && !p.boite);
    if (k === 'pluie') { S.pluie = true; pluie(true); message('🌧️ Averse !', 2); logue('🌧️ La pluie tombe : le ballon fuse sur la pelouse mouillée'); }
    if (k === 'vent') { const a = R() * 6.283, f = 2.2 + R() * 1.6; S.vent = { x: Math.cos(a) * f, z: Math.sin(a) * f }; message('💨 Rafales de vent', 2); logue('💨 Le vent se lève : les ballons aériens dérivent'); }
    if (k === 'blesseAdv' || k === 'blesseCo') { const t = k === 'blesseAdv' ? 1 : 0, L = vivants(t); if (!L.length) return; const p = L[R() * L.length | 0]; p.boite = 1; p.stun = 1.2;
      message('🤕 ' + p.nom + ' se blesse', 2); logue('🤕 ' + p.nom + (t ? ' (adversaire)' : ' (ton équipe)') + ' se blesse et joue diminué'); }
    if (k === 'crampe') { S.stam = Math.min(S.stam, .12); S.crampe = 45; message('😖 Crampe !', 2); logue('😖 Crampe : ton endurance chute'); }
    if (k === 'envahisseur') { const b = S.ball, t = b.owner ? b.owner.team : b.last || 0; Son.sifflet(1); message('🏃 Un supporter envahit le terrain !', 2.6); logue('🏃 Envahissement de terrain, le jeu est arrêté');
      arret('cf', t, cl(b.x, -HL + 32, HL - 32), cl(b.z, -HW + 4, HW - 4)); S.rt = Math.max(S.rt, 3); }
    if (k === 'projecteur') { S.noir = 12 + R() * 6; message('💡 Panne de projecteur', 2); logue('💡 Un projecteur tombe en panne quelques instants'); }
    if (k === 'ferveur') { S.ferveur = 70; Son.clameur(.16, 2.5); message('📣 Tes supporters poussent !', 2); logue('📣 Le public pousse : ton équipe accélère'); }
  }
  function pluie(on) {
    if (on && !G3.pluie) {
      const n = Q.haut ? 2200 : 900, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { pos[i * 3] = (R() - .5) * 70; pos[i * 3 + 1] = R() * 30; pos[i * 3 + 2] = (R() - .5) * 50; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      G3.pluie = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfe0ff, size: .09, transparent: true, opacity: .55, depthWrite: false })); scene.add(G3.pluie);
    }
    if (G3.pluie) G3.pluie.visible = !!on;
  }
  function animPluie(dt) {
    const P = G3.pluie; if (!P || !P.visible) return;
    const a = P.geometry.attributes.position, v = a.array;
    for (let i = 1; i < v.length; i += 3) { v[i] -= dt * 22; if (v[i] < 0) v[i] += 30; }
    a.needsUpdate = true; P.position.set(look.x, 0, look.z);
  }

  // ---------- vitrine : ton joueur en 3D dans le vestiaire (menus) ----------
  const V = { ren: null, scene: null, cam: null, el: null, m: null, key: '', raf: 0, rot: 0, rotV: 0, t: 0, drag: null, mur: null };
  function texVestiaire(c1, c2) {
    const c = canvas(2048, 768), g = c.getContext('2d');
    let gr = g.createLinearGradient(0, 0, 0, 768); gr.addColorStop(0, '#0b1a5c'); gr.addColorStop(.55, '#1a3db8'); gr.addColorStop(1, '#0c1d6b'); g.fillStyle = gr; g.fillRect(0, 0, 2048, 768);
    const n = 9, w = 2048 / n;
    for (let i = 0; i < n; i++) {
      const x = i * w;
      gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(.5, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,.06)');
      g.fillStyle = gr; g.fillRect(x + 8, 70, w - 16, 600);
      g.fillStyle = 'rgba(5,12,50,.55)'; g.fillRect(x + 18, 90, w - 36, 470);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 8, 60, w - 16, 10); g.fillRect(x + 8, 600, w - 16, 8);
      // cintre + maillot
      const cx = x + w / 2, sy = 150;
      g.strokeStyle = 'rgba(230,236,255,.7)'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx, 108); g.lineTo(cx, 128); g.stroke();
      g.beginPath(); g.moveTo(cx - 70, sy); g.lineTo(cx, 128); g.lineTo(cx + 70, sy); g.stroke();
      const sg = g.createLinearGradient(cx - 80, 0, cx + 80, 0); sg.addColorStop(0, shade(c1, -.35)); sg.addColorStop(.5, c1); sg.addColorStop(1, shade(c1, -.45));
      g.fillStyle = sg; g.beginPath();
      g.moveTo(cx - 40, sy - 6); g.lineTo(cx - 92, sy + 22); g.lineTo(cx - 76, sy + 78); g.lineTo(cx - 56, sy + 66); g.lineTo(cx - 54, sy + 250); g.lineTo(cx + 54, sy + 250); g.lineTo(cx + 56, sy + 66); g.lineTo(cx + 76, sy + 78); g.lineTo(cx + 92, sy + 22); g.lineTo(cx + 40, sy - 6);
      g.quadraticCurveTo(cx, sy + 22, cx - 40, sy - 6); g.fill();
      g.fillStyle = c2; g.globalAlpha = .9; g.fillRect(cx - 54, sy + 110, 108, 10); g.globalAlpha = 1;
      g.fillStyle = c2; g.font = '800 64px "Barlow Condensed",Arial'; g.textAlign = 'center'; g.fillText(String((i * 7 + 3) % 30 + 1), cx, sy + 200);
      // banc
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, 640, w, 26);
    }
    // halo central
    gr = g.createRadialGradient(1024, 380, 40, 1024, 380, 700); gr.addColorStop(0, 'rgba(120,170,255,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 2048, 768);
    return srgb(new THREE.CanvasTexture(c));
  }
  function shade(c, k) { const x = new THREE.Color(c); if (k < 0) x.multiplyScalar(1 + k); else x.lerp(new THREE.Color('#fff'), k); return '#' + x.getHexString(); }
  function texSolV() {
    const c = canvas(1024, 1024), g = c.getContext('2d');
    let gr = g.createRadialGradient(512, 512, 10, 512, 512, 512); gr.addColorStop(0, '#2a4fe0'); gr.addColorStop(.45, '#14298a'); gr.addColorStop(1, '#060d33'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 6; g.beginPath(); g.arc(512, 512, 250, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(255,61,140,.8)'; g.lineWidth = 10; g.beginPath(); g.arc(512, 512, 285, -.6, .9); g.stroke(); g.beginPath(); g.arc(512, 512, 285, 2.5, 4); g.stroke();
    g.strokeStyle = 'rgba(160,200,255,.25)'; g.lineWidth = 3; for (let r = 330; r < 520; r += 40) { g.beginPath(); g.arc(512, 512, r, 0, 7); g.stroke(); }
    return srgb(new THREE.CanvasTexture(c));
  }
  function vitrine(el, o) {
    if (!dispo() || !el) return;
    try {
      if (!V.ren) {
        V.ren = new THREE.WebGLRenderer({ antialias: true, alpha: false });
        V.ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); V.ren.outputEncoding = THREE.sRGBEncoding; V.ren.toneMapping = THREE.ACESFilmicToneMapping; V.ren.toneMappingExposure = 1.05;
        V.ren.shadowMap.enabled = true;
        V.scene = new THREE.Scene(); V.scene.fog = new THREE.Fog(0x0a1650, 9, 22);
        V.cam = new THREE.PerspectiveCamera(30, 1, .1, 60);
        V.scene.add(new THREE.HemisphereLight(0xbcd0ff, 0x1a2a80, .75));
        const k = new THREE.SpotLight(0xffffff, 1.6, 20, .55, .6); k.position.set(1.5, 6, 5); k.target.position.set(0, 1, 0); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); V.scene.add(k, k.target);
        const r1 = new THREE.DirectionalLight(0x5aa0ff, 1.1); r1.position.set(-4, 3, -3); V.scene.add(r1);
        const r2 = new THREE.DirectionalLight(0xff4f9a, .9); r2.position.set(4, 2.5, -2.5); V.scene.add(r2);
        V.mur = new THREE.Mesh(new THREE.PlaneGeometry(22, 8.25), new THREE.MeshBasicMaterial({ color: 0xffffff })); V.mur.position.set(0, 3.2, -5); V.scene.add(V.mur);
        const sol = new THREE.Mesh(new THREE.PlaneGeometry(22, 14), new THREE.MeshStandardMaterial({ map: texSolV(), roughness: .35, metalness: .25 })); sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; V.scene.add(sol);
        const sc = V.ren.domElement; sc.style.touchAction = 'pan-y';
        sc.addEventListener('pointerdown', e => { V.drag = { x: e.clientX, r: V.rot }; });
        addEventListener('pointermove', e => { if (V.drag) { V.rot = V.drag.r + (e.clientX - V.drag.x) * .012; V.rotV = 0; } });
        addEventListener('pointerup', () => { V.drag = null; });
      }
      const key = [o.c1, o.c2, o.peau, o.gk ? 1 : 0, o.num, o.look ? [o.look.ch, o.look.bt, o.look.sh, o.look.st].join() : ''].join('|');
      if (key !== V.key) {
        if (V.m) V.scene.remove(V.m.o);
        const sv = scene, svq = Q.haut; scene = V.scene; Q.haut = true;
        const snap = G3.torse ? Object.assign({}, G3) : null; geoJoueurs();
        if (V.m && V.m.humain) Humain.liberer(V.m);
        V.m = modele(o.c1, o.c2, o.peau || '#d9a47a', o.gk ? 1 : 0, o.num || 9, o.look, { humain: true, detail: true });
        if (!V.m.humain && window.Humain && !Humain.etat.err) Humain.charger().then(() => { V.key = null; if (V.el && V.o) vitrine(V.el, V.o); }).catch(() => {});
        scene = sv; Q.haut = svq; if (snap) Object.assign(G3, snap);
        V.m.o.traverse(x => { if (x.isMesh) x.castShadow = true; });
        V.m.o.scale.setScalar(V.m.humain ? 1.04 : 1);
        V.mur.material.map = texVestiaire(o.c1, o.c2); V.mur.material.needsUpdate = true;
        V.key = key; V.rot = -.35;
      }
      V.dy = o.dy || 0; V.o = o;
      if (V.el !== el) { el.appendChild(V.ren.domElement); V.el = el; }
      if (!V.raf) { V.last = performance.now(); V.raf = requestAnimationFrame(vitTick); }
    } catch (e) { console.warn('vitrine', e); }
  }
  let o_zoom = 1;
  function vitTick(now) {
    V.raf = 0;
    if (!V.el || !V.el.isConnected || V.el.offsetParent === null) { V.el = null; return; }
    const dt = Math.min(.05, (now - V.last) / 1000); V.last = now; V.t += dt;
    const w = V.el.clientWidth, h = V.el.clientHeight;
    if (w && h) {
      if (V.w !== w || V.h !== h) { V.ren.setSize(w, h, false); V.ren.domElement.style.width = w + 'px'; V.ren.domElement.style.height = h + 'px'; V.cam.aspect = w / h; V.cam.updateProjectionMatrix(); V.w = w; V.h = h; }
      // cadrage plein pied : ~2,5 m visibles en hauteur, ~1,6 m en largeur au minimum
      const th = Math.tan(V.cam.fov * Math.PI / 360), dist = Math.max(1.24 / th, .75 / (th * w / h)) * (o_zoom || 1);
      const dy = V.dy || 0; V.cam.position.set(0, 1.2 + dy, dist); V.cam.lookAt(0, 1.0 + dy, 0);
      const m = V.m, t = V.t;
      if (!V.drag) V.rot += (Math.sin(t * .35) * .35 - .2 - V.rot) * dt * .4;
      m.o.rotation.y = -Math.PI / 2 + V.rot;
      const br = Math.sin(t * 1.8);
      if (m.attente) { m.attente(t); V.ren.render(V.scene, V.cam); V.raf = requestAnimationFrame(vitTick); return; }
      m.b.position.y = br * .008; m.b.rotation.set(0, 0, -.02 + br * .01);
      m.L1.hip.rotation.set(.06, 0, .03); m.L2.hip.rotation.set(-.08, 0, -.05); m.L1.kn.rotation.z = -.06; m.L2.kn.rotation.z = -.12;
      m.A1.sh.rotation.set(-.16 - br * .02, 0, .05); m.A2.sh.rotation.set(.16 + br * .02, 0, -.03); m.A1.el.rotation.z = .22; m.A2.el.rotation.z = .25;
      m.tete.rotation.y = Math.sin(t * .5) * .25; m.tete.rotation.z = .04 + Math.sin(t * .7) * .03;
      if (m.sync) m.sync();
      V.ren.render(V.scene, V.cam);
    }
    V.raf = requestAnimationFrame(vitTick);
  }

  // ---------- démarrage ----------
  function jouer(cfg, cb) {
    if (!dispo()) return false;
    const wantQ = (() => { try { const v = localStorage.getItem('onze-gfx'); return v ? v === 'haut' : Q.haut; } catch (_) { return Q.haut; } })();
    if (built && wantQ !== Q.haut) { nettoyer(); try { ren.dispose(); view.removeChild(ren.domElement); } catch (_) {} built = false; ledTex = []; }
    Q.haut = wantQ;
    if (!built) construire();
    ambiance(cfg.jour != null ? !!cfg.jour : R() < .5);
    lier();
    nettoyer();
    const us = cfg.nous, op = Object.assign({}, cfg.adv);
    const rgb = c => { const n = hex(c); return [n >> 16, n >> 8 & 255, n & 255]; }, dist = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
    if (dist(us.c1, op.c1) < 140) { if (dist(us.c1, op.c2) >= 140) { const t = op.c1; op.c1 = op.c2; op.c2 = t; } else { op.c1 = dist(us.c1, '#f8fafc') > 140 ? '#f8fafc' : '#111827'; op.c2 = op.c1 === '#f8fafc' ? '#111827' : '#f8fafc'; } }
    cfg.adv = op;
    const c = (t) => ({ ovr: t.ovr, c1: t.c1, c2: t.c2 });
    const PV = (typeof POSTES !== 'undefined' && cfg.var && POSTES[cfg.var]) || {};
    const formU = cfg.poste === 'MOC' && !PV.ligne ? '433' : PV.ligne === 'milieu' || PV.ligne === 'attaque' ? '442' : cfg.var === 'AG' || cfg.var === 'AD' ? '433' : (FORM_TAC[us.tac] || '433'), formA = FORM_TAC[op.tac] || '442';
    S = { cfg, cb, D: cfg.diff, T: [{ dir: 1, info: us, ps: [] }, { dir: -1, info: op, ps: [] }], clock: 0, min: cfg.debut || 0, half: (cfg.debut || 0) >= 45 ? 2 : 1,
      spm: (cfg.duree || 8) * 60 / 90, fin: 90 + (1 + R() * 3 | 0), state: 'arret', rt: 2, score: [cfg.scoreInit ? cfg.scoreInit[0] : 0, cfg.scoreInit ? cfg.scoreInit[1] : 0],
      ball: { x: 0, y: .2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, recv: null, lastKick: null, last: 0, noPick: null, npT: 0, shot: null, spin: 0 },
      ev: { buts: 0, passD: 0, tirs: 0, tirsCadres: 0, passes: 0, passesOK: 0, tacles: 0, taclesOK: 0, interceptions: 0, arrets: 0, encaisses: 0, ballesPerdues: 0, relances: 0 },
      log: [], stam: 1, msgT: 0, hudT: 0, camMode: 'joueur', call: 0, profondeur: 0, assist: null, cartons: 0, expulse: false, protect: null, setp: null, slow: 0, tirs: [0, 0], poss: [0, 0], cadre: false, labels: '' };
    S.T[0].ps = equipe(0, c(us), formU, 1); S.T[1].ps = equipe(1, c(op), formA, 2);
    // ton joueur
    const want = PV.ligne === 'attaque' ? 'BU' : cfg.poste === 'MOC' ? 'MC' : cfg.poste;
    const cands = S.T[0].ps.filter(p => p.role === want);
    let u = (PV.cote && cands.find(p => Math.sign(p.l) === PV.cote)) || cands[0] || S.T[0].ps.find(p => p.role === 'MC');
    if (PV.ligne === 'attaque') u.f -= .1; else if (cfg.poste === 'MOC') u.f += .14;
    u.user = true; u.at = Object.assign({}, cfg.at); u.nom = cfg.moi.nom; u.num = cfg.moi.num; S.user = u;
    scene.remove(u.m.o); if (u.m.humain) Humain.liberer(u.m); u.m = modele(us.c1, us.c2, cfg.moi.peau || '#d9a47a', u.gk ? 1 : 0, u.num, cfg.moi.look, { humain: true });
    etiquette(cfg.moi.nom.split(' ').slice(-1)[0] + ' ' + cfg.moi.num);
    placerAilier17();
    S.all = S.T[0].ps.concat(S.T[1].ps);
    pluie(false); planEvenements();
    if (S.half === 2) { S.T[0].dir = -1; S.T[1].dir = 1; }
    $('s3d').hidden = false; $('p3d').hidden = true; $('mt3d').hidden = true;
    $('h3H').textContent = cfg.dom ? us.court : op.court; $('h3A').textContent = cfg.dom ? op.court : us.court;
    const cH = cfg.dom ? us : op, cA = cfg.dom ? op : us;
    $('h3H').style.cssText = `background:${cH.c1};color:${cH.c2}`; $('h3A').style.cssText = `background:${cA.c1};color:${cA.c2}`;
    $('h3Nom').textContent = cfg.moi.nom;
    $('h3Comp').textContent = cfg.label || '';
    coupEnvoi(cfg.debut >= 45 && cfg.debut > 0 ? 1 : 0);
    if (cfg.debut > 0) message(cfg.debut >= 45 ? 'Tu entres en jeu à la ' + cfg.debut + 'e' : '', 2);
    else message('Coup d\'envoi', 1.6);
    resize();
    cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(boucle);
    return true;
  }
  // l'ailier n°17 (modèle 3D dédié) joue dans ton équipe, sur une aile, si ce n'est pas ton poste
  function placerAilier17() {
    if (!Q.haut || !window.Humain || !Humain.ailier || !Humain.ailier.pret || !Humain.etat.pret) return;
    const ps = S.T[0].ps.filter(p => !p.user && !p.gk);
    const a = ps.find(p => p.role === 'AIL') || ps.find(p => p.role === 'BU') || ps.find(p => p.role === 'MOC');
    if (!a || ps.some(p => p.num === 17 && p !== a)) return;
    a.num = 17; a.nom = 'A. Valère';
    scene.remove(a.m.o); if (a.m.humain) Humain.liberer(a.m);
    a.m = modele(S.T[0].info.c1, S.T[0].info.c2, '#7a4a2a', 0, 17, null, { humain: true, lod: true, ailier: true });
  }
  function nettoyer() {
    if (!S) return;
    for (const p of S.all) { scene.remove(p.m.o); if (p.m.humain) Humain.liberer(p.m); }
    S = null;
  }
  const $ = id => document.getElementById(id);
  function message(t, d) { const m = $('m3d'); if (!t) { m.hidden = true; return; } m.textContent = t; m.hidden = false; S.msgT = d || 1.5; }
  function logue(t) { S.log.push([Math.floor(S.min), t]); }

  // ---------- placements ----------
  function slot(p, attaque) {
    const T = S.T[p.team], dir = T.dir, b = S.ball;
    if (p.gk) return { x: -dir * (HL - 1.2), z: cl(b.z * .12, -2.5, 2.5) };
    const push = attaque ? .2 : -.06;
    let x = dir * (p.f + push) * 40 + b.x * .42;
    const own = -dir * HL;
    if (!attaque) x = dir * Math.max(dir * x, dir * own + 8 + (p.f + 1) * 6) * 1;
    let z = p.l * dir * (attaque ? 27 : 21) + b.z * (attaque ? .18 : .32);
    // ne pas dépasser la ligne de but adverse
    x = cl(x, -HL + 3, HL - 3);
    if (attaque && (p.role === 'BU' || p.role === 'AIL')) x = dir > 0 ? Math.min(x, HL - 9) : Math.max(x, -HL + 9);
    if (attaque && !p.user) { const L = ligneHJ(p.team); if (p.erreurHJ > 0 && (p.role === 'BU' || p.role === 'AIL') && L < HL - 12) x = dir * (L + 1.8); else if (dir * x > L - .2) x = dir * (L - .2); }
    return { x, z: cl(z, -HW + 2, HW - 2) };
  }
  function coupEnvoi(team) {
    const b = S.ball;
    for (const p of S.all) {
      const T = S.T[p.team], dir = T.dir;
      let x = p.gk ? -dir * (HL - 1.2) : dir * Math.min(-1.5, (p.f - .05) * 46) ;
      if (!p.gk) x = -dir * Math.max(1.5, -(p.f - .05) * 46 * 1);
      x = p.gk ? -dir * (HL - 1.2) : -dir * cl(-(p.f) * 44 + 2, 2, HL - 4);
      p.x = x; p.z = p.l * dir * 24; p.vx = p.vz = 0; p.stun = p.dive = p.slide = 0; p.fx = dir; p.fz = 0;
    }
    const T = S.T[team], tk = T.ps.filter(p => p.role === 'BU' || p.role === 'MC').sort((a, c) => Math.abs(a.x) - Math.abs(c.x))[0];
    tk.x = -T.dir * .4; tk.z = 0;
    const mate = T.ps.filter(p => p !== tk && !p.gk).sort((a, c) => d2(a, tk) - d2(c, tk))[0]; mate.x = -T.dir * 6; mate.z = 3;
    b.x = 0; b.z = 0; b.y = .2; b.vx = b.vy = b.vz = 0; b.recv = null; b.shot = null;
    donner(tk, true); S.state = 'arret'; S.rt = 1.2; S.kick = { type: 'envoi', team, tk }; S.protect = tk; S.setp = null;
    Son.sifflet(1);
  }
  function donner(p, silent) {
    const b = S.ball, prev = b.owner, lk = b.lastKick, ev = S.ev, u = S.user;
    if (!silent && b.hj) {
      const hj = b.hj; b.hj = null;
      if (hj === p) { Son.sifflet(1); logue('🚩 Hors-jeu de ' + (p.user ? 'toi' : p.nom)); message('Hors-jeu !', 1.4); if (p.user) S.hjU = (S.hjU || 0) + 1; return arret('cf', 1 - p.team, cl(p.x, -HL + 2, HL - 2), cl(p.z, -HW + 2, HW - 2)); }
    }
    if (!silent) {
      if (!prev && lk === u && !b.wasShot) { if (p.team === 0 && p !== u) { ev.passesOK++; S.assist = { p, t: S.clock }; } else if (p.team === 1) ev.ballesPerdues++; }
      if (prev === u && p.team === 1) ev.ballesPerdues++;
      if (p === u && !prev && lk && lk.team === 1 && !u.gk) ev.interceptions++;
      if (!prev && lk && lk.team === 0 && lk !== u && p.team === 0 && p !== u && S.assist && S.assist.p === lk) {} // la passe décisive suit le porteur
      else if (p.team === 0 && p !== u && S.assist && S.assist.p !== p && lk !== u) S.assist = null;
    }
    b.owner = p; b.recv = null; b.shot = null; b.wasShot = false; b.vx = b.vy = b.vz = 0; b.y = .2; b.last = p.team; S.poss[p.team]++;
    p.recuT = S.clock;
  }

  // ---------- boucle ----------
  function boucle(now) {
    if (!S) return;
    let dt = (now - last) / 1000; last = now; if (dt > .1) dt = .1;
    if (S.state !== 'pause' && S.state !== 'mt' && S.state !== 'fin') {
      let sim = dt * (S.slow > 0 ? .35 : 1); if (S.slow > 0) S.slow -= dt;
      const n = Math.ceil(sim / (1 / 60)); const h = sim / n;
      for (let i = 0; i < n && S; i++) etape(h);
    }
    if (!S) return;
    rendu(dt);
    raf = requestAnimationFrame(boucle);
  }
  function etape(dt) {
    const b = S.ball;
    S.clock += dt;
    if (S.state === 'jeu' || S.state === 'arret' || S.state === 'but') S.min += dt / S.spm;
    if (S.msgT > 0) { S.msgT -= dt; if (S.msgT <= 0) $('m3d').hidden = true; }
    if (S.state === 'but') { S.bt -= dt; for (const p of S.all) { p.tvx = 0; p.tvz = 0; bouger(p, dt); } balle(dt, true); if (S.bt <= 0) coupEnvoi(S.butPar === 0 ? 1 : 0); return; }
    // mi-temps / fin
    if (S.half === 1 && S.min >= 45 && S.state === 'jeu' && !b.shot) return miTemps();
    if (S.min >= S.fin && S.state === 'jeu' && !b.shot) return finMatch();
    if (S.state === 'arret') { S.rt -= dt; }
    if (S.call > 0) S.call -= dt; if (S.profondeur > 0) S.profondeur -= dt;
    evenements(dt);
    if (S.expulse) { S.user.x = 999; }
    controle(dt);
    for (const p of S.all) if (!p.user) ia(p, dt);
    for (const p of S.all) bouger(p, dt);
    separer();
    balle(dt, false);
    if (S.setp) { S.setp.t -= dt; if (S.setp.t <= 0) S.setp = null; }
  }

  // ---------- contrôle utilisateur ----------
  function vecJoy() {
    let jx = inp.jx, jy = inp.jy; const k = inp.keys;
    let kx = 0, ky = 0; if (k.arrowleft || k.q || k.a) kx--; if (k.arrowright || k.d) kx++; if (k.arrowup || k.z || k.w) ky--; if (k.arrowdown || k.s) ky++;
    if (kx || ky) { const m = Math.hypot(kx, ky); jx = kx / m; jy = ky / m; }
    // repère caméra
    const fx = look.x - cam.position.x, fz = look.z - cam.position.z, fm = Math.hypot(fx, fz) || 1, Fx = fx / fm, Fz = fz / fm;
    const Rx = -Fz, Rz = Fx;
    return { x: Rx * jx + Fx * -jy, z: Rz * jx + Fz * -jy, m: Math.hypot(jx, jy) };
  }
  function boutons() {
    const u = S.user, b = S.ball, has = b.owner === u;
    if (S.expulse) return ['', '', '', ''];
    if (u.gk) return has ? ['RELANCE', '', 'DÉGAGER', 'SPRINT'] : ['PLONGER', 'SORTIR', '', 'SPRINT'];
    if (has) return ['PASSE', 'TIR', 'LONGUE', 'SPRINT'];
    if (b.owner && b.owner.team === 0) return ['APPELER', 'PROFONDEUR', '', 'SPRINT'];
    return ['TACLE', 'PRESSER', '', 'SPRINT'];
  }
  function spd(p) {
    let s = 4.9 + p.at.VIT * .034;
    if (p.team === 1) s *= (.9 + S.D.ia * .12) * (.97 + (S.T[1].info.ovr - 72) / 260);
    else if (!p.user) s *= (.97 + (S.T[0].info.ovr - 72) / 260);
    else s *= S.cfg.mult || 1;
    if (S.ball.owner === p) s *= .9;
    if (p.boite) s *= .72;
    if (p.team === 0 && S.ferveur > 0) s *= 1.05;
    return s;
  }
  function controle(dt) {
    const u = S.user, b = S.ball, fx = S.cfg.fx || {};
    if (S.expulse) return;
    const md = boutons(), lab = md.join('|');
    if (lab !== S.labels) { S.labels = lab; ['a', 'b', 'c', 'd'].forEach((k, i) => { const el = $('b3' + k); el.textContent = md[i]; el.style.visibility = md[i] ? 'visible' : 'hidden'; }); }
    const v = vecJoy(); const has = b.owner === u;
    const sprint = inp.b.d && S.stam > .05;
    if (sprint && v.m > .3) S.stam = Math.max(0, S.stam - dt * .11 / (fx.endurance || 1)); else S.stam = Math.min(S.crampe > 0 ? .55 : 1, S.stam + dt * (S.crampe > 0 ? .02 : .06));
    if (u.stun > 0 || u.dive > 0) { inp.e.a = inp.e.b = inp.e.c = 0; inp.rb = inp.rc = 0; return; }
    let s = spd(u) * (sprint ? 1.28 * (fx.sprint || 1) : 1);
    if (v.m > .2) { inp.idle = 0; u.tvx = v.x * s; u.tvz = v.z * s; }
    else {
      inp.idle += dt; u.tvx = u.tvz = 0;
      // placement assisté quand le joystick est lâché
      if (!has && (inp.idle > .8 || u.gk)) { const tg = u.gk ? gkPlace(u) : (b.owner && b.owner.team === 0 ? slot(u, true) : slot(u, false)); vers(u, tg.x, tg.z, s * (u.gk ? .9 : .6)); }
    }
    if (inp.b.b && md[1] === 'PRESSER') { const t = b.owner || b; vers(u, t.x, t.z, s); }
    if (inp.b.b && md[1] === 'SORTIR') vers(u, b.x, b.z, s);
    if (u.gk && !has) { const dir = S.T[0].dir, gx = -dir * HL; if (Math.abs(u.x - gx) > 17) u.tvx = -dir * Math.abs(u.tvx || 1) * 1; }
    // cible de passe
    S.cible = null;
    if (has && md[0] !== '') { const dx = v.m > .2 ? v.x / v.m : u.fx, dz = v.m > .2 ? v.z / v.m : u.fz; S.cible = cible(u, dx, dz, false); S.dirJ = [dx, dz]; }
    if (S.state === 'arret' && S.protect === u && S.clock - (u.recuT || 0) < .35) { inp.e.a = inp.e.c = 0; inp.rb = 0; }
    if (inp.e.a) {
      inp.e.a = 0;
      if (md[0] === 'PASSE' || md[0] === 'RELANCE') { if (S.cible) { passe(u, S.cible, false); if (u.gk) S.ev.relances++; } }
      else if (md[0] === 'APPELER') { S.call = 2.5; message('Passe !', .6); }
      else if (md[0] === 'TACLE') tacleU(sprint);
      else if (md[0] === 'PLONGER') plonge(u, v.m > .25 ? v : null);
    }
    if (inp.e.b) { inp.e.b = 0; if (md[1] === 'PROFONDEUR') { S.profondeur = 2.5; message('Dans la course !', .6); } }
    if (inp.rb) { inp.rb = 0; if (has && md[1] === 'TIR') { const pw = cl(.45 + inp.hold * .85, .45, 1.08); tir(u, pw, v.m > .25 ? v : null); S.ev.tirs++; } }
    if (inp.e.c) { inp.e.c = 0; if (has && md[2] === 'LONGUE') { const dx = v.m > .2 ? v.x / v.m : u.fx, dz = v.m > .2 ? v.z / v.m : u.fz; const t = cible(u, dx, dz, true); if (t) passe(u, t, true); } else if (has && md[2] === 'DÉGAGER') { degager(u); S.ev.relances++; } }
    // le gardien adverse ou l'IA peut jouer à ta place si tu tardes sur un coup de pied arrêté
    if (S.state === 'arret' && S.protect === u && S.rt < -6) autoArret(u);
    if (has && S.state === 'arret') { u.tvx = u.tvz = 0; }
  }
  function ligneHJ(team) {
    const dir = S.T[team].dir, d = S.T[1 - team].ps.filter(q => q.x < 500).map(q => dir * q.x).sort((a, c) => c - a);
    return Math.max(d.length > 1 ? d[1] : 0, dir * S.ball.x, 0);
  }
  function horsJeu(p) { return S.T[p.team].dir * p.x > ligneHJ(p.team) + .25; }
  function noterHJ(p, t, restart) { S.ball.hj = (t && t !== p && t.team === p.team && !['touche', 'corner', '6m'].includes(restart) && (horsJeu(t) || (!t.user && t.erreurHJ > 0 && S.T[t.team].dir * t.x > ligneHJ(t.team) - 1.5))) ? t : null; }
  function vers(p, x, z, s) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < .3) { p.tvx = p.tvz = 0; return; } const v = Math.min(s, d * 2.5); p.tvx = dx / d * v; p.tvz = dz / d * v; }
  function cible(p, dx, dz, loin) {
    let best = null, bs = -1e9; const T = S.T[p.team];
    for (const m of T.ps) {
      if (m === p || (m.gk && !p.gk) || m.carton > 1) continue;
      if (m.user && S.expulse) continue;
      const vx = m.x - p.x, vz = m.z - p.z, d = Math.hypot(vx, vz); if (d < 3) continue;
      const cos = (vx * dx + vz * dz) / d; if (cos < .2) continue;
      let sc = cos * 3 - Math.abs(d - (loin ? 30 : 14)) / 14 + (couloirLibre(p, m) ? .5 : -1) - (procheAdv(m) < 2.5 ? .7 : 0);
      if (sc > bs) { bs = sc; best = m; }
    }
    return best;
  }
  function procheAdv(m) { let d = 99; for (const q of S.T[1 - m.team].ps) { const e = d2(q, m); if (e < d) d = e; } return d; }
  function adv(m) { let d = 99, r = null; for (const q of S.T[1 - m.team].ps) { if (q.user && S.expulse) continue; const e = d2(q, m); if (e < d) { d = e; r = q; } } return r; }
  function couloirLibre(a, t) {
    const dx = t.x - a.x, dz = t.z - a.z, L2 = dx * dx + dz * dz || 1;
    for (const q of S.T[1 - a.team].ps) { const u = ((q.x - a.x) * dx + (q.z - a.z) * dz) / L2; if (u < .05 || u > .95) continue; if (Math.hypot(q.x - a.x - dx * u, q.z - a.z - dz * u) < 1.5) return false; }
    return true;
  }
  function tacleU(glisse) {
    const u = S.user, b = S.ball, c = b.owner, fx = S.cfg.fx || {}, D = S.D;
    if (S.state !== 'jeu' || (c && c.gk)) return;
    S.ev.tacles++; u.slide = glisse ? .55 : .25; Son.frappe(.3);
    const portee = glisse ? 2.6 : 1.9;
    if (c && c.team === 1 && d2(u, c) < portee) {
      const p = cl(.42 + (u.at.DEF * (fx.tackle || 1) - c.at.DRI) / 90 + D.aide * .22 - (glisse ? .05 : 0), .12, .9);
      if (R() < p) { S.ev.taclesOK++; c.stun = .6; if (glisse) { lacher(c, u.fx * 4, u.fz * 4); b.last = 0; } else donner(u, true); message('Tacle réussi !', .7); return; }
      if (d2(u, c) < 1.6 && R() < (glisse ? .4 : .2)) return faute(u, c);
    } else if (!c && d2(u, b) < portee && b.y < 1) { S.ev.taclesOK++; donner(u); return; }
    u.stun = glisse ? .9 : .55;
  }
  function plonge(g, v) {
    const b = S.ball, D = S.D; let dx, dz, up = 0;
    if (v && (v.m > .25)) { dx = 0; dz = v.z; if (Math.abs(dz) < .2) dz = 0; up = 0; }
    if (!v || !dz) {
      let cz = b.z;
      if (b.shot && Math.abs(b.vx) > 1) { const tt = (g.x - b.x) / b.vx; if (tt > 0) cz = b.z + b.vz * tt; }
      dz = cz - g.z; if (D.aide <= 0 && !v) dz = (R() < .5 ? -1 : 1);
      if (Math.abs(dz) < .3) { g.dy = .4; g.dive = .35; g.dvx = g.dvz = 0; return; }
    }
    const m = Math.abs(dz) || 1; const vel = 6.4 + (g.at.PLO || 70) * .03;
    g.dive = .55; g.dvz = dz / m * vel; g.dvx = 0; g.dy = .3;
  }

  // ---------- frappes ----------
  function frapper(p, tx, tz, vh, loft, ty) {
    p.kick = .32; S.restartKick = (S.state === 'arret' && S.protect === p && S.kick) ? S.kick.type : null; S.ball.hj = null;
    const b = S.ball, dx = tx - b.x, dz = tz - b.z, D = Math.hypot(dx, dz) || 1, T = D / vh;
    b.owner = null; b.vx = dx / D * vh; b.vz = dz / D * vh;
    b.vy = loft ? 9.8 * T / 2 * (ty != null ? 1 : .92) : (ty != null ? (ty - b.y) / T + 4.9 * T : 0);
    if (ty != null && !loft) b.vy = (ty - b.y) / T + 4.9 * T;
    b.lastKick = p; b.last = p.team; b.noPick = p; b.npT = .25; b.recv = null; b.shot = null; b.wasShot = false;
    if (S.protect === p) { S.protect = null; if (S.state === 'arret') S.state = 'jeu'; }
    Son.frappe(Math.min(1, vh / 28));
  }
  function passe(p, t, loft) {
    const fx = p.user ? (S.cfg.fx || {}) : {}, D = S.D;
    const d = d2(p, t), lead = Math.min(1.2, d / 18);
    let tx = t.x + t.vx * lead, tz = t.z + t.vz * lead;
    if (loft && p.team === 0 && t.user) { tx += S.T[0].dir * 3; }
    let acc = cl(p.at.PAS * (fx.pass || 1) / 106, .35, .99);
    if (p.user) acc = acc + (1 - acc) * D.aide * .6;
    if (p.team === 1) acc = Math.min(.99, acc * (.85 + D.ia * .15));
    const err = (1 - acc) * (loft ? 5 : 3.2) * (d / 20);
    tx += gs() * err; tz += gs() * err;
    const dd = Math.hypot(tx - p.x, tz - p.z);
    const vh = loft ? cl(dd * .7 + 8, 13, 26) : cl(8 + dd * .78, 10, 27);
    frapper(p, tx, tz, vh, loft);
    S.ball.recv = t; if (p.user) S.ev.passes++; noterHJ(p, t, S.restartKick);
    if (t.user) S.call = 0;
  }
  function profondeurPasse(p, t) {
    const dir = S.T[t.team].dir, tx = cl(t.x + dir * 10, -HL + 4, HL - 4), tz = cl(t.z * .9, -HW + 3, HW - 3);
    const dd = Math.hypot(tx - p.x, tz - p.z); const loft = !couloirLibre(p, { x: tx, z: tz });
    frapper(p, tx, tz, loft ? cl(dd * .7 + 8, 13, 26) : cl(9 + dd * .75, 11, 27), loft); S.ball.recv = t; S.profondeur = 0; if (p.user) S.ev.passes++; noterHJ(p, t, S.restartKick);
  }
  function tir(p, pw, v) {
    const b = S.ball, fx = p.user ? (S.cfg.fx || {}) : {}, D = S.D, T = S.T[p.team], dir = T.dir, gx = dir * HL;
    const gk = S.T[1 - p.team].ps.find(q => q.gk);
    let az;
    if (v && p.user) { const perp = v.z * Math.sign(dir || 1); az = cl(v.z * 3.6, -3.3, 3.3); }
    else { const side = gk ? (gk.z < 0 ? 1 : -1) : (R() < .5 ? 1 : -1); az = side * (p.user ? 2.7 : 1 + R() * 2.2); }
    const d = Math.hypot(gx - p.x, p.z), o = adv(p), press = o && d2(o, p) < 2 ? .8 : 0;
    const sk = cl(p.at.TIR * (fx.shot || 1) / 100, .2, .99);
    let err = (1 - sk) * 3.6 * (.45 + d / 22) + press + (pw > .98 ? 1 : 0);
    if (p.user) err *= (1 - D.aide * .45); else if (p.team === 1) err *= .8 - D.gk * .18; else err *= .7;
    const tz = az + gs() * err, ty = cl(.3 + R() * 1.3 + (pw - .78) * 2.4 + gs() * err * .25, .15, 3.6);
    const vh = 17 + pw * 13 + (p.at.TIR - 60) * .07;
    frapper(p, gx + dir * .5, tz, vh, false, ty);
    b.shot = { team: p.team, t: S.clock, by: p }; b.wasShot = true; S.tirs[p.team]++;
    for (const q of S.all) q.reacted = false;
    if (p.user && Math.abs(tz) < GW2 && ty < GH) S.cadre = true;
    if (Math.abs(tz) < GW2 + 1) Son.clameur(.12, 1.5);
  }
  function degager(g) {
    const dir = S.T[g.team].dir;
    const m = S.T[g.team].ps.filter(q => !q.gk && dir * q.x > -10).sort(() => R() - .5)[0];
    const tx = m ? m.x + dir * 4 : dir * 8, tz = m ? m.z : (R() - .5) * 30;
    frapper(g, tx, tz, 24, true); if (m) { S.ball.recv = m; noterHJ(g, m, S.restartKick); } if (g.user) S.ev.passes++;
  }
  function lacher(p, vx, vz) { const b = S.ball; b.owner = null; b.vx = vx; b.vz = vz; b.vy = 1; b.lastKick = p; b.noPick = p; b.npT = .3; b.recv = null; }

  // ---------- fautes et arrêts de jeu ----------
  function faute(auteur, victime) {
    const b = S.ball, u = S.user;
    auteur.stun = .8; Son.sifflet(1);
    const team = victime.team, dir = S.T[team].dir;
    const x = victime.x, z = victime.z, dansSurface = Math.abs(x - dir * HL) < 16.5 && Math.abs(z) < 20.16;
    let txt = 'Faute de ' + (auteur.user ? 'toi' : auteur.nom);
    if (R() < (auteur.slide > 0 ? .45 : .22)) {
      auteur.carton++; txt += auteur.carton > 1 ? ' : carton rouge !' : ' : carton jaune';
      if (auteur.user) { S.cartons = auteur.carton; if (auteur.carton > 1) { S.expulse = true; logue('🟥 Tu es expulsé'); } else logue('🟨 Carton jaune pour toi'); }
      else if (auteur.carton > 1) { logue('🟥 Expulsion de ' + auteur.nom); scene.remove(auteur.m.o); auteur.x = 999; auteur.z = 999; S.T[auteur.team].ps = S.T[auteur.team].ps.filter(q => q !== auteur); S.all = S.all.filter(q => q !== auteur); }
      else logue('🟨 ' + auteur.nom);
    }
    message(txt, 1.6);
    if (dansSurface) return arret('penalty', team, dir * (HL - 11), 0);
    arret('cf', team, x, z);
  }
  function arret(type, team, x, z) {
    const b = S.ball, T = S.T[team], dir = T.dir, u = S.user;
    b.x = x; b.z = z; b.y = .2; b.vx = b.vy = b.vz = 0; b.shot = null; b.recv = null;
    let tk;
    if (type === '6m') tk = T.ps.find(p => p.gk);
    else if (type === 'penalty' && team === 0 && (S.cfg.tireur || u.role === 'BU') && !S.expulse) tk = u;
    else tk = T.ps.filter(p => !p.gk && !(p.user && S.expulse)).sort((a, c) => d2(a, b) - d2(c, b))[0];
    if (type === 'corner' || type === 'touche') { tk = T.ps.filter(p => !p.gk && !(p.user && S.expulse) && (p.role !== 'DC' || type === 'touche')).sort((a, c) => d2(a, b) - d2(c, b))[0]; }
    tk.x = x - (type === 'touche' ? 0 : dir * .5); tk.z = z + (type === 'touche' ? Math.sign(z) * .4 : 0); tk.vx = tk.vz = 0;
    if (type === 'penalty') {
      for (const p of S.all) if (p !== tk && !p.gk) { const ex = dir * (HL - 20); if (dir * p.x > dir * ex) p.x = ex - dir * R() * 4; }
      const gk = S.T[1 - team].ps.find(p => p.gk); gk.x = dir * (HL - .3); gk.z = 0;
    }
    if (type === 'cf') { // mur
      const opp = S.T[1 - team].ps.filter(p => !p.gk).sort((a, c) => d2(a, b) - d2(c, b)).slice(0, 3), gx = dir * HL;
      const vx = gx - x, vz = -z, m = Math.hypot(vx, vz) || 1;
      opp.forEach((p, i) => { if (m < 35) { p.x = x + vx / m * 9.15 - vz / m * (i - 1) * .7; p.z = z + vz / m * 9.15 + vx / m * (i - 1) * .7; p.mur = 1.6; } });
    }
    donner(tk, true); S.state = 'arret'; S.rt = type === 'penalty' ? 1.6 : 1.1; S.kick = { type, team, tk }; S.protect = tk;
    if (type === 'corner') S.setp = { team, t: 6 };
    message({ corner: 'Corner', touche: 'Touche', '6m': 'Six mètres', cf: 'Coup franc', penalty: 'PENALTY !' }[type] || '', 1.2);
    if (tk.user) $('h3Aide').textContent = type === 'penalty' ? 'Vise avec le joystick, maintiens TIR pour la puissance' : type === 'cf' ? 'Passe, passe longue ou tir direct' : 'À toi de jouer : passe ou passe longue';
  }
  function autoArret(p) {
    const k = S.kick, T = S.T[p.team], dir = T.dir, b = S.ball;
    if (!k) return;
    if (k.type === 'penalty') return tir(p, .85 + R() * .15);
    if (k.type === 'corner') {
      const pts = T.ps.filter(q => !q.gk && Math.abs(q.x - dir * HL) < 17 && Math.abs(q.z) < 15);
      const t = pts.length ? pts[R() * pts.length | 0] : null; const tx = dir * (HL - 7 - R() * 5), tz = (R() - .5) * 12;
      frapper(p, t ? t.x : tx, t ? t.z : tz, 22, true); if (t) S.ball.recv = t; return;
    }
    if (k.type === '6m') return degager(p);
    if (k.type === 'cf' && Math.abs(b.x - dir * HL) < 30 && Math.abs(b.z) < 20 && R() < .45) return tir(p, .85);
    const t = meilleurePasse(p, true); if (t) passe(t.p, t.m, t.loft); else degager(p);
  }

  // ---------- IA ----------
  function gkPlace(g) {
    const dir = S.T[g.team].dir, gx = -dir * HL, b = S.ball;
    const dB = Math.hypot(b.x - gx, b.z), off = cl(1 + dB / 16, 1, 5);
    const ax = b.x - gx, az = b.z, am = Math.hypot(ax, az) || 1;
    return { x: gx + ax / am * off, z: cl(az / am * off, -GW2 + .4, GW2 - .4) };
  }
  function meilleurePasse(p, auto) {
    const T = S.T[p.team], dir = T.dir; let best = null, bs = auto ? -1e9 : .6;
    for (const m of T.ps) {
      if (m === p || m.gk || (m.user && S.expulse)) continue;
      const d = d2(p, m); if (d < 4 || d > 42) continue;
      const prog = (m.x - p.x) * dir, libre = Math.min(6, procheAdv(m)), lane = couloirLibre(p, m);
      let sc = prog * .07 + libre * .28 - (lane ? 0 : 1.6) - Math.max(0, d - 28) * .06;
      if (m.user) sc += S.call > 0 ? 3 : .5;
      if (horsJeu(m)) { if (R() > .8) sc -= 5; else sc += 1.2; }
      if (sc > bs) { bs = sc; best = { p, m, loft: !lane || d > 30 }; }
    }
    return best;
  }
  function ia(p, dt) {
    const b = S.ball, T = S.T[p.team], dir = T.dir;
    if (p.x > 500) return;
    if (p.mur > 0) { p.mur -= dt; p.tvx = p.tvz = 0; return; }
    if (p.stun > 0 || p.dive > 0) return;
    if (p.gk) return iaGK(p, dt);
    if (b.owner === p) return iaPorteur(p, dt);
    const s = spd(p);
    if (S.state === 'arret' && S.protect && S.protect !== p) { // replacement pendant un arrêt de jeu
      const att = S.protect.team === p.team;
      let tg = slot(p, att);
      if (S.kick && S.kick.type === 'corner') { const k = S.kick; if (p.team === k.team && ['DC', 'BU', 'AIL', 'MC'].includes(p.role)) tg = { x: S.T[k.team].dir * (HL - 6 - R() * 7), z: (p.l) * 10 }; else if (p.team !== k.team) tg = { x: S.T[k.team].dir * (HL - 5 - (p.f + 1) * 4), z: p.l * 9 }; }
      if (S.kick && S.kick.type === 'penalty') { tg = { x: p.x, z: p.z }; }
      if (d2(tg, b) < 9.15 && S.kick && S.kick.type !== 'envoi' && !att) { const a = Math.atan2(tg.z - b.z, tg.x - b.x); tg = { x: b.x + Math.cos(a) * 9.5, z: b.z + Math.sin(a) * 9.5 }; }
      vers(p, tg.x, tg.z, s * .7); return;
    }
    if (b.recv === p) { const tt = Math.min(1, d2(p, b) / 15); vers(p, b.x + b.vx * tt * .6, b.z + b.vz * tt * .6, s * 1.1); return; }
    const owner = b.owner, nous = owner ? owner.team === p.team : null;
    if (!owner) { // ballon libre : le plus proche de chaque équipe y va
      const tt = .35; const px = b.x + b.vx * tt, pz = b.z + b.vz * tt;
      let n1 = null, n1d = 1e9, n2d = 1e9;
      for (const q of T.ps) { if (q.gk || q.x > 500) continue; const e = Math.hypot(q.x - px, q.z - pz); if (q.user) { n2d = e; continue; } if (e < n1d) { n1d = e; n1 = q; } }
      if (n1 === p && (n1d < n2d - 2 || p.team === 1 || n2d > 7)) { vers(p, px, pz, s * 1.12); return; }
    }
    p.rep -= dt;
    if (p.rep <= 0) {
      p.rep = .25 + R() * .15; p.erreurHJ = (p.erreurHJ || 0) - p.rep; if (p.erreurHJ <= 0 && (p.role === 'BU' || p.role === 'AIL') && R() < .07) p.erreurHJ = 4;
      const att = nous === true || (!owner && b.last === p.team);
      let tg = slot(p, att);
      if (att && owner && owner !== p) {
        // appels en profondeur des attaquants
        if ((p.role === 'BU' || p.role === 'AIL') && R() < .15) p.appel = 2;
        if (p.appel > 0) { const lg = ligneHJ(p.team) + (p.erreurHJ > 0 ? 1.6 : -.1); tg = { x: dir * Math.min(dir * cl(tg.x + dir * 9, -HL + 6, HL - 6), lg), z: tg.z }; }
      }
      if (!att && owner) {
        const own = -dir * HL;
        // marquage : l'adversaire le plus proche de ma zone
        let m = null, md = 11;
        for (const q of S.T[1 - p.team].ps) { if (q === owner || q.gk) continue; const e = Math.hypot(q.x - tg.x, q.z - tg.z); if (e < md) { md = e; m = q; } }
        if (m) { const gx = own - m.x, gz = -m.z, gm = Math.hypot(gx, gz) || 1; tg = { x: m.x + gx / gm * 2, z: m.z + gz / gm * 2 }; }
      }
      p.tx = tg.x; p.tz = tg.z;
    }
    if (p.appel > 0) p.appel -= dt;
    // pressing
    if (owner && !nous && !owner.gk) {
      let pr = null, pd = 1e9, pr2 = null, pd2 = 1e9;
      for (const q of T.ps) { if (q.gk || q.user || q.x > 500) continue; const e = d2(q, owner); if (e < pd) { pd2 = pd; pr2 = pr; pd = e; pr = q; } else if (e < pd2) { pd2 = e; pr2 = q; } }
      const zoneDanger = Math.abs(owner.x - (-dir * HL)) < 30;
      if (pr === p || (pr2 === p && zoneDanger && (S.D.tacl > .8 || p.team === 0))) {
        const own = -dir * HL, gx = own - owner.x, gz = -owner.z, gm = Math.hypot(gx, gz) || 1;
        vers(p, owner.x + gx / gm * .8, owner.z + gz / gm * .8, s * (p.team === 1 ? 1.05 : 1));
        if (d2(p, owner) < 1.4 && p.tk <= 0 && S.state === 'jeu' && S.protect !== owner && !owner.gk) iaTacle(p, owner);
        return;
      }
    }
    vers(p, p.tx, p.tz, s * (Math.hypot(p.tx - p.x, p.tz - p.z) > 8 ? .95 : .7));
  }
  function iaTacle(p, c) {
    const D = S.D;
    if (c.user && S.clock - (c.recuT || 0) < .55) return;
    if (!p.wind) { p.wind = .2; return; }
  }
  function resoudreTacle(p) {
    const b = S.ball, c = b.owner, D = S.D;
    p.wind = 0; p.tk = .9 + R() * .8;
    if (!c || c.team === p.team || d2(p, c) > 1.6) return;
    const rate = p.team === 1 ? cl(D.tacl * .8, .2, .95) : .65;
    if (R() > rate) return;
    p.slide = .3;
    const fx = c.user ? (S.cfg.fx || {}) : {};
    const prot = c.at.DRI * (fx.dribble || 1) + c.at.PHY * .15;
    const ps = cl(.48 + (p.at.DEF - prot) / 85 - (c.user ? D.aide * .25 : 0), .08, .82);
    if (R() < ps) { c.stun = .45; if (R() < .5) donner(p); else { lacher(c, (p.x < c.x ? 1 : -1) * 3, (R() - .5) * 5); b.last = p.team; } Son.frappe(.3); }
    else { p.stun = .6; if (R() < .12) faute(p, c); }
  }
  function iaPorteur(p, dt) {
    const b = S.ball, T = S.T[p.team], dir = T.dir, s = spd(p), D = S.D, gx = dir * HL;
    if (S.state === 'arret' && S.protect === p) { if (S.rt <= 0) autoArret(p); p.tvx = p.tvz = 0; return; }
    const dG = Math.hypot(gx - p.x, p.z), o = adv(p), pr = o ? d2(o, p) : 99;
    p.dec -= dt;
    if (p.dec <= 0) {
      p.dec = (p.team === 1 ? .45 - D.ia * .15 : .38) + R() * .3;
      const u = S.user;
      if (p.team === 0 && !S.expulse && S.profondeur > 0 && !u.gk) { profondeurPasse(p, u); return; }
      if (p.team === 0 && !S.expulse && S.call > 0 && d2(p, u) < 45 && !u.gk && (!horsJeu(u) || R() < .15)) { passe(p, u, !couloirLibre(p, u) || d2(p, u) > 28); return; }
      const angleOk = Math.abs(p.z) < 18;
      if (dG < 25 && angleOk && (R() < (dG < 15 ? .55 : .18) || (pr < 1.8 && dG < 20))) { tir(p, .72 + R() * .28); return; }
      // centre depuis l'aile
      if (Math.abs(p.x - gx) < 16 && Math.abs(p.z) > 14 && R() < .6) {
        const box = T.ps.filter(q => q !== p && !q.gk && Math.abs(q.x - gx) < 16 && Math.abs(q.z) < 12 && !(q.user && S.expulse));
        const t = box.length ? box[R() * box.length | 0] : null;
        frapper(p, t ? t.x : gx - dir * 8, t ? t.z : (R() - .5) * 10, 21, true); if (t) { b.recv = t; noterHJ(p, t, null); } return;
      }
      const bp = meilleurePasse(p, false);
      if (bp && (pr < 4 || R() < .35)) { passe(p, bp.m, bp.loft); return; }
      if (pr < 1.6 && bp) { passe(p, bp.m, bp.loft); return; }
    }
    // conduite de balle
    let tx = gx, tz = p.z * .7;
    if (p.role === 'AIL' && Math.abs(p.x - gx) > 18) tz = p.z * 1.05;
    let dx = tx - p.x, dz = tz - p.z; const m = Math.hypot(dx, dz) || 1; dx /= m; dz /= m;
    if (o && pr < 5) { const ax = p.x - o.x, az = p.z - o.z, am = Math.hypot(ax, az) || 1; dz += az / am * .8 * (5 - pr) / 5; dx += ax / am * .2 * (5 - pr) / 5; }
    const mm = Math.hypot(dx, dz) || 1;
    p.tvx = dx / mm * s * (dG < 35 ? 1.02 : .92); p.tvz = dz / mm * s * (dG < 35 ? 1.02 : .92);
  }
  function iaGK(g, dt) {
    const b = S.ball, D = S.D, dir = S.T[g.team].dir, gx = -dir * HL;
    if (b.owner === g) {
      g.tvx = g.tvz = 0; g.hold = (g.hold || 0) + dt;
      if (g.hold > 1.3 && !(S.state === 'arret' && S.rt > 0)) { g.hold = 0; const bp = meilleurePasse(g, false); if (bp && R() < .55 && !bp.loft) passe(g, bp.m, false); else degager(g); }
      return;
    }
    g.hold = 0;
    if (b.shot && b.shot.team !== g.team && !g.reacted) {
      const delay = g.team === 1 ? D.react * (1.25 - D.gk * .45) : .26;
      if (S.clock - b.shot.t > delay) {
        g.reacted = true;
        if (Math.abs(b.vx) > 1) {
          const tt = (g.x - b.x) / b.vx;
          if (tt > 0) {
            const cz = b.z + b.vz * tt, dz = cz - g.z;
            if (Math.abs(dz) > .7) { const mx = g.team === 1 ? 4.8 + D.gk * 3.8 : 7.6; const v = Math.min(mx, Math.abs(dz) / Math.max(.25, Math.min(tt, .55)) + 1); g.dive = .55; g.dvz = Math.sign(dz) * v; g.dvx = 0; g.dy = .3; }
          }
        }
      }
      return;
    }
    const dB = Math.hypot(b.x - gx, b.z);
    if (!b.owner && dB < 11 && !b.shot && Math.abs(b.z) < 18) { vers(g, b.x, b.z, 6.8); return; }
    const t = gkPlace(g); vers(g, t.x, t.z, 5.5);
  }

  // ---------- mouvement ----------
  function bouger(p, dt) {
    if (p.x > 500) return;
    if (p.wind > 0) { p.wind -= dt; if (p.wind <= 0) resoudreTacle(p); }
    if (p.dive > 0) { p.dive -= dt; p.x += p.dvx * dt; p.z += p.dvz * dt; if (p.dive <= 0) { p.lay = .5; p.stun = .45; } return; }
    if (p.kick > 0) p.kick -= dt;
    if (p.lay > 0) p.lay -= dt;
    if (p.slide > 0) p.slide -= dt;
    if (p.tk > 0) p.tk -= dt;
    if (p.stun > 0) { p.stun -= dt; p.vx *= .9; p.vz *= .9; }
    else { const k = Math.min(1, dt * 6.5); p.vx += ((p.tvx || 0) - p.vx) * k; p.vz += ((p.tvz || 0) - p.vz) * k; }
    p.x += p.vx * dt; p.z += p.vz * dt;
    const sp = Math.hypot(p.vx, p.vz);
    if (sp > .5) { p.fx = p.vx / sp; p.fz = p.vz / sp; }
    else if (!p.user || S.ball.owner !== p) { const bx = S.ball.x - p.x, bz = S.ball.z - p.z, bm = Math.hypot(bx, bz) || 1; p.fx += (bx / bm - p.fx) * dt * 4; p.fz += (bz / bm - p.fz) * dt * 4; const fm = Math.hypot(p.fx, p.fz) || 1; p.fx /= fm; p.fz /= fm; }
    p.run = sp; p.phase += sp * dt * 2.1;
    p.x = cl(p.x, -HL - 3, HL + 3); p.z = cl(p.z, -HW - 3, HW + 3);
  }
  function separer() {
    const P = S.all;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], c = P[j]; if (a.x > 500 || c.x > 500) continue;
      const dx = c.x - a.x, dz = c.z - a.z, d = dx * dx + dz * dz;
      if (d > 0 && d < .56) { const e = Math.sqrt(d), k = (.75 - e) / 2 / e; a.x -= dx * k; a.z -= dz * k; c.x += dx * k; c.z += dz * k; }
    }
  }

  // ---------- ballon ----------
  function balle(dt, calme) {
    const b = S.ball;
    if (b.npT > 0) b.npT -= dt;
    if (b.owner) {
      const p = b.owner; b.x = p.x + p.fx * .5; b.z = p.z + p.fz * .5; b.y = .2; b.vx = p.vx; b.vz = p.vz; b.vy = 0;
      b.spin += Math.hypot(p.vx, p.vz) * dt * 4;
      return;
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    b.spin += Math.hypot(b.vx, b.vz) * dt * 5;
    if (b.y > .2 || b.vy > 0) { b.vy -= 9.8 * dt; if (b.y < .2) { b.y = .2; b.vy = -b.vy * .48; if (b.vy < 1) b.vy = 0; b.vx *= .8; b.vz *= .8; } }
    else { const f = Math.exp(-(S.pluie ? .45 : .62) * dt); b.vx *= f; b.vz *= f; }
    if (calme) return;
    // arrêts
    if (b.shot) {
      for (const g of S.all) {
        if (!g.gk || g.team === b.shot.team || g.x > 500) continue;
        if (Math.abs(b.x - g.x) > .7 || b.y > 2.9) continue;
        let reach = (g.dive > 0 || g.lay > 0) ? 1.55 : .95;
        if (g.user) reach *= (S.cfg.fx && S.cfg.fx.reach) || 1;
        if (!g.user && g.team === 1) reach *= .76 + S.D.gk * .2; else if (!g.user) reach *= .88;
        const dy = Math.max(0, b.y - (g.dive > 0 ? 1.2 : 1.9));
        if (Math.hypot(g.z - b.z, dy) < reach) {
          const sp = Math.hypot(b.vx, b.vz), sk = g.user ? (g.at.REF + g.at.PLO) / 200 : (g.team === 1 ? .55 + S.D.gk * .3 : .74);
          if (g.user) S.ev.arrets++;
          const capte = R() < cl(.2 + sk * .5 - (sp - 22) * .025, .1, .8);
          Son.clameur(.1, 1.2); S.slow = g.user ? .8 : 0;
          if (capte) { donner(g); message(g.user ? 'ARRÊT !' : 'Arrêt du gardien', 1); return; }
          b.shot = null; b.vx = -b.vx * .25; b.vz = (b.z < g.z ? -1 : 1) * (5 + R() * 6); b.vy = 2 + R() * 3; b.lastKick = g; b.noPick = g; b.npT = .4; b.last = g.team;
          message(g.user ? 'PARADE !' : 'Parade !', .9); return;
        }
      }
    }
    // but ou sortie de but
    if (Math.abs(b.x) > HL) {
      const side = Math.sign(b.x), attTeam = S.T[0].dir === side ? 0 : 1;
      if (Math.abs(b.z) < GW2 && b.y < GH) return but(attTeam);
      if (Math.abs(b.z) < GW2 + .15 && b.y < GH + .1) { b.vx = -b.vx * .5; Son.frappe(.6); message('Poteau !', .8); b.shot = null; return; }
      const defTeam = 1 - attTeam;
      if (b.last === defTeam) return arret('corner', attTeam, side * (HL - .3), Math.sign(b.z || 1) * (HW - .3));
      if (b.wasShot && b.lastKick && b.lastKick.team === attTeam && S.cadre === false) {}
      return arret('6m', defTeam, side * (HL - 5.5), Math.sign(b.z || 1) * 5);
    }
    if (Math.abs(b.z) > HW) { const t = 1 - b.last; return arret('touche', t, cl(b.x, -HL + 1, HL - 1), Math.sign(b.z) * (HW - .2)); }
    if (b.shot && Math.hypot(b.vx, b.vz) < 5) b.shot = null;
    // contrôle du ballon
    let best = null, bd = 9;
    for (const p of S.all) {
      if (p.x > 500 || p.stun > 0 || p.dive > 0) continue;
      if (p === b.noPick && b.npT > 0) continue;
      if (p.user && S.expulse) continue;
      const d = Math.hypot(p.x - b.x, p.z - b.z), r = p.user ? 1.25 : p.gk ? 1.2 : 1;
      const own = p.gk && Math.abs(p.x - (-S.T[p.team].dir * HL)) < 16.5 && Math.abs(p.z) < 20;
      if (d < r && b.y < (own ? 2.5 : 1.3) && d < bd) { bd = d; best = p; }
    }
    if (best) {
      const p = best, sp = Math.hypot(b.vx, b.vz);
      if (b.shot && p.gk) return;
      if (b.shot) { if (R() < .35) { b.vx *= -.3; b.vz = b.vz * .3 + (R() - .5) * 8; b.shot = null; b.lastKick = p; b.last = p.team; b.noPick = p; b.npT = .3; } return; }
      let ok = p === b.recv || sp < 12 || p.user || p.team === b.last;
      if (!ok) { ok = R() < (p.team === 0 ? .5 : .32 * S.D.ia + .1) * (p.at.DEF / 75) * ((p.user && S.cfg.fx && S.cfg.fx.intercept) || 1); if (!ok) { b.noPick = p; b.npT = .3; } }
      if (ok) donner(p);
    }
  }
  function but(team) {
    const b = S.ball, u = S.user, sh = b.lastKick;
    S.score[team]++; S.state = 'but'; S.bt = 3.2; S.butPar = team;
    const dir = S.T[team].dir; b.vx *= .15; b.vz *= .15;
    let txt;
    if (team === 0) {
      if (sh === u) { S.ev.buts++; txt = 'BUUUT ! ' + u.nom; logue('⚽ BUT de toi !'); }
      else { const a = S.assist && S.assist.p === sh && S.clock - S.assist.t < 12; if (a) { S.ev.passD++; logue('⚽ But de ' + (sh ? sh.nom : 'ton équipe') + ' sur ta passe'); txt = 'BUT ! Passe décisive !'; } else { logue('⚽ But de ' + (sh ? sh.nom : 'ton équipe')); txt = 'BUT ! ' + (sh ? sh.nom : ''); } }
    } else { if (u.gk) S.ev.encaisses++; logue('⚽ But adverse (' + (sh ? sh.nom : '') + ')'); txt = 'But encaissé'; }
    S.assist = null;
    message(txt, 2.8); Son.clameur(team === 0 ? .32 : .05, 3); Son.sifflet(1); S.slow = .9;
    const net = G3['net' + dir]; if (net) { net.scale.x = 1.25; setTimeout(() => { net.scale.x = 1; }, 450); }
    if (navigator.vibrate) try { navigator.vibrate(team === 0 ? [80, 40, 120] : 60); } catch (_) {}
  }
  function miTemps() {
    S.state = 'mt'; Son.sifflet(2);
    $('mt3d').innerHTML = `<div class="pcard"><h3 class="c">Mi-temps</h3><div class="pscore"><span>${esc(nomH())}</span><b>${scoreTxt()}</b><span>${esc(nomA())}</span></div>
      ${statsHtml()}<button class="big" id="mtGo">Seconde période</button></div>`;
    $('mt3d').hidden = false;
    $('mtGo').onclick = () => { $('mt3d').hidden = true; S.half = 2; S.T[0].dir *= -1; S.T[1].dir *= -1; S.min = 45; S.state = 'arret'; coupEnvoi(1); S.stam = Math.min(1, S.stam + .5); last = performance.now(); };
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nomH = () => S.cfg.dom ? S.cfg.nous.nom : S.cfg.adv.nom, nomA = () => S.cfg.dom ? S.cfg.adv.nom : S.cfg.nous.nom;
  const scoreTxt = () => S.cfg.dom ? S.score[0] + ' - ' + S.score[1] : S.score[1] + ' - ' + S.score[0];
  function statsHtml() {
    const e = S.ev, pt = S.poss[0] + S.poss[1] || 1, pos = Math.round(S.poss[0] / pt * 100);
    const it = S.cfg.poste === 'GB' ? [['Arrêts', e.arrets], ['Relances', e.relances], ['Passes', e.passesOK + '/' + e.passes]]
      : [['Buts', e.buts], ['Passes déc.', e.passD], ['Tirs', e.tirs], ['Passes', e.passesOK + '/' + e.passes], ['Tacles', e.taclesOK + '/' + e.tacles], ['Balles perdues', e.ballesPerdues]];
    return `<p class="c mut">Possession ${pos}% · Tirs ${S.tirs[0]} – ${S.tirs[1]} · Ta note ${note().toFixed(1)}</p><div class="kv">${it.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;
  }
  function note() {
    const e = S.ev, u = S.user, nous = S.score[0], eux = S.score[1], prog = cl((S.min - (S.cfg.debut || 0)) / Math.max(1, 90 - (S.cfg.debut || 0)), 0, 1);
    const def = ['GB', 'DC', 'DL', 'MDC'].includes(S.cfg.poste);
    let n = 6.2 + e.buts * 1 + e.passD * .65 + e.tirsCadres * .1 - (e.tirs - e.tirsCadres) * .04 + e.passesOK * .025 - (e.passes - e.passesOK) * .07
      + e.taclesOK * .16 - (e.tacles - e.taclesOK) * .05 + e.interceptions * .12 + e.arrets * .35 - e.ballesPerdues * .07 + e.relances * .03
      + (nous > eux ? .3 : nous < eux ? -.3 : 0) * prog - S.cartons * .3 - (S.expulse ? .8 : 0);
    if (def) n -= eux * (u.gk ? .25 : .12); if (def && eux === 0 && prog > .9) n += .5;
    return Math.round(cl(n, 3, 10) * 10) / 10;
  }
  function finMatch(simule) {
    if (S.state === 'fin') return;
    // fin simulée (expulsion ou bouton) : buts restants tirés au hasard
    if (simule) {
      const reste = Math.max(0, S.fin - S.min) / 90, l = S.cfg.lam || [1.3, 1.3];
      const po = x => { let L = Math.exp(-x), k = 0, p = 1; do { k++; p *= R(); } while (p > L); return k - 1; };
      const a = po(l[0] * reste * (S.expulse ? .75 : 1)), c = po(l[1] * reste * (S.expulse ? 1.25 : 1)); S.score[0] += a; S.score[1] += c;
      if (a || c) logue('Fin du match simulée : ' + a + ' but(s) pour, ' + c + ' contre');
      if (S.user.gk && !S.expulse) S.ev.encaisses += c;
      S.min = S.fin;
    }
    S.state = 'fin'; Son.sifflet(3);
    if (S.cadre) S.ev.tirsCadres = Math.max(S.ev.tirsCadres, 1);
    $('p3d').hidden = true;
    $('mt3d').innerHTML = `<div class="pcard"><h3 class="c">Fin du match</h3><div class="pscore"><span>${esc(nomH())}</span><b>${scoreTxt()}</b><span>${esc(nomA())}</span></div>
      ${statsHtml()}<ul class="tick">${S.log.slice(-8).reverse().map(([m, t]) => `<li><b>${m}'</b> ${esc(t)}</li>`).join('')}</ul><button class="big" id="finGo">Continuer</button></div>`;
    $('mt3d').hidden = false;
    $('finGo').onclick = () => {
      const s = S, r = { pour: s.score[0], contre: s.score[1], ev: s.ev, note: note(), min: Math.round(Math.min(90, s.min) - (s.cfg.debut || 0) - (s.expulse ? Math.max(0, s.fin - s.minExp) : 0)), log: s.log, expulse: s.expulse, cartons: s.cartons };
      fermer(); s.cb(r);
    };
  }
  function fermer() { cancelAnimationFrame(raf); $('s3d').hidden = true; $('mt3d').hidden = true; nettoyer(); Son.stop(); }

  // ---------- rendu ----------
  function autoQualite(dt) {
    const A = S.aq || (S.aq = { t: 0, n: 0, etape: 0 });
    if (S.state === 'pause' || S.state === 'mt' || A.etape >= 2) return;
    A.t += dt; A.n++;
    if (A.t < 4) return;
    const fps = A.n / A.t; A.t = 0; A.n = 0;
    if (fps >= 28) { A.ok = (A.ok || 0) + 1; if (A.ok > 2) A.etape = 2; return; }
    if (A.etape === 0 && ren.shadowMap.enabled) { ren.shadowMap.enabled = false; if (keyLight) keyLight.castShadow = false; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); A.etape = 1; message('Graphismes ajustés pour la fluidité', 1.5); }
    else { ren.setPixelRatio(1); resize(); A.etape = 2; }
  }
  function rendu(dt) {
    if (!S) return;
    autoQualite(dt);
    const b = S.ball, u = S.user;
    if (S.expulse && !S.minExp) { S.minExp = S.min; message('Tu es expulsé : fin du match simulée', 2.5); setTimeout(() => S && S.state !== 'fin' && finMatch(true), 1800); }
    for (const p of S.all) {
      if (p.x > 500) { p.m.o.visible = false; continue; }
      const m = p.m; m.o.position.set(p.x, 0, p.z); m.o.rotation.y = Math.atan2(-p.fz, p.fx);
      m.o.visible = true; animer(p, dt);
      if (p.dy && p.dive <= 0 && p.lay <= 0) p.dy = 0;
    }
    const by = Math.max(.2, b.y);
    ballMesh.position.set(b.x, by, b.z); ballMesh.rotation.z = -b.spin; ballShadow.position.set(b.x + by * .15, .03, b.z);
    const sc = .45 + Math.min(.4, by * .05); ballShadow.scale.set(sc, sc, 1);
    userRing.visible = !S.expulse; userRing.position.set(u.x, .04, u.z); userMarker.visible = !S.expulse; userMarker.position.set(u.x, 2.45 + Math.sin(S.clock * 4) * .08, u.z); userMarker.rotation.y += dt * 2;
    { const lh = G3.ligneHJ, show = S.D.aide >= .5 && !S.expulse && !u.gk && b.owner && b.owner.team === 0 && S.T[0].dir * u.x > 0; lh.visible = !!show; if (show) lh.position.x = S.T[0].dir * ligneHJ(0); }
    if (keyLight) { keyLight.position.set(look.x - 25, 70, look.z + 35); keyLight.target.position.set(look.x, 0, look.z); const base = G3.jour ? 1.9 : 1.45; keyLight.intensity = S.noir > 0 ? base * (.3 + (S.noir < 1 ? (1 - S.noir) * .7 : Math.random() < .03 ? .4 : 0)) : base; }
    animPluie(dt);
    for (const t of ledTex) t.offset.x = (t.offset.x + dt * .025) % 1;
    if (G3.foules) { const j = S.state === 'but' ? Math.abs(Math.sin(S.clock * 14)) * .012 : 0; for (const t of G3.foules) t.offset.y = j; }
    label.visible = !S.expulse; label.position.set(u.x, 3.1, u.z);
    targetRing.visible = !!S.cible; if (S.cible) targetRing.position.set(S.cible.x, .04, S.cible.z);
    // caméra
    const portrait = H > W;
    const mode = portrait ? (S.camMode === 'tv' ? 'fond' : S.camMode) : S.camMode, suit = S.expulse || S.state === 'but' ? b : u;
    const wu = u.gk ? .45 : .22, fxp = S.state === 'but' ? b.x * .8 : b.x * (1 - wu) + u.x * wu, fzp = b.z * .7 + u.z * .3;
    let px, py, pz, lx, lz, fov;
    if (mode === 'joueur') {
      // caméra qui suit ton joueur (un peu de ballon pour garder l'action à l'écran)
      const d = S.T[0].dir, cx = suit.x * .82 + b.x * .18, cz = suit.z * .82 + b.z * .18;
      if (portrait) { px = cx - d * 15; py = 11.5; pz = cz * .92; lx = cx + d * 7; lz = cz; fov = 55; }
      else { px = cx; py = 10.5; pz = cz + 19; lx = cx + (b.x - suit.x) * .12; lz = cz - 1.5; fov = 33; }
    } else if (mode === 'tv') { px = fxp * .94; py = 14; pz = fzp * .3 + 34; lx = fxp; lz = fzp * .6 - 2; fov = 25; }
    else if (mode === 'pro') { px = u.x * .6 + fxp * .4; py = 9; pz = u.z * .6 + fzp * .2 + 17; lx = u.x * .6 + fxp * .4; lz = u.z * .7 + fzp * .3; fov = 38; }
    else { const d = S.T[0].dir; px = fxp - d * 26; py = 19; pz = fzp * .85; lx = fxp + d * 8; lz = fzp; fov = portrait ? 58 : 45; }
    if (S.state === 'but') { fov *= .82; }
    const k = S.camInit ? Math.min(1, dt * 2.8) : 1; S.camInit = true;
    cam.position.x += (px - cam.position.x) * k; cam.position.y += (py - cam.position.y) * k; cam.position.z += (pz - cam.position.z) * k;
    look.x += (lx - look.x) * k * 1.2; look.z += (lz - look.z) * k * 1.2;
    if (Math.abs(cam.fov - fov) > .1) { cam.fov += (fov - cam.fov) * k; cam.updateProjectionMatrix(); }
    cam.lookAt(look.x, 0, look.z);
    ren.render(scene, cam);
    // HUD
    S.hudT -= dt;
    if (S.hudT <= 0) {
      S.hudT = .2;
      $('h3S').textContent = scoreTxt();
      const mi = Math.floor(S.min), sec = Math.floor((S.min - mi) * 60);
      $('h3T').textContent = (mi < 10 ? '0' : '') + mi + ':' + (sec < 10 ? '0' : '') + sec;
      $('h3N').textContent = note().toFixed(1);
      $('h3St').style.width = Math.round(S.stam * 100) + '%';
      $('h3Aide').hidden = !(S.state === 'arret' && S.protect === u);
      // flèche si ton joueur est hors écran
      const v = new THREE.Vector3(u.x, 1, u.z).project(cam), off = Math.abs(v.x) > 1 || Math.abs(v.y) > 1;
      const fl = $('h3Off'); fl.hidden = !off || S.expulse;
      if (off) { fl.style.left = cl((v.x + 1) / 2 * W, 20, W - 20) + 'px'; fl.style.top = cl((1 - v.y) / 2 * H, 60, H - 20) + 'px'; }
    }
  }
  function resize() {
    if (!ren) return;
    W = view.clientWidth || innerWidth; H = view.clientHeight || innerHeight;
    ren.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
  }

  // ---------- entrées ----------
  function lier() {
    if (bound) return; bound = true;
    const zone = $('j3Zone'), base = $('j3Base'), knob = $('j3Knob');
    zone.addEventListener('pointerdown', e => {
      Son.init(); if (inp.jid !== null) return; inp.jid = e.pointerId; inp.ox = e.clientX; inp.oy = e.clientY;
      const r = zone.getBoundingClientRect(); base.style.left = (e.clientX - r.left) + 'px'; base.style.top = (e.clientY - r.top) + 'px'; base.style.opacity = 1;
      try { zone.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault();
    });
    zone.addEventListener('pointermove', e => {
      if (e.pointerId !== inp.jid) return; let dx = e.clientX - inp.ox, dy = e.clientY - inp.oy; const m = Math.hypot(dx, dy), mx = 50;
      if (m > mx) { inp.ox += dx * (1 - mx / m); inp.oy += dy * (1 - mx / m); dx *= mx / m; dy *= mx / m; const r = zone.getBoundingClientRect(); base.style.left = (inp.ox - r.left) + 'px'; base.style.top = (inp.oy - r.top) + 'px'; }
      inp.jx = dx / mx; inp.jy = dy / mx; if (Math.hypot(inp.jx, inp.jy) < .15) inp.jx = inp.jy = 0;
      knob.style.transform = `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
    });
    const up = e => { if (e.pointerId !== inp.jid) return; inp.jid = null; inp.jx = inp.jy = 0; knob.style.transform = 'translate(-50%,-50%)'; base.style.opacity = .4; };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
    for (const k of ['a', 'b', 'c', 'd']) {
      const el = $('b3' + k);
      el.addEventListener('pointerdown', e => { e.preventDefault(); Son.init(); inp.b[k] = 1; inp.e[k] = 1; if (k === 'b') inp.tb = performance.now(); el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (_) {} if (navigator.vibrate) try { navigator.vibrate(8); } catch (_) {} });
      const rel = () => { if (!inp.b[k]) return; inp.b[k] = 0; el.classList.remove('on'); if (k === 'b') { inp.rb = 1; inp.hold = (performance.now() - inp.tb) / 1000; } };
      el.addEventListener('pointerup', rel); el.addEventListener('pointercancel', rel);
    }
    addEventListener('keydown', e => {
      if (!S) return; const k = e.key.toLowerCase(); if (inp.keys[k]) return; inp.keys[k] = 1; Son.init();
      const map = { j: 'a', k: 'b', l: 'c', ' ': 'd' }; const b = map[k]; if (b) { inp.b[b] = 1; inp.e[b] = 1; if (b === 'b') inp.tb = performance.now(); if (k === ' ') e.preventDefault(); }
      if (k === 'escape' || k === 'p') pause();
    });
    addEventListener('keyup', e => { const k = e.key.toLowerCase(); inp.keys[k] = 0; const map = { j: 'a', k: 'b', l: 'c', ' ': 'd' }; const b = map[k]; if (b && inp.b[b]) { inp.b[b] = 0; if (b === 'b') { inp.rb = 1; inp.hold = (performance.now() - inp.tb) / 1000; } } });
    addEventListener('resize', () => { if (S) resize(); });
    $('h3Pause').onclick = pause;
    $('h3Cam').onclick = () => { if (!S) return; const ms = ['joueur', 'tv', 'pro', 'fond']; S.camMode = ms[(ms.indexOf(S.camMode) + 1) % 4]; message('Caméra : ' + { joueur: 'Suit ton joueur', tv: 'TV', pro: 'Proche', fond: 'Derrière' }[S.camMode], .9); };
    document.addEventListener('visibilitychange', () => { if (document.hidden && S && S.state !== 'pause' && S.state !== 'fin' && S.state !== 'mt') pause(); });
  }
  function pause() {
    if (!S || S.state === 'fin' || S.state === 'mt') return;
    if (S.state === 'pause') return reprendre();
    S.prev = S.state; S.state = 'pause';
    $('p3d').innerHTML = `<div class="pcard"><h3 class="c">Pause · ${Math.floor(S.min)}'</h3><div class="pscore"><span>${esc(nomH())}</span><b>${scoreTxt()}</b><span>${esc(nomA())}</span></div>${statsHtml()}
      <button class="big" id="p3Go">Reprendre</button><button class="ghost" id="p3Cam">Changer de caméra</button><button class="ghost" id="p3Gfx">Graphismes : ${Q.haut ? 'élevés' : 'économie'}</button><button class="ghost" id="p3Son">Son : ${Son.on() ? 'activé' : 'coupé'}</button>
      <p class="mut small">Joystick : déplacement · rose : passe, tacle, appeler, plonger · bleu : tir (maintenir), presser, profondeur · blanc : passe longue, dégager · bleu ciel : sprint. Clavier : flèches, J K L, Espace, P.</p></div>`;
    $('p3d').hidden = false;
    $('p3Go').onclick = reprendre;
    $('p3Gfx').onclick = () => { const v = !((() => { try { const x = localStorage.getItem('onze-gfx'); return x ? x === 'haut' : Q.haut; } catch (_) { return Q.haut; } })()); setGraphismes(v); $('p3Gfx').textContent = 'Graphismes : ' + (v ? 'élevés' : 'économie') + ' (au prochain match)'; };
    $('p3Cam').onclick = () => $('h3Cam').click();
    $('p3Son').onclick = () => { const on = !Son.on(); try { localStorage.setItem('onze-son', on ? '1' : '0'); } catch (_) {} if (!on) Son.stop(); $('p3Son').textContent = 'Son : ' + (on ? 'activé' : 'coupé'); };
  }
  function reprendre() { if (!S) return; $('p3d').hidden = true; S.state = S.prev || 'jeu'; last = performance.now(); }

  // crochet de test (avance la simulation sans rendu)
  const dbg = { S: () => S, avance(sec) { if (!S) return; const n = Math.round(sec * 60); for (let i = 0; i < n && S && S.state !== 'fin' && S.state !== 'mt'; i++) etape(1 / 60); }, mt() { const b = document.getElementById('mtGo'); if (b) b.click(); } };
  // précharge le joueur réaliste dès l'ouverture du jeu
  if (window.Humain && dispo()) setTimeout(() => Humain.charger().then(() => Humain.chargerAilier && Q.haut && Humain.chargerAilier()).catch(() => {}), 200);
  return { dispo, jouer, resize, vitrine, _dbg: dbg };
})();
