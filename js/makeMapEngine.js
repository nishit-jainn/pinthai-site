function makeMapEngine(THREE, canvas, opts) {
    // 1 unit = 10 m. Origin = Jewelry Trade Center (13.722751 N, 100.520117 E). +x east, +z south.
    // Main roads, stations and landmarks are placed from their real coordinates (about +-30 m).
    // Ordinary buildings are generated, not surveyed.
    const ACCENT = new THREE.Color(opts.accent || 0x876426);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: !!opts.preserve });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 1, 4000);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d4ca, 1.55));
    const sun = new THREE.DirectionalLight(0xfff4e6, 2.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 10, far: 600 });
    sun.shadow.bias = -0.0006;
    scene.add(sun); scene.add(sun.target);

    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const LL = (lat, lon) => V((lon - 100.520117) * 10817, 0, -(lat - 13.722751) * 11057);
    const mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.9, metalness: 0 }, o || {}));
    const BG = new THREE.Color(opts.bg || 0xf3f1ec);
    scene.background = BG; scene.fog = new THREE.Fog(BG, 620, 1500);
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const yaw = (dx, dz) => Math.atan2(-dz, dx);

    // ---- geography ----
    const SD = V(0.945, 0, -0.327).normalize();            // Silom Road direction (ENE)
    const silomAt = (t, side) => V(0, 0, -8).addScaledVector(SD, t).addScaledVector(V(0.327, 0, 0.945), side || 0);
    const ROADS = {
      silom: { w: 2.6, pts: [silomAt(-49.7), silomAt(0), silomAt(100), silomAt(170), silomAt(260)] },
      sathorn: { w: 4.6, pts: [V(-63, 0, 45.5), V(-20, 0, 41.5), V(16.2, 0, 37.1), V(60, 0, 29.5), V(107, 0, 21), V(190, 0, 3), V(272, 0, -31), V(340, 0, -46)] },
      surasak: { w: 1.6, pts: [silomAt(15.6), V(15.2, 0, 8), V(16.2, 0, 37.1), V(17.4, 0, 70), V(19, 0, 120)] },
      ck: { w: 1.7, pts: [V(-34, 0, -170), V(-48, 0, -112), V(-53, 0, -45), silomAt(-49.7), V(-58, 0, 30), V(-63, 0, 46), V(-58, 0, 95), V(-40, 0, 150), V(-12, 0, 200)] },
      narathiwas: { w: 3, pts: [V(84, 0, -98), silomAt(98), V(99.5, 0, -10.6), V(107, 0, 21), V(116, 0, 70), V(126, 0, 140), V(134, 0, 220)] },
      rama4: { w: 3.2, pts: [V(-34, 0, -166), V(30, 0, -140), V(95, 0, -108), V(153.6, 0, -66), V(215, 0, -48), V(272, 0, -31), V(360, 0, -12)] },
      surawong: { w: 1.7, pts: [V(-50, 0, -48), V(20, 0, -75), V(95, 0, -105)] },
      pan: { w: 1.1, pts: [silomAt(30), V(26, 0, -48)] },
      charoenrat: { w: 2.2, pts: [V(-63, 0, 46), V(-110, 0, 48), V(-150, 0, 50), V(-200, 0, 60), V(-260, 0, 75)] },
      thonburi: { w: 2, pts: [V(-130, 0, -260), V(-128, 0, -150), V(-126, 0, -60), V(-128, 0, 20), V(-140, 0, 120), V(-160, 0, 220)] },
    };
    const RIVER = [V(-120, 0, -420), V(-108, 0, -260), V(-96, 0, -150), V(-87, 0, -60), V(-86, 0, 0), V(-88, 0, 45), V(-80, 0, 110), V(-55, 0, 175), V(-10, 0, 228), V(60, 0, 258), V(160, 0, 268), V(280, 0, 255), V(420, 0, 230)];
    const RIVER_W = 30;
    const P = {
      surasak: V(16.2, 0, 37.1), taksin: V(-62, 0, 45), chongnonsi: V(99.5, 0, -10.6), saladaeng: V(153.6, 0, -63),
      krungthon: V(-186, 0, 22), pier: V(-74, 0, 39),
    };
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), mat(0xe3ddd0));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

    function ribbonGeo(curve, width, y, n) {
      const pos = [], idx = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, p = curve.getPointAt(t), tg = curve.getTangentAt(t);
        const s = V(-tg.z, 0, tg.x).normalize().multiplyScalar(width / 2);
        pos.push(p.x + s.x, y, p.z + s.z, p.x - s.x, y, p.z - s.z);
        if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      return g;
    }
    function ribbon(points, width, color, y, n) {
      const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
      const m = new THREE.Mesh(ribbonGeo(curve, width, y, n || Math.max(20, points.length * 24)), mat(color, { side: THREE.DoubleSide }));
      m.receiveShadow = true; scene.add(m); return curve;
    }
    const riverCurve = ribbon(RIVER, RIVER_W, 0xa9c6e2, 0.03, 240);
    const roadCurves = {};
    Object.keys(ROADS).forEach((k) => { roadCurves[k] = ribbon(ROADS[k].pts, ROADS[k].w, 0xffffff, 0.06); });

    function segDist(a, b, x, z) {
      const abx = b.x - a.x, abz = b.z - a.z, L = abx * abx + abz * abz || 1;
      const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / L));
      return Math.hypot(x - (a.x + abx * t), z - (a.z + abz * t));
    }
    function distTo(pts, x, z) { let b = 1e9; for (let i = 0; i < pts.length - 1; i++) b = Math.min(b, segDist(pts[i], pts[i + 1], x, z)); return b; }
    const riverPts = riverCurve.getSpacedPoints(160);
    const roadPts = {}; Object.keys(roadCurves).forEach((k) => { roadPts[k] = roadCurves[k].getSpacedPoints(60); });

    // sois: short lanes off the main roads, both sides
    const sois = [];
    function addSois(k, every, lenMin, lenMax) {
      const c = roadCurves[k], L = c.getLength();
      for (let s = every * 0.5; s < L; s += every * (0.75 + rnd() * 0.5)) {
        const t = s / L, p = c.getPointAt(t), tg = c.getTangentAt(t), nrm = V(-tg.z, 0, tg.x).normalize();
        [-1, 1].forEach((sg) => {
          if (rnd() < 0.2) return;
          const a = p.clone().addScaledVector(nrm, sg * ROADS[k].w * 0.5);
          if (Math.hypot(a.x, a.z) < 12) return;
          const b = a.clone().addScaledVector(nrm, sg * (lenMin + rnd() * (lenMax - lenMin))).addScaledVector(tg, (rnd() - 0.5) * 4);
          if (distTo(riverPts, b.x, b.z) < RIVER_W / 2 + 2 || distTo(riverPts, a.x, a.z) < RIVER_W / 2 + 2) return;
          sois.push([a, b]);
        });
      }
    }
    addSois('silom', 11, 14, 30); addSois('sathorn', 13, 14, 32); addSois('surasak', 12, 8, 14); addSois('ck', 12, 10, 22);
    addSois('narathiwas', 14, 12, 26); addSois('rama4', 16, 14, 30); addSois('surawong', 12, 10, 20); addSois('charoenrat', 13, 14, 30); addSois('thonburi', 14, 14, 34);
    // a loose lane grid for everything further out
    for (let gx = -400; gx <= 400; gx += 34) for (let gz = -400; gz <= 400; gz += 34) {
      const x = gx + (rnd() - 0.5) * 10, z = gz + (rnd() - 0.5) * 10;
      if (Math.abs(x) < 120 && Math.abs(z) < 90) continue;
      if (distTo(riverPts, x, z) < RIVER_W / 2 + 6) continue;
      const ang = rnd() < 0.5 ? yaw(SD.x, SD.z) : yaw(SD.x, SD.z) + Math.PI / 2, len = 18 + rnd() * 22;
      const a = V(x, 0, z), b = V(x + Math.cos(ang) * len, 0, z - Math.sin(ang) * len);
      if (distTo(riverPts, b.x, b.z) < RIVER_W / 2 + 3) continue;
      sois.push([a, b]);
    }
    {
      const pos = [], idx = []; let n = 0;
      sois.forEach(([a, b]) => {
        const d = V(b.x - a.x, 0, b.z - a.z).normalize(), s = V(-d.z, 0, d.x).multiplyScalar(0.45);
        pos.push(a.x + s.x, 0.045, a.z + s.z, a.x - s.x, 0.045, a.z - s.z, b.x + s.x, 0.045, b.z + s.z, b.x - s.x, 0.045, b.z - s.z);
        idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); n += 4;
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat(0xf4f1ea, { side: THREE.DoubleSide })); m.receiveShadow = true; scene.add(m);
    }

    // Lumphini Park
    const PARK = { x: 196, z: -104, w: 74, d: 72 };
    const park = new THREE.Mesh(new THREE.PlaneGeometry(PARK.w, PARK.d), mat(0xb9cfa4));
    park.rotation.x = -Math.PI / 2; park.position.set(PARK.x, 0.04, PARK.z); park.receiveShadow = true; scene.add(park);
    const lake = new THREE.Mesh(new THREE.CircleGeometry(12, 32), mat(0xa9c6e2)); lake.rotation.x = -Math.PI / 2; lake.scale.set(1.5, 0.8, 1); lake.position.set(PARK.x + 4, 0.06, PARK.z + 6); scene.add(lake);
    const inPark = (x, z, m) => Math.abs(x - PARK.x) < PARK.w / 2 + (m || 0) && Math.abs(z - PARK.z) < PARK.d / 2 + (m || 0);

    // ---- landmarks (real positions, simplified shapes) ----
    const glass = (c) => mat(c, { roughness: 0.25, metalness: 0.35 });
    const keep = [];                                         // footprints to keep clear: [x, z, r]
    function stripeTex(floorPx, glassCol, wallCol, cols) {
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const g = cv.getContext('2d');
      g.fillStyle = wallCol; g.fillRect(0, 0, 64, 64);
      g.fillStyle = glassCol; g.fillRect(0, 64 - floorPx, 64, floorPx);
      g.fillStyle = wallCol; for (let i = 0; i < (cols || 2); i++) g.fillRect(i * 64 / (cols || 2), 64 - floorPx, 3, floorPx);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
    }
    function texMat(repX, repY, glassCol, wallCol, frac) {
      const t = stripeTex(Math.round(64 * (frac || 0.6)), glassCol, wallCol, 2); t.repeat.set(repX, repY);
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0.15 });
    }
    function landmarkBox(x, z, w, d, h, rot, m) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, h / 2, z); b.rotation.y = rot || 0;
      b.castShadow = true; b.receiveShadow = true; scene.add(b); return b;
    }
    const silomYaw = yaw(SD.x, SD.z);

    // State Tower with the lebua dome
    {
      const p = V(-37, 0, 13.8); keep.push([p.x, p.z, 7]);
      landmarkBox(p.x, p.z, 7, 6, 3, silomYaw, mat(0xe7e2d6));
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 20, 12), texMat(18, 64, '#9fb0bf', '#ece6d8', 0.45)); sh.position.set(p.x, 13, p.z); sh.castShadow = true; scene.add(sh);
      for (let i = 0; i < 4; i++) { const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.6, 8), mat(0xf0ebe0)); const a = i * Math.PI / 2 + 0.4; col.position.set(p.x + Math.cos(a) * 2.1, 23.8, p.z + Math.sin(a) * 2.1); scene.add(col); }
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.9, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xd6a842, { roughness: 0.3, metalness: 0.7 })); dome.position.set(p.x, 24.4, p.z); dome.castShadow = true; scene.add(dome);
    }
    // King Power Mahanakhon (314 m), with the stepped "pixel" cut
    {
      const p = V(89, 0, -7); keep.push([p.x, p.z, 6]);
      const m = glass(0x8fa3b6);
      landmarkBox(p.x, p.z, 4.2, 4.2, 31.4, silomYaw, m);
      for (let i = 0; i < 9; i++) { const y = 4 + i * 3.1, a = silomYaw + i * 0.6; const c = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 1.4), mat(0x5d6a78, { roughness: 0.4 })); c.position.set(p.x + Math.cos(a) * 1.9, y, p.z - Math.sin(a) * 1.9); c.castShadow = true; scene.add(c); }
    }
    // Empire Tower
    { const p = V(118, 0, 32); keep.push([p.x, p.z, 7]); landmarkBox(p.x, p.z, 6, 4.5, 22.7, yaw(0.98, -0.2), glass(0x9fb6c8)); landmarkBox(p.x - 5.5, p.z + 1, 4, 4, 18, yaw(0.98, -0.2), glass(0xa9bccb)); }
    // ICONSIAM, across the river
    {
      const p = V(-120, 0, -42); keep.push([p.x, p.z, 18]);
      landmarkBox(p.x, p.z, 26, 18, 4.5, Math.PI / 2 - 0.05, glass(0xc7d3dc));
      landmarkBox(p.x - 4, p.z - 9, 4.2, 3.6, 31.7, 0.1, glass(0x8ea4b9));
      landmarkBox(p.x - 3, p.z + 9, 4, 3.4, 27, 0.1, glass(0x9fb2c4));
    }
    // Mandarin Oriental, Shangri-La (riverfront hotels)
    { const p = V(-63, 0, -11); keep.push([p.x, p.z, 6]); landmarkBox(p.x, p.z, 3, 9, 7, 0.1, mat(0xf2eee6)); }
    { const p = V(-68, 0, 58); keep.push([p.x, p.z, 7]); landmarkBox(p.x, p.z, 3.4, 11, 9.5, 0.2, mat(0xe9e3d6)); }
    // Sri Mariamman Temple
    {
      const p = V(29, 0, -22); keep.push([p.x, p.z, 4]);
      landmarkBox(p.x, p.z, 4, 3, 0.9, silomYaw, mat(0xe9d8b8));
      const gp = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.0, 2.4, 4), mat(0xd8894e)); gp.position.set(p.x - 1.2, 2.1, p.z); gp.rotation.y = Math.PI / 4; gp.castShadow = true; scene.add(gp);
    }

    // ---- the office: Jewelry Trade Center (220.7 m, 59 floors) ----
    const PODIUM = { w: 11, d: 8, floors: 6, fh: 0.45, cz: 0.6 };
    const FLOOR = Math.max(1, Math.min(59, opts.floor || 4));
    const towerGroup = new THREE.Group();
    {
      const podH = PODIUM.floors * PODIUM.fh;
      const pod = new THREE.Mesh(new THREE.BoxGeometry(PODIUM.w, podH, PODIUM.d), [
        texMat(10, PODIUM.floors, '#8aa0b4', '#e7e3db', 0.55), texMat(10, PODIUM.floors, '#8aa0b4', '#e7e3db', 0.55),
        mat(0xdcd7cd), mat(0xdcd7cd),
        texMat(14, PODIUM.floors, '#8aa0b4', '#e7e3db', 0.55), texMat(14, PODIUM.floors, '#8aa0b4', '#e7e3db', 0.55),
      ]);
      pod.position.set(0, podH / 2, PODIUM.cz); pod.castShadow = true; pod.receiveShadow = true; towerGroup.add(pod);
      // entrance canopy on the Silom side
      const can = new THREE.Mesh(new THREE.BoxGeometry(4, 0.12, 1.2), mat(0xc9cfd6, { metalness: 0.5, roughness: 0.3 })); can.position.set(0, 0.55, PODIUM.cz - PODIUM.d / 2 - 0.6); can.castShadow = true; towerGroup.add(can);
      const SHAFT_TOP = 19.6, R = 2.55;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(R, R, SHAFT_TOP - podH, 8, 1), texMat(16, 53 - PODIUM.floors, '#7f97ad', '#dedcd6', 0.62));
      shaft.rotation.y = Math.PI / 8; shaft.position.set(0, podH + (SHAFT_TOP - podH) / 2, 1.2); shaft.castShadow = true; towerGroup.add(shaft);
      const set1 = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.82, R * 0.82, 1.1, 8), texMat(12, 3, '#7f97ad', '#dedcd6', 0.62)); set1.rotation.y = Math.PI / 8; set1.position.set(0, SHAFT_TOP + 0.55, 1.2); set1.castShadow = true; towerGroup.add(set1);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.25, R * 0.82, 1.35, 8), mat(0xc8ccd1, { roughness: 0.35, metalness: 0.4 })); crown.rotation.y = Math.PI / 8; crown.position.set(0, SHAFT_TOP + 1.1 + 0.67, 1.2); crown.castShadow = true; towerGroup.add(crown);
      // highlight the office floor
      const glow = new THREE.MeshStandardMaterial({ color: ACCENT, emissive: ACCENT, emissiveIntensity: 0.75, roughness: 0.4 });
      if (FLOOR <= PODIUM.floors) {
        const y = (FLOOR - 0.5) * PODIUM.fh;
        const band = new THREE.Mesh(new THREE.BoxGeometry(PODIUM.w + 0.08, PODIUM.fh * 0.8, PODIUM.d + 0.08), glow); band.position.set(0, y, PODIUM.cz); towerGroup.add(band);
      } else {
        const y = podH + (FLOOR - PODIUM.floors - 0.5) * ((SHAFT_TOP - podH) / (53 - PODIUM.floors));
        const band = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.05, R + 0.05, 0.3, 8), glow); band.rotation.y = Math.PI / 8; band.position.set(0, y, 1.2); towerGroup.add(band);
      }
    }
    towerGroup.rotation.y = silomYaw; scene.add(towerGroup);
    keep.push([0, 0.6, 11.5]);
    const local = (x, z) => V(x * Math.cos(silomYaw) + z * Math.sin(silomYaw), 0, -x * Math.sin(silomYaw) + z * Math.cos(silomYaw));
    const ENTRANCE = local(0, PODIUM.cz - PODIUM.d / 2 - 0.9);
    const officeY = FLOOR <= PODIUM.floors ? (FLOOR - 0.5) * PODIUM.fh : 2.7 + (FLOOR - 6.5) * 0.36;

    // ---- BTS Silom Line: elevated track ----
    const btsPts = [P.krungthon, V(-150, 0, 40), V(-110, 0, 47), P.taksin, V(-20, 0, 41.5), P.surasak, V(60, 0, 29.5), V(103, 0, 19), P.chongnonsi, silomAt(100), silomAt(130), P.saladaeng];
    const btsCurve = new THREE.CatmullRomCurve3(btsPts.map((p) => p.clone()), false, 'centripetal', 0.3);
    {
      const N = 260, deck = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.5, 1.7), mat(0xb3bbc4, { roughness: 0.7 }), N);
      const L = btsCurve.getLength(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
      for (let i = 0; i < N; i++) {
        const a = btsCurve.getPointAt(i / N), b = btsCurve.getPointAt((i + 1) / N), mid = a.clone().add(b).multiplyScalar(0.5);
        q.setFromAxisAngle(V(0, 1, 0), yaw(b.x - a.x, b.z - a.z));
        m4.compose(V(mid.x, 2.9, mid.z), q, V(a.distanceTo(b) + 0.05, 1, 1)); deck.setMatrixAt(i, m4);
      }
      deck.castShadow = true; deck.receiveShadow = true; scene.add(deck);
      const np = Math.floor(L / 5), pil = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.3, 2.7, 8), mat(0xa8b1bc), np);
      for (let i = 0; i < np; i++) { const p = btsCurve.getPointAt((i + 0.5) / np); const onRiver = distTo(riverPts, p.x, p.z) < RIVER_W / 2; m4.compose(V(p.x, onRiver ? -10 : 1.35, p.z), new THREE.Quaternion(), V(1, 1, 1)); pil.setMatrixAt(i, m4); }
      pil.castShadow = true; scene.add(pil);
      [P.surasak, P.taksin, P.chongnonsi, P.saladaeng, P.krungthon].forEach((p) => {
        let best = 0, bd = 1e9; for (let i = 0; i <= 200; i++) { const c = btsCurve.getPointAt(i / 200); const d = c.distanceTo(p); if (d < bd) { bd = d; best = i / 200; } }
        const tg = btsCurve.getTangentAt(best);
        const s = new THREE.Mesh(new THREE.BoxGeometry(10, 1.5, 3.8), mat(0x8e99a6)); s.position.set(p.x, 3.6, p.z); s.rotation.y = yaw(tg.x, tg.z); s.castShadow = true; scene.add(s);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.15, 4.2), mat(0x6f7b88)); roof.position.set(p.x, 4.45, p.z); roof.rotation.y = yaw(tg.x, tg.z); scene.add(roof);
      });
    }
    // Taksin bridge deck beside the track, Sathorn pier
    {
      const a = V(-63, 0, 46.5), b = V(-112, 0, 49.5), mid = a.clone().add(b).multiplyScalar(0.5);
      const br = new THREE.Mesh(new THREE.BoxGeometry(a.distanceTo(b), 0.7, 4.6), mat(0xd0cabf)); br.position.set(mid.x, 1.6, mid.z + 2.4); br.rotation.y = yaw(b.x - a.x, b.z - a.z); br.castShadow = true; scene.add(br);
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 6), mat(0xb59a74)); pier.position.set(P.pier.x - 1, 0.22, P.pier.z); pier.castShadow = true; scene.add(pier);
    }

    // ---- routes (walking paths hug the south side of Silom) ----
    const S = (t) => silomAt(t, 2.4);
    const walkFromSurasak = [V(17.4, 0, 33), V(16.6, 0, 20), V(15.8, 0, 6), silomAt(15.6, 2.4).add(V(0.6, 0, 0)), S(8), S(0.5), ENTRANCE];
    const routes = {
      bts: walkFromSurasak.map((p) => p.clone().setY(0.6)),
      boat: [V(P.pier.x + 0.5, 0.6, P.pier.z), V(-66, 0.6, 43), V(-62, 3.4, 45), V(-20, 3.4, 41.5), V(10, 3.4, 38), V(P.surasak.x, 0.6, P.surasak.z - 3)].concat(walkFromSurasak.slice(1).map((p) => p.clone().setY(0.6))),
      taxi: [silomAt(70, 0.6), silomAt(40, 0.6), silomAt(12, 0.6), silomAt(1, 1.2), ENTRANCE].map((p) => p.clone().setY(0.6)),
    };
    const routePts = [];
    Object.keys(routes).forEach((k) => routes[k].forEach((p, i, a) => { if (i) for (let t = 0; t <= 1; t += 0.1) routePts.push(a[i - 1].clone().lerp(p, t)); }));

    // ---- generated city ----
    const allRoads = Object.keys(ROADS).map((k) => [roadPts[k], ROADS[k].w]);
    function nearestRoadYaw(x, z) {
      let best = 1e9, ang = silomYaw;
      Object.keys(roadPts).forEach((k) => { const pts = roadPts[k]; for (let i = 0; i < pts.length - 1; i++) { const d = segDist(pts[i], pts[i + 1], x, z); if (d < best) { best = d; ang = yaw(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z); } } });
      return [ang, best];
    }
    const soiNear = (x, z, r) => sois.some(([a, b]) => Math.abs(a.x - x) < 45 && Math.abs(a.z - z) < 45 && segDist(a, b, x, z) < r);
    const near = [], far = [], trees = [];
    for (let gx = -430; gx <= 430; gx += 6.2) for (let gz = -430; gz <= 430; gz += 6.2) {
      const x = gx + (rnd() - 0.5) * 2.4, z = gz + (rnd() - 0.5) * 2.4;
      const rd = distTo(riverPts, x, z);
      if (rd < RIVER_W / 2 + 2.5) continue;
      if (inPark(x, z, 2)) { if (!inPark(x, z, -3) || rnd() < 0.5) continue; trees.push([x, z, 0.9 + rnd() * 0.8]); continue; }
      if (keep.some((k) => Math.hypot(x - k[0], z - k[1]) < k[2] + 1.5)) continue;
      let blocked = false; for (const [pts, w] of allRoads) { if (distTo(pts, x, z) < w / 2 + 2.6) { blocked = true; break; } }
      if (blocked) continue;
      if (soiNear(x, z, 2.2)) continue;
      if (distTo(btsPts, x, z) < 3.4) continue;
      if (routePts.some((rp) => Math.abs(rp.x - x) < 4 && Math.abs(rp.z - z) < 4)) continue;
      if (rnd() < 0.06) { trees.push([x, z, 0.7 + rnd() * 0.6]); continue; }
      const [ang, rdist] = nearestRoadYaw(x, z);
      const cbd = Math.max(0, 1 - Math.hypot(x - 90, z + 10) / 260);       // Silom/Sathorn business district
      const riverside = rd < 34 ? 1 : 0;
      const main = rdist < 12 ? 1 : 0;
      const towerP = 0.03 + cbd * 0.22 * (main ? 1.4 : 0.6) + riverside * 0.12;
      let h, w, d;
      const nearOffice = Math.hypot(x, z) < 42;
      if (!nearOffice && rnd() < towerP) { h = 5 + Math.pow(rnd(), 1.6) * (10 + cbd * 12 + riverside * 6); w = 3.4 + rnd() * 2.6; d = 3.4 + rnd() * 2.6; }
      else { h = 0.9 + Math.pow(rnd(), 2) * (nearOffice ? 1.6 : 2.6); w = 2.4 + rnd() * 3.2; d = 3 + rnd() * 2.6; }
      near.push([x, z, w, d, h, ang + (rnd() - 0.5) * 0.06, rnd()]);
    }
    for (let gx = -1150; gx <= 1150; gx += 16) for (let gz = -1150; gz <= 1150; gz += 16) {
      if (Math.abs(gx) < 440 && Math.abs(gz) < 440) continue;
      const x = gx + (rnd() - 0.5) * 7, z = gz + (rnd() - 0.5) * 7;
      if (distTo(riverPts, x, z) < RIVER_W / 2 + 3) continue;
      const h = rnd() < 0.08 ? 4 + rnd() * 12 : 0.8 + rnd() * 2.2;
      far.push([x, z, 5 + rnd() * 6, 5 + rnd() * 6, h, silomYaw + (rnd() < 0.5 ? 0 : Math.PI / 2), rnd()]);
    }
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    function instBoxes(list, shadows) {
      const inst = new THREE.InstancedMesh(box, mat(0xffffff, { roughness: 0.85 }), list.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
      list.forEach((b, i) => {
        q.setFromAxisAngle(V(0, 1, 0), b[5]); m4.compose(V(b[0], 0, b[1]), q, V(b[2], b[4], b[3])); inst.setMatrixAt(i, m4);
        if (b[4] > 5) c.setHSL(0.58, 0.1 + b[6] * 0.08, 0.8 + b[6] * 0.08); else c.setHSL(0.08, 0.12, 0.84 + b[6] * 0.09);
        inst.setColorAt(i, c);
      });
      inst.castShadow = shadows; inst.receiveShadow = shadows; scene.add(inst); return inst;
    }
    instBoxes(near, true); instBoxes(far, false);
    {
      const tg = new THREE.SphereGeometry(1, 8, 6); tg.translate(0, 1.2, 0);
      const ti = new THREE.InstancedMesh(tg, mat(0x9dbb86, { roughness: 1 }), trees.length);
      const m4 = new THREE.Matrix4();
      trees.forEach((t, i) => { m4.compose(V(t[0], 0, t[1]), new THREE.Quaternion(), V(t[2], t[2] * 0.9, t[2])); ti.setMatrixAt(i, m4); });
      ti.castShadow = true; scene.add(ti);
    }

    // ---- labels ----
    const labels = [];
    function label(text, pos, o) {
      o = o || {};
      const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
      const fs = 44, pad = 18, font = (o.bold ? '600 ' : '500 ') + fs + 'px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.font = font;
      const w = Math.ceil(ctx.measureText(text).width) + pad * 2, h = fs + pad * 1.4;
      cv.width = w; cv.height = h; ctx.font = font;
      const r = h / 2; ctx.fillStyle = o.bg || 'rgba(255,255,255,0.94)'; ctx.beginPath(); ctx.moveTo(r, 0); ctx.arcTo(w, 0, w, h, r); ctx.arcTo(w, h, 0, h, r); ctx.arcTo(0, h, 0, 0, r); ctx.arcTo(0, 0, w, 0, r); ctx.fill();
      ctx.fillStyle = o.fg || '#2A241D'; ctx.textBaseline = 'middle'; ctx.fillText(text, pad, h / 2 + 2);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false, fog: false }));
      const k = (o.size || 1) * 0.00044;
      sp.scale.set(w * k, h * k, 1); sp.center.set(o.left ? 0 : 0.5, o.below ? 1 : 0); sp.userData.minor = !!o.minor; sp.userData.farHide = !!o.farHide; sp.position.copy(pos); sp.renderOrder = 10;
      scene.add(sp); labels.push(sp); return sp;
    }
    const road = { size: 0.82, bg: 'rgba(255,255,255,0.82)', fg: '#4A4239', minor: true };
    label(opts.officeLabel || 'Pinthai, Room 403B, 4th floor', local(PODIUM.w / 2 - 1, PODIUM.cz - PODIUM.d / 2).setY(3.4), { bold: true, bg: '#' + ACCENT.getHexString(), fg: '#ffffff', size: 1.1 });
    label('Jewelry Trade Center', local(0, 1.2).setY(23), { size: 0.85, farHide: true });
    label('BTS Surasak', V(P.surasak.x, 5, P.surasak.z));
    label('BTS Saphan Taksin', V(P.taksin.x, 5, P.taksin.z));
    label('BTS Chong Nonsi', V(P.chongnonsi.x, 5, P.chongnonsi.z), { size: 0.85, minor: true });
    label('Sathorn Pier', V(P.pier.x - 2, 1.5, P.pier.z - 1), { below: true, minor: true });
    label('State Tower', V(-37, 26.6, 13.8), { size: 0.8, minor: true });
    label('Mahanakhon', V(89, 32, -7), { size: 0.8, minor: true });
    label('ICONSIAM', V(-124, 33, -50), { size: 0.8, minor: true });
    label('Lumphini Park', V(PARK.x, 1.5, PARK.z), road);
    label('Sri Mariamman Temple', V(29, 3.4, -22), { size: 0.72, bg: 'rgba(255,255,255,0.82)', fg: '#4A4239', minor: true, below: true });
    label('Silom Road', silomAt(62, 0).setY(1.2), road);
    label('Sathorn Road', V(60, 1.2, 29.5), road);
    label('Surasak Road', V(15.6, 1.2, 22), road);
    label('Charoen Krung Road', V(-53, 1.2, -45), road);
    label('Chao Phraya River', V(-87, 1, -100), { size: 0.85, bg: 'rgba(214,230,244,0.92)', fg: '#2B4A6B' });

    // ---- route meshes ----
    const routeMat = new THREE.MeshStandardMaterial({ color: ACCENT, emissive: ACCENT, emissiveIntensity: 0.35, roughness: 0.5 });
    const routeMeshes = {};
    Object.keys(routes).forEach((k) => {
      const curve = new THREE.CatmullRomCurve3(routes[k], false, 'centripetal', 0.2);
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, 0.5, 10, false), routeMat);
      m.visible = false; scene.add(m); routeMeshes[k] = { mesh: m, curve };
    });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: ACCENT, emissiveIntensity: 0.6 }));
    dot.visible = false; scene.add(dot);

    // ---- camera: rotate, pan, zoom ----
    const VIEWS = {
      area: { target: V(-12, 2, 18), dist: 230, az: 24, el: 48 },
      building: { target: V(0, 7, 0), dist: 68, az: 205, el: 16 },
    };
    const LIM = { dmin: 30, dmax: 460, r: 300 };
    const st = { view: 'area', route: 'taxi', az: 24, el: 48, dist: 230, target: VIEWS.area.target.clone(), drag: null, pointers: new Map(), t: 0, raf: 0, dirty: true, reduce: !!opts.reduceMotion, anim: null };
    function clampTarget() { const r = Math.hypot(st.target.x, st.target.z); if (r > LIM.r) { st.target.x *= LIM.r / r; st.target.z *= LIM.r / r; } }
    function place() {
      const az = st.az * Math.PI / 180, el = st.el * Math.PI / 180;
      camera.position.set(st.target.x + st.dist * Math.cos(el) * Math.sin(az), st.target.y + st.dist * Math.sin(el), st.target.z + st.dist * Math.cos(el) * Math.cos(az));
      camera.lookAt(st.target);
      sun.target.position.set(st.target.x, 0, st.target.z);
      sun.position.set(st.target.x - 120, 220, st.target.z + 80);
    }
    function size() {
      const w = canvas.clientWidth || 800, h = canvas.clientHeight || 500, pr = renderer.getPixelRatio();
      if (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    }
    function render() {
      size(); place();
      const far = st.dist > 290, close = st.dist < 90;
      labels.forEach((l) => { l.visible = !((l.userData.minor && (far || close)) || (l.userData.farHide && far)); });
      renderer.render(scene, camera);
    }
    const ease = (x) => 1 - Math.pow(1 - x, 3);
    function loop(now) {
      st.raf = 0;
      let busy = !!st.drag;
      if (st.anim) {
        const a = st.anim, k = Math.min(1, (now - a.t0) / a.dur), e = ease(k);
        let daz = ((a.to.az - a.from.az) % 360 + 540) % 360 - 180;
        st.az = a.from.az + daz * e; st.el = a.from.el + (a.to.el - a.from.el) * e; st.dist = a.from.dist + (a.to.dist - a.from.dist) * e;
        st.target.lerpVectors(a.from.target, a.to.target, e);
        if (k >= 1) st.anim = null; busy = true; st.dirty = true;
      }
      const r = routeMeshes[st.route];
      if (r && r.mesh.visible && !st.reduce) { st.t = (st.t + 0.003) % 1; dot.position.copy(r.curve.getPointAt(st.t)); dot.visible = true; busy = true; st.dirty = true; }
      if (st.dirty) { render(); st.dirty = false; }
      if (busy) st.raf = requestAnimationFrame(loop);
    }
    const kick = () => { st.dirty = true; if (!st.raf) st.raf = requestAnimationFrame(loop); };
    function fly(to) {
      if (st.reduce) { st.az = to.az; st.el = to.el; st.dist = to.dist; st.target.copy(to.target); kick(); return; }
      st.anim = { t0: performance.now(), dur: 900, from: { az: st.az, el: st.el, dist: st.dist, target: st.target.clone() }, to };
      kick();
    }
    function pan(dx, dy) {
      const az = st.az * Math.PI / 180, k = st.dist * 0.0016;
      const right = V(Math.cos(az), 0, -Math.sin(az)), fwd = V(-Math.sin(az), 0, -Math.cos(az));
      st.target.addScaledVector(right, -dx * k).addScaledVector(fwd, dy * k); clampTarget();
    }
    function zoomBy(f) { st.anim = null; st.dist = Math.max(LIM.dmin, Math.min(LIM.dmax, st.dist * f)); kick(); }
    const onDown = (e) => {
      st.anim = null; st.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const mode = (e.button === 2 || e.shiftKey || e.button === 1) ? 'pan' : 'rotate';
      st.drag = { mode, x: e.clientX, y: e.clientY, pinch: 0 };
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); kick();
    };
    const onMove = (e) => {
      if (!st.drag || !st.pointers.has(e.pointerId)) return;
      st.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (st.pointers.size === 2) {
        const [a, b] = Array.from(st.pointers.values()), d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        if (st.drag.pinch) { st.dist = Math.max(LIM.dmin, Math.min(LIM.dmax, st.dist * st.drag.pinch / d)); pan(cx - st.drag.cx, cy - st.drag.cy); }
        st.drag.pinch = d; st.drag.cx = cx; st.drag.cy = cy; kick(); return;
      }
      const dx = e.clientX - st.drag.x, dy = e.clientY - st.drag.y; st.drag.x = e.clientX; st.drag.y = e.clientY;
      if (st.drag.mode === 'pan') pan(dx, dy);
      else { st.az -= dx * 0.35; st.el = Math.max(12, Math.min(80, st.el + dy * 0.25)); }
      kick();
    };
    const onUp = (e) => { st.pointers.delete(e.pointerId); if (st.pointers.size === 0) st.drag = null; else if (st.drag) st.drag.pinch = 0; kick(); };
    const onWheel = (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoomBy(Math.exp(e.deltaY * 0.004)); };
    const onCtx = (e) => e.preventDefault();
    canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false }); canvas.addEventListener('contextmenu', onCtx);
    let ro = null; if (window.ResizeObserver) { ro = new ResizeObserver(() => kick()); ro.observe(canvas); }

    function showRoute(k) {
      Object.keys(routeMeshes).forEach((n) => { routeMeshes[n].mesh.visible = n === k; });
      st.route = k; st.t = 0;
      if (st.reduce && routeMeshes[k]) { dot.position.copy(routeMeshes[k].curve.getPointAt(1)); dot.visible = true; }
      kick();
    }
    showRoute('taxi');
    const goView = (name) => { st.view = name; fly(Object.assign({}, VIEWS[name], { target: VIEWS[name].target.clone() })); };
    return {
      view: goView,
      route(k) { showRoute(k); if (st.view !== 'area') goView('area'); },
      zoom(dir) { zoomBy(dir > 0 ? 0.75 : 1.33); },
      reset() { goView(st.view); },
      setPose(az, el, dist, target) { st.az = az; st.el = el; if (dist) st.dist = dist; if (target) st.target.copy(target); kick(); },
      setReduce(on) { st.reduce = !!on; kick(); },
      stats() { return { near: near.length, far: far.length, sois: sois.length, trees: trees.length, officeY }; },
      renderNow() { if (routeMeshes[st.route]) { dot.position.copy(routeMeshes[st.route].curve.getPointAt(0.55)); dot.visible = true; } render(); },
      dispose() {
        if (st.raf) cancelAnimationFrame(st.raf);
        canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp);
        canvas.removeEventListener('wheel', onWheel); canvas.removeEventListener('contextmenu', onCtx);
        if (ro) ro.disconnect();
        scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; ms.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); });
        renderer.dispose();
      },
    };
  }
