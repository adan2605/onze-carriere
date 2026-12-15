// Joueur réaliste : corps humain CC0 (MakeHuman / MPFB2, via humanforge) pré-calculé dans humain/humain.bin,
// reconstruit ici en SkinnedMesh three r128 et habillé par shader (maillot, short, chaussettes aux couleurs du club).
// Même interface que le modèle simple de match3d.js : { o, b, tete, L1:{hip,kn}, L2, A1:{sh,el}, A2 } + sync().
(function () {
  'use strict';
  const BASE = 'humain/';
  const H = { pret: false, err: null, tex: {}, attente: null };
  let D = null; // données décodées

  function charger() {
    if (H.attente) return H.attente;
    H.attente = fetch(BASE + 'humain.txt').then(r => { if (!r.ok) throw new Error('humain ' + r.status); return r.text(); }).then(b64 => {
      const bin = atob(b64.trim()), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); const buf = u8.buffer;
      const dv = new DataView(buf), hl = dv.getUint32(0, true);
      const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
      const base = (4 + hl + 3) & ~3;
      const geos = {};
      for (const m of head.meshes) {
        const n = m.n, g = new THREE.BufferGeometry();
        const p16 = new Int16Array(buf, base + m.pos, n * 3), pos = new Float32Array(n * 3);
        for (let i = 0; i < n * 3; i++) pos[i] = p16[i] / 10000;
        const n8 = new Int8Array(buf, base + m.nor, n * 3), nor = new Float32Array(n * 3);
        for (let i = 0; i < n * 3; i++) nor[i] = n8[i] / 127;
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        if (m.uv != null) { const u = new Uint16Array(buf, base + m.uv, n * 2), uv = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) uv[i] = u[i] / 65535; g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
        g.setAttribute('skinIndex', new THREE.BufferAttribute(Float32Array.from(new Uint8Array(buf, base + m.si, n * 4)), 4));
        const w8 = new Uint8Array(buf, base + m.sw, n * 4), w = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 4; k++) s += w8[i * 4 + k]; for (let k = 0; k < 4; k++) w[i * 4 + k] = s ? w8[i * 4 + k] / s : (k ? 0 : 1); }
        g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
        if (m.zone != null) g.setAttribute('zone', new THREE.BufferAttribute(Float32Array.from(new Uint8Array(buf, base + m.zone, n * 4), v => v / 255), 4));
        g.setIndex(new THREE.BufferAttribute(m.i32 ? new Uint32Array(buf, base + m.idx, m.ni) : new Uint16Array(buf, base + m.idx, m.ni), 1));
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, 0), 1.25);
        g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -.1, -1), new THREE.Vector3(1, 2.1, 1));
        geos[m.name] = { g, tex: m.tex, ntex: m.ntex };
      }
      D = { bones: head.bones, geos };
      // le tissu se pose sur la peau : gonflement léger selon les masques de tenue (mêmes règles que le shader)
      for (const nomCorps of ['body', 'lod-body']) if (geos[nomCorps]) { const g = geos[nomCorps].g, P = g.attributes.position.array, N = g.attributes.normal.array, Z = g.attributes.zone.array;
        g.setAttribute('rest', new THREE.BufferAttribute(P.slice(), 3));
        const W = new Float32Array(P.length / 3);
        for (let i = 0, n = P.length / 3; i < n; i++) {
          const k = masques(Z[i * 4], Z[i * 4 + 1], Z[i * 4 + 2], Z[i * 4 + 3], P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
          const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], r = Math.hypot(x, (z - .004) * 1.12);
          const cut = 1.438 + .034 * ss(0, -.06, z) + Math.max(0, r - .07) * 1.6, taper = ss(cut, cut - .035, y);
          const arm = Z[i * 4], o = k[0] * (.011 + .012 * ss(1.32, 1.08, y) * (1 - arm)) * taper * (1 - .45 * arm * ss(.05, .0, Math.abs(Math.abs(x) - .2))) + k[1] * (.016 + .022 * ss(.95, .7, P[i * 3 + 1])) + k[2] * .003;
          if (o) { P[i * 3] += N[i * 3] * o; P[i * 3 + 1] += N[i * 3 + 1] * o; P[i * 3 + 2] += N[i * 3 + 2] * o; }
          W[i] = Math.min(1, k[0] * (1 - .6 * arm) + k[1] * .7);
        }
        lisser(g, W);
      }
      // pose de repos en espace modèle (pour convertir les rotations "simples" en rotations d'os)
      const tmp = mkBones();
      tmp[0].updateMatrixWorld(true);
      D.restW = tmp.map(b => b.getWorldQuaternion(new THREE.Quaternion()));
      D.restP = tmp.map(b => b.getWorldPosition(new THREE.Vector3()));
      const idx = n => D.bones.findIndex(b => b.n === n);
      D.i = {}; for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot', 'LeftShoulder', 'RightShoulder', 'LeftHand', 'RightHand']) D.i[n] = idx(n);
      // angle d'abduction des bras au repos (pose en A) : on les ramène le long du corps
      D.dir = D.bones.map((b, i) => { const ch = D.bones.findIndex(c => c.p === i); const v = ch >= 0 ? D.restP[ch].clone().sub(D.restP[i]) : new THREE.Vector3(0, 1, 0); return v.normalize().applyQuaternion(D.restW[i]); });
      // D.dir doit être exprimé dans le repère local de repos de l'os
      D.dir = D.dir.map((v, i) => v.applyQuaternion(D.restW[i].clone().invert()));
      const ab = s => { const a = D.restP[D.i[s + 'Arm']], b = D.restP[D.i[s + 'ForeArm']]; return Math.atan2(Math.abs(b.x - a.x), a.y - b.y); };
      D.abd = (ab('Left') + ab('Right')) / 2;
      H.pret = true;
      return H;
    }).catch(e => { H.err = e; console.warn('humain', e); throw e; });
    return H.attente;
  }
  // ---------- découpe de la tenue en coordonnées de repos (x côté, y haut, z avant)
  const KIT = { waist: 1.0, shortsEnd: .675, sockTop: .44, nl: 1.468, sh: [.2, 1.395, .018], dir: [.654, -.756, 0], sleeve: .14 };
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function masques(arm, hand, head, leg, x, y, z) {
    const ax = Math.abs(x), K = KIT;
    const d = (ax - K.sh[0]) * K.dir[0] + (y - K.sh[1]) * K.dir[1] + (z - K.sh[2]) * K.dir[2];
    const sleeve = 1 - arm * ss(K.sleeve - .004, K.sleeve + .004, d);
    const j = Math.max(0, 1 - hand - leg) * ss(K.waist - .004, K.waist + .004, y) * sleeve * (1 - Math.min(1, colOuvert(x, y, z)));
    const sh = Math.max(0, 1 - hand - arm - head) * ss(K.shortsEnd - .004, K.shortsEnd + .004, y) * ss(K.waist + .03, K.waist + .02, y) * (1 - j);
    const so = leg * ss(K.sockTop + .004, K.sockTop - .004, y);
    return [j, sh, so];
  }
  // ouverture du col : cylindre autour du cou, plus bas devant
  function colOuvert(x, y, z) {
    const r = Math.hypot(x, (z - .004) * 1.12), base = 1.438 + .034 * ss(.0, -.06, z);
    const cut = base + Math.max(0, r - .07) * 1.6;
    return Math.max(ss(cut - .004, cut + .004, y), ss(1.49, 1.5, y));
  }
  // le tissu ne suit pas chaque muscle : lissage (laplacien) des zones de tenue, coutures UV soudées
  function lisser(g, W) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, R0 = g.attributes.rest.array, n = P.length / 3, I = g.index.array;
    const id = new Int32Array(n), map = new Map(); let m = 0;
    for (let i = 0; i < n; i++) { const k = Math.round(R0[i * 3] * 2e4) + ',' + Math.round(R0[i * 3 + 1] * 2e4) + ',' + Math.round(R0[i * 3 + 2] * 2e4); let v = map.get(k); if (v === undefined) { v = m++; map.set(k, v); } id[i] = v; }
    const p = new Float32Array(m * 3), nn = new Float32Array(m * 3), w = new Float32Array(m), nb = Array.from({ length: m }, () => new Set());
    for (let i = 0; i < n; i++) { const v = id[i]; for (let k = 0; k < 3; k++) { p[v * 3 + k] = P[i * 3 + k]; nn[v * 3 + k] = N[i * 3 + k]; } w[v] = Math.max(w[v], W[i]); }
    for (let t = 0; t < I.length; t += 3) { const a = id[I[t]], b = id[I[t + 1]], c = id[I[t + 2]]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
    const q = new Float32Array(m * 3), qn = new Float32Array(m * 3);
    for (let it = 0; it < 8; it++) {
      for (let v = 0; v < m; v++) {
        if (!w[v]) { for (let k = 0; k < 3; k++) { q[v * 3 + k] = p[v * 3 + k]; qn[v * 3 + k] = nn[v * 3 + k]; } continue; }
        let sx = 0, sy = 0, sz = 0, nx = 0, ny = 0, nz = 0, c = 0;
        for (const u of nb[v]) { sx += p[u * 3]; sy += p[u * 3 + 1]; sz += p[u * 3 + 2]; nx += nn[u * 3]; ny += nn[u * 3 + 1]; nz += nn[u * 3 + 2]; c++; }
        const l = .5 * w[v];
        q[v * 3] = p[v * 3] + (sx / c - p[v * 3]) * l; q[v * 3 + 1] = p[v * 3 + 1] + (sy / c - p[v * 3 + 1]) * l; q[v * 3 + 2] = p[v * 3 + 2] + (sz / c - p[v * 3 + 2]) * l;
        let ax = nn[v * 3] + (nx / c - nn[v * 3]) * l, ay = nn[v * 3 + 1] + (ny / c - nn[v * 3 + 1]) * l, az = nn[v * 3 + 2] + (nz / c - nn[v * 3 + 2]) * l; const L = Math.hypot(ax, ay, az) || 1;
        qn[v * 3] = ax / L; qn[v * 3 + 1] = ay / L; qn[v * 3 + 2] = az / L;
      }
      p.set(q); nn.set(qn);
    }
    for (let i = 0; i < n; i++) { const v = id[i]; if (!w[v]) continue; for (let k = 0; k < 3; k++) { P[i * 3 + k] = p[v * 3 + k]; N[i * 3 + k] = nn[v * 3 + k]; } }
  }
  function mkBones() {
    const bs = D.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.q); return o; });
    D.bones.forEach((b, i) => { if (b.p >= 0) bs[b.p].add(bs[i]); });
    return bs;
  }
  function texture(nom, srgb) {
    if (!nom) return null;
    if (H.tex[nom]) return H.tex[nom];
    const t = new THREE.TextureLoader().load(BASE + nom);
    t.flipY = false; if (srgb !== false) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return (H.tex[nom] = t);
  }

  // ---------- chiffres pour le dos du maillot
  let atlas = null;
  function atlasChiffres() {
    if (atlas) return atlas;
    const c = document.createElement('canvas'); c.width = 640; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 640, 128);
    g.font = '900 118px "Barlow Condensed",Impact,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.globalCompositeOperation = 'lighter';
    g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = '#00ff00';
    for (let i = 0; i < 10; i++) g.strokeText(String(i), i * 64 + 32, 70, 54);
    g.fillStyle = '#ff0000';
    for (let i = 0; i < 10; i++) g.fillText(String(i), i * 64 + 32, 70, 54);
    atlas = new THREE.CanvasTexture(c); atlas.flipY = true;
    return atlas;
  }

  // ---------- matériau du corps : peau + tenue par zones
  function matCorps(o) {
    const m = new THREE.MeshStandardMaterial({ map: texture(o.skin), roughness: .64, metalness: 0, skinning: true });
    m.color.set(o.tint || '#ffffff');
    const U = {
      uKit: { value: new THREE.Color(o.kit) }, uAcc: { value: new THREE.Color(o.acc) }, uShort: { value: new THREE.Color(o.short) },
      uSock: { value: new THREE.Color(o.sock) }, uGant: { value: new THREE.Color(o.gant || '#f8fafc') }, uMotif: { value: o.motif || 0 },
      uGk: { value: o.gk ? 1 : 0 }, uNum: { value: new THREE.Vector2(o.n1, o.n2) }, uChif: { value: atlasChiffres() }, uNumC: { value: new THREE.Color(o.numC) }, uHair: { value: new THREE.Color(o.cheveux || '#2a1d14') }
    };
    for (const k in U) if (U[k].value && U[k].value.isColor) U[k].value.convertSRGBToLinear();
    m.userData.U = U;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'attribute vec4 zone;\nattribute vec3 rest;\nuniform float uGk;\nvarying vec4 vZone;\nvarying vec3 vRest;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone = zone; vRest = rest;\ntransformed += objectNormal * uGk * (zone.y * .012 + zone.x * .005);');
      sh.fragmentShader = `uniform vec3 uKit, uAcc, uShort, uSock, uGant, uNumC; uniform float uMotif, uGk; uniform vec2 uNum; uniform sampler2D uChif;
varying vec4 vZone; varying vec3 vRest; float vCloth = 0.; uniform vec3 uHair;
float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 chiffre(float d, vec2 q){ if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return vec2(0.); return texture2D(uChif, vec2((d + .08 + q.x * .84) / 10., .06 + q.y * .9)).rg; }
` + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
  float ax = abs(vRest.x), y = vRest.y, z = vRest.z;
  float arm = vZone.x, hand = vZone.y, head = vZone.z, leg = vZone.w;
  float d = dot(vec3(ax, y, z) - vec3(${KIT.sh.join(',')}), vec3(${KIT.dir.join(',')}));
  float r = length(vec2(vRest.x, (z - .004) * 1.12)), cb = 1.438 + .034 * smoothstep(0., -.06, z);
  float cut = cb + max(0., r - .07) * 1.6;
  float ouvert = max(smoothstep(cut - .004, cut + .004, y), smoothstep(1.49, 1.5, y));
  float slv = 1. - arm * smoothstep(${(KIT.sleeve - .004).toFixed(3)}, ${(KIT.sleeve + .004).toFixed(3)}, d);
  float jz = max(0., 1. - hand - leg) * smoothstep(${(KIT.waist - .004).toFixed(3)}, ${(KIT.waist + .004).toFixed(3)}, y) * slv * (1. - ouvert);
  float sz = max(0., 1. - hand - arm - head) * smoothstep(${(KIT.shortsEnd - .004).toFixed(3)}, ${(KIT.shortsEnd + .004).toFixed(3)}, y) * smoothstep(${(KIT.waist + .03).toFixed(3)}, ${(KIT.waist + .02).toFixed(3)}, y) * (1. - jz);
  float kz = leg * smoothstep(${(KIT.sockTop + .004).toFixed(3)}, ${(KIT.sockTop - .004).toFixed(3)}, y);
  float manche = uGk * clamp(arm, 0., 1.) * (1. - jz);
  float gant = uGk * clamp(hand, 0., 1.);
  jz = clamp(jz + manche, 0., 1.);
  vec3 kit = uKit;
  float stp = 0.;
  if (uMotif > .5 && uMotif < 1.5) stp = step(.5, fract(vRest.x * 9. + .25)) * (1. - arm);
  else if (uMotif > 1.5 && uMotif < 2.5) stp = step(.5, fract(y * 7.));
  else if (uMotif > 2.5 && uMotif < 3.5) stp = step(abs(y - 1.22 + vRest.x * .9), .07) * (1. - arm);
  else if (uMotif > 3.5) stp = step(0., vRest.x);
  kit = mix(kit, uAcc, stp * (1. - manche));
  // col, bords de manche, ourlets
  float col = smoothstep(cut - .02, cut - .014, y) * (1. - arm);
  float cuff = arm * smoothstep(${(KIT.sleeve - .02).toFixed(3)}, ${(KIT.sleeve - .014).toFixed(3)}, d) * (1. - uGk);
  kit = mix(kit, uAcc, max(col, cuff));
  vec3 shortC = mix(uShort, uAcc, smoothstep(${(KIT.shortsEnd + .02).toFixed(3)}, ${(KIT.shortsEnd + .014).toFixed(3)}, y) * .8);
  vec3 sockC = mix(uSock, uAcc, smoothstep(${(KIT.sockTop - .03).toFixed(3)}, ${(KIT.sockTop - .024).toFixed(3)}, y) * .9);
  // numéro dans le dos (vu de dos, x diminue vers la droite)
  if (z < -.02) {
    vec2 q = vec2((.105 - vRest.x) / .21, (y - 1.17) / .2);
    vec2 c = uNum.x < 0. ? chiffre(uNum.y, vec2((q.x - .25) * 2., q.y)) : max(chiffre(uNum.x, vec2(q.x * 2., q.y)), chiffre(uNum.y, vec2(q.x * 2. - 1., q.y)));
    float na = 1. - arm;
    kit = mix(kit, uKit * .25, c.y * na);
    kit = mix(kit, uNumC, c.x * na);
  }
  // petit numéro sur le short
  // plis et bords : coude des manches longues, bas du maillot, short autour des cuisses, liserés
  float plis = 1.;
  plis -= .16 * manche * exp(-pow((d - .26) / .05, 2.)) * (.5 + .5 * sin(d * 190. + vRest.z * 40.));
  plis -= .14 * jz * exp(-pow((y - 1.03 - .012 * sin(vRest.x * 38.)) / .02, 2.));
  plis -= .1 * sz * smoothstep(.82, .7, y) * (.5 + .5 * sin(atan(z, abs(vRest.x) - .1) * 5. + y * 30.));
  plis -= .3 * jz * exp(-pow((y - cut + .003) / .004, 2.)) * (1. - arm);
  plis -= .3 * arm * (1. - uGk) * jz * exp(-pow((d - ${KIT.sleeve.toFixed(3)} + .003) / .004, 2.));
  float poignet = gant * smoothstep(.43, .445, d) * smoothstep(.49, .475, d);
  float maille = .94 + .06 * hsh(floor(vUv * 1400.));
  vec3 tenue = kit * jz + shortC * sz + sockC * kz;
  float cloth = clamp(jz + sz + kz, 0., 1.);
  float lum = dot(diffuseColor.rgb, vec3(.3, .59, .11));
  diffuseColor.rgb = mix(diffuseColor.rgb, tenue * maille * (.8 + .35 * smoothstep(.15, .75, lum)), cloth);
  diffuseColor.rgb *= mix(1., plis, cloth);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(uGant, vec3(.12), poignet), gant);
  // cuir chevelu sous les cheveux
  float hl = 1.662 + .022 * smoothstep(0., .09, z) + .01 * smoothstep(.05, .09, ax);
  diffuseColor.rgb = mix(diffuseColor.rgb, uHair * .55, head * smoothstep(hl - .012, hl + .016, y) * (1. - cloth));
  vCloth = cloth;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, .86, vCloth);');
    };
    m.customProgramCacheKey = () => 'onze-corps';
    return m;
  }

  const CHEV = ['short02', 'short04', 'afro01', 'short01', 'short03'];
  // o: { kit, acc, short, sock, boot, peau, gk, num, ch (0..1), sh (0..1), cheveux couleur, ombres }
  function creer(o) {
    if (!H.pret) return null;
    const grp = new THREE.Group();          // groupe joueur (face +x, comme le modèle simple)
    const rig = new THREE.Group(); grp.add(rig); rig.rotation.y = Math.PI / 2; // le corps MakeHuman regarde +z
    const bones = mkBones();
    const peau = new THREE.Color(o.peau || '#d9a47a'), l = peau.r * .3 + peau.g * .59 + peau.b * .11;
    const skin = l > .62 ? 'skin-young_caucasian_male.webp' : l > .42 ? 'skin-young_asian_male.webp' : 'skin-young_african_male.webp';
    const ref = { 'skin-young_caucasian_male.webp': '#f1c7a5', 'skin-young_asian_male.webp': '#c89268', 'skin-young_african_male.webp': '#6a4128' }[skin];
    const r0 = new THREE.Color(ref), tint = new THREE.Color(Math.min(1.15, peau.r / r0.r), Math.min(1.15, peau.g / r0.g), Math.min(1.15, peau.b / r0.b));
    tint.r = .55 + tint.r * .45; tint.g = .55 + tint.g * .45; tint.b = .55 + tint.b * .45;
    const num = Math.max(0, Math.min(99, o.num | 0));
    const mb = matCorps({ skin, tint, kit: o.kit, acc: o.acc, short: o.short, sock: o.sock, gk: o.gk, gant: '#f8fafc', motif: o.motif || 0,
      n1: num < 10 ? -1 : (num / 10 | 0), n2: num % 10, numC: o.numC || o.acc, cheveux: o.cheveux });
    const L = o.lod ? 'lod-' : '', G = n => D.geos[L + n] || D.geos[n];
    const body = new THREE.SkinnedMesh(G('body').g, mb);
    body.add(bones[0]); rig.add(body);
    const meshes = [body];
    const add = (name, mat) => { const g = G(name); if (!g) return; const m = new THREE.SkinnedMesh(g.g, mat); rig.add(m); meshes.push(m); return m; };
    const alpha = (tex, extra) => Object.assign(new THREE.MeshStandardMaterial({ map: texture(tex), transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .6, skinning: true }), extra || {});
    add('eyes-high-poly', alpha('brown.webp', { roughness: .15 })).renderOrder = 2;
    if (!o.lod) add('eyebrows-eyebrow001', alpha('eyebrows-eyebrow001.webp', { color: new THREE.Color(o.cheveux || '#2a1d14') })).renderOrder = 3;
    if (!o.lod) add('eyelashes-eyelashes01', alpha('eyelashes-eyelashes01.webp')).renderOrder = 3;
    const hn = CHEV[Math.min(CHEV.length - 1, (o.sh == null ? Math.random() : o.sh) * CHEV.length | 0)];
    const hm = new THREE.MeshStandardMaterial({ map: texture('hair-' + hn + '.webp'), color: new THREE.Color(o.cheveux || '#2a1d14').multiplyScalar(.82), alphaTest: .5, side: THREE.DoubleSide, roughness: .88, metalness: 0, skinning: true });
    add('hair-' + hn, hm);
    if (o.detail) { const tips = hm.clone(); tips.alphaTest = .04; tips.transparent = true; tips.depthWrite = false; add('hair-' + hn, tips).renderOrder = 4; }
    const boot = new THREE.MeshStandardMaterial({ normalMap: texture('clothes-shoes01_n.webp', false), color: new THREE.Color(o.boot || '#111').convertSRGBToLinear(), roughness: .32, metalness: .05, skinning: true });
    boot.onBeforeCompile = sh => {
      sh.vertexShader = 'varying float vY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = position.y;');
      sh.fragmentShader = 'varying float vY;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = mix(vec3(.9), diffuseColor.rgb, smoothstep(.018, .026, vY));\n  diffuseColor.rgb *= mix(1., .55, smoothstep(.1, .16, vY));');
    };
    boot.customProgramCacheKey = () => 'onze-crampon';
    add('clothes-shoes01', boot);
    rig.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(bones);
    for (const m of meshes) { m.bind(sk, body.matrixWorld); m.castShadow = !!o.ombres; m.receiveShadow = false; m.frustumCulled = true; }
    // contrôleurs au format du modèle simple
    const E = () => new THREE.Object3D();
    const R = { o: grp, b: E(), tete: E(), L1: { hip: E(), kn: E() }, L2: { hip: E(), kn: E() }, A1: { sh: E(), el: E() }, A2: { sh: E(), el: E() }, humain: true, meshes, mat: mb, bones };
    // côté : z négatif (L1, A1) = côté gauche du joueur quand il regarde +x ? (+x avant, +y haut => gauche = -z)
    const ctrl = {}; const I = D.i;
    R.torse = E(); ctrl[I.Hips] = R.b; ctrl[I.Head] = R.tete; ctrl[I.Spine1] = R.torse;
    ctrl[I.LeftUpLeg] = R.L1.hip; ctrl[I.LeftLeg] = R.L1.kn; ctrl[I.RightUpLeg] = R.L2.hip; ctrl[I.RightLeg] = R.L2.kn;
    ctrl[I.LeftArm] = R.A1.sh; ctrl[I.LeftForeArm] = R.A1.el; ctrl[I.RightArm] = R.A2.sh; ctrl[I.RightForeArm] = R.A2.el;
    const nB = bones.length, Dw = new Array(nB), Nw = new Array(nB);
    for (let i = 0; i < nB; i++) { Dw[i] = new THREE.Quaternion(); Nw[i] = new THREE.Quaternion(); }
    const toRig = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), fromRig = toRig.clone().invert();
    const q = new THREE.Quaternion(), e = new THREE.Euler(), adL = new THREE.Quaternion(), adR = new THREE.Quaternion(), pin = new THREE.Quaternion();
    // bras le long du corps : rotation autour de l'axe avant (x modèle)
    adL.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -(D.abd - .13)); adR.setFromAxisAngle(new THREE.Vector3(1, 0, 0), D.abd - .13);
    // épaules un peu abaissées (clavicules), compensées sur le bras
    const epL = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -.1), epR = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), .1);
    const epLi = epL.clone().invert(), epRi = epR.clone().invert();
    const hip0 = D.restP[I.Hips].clone();
    const cib = {}, vd = new THREE.Vector3(), vt = new THREE.Vector3(), dq = new THREE.Quaternion();
    cib[I.LeftArm] = ['A1', 0]; cib[I.LeftForeArm] = ['A1', 1]; cib[I.RightArm] = ['A2', 0]; cib[I.RightForeArm] = ['A2', 1];
    // doigts légèrement repliés (repos) : flexion autour de l'axe avant
    const axeDoigt = new THREE.Vector3(0, 0, 1), doigt = {};
    D.bones.forEach((b, i) => { const mm = /^(Left|Right)Hand(Index|Middle|Ring|Pinky|Thumb)(\d)$/.exec(b.n); if (mm) doigt[i] = [mm[1] === 'Left' ? 1 : -1, mm[2] === 'Thumb' ? .35 : [.55, .8, .6][+mm[3] - 1]]; });
    R.sync = function () {
      for (let i = 0; i < nB; i++) {
        const p = D.bones[i].p, c = ctrl[i];
        if (p >= 0) Dw[i].copy(Dw[p]); else Dw[i].identity();
        if (c) {
          // rotation exprimée dans le repère du modèle simple (x avant, z côté) -> repère du rig
          e.copy(c.rotation); q.setFromEuler(e);
          if (i === I.LeftArm || i === I.RightArm) q.multiply(i === I.LeftArm ? epLi : epRi).multiply(i === I.LeftArm ? adL : adR);
          q.premultiply(fromRig).multiply(toRig);
          Dw[i].multiply(q);
        } else if (doigt[i]) {
          const f = doigt[i]; q.setFromAxisAngle(axeDoigt, f[0] * (R.doigts == null ? .5 : R.doigts) * f[1]).premultiply(fromRig).multiply(toRig);
          Dw[i].multiply(q);
        } else if (i === I.LeftShoulder || i === I.RightShoulder) {
          q.copy(i === I.LeftShoulder ? epL : epR).premultiply(fromRig).multiply(toRig);
          Dw[i].multiply(q);
        }
        Nw[i].copy(Dw[i]).multiply(D.restW[i]);
        const ci = R.cible && cib[i];
        if (ci) {
          // direction imposée (espace du modèle simple) : on tourne l'os pour qu'il pointe vers la cible
          const t = R.cible[ci[0]] && R.cible[ci[0]][ci[1]];
          if (t) {
            vd.copy(D.dir[i]).applyQuaternion(pin.copy(D.restW[i]).invert()).applyQuaternion(Nw[i]);
            vt.set(t[0], t[1], t[2]).normalize().applyQuaternion(fromRig);
            dq.setFromUnitVectors(vd.normalize(), vt);
            Dw[i].premultiply(dq); Nw[i].copy(Dw[i]).multiply(D.restW[i]);
          }
        }
      }
      for (let i = 0; i < nB; i++) {
        const p = D.bones[i].p;
        if (p < 0) bones[i].quaternion.copy(Nw[i]);
        else bones[i].quaternion.copy(pin.copy(Nw[p]).invert().multiply(Nw[i]));
      }
      // translation du bassin (rebond, plongeons) : le modèle simple déplace b
      const bp = R.b.position;
      bones[0].position.set(hip0.x + (-bp.z), hip0.y + bp.y, hip0.z + bp.x);
      // dans le modèle simple, b tourne autour de ses pieds : on compense pour garder les appuis
      if (R.b.rotation.x || R.b.rotation.z) {
        const v = new THREE.Vector3(0, hip0.y, 0).applyQuaternion(pin.setFromEuler(R.b.rotation)).sub(new THREE.Vector3(0, hip0.y, 0));
        bones[0].position.x += -v.z; bones[0].position.z += v.x; bones[0].position.y += v.y;
      }
    };
    if (o.detail) {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = c.getContext('2d');
      const gr = g2.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(.5, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
      const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
      R.pieds = [I.LeftFoot, I.RightFoot].map(bi => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.34, .2), mat); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; grp.add(m); return { m, b: bones[bi] }; });
    }
    const vp = new THREE.Vector3();
    const sync0 = R.sync;
    R.sync = function () {
      sync0();
      if (R.pieds) { grp.updateMatrixWorld(true); for (const f of R.pieds) { f.b.getWorldPosition(vp); grp.worldToLocal(vp); f.m.position.set(vp.x + .05, .012, vp.z); } }
    };
    // attente d'une reprise de jeu : appui sur une jambe, genoux souples, buste un peu en avant, bras libres
    // mains derrière le dos : directions du bras et de l'avant-bras (x avant, y haut, z côté droit)
    const DOS = { A1: [[-.35, -.93, -.12], [-.3, -.32, .9]], A2: [[-.35, -.93, .12], [-.3, -.32, -.9]] };
    R.attente = function (t) {
      R.cible = DOS;
      const br = Math.sin(t * 1.8) * .5, sw = Math.sin(t * .45);
      R.b.position.set(0, -.025 + br * .004, .012 * sw); R.b.rotation.set(.03 * sw, 0, -.04);
      R.torse.rotation.set(-.02 * sw, .04, -.1 - br * .01);
      R.L1.hip.rotation.set(.04, .05, .2); R.L1.kn.rotation.set(0, 0, -.22);
      R.L2.hip.rotation.set(-.07, -.06, -.06); R.L2.kn.rotation.set(0, 0, -.14);
      R.A1.sh.rotation.set(-.05, 0, .08 + br * .015); R.A1.el.rotation.set(-.9, .7, .5);
      R.A2.sh.rotation.set(.05, 0, .03 - br * .015); R.A2.el.rotation.set(.35, 0, .42);
      R.tete.rotation.set(0, Math.sin(t * .5) * .2, .05 + Math.sin(t * .7) * .02);
      R.sync();
    };
    R.sync();
    return R;
  }

  // ---------- ailier n°17 : modèle GLB (même squelette de 52 os), piloté par les mêmes contrôleurs
  const A17 = { pret: false, err: null, attente: null, gltf: null };
  function chargerAilier() {
    if (A17.attente) return A17.attente;
    if (!THREE.GLTFLoader) { A17.err = new Error('GLTFLoader absent'); return (A17.attente = Promise.reject(A17.err)); }
    A17.attente = new Promise((ok, ko) => new THREE.GLTFLoader().load(BASE + 'ailier17_match.glb', g => { A17.gltf = g; A17.pret = true; ok(A17); }, undefined, e => { A17.err = e; console.warn('ailier17', e); ko(e); }));
    return A17.attente;
  }
  // recoloration du maillot / short / chaussettes aux couleurs du club : bleu nuit -> couleur 1, turquoise -> couleur 2, ivoire conservé
  // numéro du joueur : carte UV -> boîte du numéro (2 chiffres), dessiné avec l'atlas de chiffres du jeu
  const NUMTEX = {};
  function numTex(nom) { if (!NUMTEX[nom]) { const t = new THREE.TextureLoader().load(BASE + 'ailier17_num_' + nom + '.png'); t.flipY = false; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; NUMTEX[nom] = t; } return NUMTEX[nom]; }
  function matClub(m, c1, c2, num, numC, part) {
    const k = m.clone();
    k.userData.c1 = new THREE.Color(c1).convertSRGBToLinear(); k.userData.c2 = new THREE.Color(c2).convertSRGBToLinear();
    const fc = new THREE.Color(numC || c2), lum = fc.r * .3 + fc.g * .59 + fc.b * .11;
    const n = Math.max(0, Math.min(99, num | 0));
    k.onBeforeCompile = sh => {
      sh.uniforms.uC1 = { value: k.userData.c1 }; sh.uniforms.uC2 = { value: k.userData.c2 };
      sh.uniforms.uNumMap = { value: numTex(part) }; sh.uniforms.uAtlas = { value: atlasChiffres() };
      sh.uniforms.uN = { value: new THREE.Vector2(n < 10 ? -1 : (n / 10 | 0), n % 10) };
      sh.uniforms.uNF = { value: fc.clone().convertSRGBToLinear() }; sh.uniforms.uNO = { value: new THREE.Color(lum > .8 ? '#0b0b0b' : '#f8fafc').convertSRGBToLinear() };
      sh.fragmentShader = 'uniform vec3 uC1; uniform vec3 uC2; uniform sampler2D uNumMap; uniform sampler2D uAtlas; uniform vec2 uN; uniform vec3 uNF; uniform vec3 uNO;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  { vec3 c = diffuseColor.rgb;
    float tq = smoothstep(.06, .22, c.g - c.r);
    float iv = smoothstep(.28, .55, c.r);
    float sN = clamp(dot(c, vec3(.3, .59, .11)) / .0135, .55, 1.6);
    float sT = clamp(c.g / .56, .55, 1.3);
    vec3 r = mix(uC1 * sN, uC2 * sT, tq);
    diffuseColor.rgb = mix(r, c, iv);
    vec4 nm = texture2D(uNumMap, vUv);
    if (nm.b > .5) {
      vec2 q = nm.rg; float d, fx;
      if (uN.x < 0.) { d = uN.y; fx = (q.x - .25) * 2.; } else { d = q.x < .5 ? uN.x : uN.y; fx = fract(q.x * 2.); }
      if (fx > 0. && fx < 1.) {
        vec4 g = texture2D(uAtlas, vec2((d + fx) / 10., q.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, uNO, g.g);
        diffuseColor.rgb = mix(diffuseColor.rgb, uNF, g.r);
      }
    } }`);
    };
    k.customProgramCacheKey = () => 'onze-ailier17-club';
    return k;
  }
  function habillerAilier(R, o) {
    const sc = THREE.SkeletonUtils ? THREE.SkeletonUtils.clone(A17.gltf.scene) : A17.gltf.scene.clone(true);
    sc.updateMatrixWorld(true);
    let skel = null; const gm = [];
    sc.traverse(x => {
      if (!x.isSkinnedMesh) return;
      skel = x.skeleton; gm.push(x); x.frustumCulled = false; x.castShadow = !!o.ombres;
      const mats = Array.isArray(x.material) ? x.material : [x.material];
      const nm = mats.map(m => /Maillot|Short|Chaussettes/.test(m.name) ? matClub(m, o.kit, o.acc, o.num, o.numC, /Short/.test(m.name) ? 'short' : 'maillot') : m);
      x.material = Array.isArray(x.material) ? nm : nm[0];
    });
    if (!skel) throw new Error('ailier17 sans squelette');
    const gb = skel.bones, root = gb.find(b => !(b.parent && b.parent.isBone));
    // rotations de repos (repère du rig) et correspondance avec le squelette du jeu
    const rq = new THREE.Quaternion(); root.parent.getWorldQuaternion(rq); const inv0 = rq.clone().invert();
    const restG = gb.map(b => inv0.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion())));
    const par = gb.map(b => gb.indexOf(b.parent));
    const map = gb.map(b => D.bones.findIndex(x => x.n === b.name));
    const hipG = root.position.clone(), hip0 = D.restP[D.i.Hips].clone();
    const nB = R.bones.length, Wg = new Array(nB), Dw = gb.map(() => new THREE.Quaternion()), Wn = gb.map(() => new THREE.Quaternion()), tq = new THREE.Quaternion();
    for (let i = 0; i < nB; i++) Wg[i] = new THREE.Quaternion();
    const rig = R.meshes[0].parent;
    for (const m of R.meshes) m.visible = false;
    rig.add(sc);
    const sync0 = R.sync;
    R.sync = function () {
      sync0();
      // rotation monde (repère du rig) de chaque os du jeu, puis écart par rapport au repos
      for (let i = 0; i < nB; i++) { const p = D.bones[i].p; Wg[i].copy(p >= 0 ? Wg[p] : tq.identity()).multiply(R.bones[i].quaternion); }
      for (let j = 0; j < gb.length; j++) {
        const i = map[j];
        if (i >= 0) Dw[j].copy(Wg[i]).multiply(tq.copy(D.restW[i]).invert()); else Dw[j].copy(par[j] >= 0 ? Dw[par[j]] : tq.identity());
        Wn[j].copy(Dw[j]).multiply(restG[j]);
        gb[j].quaternion.copy(par[j] >= 0 ? tq.copy(Wn[par[j]]).invert().multiply(Wn[j]) : Wn[j]);
      }
      const bp = R.bones[0].position;
      root.position.set(hipG.x + bp.x - hip0.x, hipG.y + bp.y - hip0.y, hipG.z + bp.z - hip0.z);
    };
    R.ailier = sc; R.sync();
    return R;
  }
  function liberer(R) {
    if (!R || !R.meshes) return; R.mat.dispose(); for (const m of R.meshes) if (m.material !== R.mat) m.material.dispose();
    if (R.ailier) R.ailier.traverse(x => { if (x.isSkinnedMesh) (Array.isArray(x.material) ? x.material : [x.material]).forEach(m => { if (m.userData.c1) m.dispose(); }); });
  }
  function creerAilier(o) { const R = creer(o); if (!R || !A17.pret) return R; return habillerAilier(R, o); }
  window.Humain = { charger, creer, liberer, etat: H, chargerAilier, creerAilier, ailier: A17 };
})();
