function makeSetEngine(THREE, canvas, opts) {
    // ---------- data ----------
    const STONES = {
      PS1042: { name: 'Blue sapphire', shape: 'cushion', W: 7.04, L: 8.12, color: 0x1c3a9e, light: 0x6f95ff },
      PS1086: { name: 'Tsavorite garnet', shape: 'round', W: 6.28, L: 6.30, color: 0x1f9a52, light: 0x7fe0a2 },
      PS1051: { name: 'Pink sapphire', shape: 'oval', W: 5.62, L: 7.10, color: 0xd2397a, light: 0xffa6cb },
      PS1067: { name: 'Ruby', shape: 'cushion', W: 7.30, L: 8.02, color: 0x8c0820, light: 0xe8304c },
      PS1079: { name: 'Lavender spinel', shape: 'pear', W: 6.20, L: 9.05, color: 0x8d78c4, light: 0xd9cdf5 },
      PS1043: { name: 'Blue sapphire', shape: 'oval', W: 7.62, L: 9.48, color: 0x1c3a9e, light: 0x6f95ff },
      PS1090: { name: 'Blue sapphire', shape: 'emerald', W: 5.70, L: 7.60, color: 0x1a348c, light: 0x6a8cf0 },
    };
    const METALS = {
      yellow: { color: 0xf3cf86, rough: 0.12 },
      white: { color: 0xe2e2df, rough: 0.1 },
      rose: { color: 0xf0bba6, rough: 0.12 },
      platinum: { color: 0xd6d3cd, rough: 0.15 },
    };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    let rngSeed = 7;
    const rnd = () => ((rngSeed = (rngSeed * 16807) % 2147483647) / 2147483647);

    // ---------- renderer ----------
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(26, 1, 1, 1000);

    // Studio environment: a dark room with crisp soft boxes, like a jewelry photo set.
    // Baked once: a PMREM map for the metal and a sharp HDR cube for the gem shader.
    function studioEnv() {
      const env = new THREE.Scene();
      const roomGeo = new THREE.BoxGeometry(40, 30, 40);
      const cols = [];
      const pos = roomGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); const t = (y + 15) / 30; const c = 0.42 + 0.5 * t; cols.push(c, c * 0.985, c * 0.96); }
      roomGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      env.add(new THREE.Mesh(roomGeo, new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true })));
      const panel = (w, h, x, y, z, k, tint) => {
        const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(tint || 0xffffff).multiplyScalar(k), side: THREE.DoubleSide });
        const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
        p.position.set(x, y, z); p.lookAt(0, 0, 0); env.add(p);
      };
      // a light tent: bright soft boxes, with dark cards that give the metal and facets their edges
      panel(20, 12, 0, 14.8, 2, 3.2);            // overhead soft box
      panel(8, 5, 7, 5, 19.6, 4.5);              // key, front right
      panel(5, 22, -19.6, 2, -3, 3.6);           // left strip
      panel(5, 22, 19.6, 3, 4, 3.2);             // right strip
      panel(4, 26, -14, 0, 19.0, 0.02);          // dark card, front left
      panel(3, 26, 19.0, 0, -12, 0.02);          // dark card, right back
      panel(30, 4, 0, -9, -19.6, 0.03);          // dark band low behind
      panel(30, 3, 0, -6.5, 19.6, 0.04);         // dark band low in front
      for (let i = 0; i < 12; i++) {             // small cards around the horizon, alternating, for sparkle
        const a = (i / 12) * Math.PI * 2 + 0.2, r = 19.4;
        panel(1.8, 2.4 + (i % 3), Math.cos(a) * r, -2 + (i % 4) * 2.4, Math.sin(a) * r, i % 2 ? 0.02 : 5);
      }
      const pm = new THREE.PMREMGenerator(renderer);
      const rt = pm.fromScene(env, 0.02);
      pm.dispose();
      env.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      // The gems get their own darker set with many bright cards, so the facets read as a crisp light-and-dark mosaic.
      const genv = new THREE.Scene();
      const gRoom = new THREE.BoxGeometry(40, 30, 40), gCols = [], gp = gRoom.attributes.position;
      for (let i = 0; i < gp.count; i++) { const y = gp.getY(i); const t = (y + 15) / 30; const c = 0.07 + 0.22 * t; gCols.push(c, c, c * 0.97); }
      gRoom.setAttribute('color', new THREE.Float32BufferAttribute(gCols, 3));
      genv.add(new THREE.Mesh(gRoom, new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true })));
      const gpanel = (w, h, x, y, z, k) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(k), side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); genv.add(p); };
      gpanel(16, 10, 0, 14.8, 0, 7);
      gpanel(7, 5, 6, 4, 19.6, 9); gpanel(5, 4, -7, 7, 19.6, 7);
      gpanel(3, 20, -19.6, 1, -4, 8); gpanel(3, 20, 19.6, 2, 5, 8);
      gpanel(10, 4, 0, 4, -19.6, 6);
      for (let i = 0; i < 16; i++) { const a2 = (i / 16) * Math.PI * 2, r = 19.4; gpanel(2.2, 2.2 + (i % 3) * 1.2, Math.cos(a2) * r, -4 + (i % 5) * 2.6, Math.sin(a2) * r, 5 + (i % 4) * 2); }
      for (let i = 0; i < 6; i++) { const a2 = (i / 6) * Math.PI * 2 + 0.4; gpanel(3, 3, Math.cos(a2) * 12, -14.8, Math.sin(a2) * 12, 4); }
      const crt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      new THREE.CubeCamera(0.1, 100, crt).update(renderer, genv);
      genv.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      return { metal: rt.texture, gemCube: crt };
    }
    const envMaps = studioEnv();
    scene.environment = envMaps.metal;
    const key = new THREE.DirectionalLight(0xffffff, 1.0); key.position.set(10, 20, 14); scene.add(key);
    const rim = new THREE.DirectionalLight(0xffffff, 0.6); rim.position.set(-12, 8, -10); scene.add(rim);

    // Soft contact shadow texture (no canvas element needed).
    function shadowTex() {
      const n = 64, data = new Uint8Array(n * n * 4);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const dx = (x - n / 2 + 0.5) / (n / 2), dy = (y - n / 2 + 0.5) / (n / 2);
        const d = Math.min(1, Math.sqrt(dx * dx + dy * dy));
        const a = Math.pow(1 - d, 2.2) * 150;
        const i = (y * n + x) * 4; data[i] = 30; data[i + 1] = 28; data[i + 2] = 26; data[i + 3] = a;
      }
      const t = new THREE.DataTexture(data, n, n); t.needsUpdate = true; return t;
    }
    const shadowMap = shadowTex();

    // ---------- gem outline helpers ----------
    function resample(pts, n) {
      const segs = []; let total = 0;
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push(l); total += l; }
      const out = []; let i = 0, acc = 0;
      for (let k = 0; k < n; k++) {
        const target = (k / n) * total;
        while (acc + segs[i] < target) { acc += segs[i]; i++; }
        const t = (target - acc) / segs[i]; const a = pts[i], b = pts[(i + 1) % pts.length];
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      return out;
    }
    // Outline in the XZ plane, x = width, z = length; starts at +x and runs counter-clockwise.
    function outline(shape, W, L, n) {
      const a = W / 2, b = L / 2, pts = [];
      if (shape === 'pear') {
        const r = a, zc = -b + r, apex = b, d = apex - zc, beta = Math.acos(r / d);
        const tr = [r * Math.cos(Math.PI / 2 - beta), zc + r * Math.sin(Math.PI / 2 - beta)];
        // round end: from right tangent point clockwise through the bottom to the left tangent point
        for (let i = 0; i <= 60; i++) { const th = (Math.PI / 2 - beta) - (i / 60) * (2 * Math.PI - 2 * beta); pts.push([r * Math.cos(th), zc + r * Math.sin(th)]); }
        // left side to apex, slightly convex
        const tl = [-tr[0], tr[1]];
        for (let i = 1; i < 30; i++) { const t = i / 30; const bul = Math.sin(Math.PI * t) * 0.07 * W; pts.push([tl[0] * (1 - t) - bul, tl[1] * (1 - t) + apex * t + bul * 0.2]); }
        pts.push([0, apex]);
        for (let i = 1; i < 30; i++) { const t = i / 30; const bul = Math.sin(Math.PI * (1 - t)) * 0.07 * W; pts.push([tr[0] * t + bul, apex * (1 - t) + tr[1] * t + bul * 0.2]); }
        pts.reverse();
        return resample(pts, n);
      }
      const ex = shape === 'cushion' ? 3.4 : 2;
      for (let i = 0; i < 240; i++) {
        const t = (i / 240) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
        pts.push([a * Math.sign(c) * Math.pow(Math.abs(c), 2 / ex), b * Math.sign(s) * Math.pow(Math.abs(s), 2 / ex)]);
      }
      return resample(pts, n);
    }
    function octagon(W, L, cut) {
      const a = W / 2, b = L / 2, c = cut;
      return [[a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b]];
    }

    // ---------- gem geometry (table up, +Y) ----------
    function gemGeometry(st) {
      const W = st.W, L = st.L;
      const pos = [], col = [];
      const base = new THREE.Color(st.color), hi = new THREE.Color(st.light);
      const tri = (p, q, r, k) => {
        pos.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z);
        const c = base.clone().lerp(hi, Math.max(0, Math.min(1, k)) * 0.35);
        const dim = 0.22 + 0.78 * rnd();
        for (let i = 0; i < 3; i++) col.push(c.r * dim, c.g * dim, c.b * dim);
      };
      const quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
      const g = 0.012 * W, hc = 0.16 * W, dp = 0.5 * W;
      if (st.shape === 'emerald') {
        const cut = 0.17 * Math.min(W, L);
        const ring = (sx, y, keel) => octagon(W * sx, keel ? L * sx * 0.25 + 0.0001 : L - W * (1 - sx), cut * sx).map((p) => V(keel ? p[0] * 0.02 : p[0], y, p[1]));
        const crown = [ring(1, g / 2), ring(0.88, g / 2 + hc * 0.4), ring(0.76, g / 2 + hc * 0.75), ring(0.64, g / 2 + hc)];
        const pav = [ring(1, -g / 2), ring(0.8, -g / 2 - dp * 0.35), ring(0.58, -g / 2 - dp * 0.65), ring(0.36, -g / 2 - dp * 0.88), ring(0.3, -g / 2 - dp, true)];
        for (let r = 0; r < crown.length - 1; r++) for (let i = 0; i < 8; i++) quad(crown[r][i], crown[r][(i + 1) % 8], crown[r + 1][(i + 1) % 8], crown[r + 1][i], 0.35 + r * 0.2);
        const T = crown[crown.length - 1], tc = V(0, g / 2 + hc, 0);
        for (let i = 0; i < 8; i++) tri(tc, T[i], T[(i + 1) % 8], 0.75);
        for (let r = 0; r < pav.length - 1; r++) for (let i = 0; i < 8; i++) quad(pav[r][(i + 1) % 8], pav[r][i], pav[r + 1][i], pav[r + 1][(i + 1) % 8], 0.1 + 0.15 * r);
        for (let i = 0; i < 8; i++) quad(crown[0][i], pav[0][i], pav[0][(i + 1) % 8], crown[0][(i + 1) % 8], 0.2);
      } else {
        const N = 32, K = 8, O = outline(st.shape, W, L, N);
        const at = (i, s, y) => { const p = O[((i % N) + N) % N]; return V(p[0] * s, y, p[1] * s); };
        const Gt = [], Gb = [];
        for (let i = 0; i < N; i++) { Gt.push(at(i, 1, g / 2)); Gb.push(at(i, 1, -g / 2)); }
        const T = [], B = [], M = [], C = [];
        const keel = st.shape === 'round' ? 0 : Math.max(0, (L - W) / 2) * 0.55;
        for (let k = 0; k < K; k++) {
          T.push(at(4 * k, 0.56, g / 2 + hc));
          B.push(at(4 * k + 2, 0.84, g / 2 + hc * 0.5));
          M.push(at(4 * k, 0.46, -g / 2 - dp * 0.58));
          const pz = O[4 * k][1];
          C.push(V(0, -g / 2 - dp, Math.max(-keel, Math.min(keel, pz * 0.6))));
        }
        const tc = V(0, g / 2 + hc, 0);
        for (let k = 0; k < K; k++) tri(tc, T[k], T[(k + 1) % K], 0.8);                   // table
        for (let k = 0; k < K; k++) tri(T[k], B[k], T[(k + 1) % K], 0.65);                 // star
        for (let k = 0; k < K; k++) quad(T[k], B[(k + K - 1) % K], Gt[4 * k], B[k], 0.45); // kite
        for (let k = 0; k < K; k++) for (let j = 0; j < 4; j++) tri(B[k], Gt[(4 * k + j) % N], Gt[(4 * k + j + 1) % N], 0.3); // upper girdle
        for (let i = 0; i < N; i++) quad(Gt[i], Gb[i], Gb[(i + 1) % N], Gt[(i + 1) % N], 0.2); // girdle
        for (let k = 0; k < K; k++) {
          const m0 = M[k], m1 = M[(k + 1) % K], b0 = 4 * k;
          tri(Gb[(b0 + 1) % N], Gb[b0], m0, 0.15); tri(Gb[(b0 + 2) % N], Gb[(b0 + 1) % N], m0, 0.2);
          tri(Gb[(b0 + 3) % N], Gb[(b0 + 2) % N], m1, 0.2); tri(Gb[(b0 + 4) % N], Gb[(b0 + 3) % N], m1, 0.15);
          tri(m1, Gb[(b0 + 2) % N], m0, 0.1);
          tri(m1, m0, C[k], 0.05);
          if (C[k].distanceTo(C[(k + 1) % K]) > 1e-4) tri(m1, C[k], C[(k + 1) % K], 0.05);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.computeVertexNormals();
      geo.userData = { crown: g / 2 + hc, pavilion: g / 2 + dp, girdle: g };
      return geo;
    }
    // Gem shader: crisp flat facets, Fresnel reflection, and light that enters the crown,
    // bounces off the pavilion and comes back out, sampled per color channel for a little fire.
    const GEM_VS = `
      varying vec3 vW; varying vec3 vUp;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vUp = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`;
    const GEM_FS = `
      uniform samplerCube envMap; uniform vec3 uDeep; uniform vec3 uLight; uniform float uIor; uniform float uDisp; uniform float uGain;
      varying vec3 vW; varying vec3 vUp;
      vec3 envAt(vec3 d) { return textureCube(envMap, d).rgb; }
      vec3 exitDir(vec3 V, vec3 N, vec3 Nm, float ior) {
        vec3 T = refract(-V, N, 1.0 / ior);
        vec3 B = reflect(T, Nm);
        vec3 B2 = reflect(B, -N);
        vec3 E = refract(B2, -Nm, ior);
        return dot(E, E) < 0.01 ? reflect(B2, Nm) : E;
      }
      void main() {
        vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
        vec3 V = normalize(cameraPosition - vW);
        if (dot(N, V) < 0.0) N = -N;
        vec3 up = normalize(vUp);
        vec3 Nm = normalize(N - 2.0 * dot(N, up) * up);
        float c = clamp(dot(N, V), 0.0, 1.0);
        float F0 = pow((uIor - 1.0) / (uIor + 1.0), 2.0);
        float F = F0 + (1.0 - F0) * pow(1.0 - c, 5.0);
        vec3 spec = envAt(reflect(-V, N));
        vec3 inner = vec3(
          envAt(exitDir(V, N, Nm, uIor - uDisp)).r,
          envAt(exitDir(V, N, Nm, uIor)).g,
          envAt(exitDir(V, N, Nm, uIor + uDisp)).b);
        float lum = dot(inner, vec3(0.2126, 0.7152, 0.0722));
        float b = smoothstep(0.0, 1.0, 1.0 - exp(-lum * uGain));
        vec3 body = mix(uDeep * 0.62, uLight * 1.3, b) * (0.34 + 1.5 * b) + inner * 0.05;
        float bl = dot(body, vec3(0.2126, 0.7152, 0.0722));
        body = max(mix(vec3(bl), body, 1.18), 0.0);
        vec3 col = body * (1.0 - F) + spec * F;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`;
    function gemMaterial(st) {
      return new THREE.ShaderMaterial({
        vertexShader: GEM_VS, fragmentShader: GEM_FS, side: THREE.DoubleSide, extensions: { derivatives: true },
        uniforms: {
          envMap: { value: envMaps.gemCube.texture },
          uDeep: { value: new THREE.Color(st.color) },
          uLight: { value: new THREE.Color(st.light) },
          uIor: { value: st.ior || 1.77 },
          uDisp: { value: 0.025 },
          uGain: { value: st.gain || 2.1 },
        },
      });
    }
    function metalMaterial(m) {
      return new THREE.MeshStandardMaterial({ color: METALS[m].color, metalness: 1, roughness: METALS[m].rough, envMapIntensity: 1 });
    }
    // A tube that narrows along its length, for claws and wires.
    function taperTube(curve, segs, r0, r1, radial) {
      const g = new THREE.TubeGeometry(curve, segs, 1, radial || 14, false);
      const p = g.attributes.position, c = new THREE.Vector3(), R = (radial || 14) + 1;
      for (let i = 0; i <= segs; i++) {
        curve.getPointAt(i / segs, c);
        const r = r0 + (r1 - r0) * (i / segs);
        for (let j = 0; j < R; j++) { const k = i * R + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); }
      }
      return g;
    }
    function claw(r, mm) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mm);
      s.scale.set(1, 0.72, 1);
      return s;
    }
    // Prong positions on the girdle, as indices into a 64-point outline
    function prongPoints(st) {
      if (st.shape === 'emerald') {
        const c = 0.17 * Math.min(st.W, st.L), a = st.W / 2, b = st.L / 2;
        return [[a - c * 0.5, b - c * 0.5], [-a + c * 0.5, b - c * 0.5], [-a + c * 0.5, -b + c * 0.5], [a - c * 0.5, -b + c * 0.5]];
      }
      const O = outline(st.shape, st.W, st.L, 64);
      const near = (deg) => { let best = O[0], bd = 1e9; const tx = Math.cos(deg * Math.PI / 180), tz = Math.sin(deg * Math.PI / 180); for (const p of O) { const l = Math.hypot(p[0], p[1]); const d = Math.abs(Math.atan2(p[0] * tz - p[1] * tx, p[0] * tx + p[1] * tz)); if (d < bd) { bd = d; best = p; } } return best; };
      if (st.shape === 'pear') return [near(90), near(215), near(325)];
      if (st.shape === 'round') return [45, 135, 225, 315].map(near);
      return [40, 140, 220, 320].map(near);
    }

    // ---------- builders ----------
    let group = null, built = null;
    const disposeGroup = () => { if (!group) return; group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); }); scene.remove(group); group = null; };

    function buildRing(st, metal) {
      const G = new THREE.Group();
      const mm = metalMaterial(metal);
      const ri = 8.46; // US size 6.5 inner radius
      const torus = new THREE.TorusGeometry(10, 1, 32, 256);
      const p = torus.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const th = Math.atan2(y, x), cx = Math.cos(th), cy = Math.sin(th);
        const dr = x * cx + y * cy - 10, dz = z;
        const up = Math.pow(Math.max(0, cy), 6);
        const t = 1.55 + 0.55 * up, w = 1.9 + 0.5 * up;
        const ez = dz;
        const r = ri + t / 2 + dr * t / 2;
        p.setXYZ(i, cx * r, cy * r, ez * w / 2);
      }
      torus.computeVertexNormals();
      G.add(new THREE.Mesh(torus, mm));
      const bandTop = ri + 2.1;
      const geo = gemGeometry(st), gem = new THREE.Mesh(geo, gemMaterial(st));
      const girdleY = bandTop + geo.userData.pavilion * 0.62;
      gem.position.y = girdleY;
      G.add(gem);
      // gallery: an upper rail under the girdle and a small lower ring near the culet
      const pav = geo.userData.pavilion;
      const rail = (sx, sz, y, r) => {
        const pts = (st.shape === 'emerald' ? octagon(st.W * sx, st.L * sz, 0.12 * st.W * sx) : outline(st.shape, st.W * sx, st.L * sz, 64)).map((q) => V(q[0], y, q[1]));
        G.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, r, 12, true), mm));
      };
      rail(0.66, 0.7, girdleY - pav * 0.46, 0.3);
      rail(0.3, 0.34, girdleY - pav * 0.86, 0.24);
      // claws: thick where they leave the band, finer at the tip, rounded over the girdle
      prongPoints(st).forEach((q) => {
        const len = Math.hypot(q[0], q[1]) || 1, ux = q[0] / len, uz = q[1] / len;
        const start = V(Math.sign(q[0] || 1) * 0.55, bandTop - 0.45, Math.sign(q[1] || 1) * 0.7);
        const low = V(q[0] * 0.3, girdleY - pav * 0.86, q[1] * 0.3);
        const midP = V(q[0] * 0.68, girdleY - pav * 0.46, q[1] * 0.68);
        const corner = V(q[0] + ux * 0.24, girdleY, q[1] + uz * 0.24);
        const tip = V(q[0] - ux * 0.08, girdleY + 0.5, q[1] - uz * 0.08);
        const curve = new THREE.CatmullRomCurve3([start, low, midP, corner, tip], false, 'centripetal');
        G.add(new THREE.Mesh(taperTube(curve, 60, 0.5, 0.36), mm));
        const cap = claw(0.44, mm); cap.position.copy(tip); G.add(cap);
      });
      // contact shadow under the band
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }));
      sh.rotation.x = -Math.PI / 2; sh.position.y = -(ri + 1.6) - 0.05; G.add(sh);
      G.userData = { target: V(0, 4.2, 0), dist: 60, fovFit: 1 };
      return G;
    }

    function buildPendant(st, metal) {
      const G = new THREE.Group();
      const mm = metalMaterial(metal);
      const geo = gemGeometry(st), gem = new THREE.Mesh(geo, gemMaterial(st));
      const holder = new THREE.Group();
      holder.rotation.set(-Math.PI / 2, 0, Math.PI); // table faces the viewer, pear tip points up
      holder.add(gem);
      // bezel wall: an outline ring extruded down around the pavilion
      const outer = (st.shape === 'emerald' ? octagon(st.W + 0.95, st.L + 0.95, 0.17 * Math.min(st.W, st.L) + 0.2) : outline(st.shape, st.W + 0.95, st.L + 0.95, 96));
      const inner = (st.shape === 'emerald' ? octagon(st.W - 0.3, st.L - 0.3, 0.17 * Math.min(st.W, st.L) - 0.05) : outline(st.shape, st.W - 0.3, st.L - 0.3, 96));
      const shape = new THREE.Shape(outer.map((q) => new THREE.Vector2(q[0], q[1])));
      shape.holes.push(new THREE.Path(inner.slice().reverse().map((q) => new THREE.Vector2(q[0], q[1]))));
      const wallDepth = geo.userData.pavilion + 0.25;
      const wall = new THREE.ExtrudeGeometry(shape, { depth: wallDepth, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.18, bevelSegments: 6, curveSegments: 48 });
      const wallMesh = new THREE.Mesh(wall, mm);
      // Extrude runs along +Z in shape space; place it so it spans from just above the girdle down the pavilion
      wallMesh.rotation.x = Math.PI / 2; wallMesh.position.y = 0.45;
      holder.add(wallMesh);
      const back = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(outer.map((q) => new THREE.Vector2(q[0], q[1])))), mm);
      back.rotation.x = Math.PI / 2; back.position.y = -wallDepth + 0.2; holder.add(back);
      G.add(holder);
      // top of the bezel in world space
      let topY = 0; outer.forEach((q) => { topY = Math.max(topY, -q[1]); });
      // after rotation (x: +90, z: 180) shape z maps to world +y? compute from a probe point
      const probe = V(0, 0, 0);
      let maxY = -1e9; outer.forEach((q) => { probe.set(q[0], 0, q[1]).applyEuler(holder.rotation); maxY = Math.max(maxY, probe.y); });
      const bailR = 1.25;
      const jump = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.22, 16, 48), mm);
      jump.position.set(0, maxY + 0.55, 0); jump.rotation.y = Math.PI / 2; G.add(jump);
      const bail = new THREE.Mesh(new THREE.TorusGeometry(bailR, 0.38, 20, 64), mm);
      bail.position.set(0, maxY + 0.95 + bailR, 0); G.add(bail);
      // chain
      const top = V(0, maxY + 0.95 + bailR * 2 - 0.3, 0);
      const linkGeo = new THREE.TorusGeometry(0.42, 0.11, 10, 20); linkGeo.scale(1.45, 1, 1);
      const links = [];
      [-1, 1].forEach((side) => {
        const c = new THREE.CatmullRomCurve3([top, V(side * 5, top.y + 6, -1.2), V(side * 13, top.y + 18, -3.5), V(side * 22, top.y + 34, -6)]);
        const len = c.getLength(), n = Math.floor(len / 0.82);
        for (let i = 1; i < n; i++) links.push({ p: c.getPointAt(i / n), t: c.getTangentAt(i / n), odd: i % 2 });
      });
      const inst = new THREE.InstancedMesh(linkGeo, mm, links.length);
      const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), q5 = new THREE.Quaternion(), s1 = V(1, 1, 1);
      links.forEach((l, i) => {
        q4.setFromUnitVectors(V(1, 0, 0), l.t);
        if (l.odd) { q5.setFromAxisAngle(V(1, 0, 0), Math.PI / 2); q4.multiply(q5); }
        m4.compose(l.p, q4, s1); inst.setMatrixAt(i, m4);
      });
      G.add(inst);
      G.userData = { target: V(0, 2.2, 0), dist: 58, fovFit: 1 };
      return G;
    }

    function buildEarring(st, metal) {
      const G = new THREE.Group();
      const mm = metalMaterial(metal);
      const geo = gemGeometry(st), gem = new THREE.Mesh(geo, gemMaterial(st));
      const pav = geo.userData.pavilion;
      const holder = new THREE.Group();
      holder.rotation.set(-Math.PI / 2, 0, Math.PI); // table faces the viewer, pear tip points up
      holder.add(gem);
      // four-prong basket around the pavilion
      const ring = (sx, sz, y, r) => {
        const pts = (st.shape === 'emerald' ? octagon(st.W * sx, st.L * sz, 0.12 * st.W * sx) : outline(st.shape, st.W * sx, st.L * sz, 48)).map((q) => V(q[0], y, q[1]));
        holder.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, r, 12, true), mm));
      };
      ring(0.66, 0.7, -pav * 0.45, 0.26);
      ring(0.34, 0.38, -pav * 0.82, 0.22);
      prongPoints(st).forEach((q) => {
        const len = Math.hypot(q[0], q[1]) || 1, ux = q[0] / len, uz = q[1] / len;
        const curve = new THREE.CatmullRomCurve3([
          V(q[0] * 0.2, -pav * 0.98, q[1] * 0.2),
          V(q[0] * 0.62, -pav * 0.5, q[1] * 0.62),
          V(q[0] + ux * 0.22, 0, q[1] + uz * 0.22),
          V(q[0] - ux * 0.05, 0.5, q[1] - uz * 0.05),
        ]);
        holder.add(new THREE.Mesh(taperTube(curve, 48, 0.42, 0.32), mm));
        const cap = claw(0.4, mm); cap.position.set(q[0] - ux * 0.05, 0.5, q[1] - uz * 0.05); holder.add(cap);
      });
      G.add(holder);
      // highest point of the setting in world space
      const outer = st.shape === 'emerald' ? octagon(st.W, st.L, 0.17 * Math.min(st.W, st.L)) : outline(st.shape, st.W, st.L, 96);
      const probe = V(0, 0, 0);
      let maxY = -1e9, minY = 1e9;
      outer.forEach((q) => { probe.set(q[0], 0, q[1]).applyEuler(holder.rotation); maxY = Math.max(maxY, probe.y); minY = Math.min(minY, probe.y); });
      // small loop on the setting, jump ring, then a French hook ear wire
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.2, 16, 40), mm);
      loop.position.set(0, maxY + 0.45, 0); G.add(loop);
      const jump = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.2, 16, 40), mm);
      jump.position.set(0, maxY + 1.35, 0); jump.rotation.y = Math.PI / 2; G.add(jump);
      const y0 = maxY + 1.9;
      const hook = new THREE.CatmullRomCurve3([
        V(0, y0, 0), V(0, y0 + 2.2, 0.15), V(0, y0 + 6, 0.35), V(0, y0 + 9.2, -0.6),
        V(0, y0 + 10.4, -3), V(0, y0 + 9.4, -5.4), V(0, y0 + 6.4, -6.6), V(0, y0 + 2.4, -6.9),
      ]);
      G.add(new THREE.Mesh(taperTube(hook, 160, 0.4, 0.36, 14), mm));
      const eye = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.32, 14, 32), mm);
      eye.position.set(0, y0 - 0.1, 0); eye.rotation.y = Math.PI / 2; G.add(eye);
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.85, 28, 20), mm);
      bead.position.set(0, y0 + 2.2, 0.15); G.add(bead);
      const top = y0 + 10.4, h = top - minY;
      G.userData = { target: V(0, (top + minY) / 2, -2), dist: Math.max(46, h / 0.46 / 0.82), fovFit: 1 };
      return G;
    }

    // ---------- camera orbit ----------
    const state = { az: 35, el: 20, autorotate: !opts.reduceMotion, dragging: false, lastX: 0, lastY: 0, setting: null, raf: 0, dirty: true };
    const limits = () => state.setting === 'ring' ? [-12, 68] : [-25, 30];
    function place() {
      const u = group.userData, az = state.az * Math.PI / 180, el = state.el * Math.PI / 180;
      const d = u.dist;
      camera.position.set(u.target.x + d * Math.cos(el) * Math.sin(az), u.target.y + d * Math.sin(el), u.target.z + d * Math.cos(el) * Math.cos(az));
      camera.lookAt(u.target);
    }
    function size() {
      const w = canvas.clientWidth || 600, h = canvas.clientHeight || 400;
      const c = renderer.domElement;
      if (c.width !== Math.round(w * renderer.getPixelRatio()) || c.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    }
    function render() { if (!group) return; size(); place(); renderer.render(scene, camera); }
    function loop() {
      state.raf = 0;
      if (state.autorotate && !state.dragging) { state.az += 0.25; state.dirty = true; }
      if (state.dirty) { render(); state.dirty = false; }
      if (state.autorotate || state.dragging) state.raf = requestAnimationFrame(loop);
    }
    const home = () => { if (state.setting === 'ring') { state.az = 35; state.el = 22; } else if (state.setting === 'earring') { state.az = 38; state.el = 6; } else { state.az = 18; state.el = 6; } };
    const kick = () => { state.dirty = true; if (!state.raf) state.raf = requestAnimationFrame(loop); };

    const onDown = (e) => { state.dragging = true; state.autorotate = false; state.lastX = e.clientX; state.lastY = e.clientY; canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); kick(); };
    const onMove = (e) => {
      if (!state.dragging) return;
      const [lo, hi] = limits();
      state.az -= (e.clientX - state.lastX) * 0.45;
      state.el = Math.max(lo, Math.min(hi, state.el + (e.clientY - state.lastY) * 0.3));
      state.lastX = e.clientX; state.lastY = e.clientY; kick();
    };
    const onUp = () => { state.dragging = false; kick(); };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    let ro = null;
    if (window.ResizeObserver) { ro = new ResizeObserver(() => kick()); ro.observe(canvas); }

    const api = {
      set(o) {
        const st = STONES[o.stone] || STONES.PS1043;
        const keyStr = o.setting + '|' + o.metal + '|' + o.stone;
        if (keyStr === built) return;
        if (state.setting !== o.setting) { state.setting = o.setting; home(); }
        rngSeed = 7;
        disposeGroup();
        group = o.setting === 'ring' ? buildRing(st, o.metal) : o.setting === 'earring' ? buildEarring(st, o.metal) : buildPendant(st, o.metal);
        scene.add(group);
        built = keyStr;
        kick();
      },
      view(az, el) { state.az = az; state.el = el; state.autorotate = false; kick(); },
      reset() { home(); kick(); },
      setAutorotate(on) { state.autorotate = !!on; kick(); },
      renderNow() { render(); },
      dispose() {
        if (state.raf) cancelAnimationFrame(state.raf);
        canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp);
        if (ro) ro.disconnect();
        disposeGroup(); shadowMap.dispose(); if (scene.environment) scene.environment.dispose(); envMaps.gemCube.dispose(); renderer.dispose();
      },
    };
    return api;
  }
