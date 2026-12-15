/**
 * Underlord's Sanctum - Interactive 3D Regional World Map
 * Floating biome islands with procedurally "rendered" high-res textures (noise, lava cracks,
 * moss, crystal facets, frost), bridges connecting neighbours, keeper towers, route lines.
 * API: WorldMap3D.open(containerEl, {getSelf,getPeers,onSelect}), .refresh(), .selectKeeper(id), .close()
 */
const WorldMap3D = (function () {
    'use strict';
    const TILE = 4.2, GAP = 1.0, PITCH = TILE + GAP, H = 0.9;
    let PR, COLS, ROWS;
    let renderer, scene, camera, controls, raycaster, inited = false, running = false, raf = 0;
    let container = null, opts = null, clock;
    const tiles = [], pickTargets = [], marchers = [], lavaMats = [], flags = [], pulses = [];
    let markerGroup, routeGroup, selRing = null, hover = null, selected = null, focus = null, entries = [];
    const texCache = {}, geo = {};

    const THEMES = {
        'Volcanic Basalt': { side: 0x2a1a18, rough: 0.85, accent: 0xff6a1f },
        'Mossy Cavern': { side: 0x2c3a26, rough: 0.95, accent: 0x4ade80 },
        'Crystal Wastes': { side: 0x23305a, rough: 0.55, accent: 0x38bdf8 },
        'Frost Peaks': { side: 0x7f93ab, rough: 0.7, accent: 0xbfe6ff }
    };

    // ---------- noise ----------
    function hash(x, y, s) {
        let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177)) | 0;
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        h ^= h >>> 16;
        return (h >>> 0) / 4294967295;
    }
    function vnoise(x, y, s) {
        const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
        const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
        const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
        return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }
    function fbm(x, y, s, o = 5) {
        let a = 0.5, f = 1, t = 0;
        for (let i = 0; i < o; i++) { t += a * vnoise(x * f, y * f, s + i * 17); f *= 2; a *= 0.5; }
        return t;
    }
    function cell(x, y, s) {
        const xi = Math.floor(x), yi = Math.floor(y);
        let d1 = 9, d2 = 9, id = 0;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
            const cx = xi + i, cy = yi + j;
            const px = cx + hash(cx, cy, s), py = cy + hash(cx, cy, s + 99);
            const d = Math.hypot(x - px, y - py);
            if (d < d1) { d2 = d1; d1 = d; id = hash(cx, cy, s + 7); } else if (d < d2) d2 = d;
        }
        return { d1, d2, id };
    }
    const mix = (a, b, t) => a + (b - a) * t;
    const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

    // ---------- biome pixel shaders ----------
    const PIX = {
        'Volcanic Basalt'(u, v, px, py) {
            const n = fbm(u * 4, v * 4, 1), r = Math.abs(fbm(u * 6 + 5, v * 6, 2) - 0.5) * 2;
            const crack = Math.max(0, 1 - r / 0.07), heat = crack * crack;
            const b = 18 + n * 44 + hash(px, py, 3) * 9;
            return [b * 1.1 + heat * 237, b * 0.9 + heat * 105, b * 0.85 + heat * 12, n * 0.7 - crack * 0.6];
        },
        'Mossy Cavern'(u, v, px, py) {
            const n = fbm(u * 5, v * 5, 4), m = smooth(0.45, 0.62, fbm(u * 9 + 3, v * 9, 5));
            const st = 0.6 + n * 0.6, spk = hash(px, py, 8) > 0.985 ? 70 : 0;
            return [mix(70 * st, 40 + 50 * n, m) + spk, mix(74 * st, 90 + 85 * n, m) + spk, mix(66 * st, 40 + 20 * n, m) + spk * 0.5, n * 0.6 + m * 0.4];
        },
        'Crystal Wastes'(u, v) {
            const c = cell(u * 7, v * 7, 6), edge = 1 - Math.min(1, (c.d2 - c.d1) / 0.09);
            return [30 + 60 * c.id + edge * 110, 50 + 90 * c.id + edge * 190, 120 + 110 * c.id + edge * 135, c.id * 0.5 + (1 - edge) * 0.4];
        },
        'Frost Peaks'(u, v, px, py) {
            const n = fbm(u * 4, v * 4, 8), r = Math.abs(fbm(u * 7 + 9, v * 7, 9) - 0.5) * 2;
            const crack = Math.max(0, 1 - r / 0.05), sp = hash(px, py, 5) > 0.994 ? 55 : 0;
            return [mix(200 + 40 * n, 90, crack) + sp, mix(215 + 30 * n, 170, crack) + sp, mix(235 + 20 * n, 230, crack) + sp, n - crack * 0.4];
        }
    };
    function getTextures(biome) {
        if (texCache[biome]) return texCache[biome];
        const S = 512, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
        const cm = mk(), cb = mk(), xm = cm.getContext('2d'), xb = cb.getContext('2d');
        const im = xm.createImageData(S, S), ib = xb.createImageData(S, S), fn = PIX[biome];
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
            const [r, g, b, h] = fn(x / S, y / S, x, y);
            const i = (y * S + x) * 4;
            im.data[i] = Math.max(0, Math.min(255, r)); im.data[i + 1] = Math.max(0, Math.min(255, g));
            im.data[i + 2] = Math.max(0, Math.min(255, b)); im.data[i + 3] = 255;
            const hv = Math.max(0, Math.min(255, h * 255));
            ib.data[i] = ib.data[i + 1] = ib.data[i + 2] = hv; ib.data[i + 3] = 255;
        }
        xm.putImageData(im, 0, 0); xb.putImageData(ib, 0, 0);
        const map = new THREE.CanvasTexture(cm), bump = new THREE.CanvasTexture(cb);
        map.encoding = THREE.sRGBEncoding;
        map.anisotropy = renderer.capabilities.getMaxAnisotropy();
        return (texCache[biome] = { map, bump });
    }
    function plankTexture() {
        const c = document.createElement('canvas'); c.width = 128; c.height = 64;
        const x = c.getContext('2d'); x.fillStyle = '#5b3a1e'; x.fillRect(0, 0, 128, 64);
        for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#6b4524' : '#4d3018'; x.fillRect(i * 16, 0, 15, 64); x.fillStyle = '#2b1a0c'; x.fillRect(i * 16 + 15, 0, 1, 64); }
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
    }

    // ---------- helpers ----------
    const tilePos = (c, r) => ({ x: (c - (COLS - 1) / 2) * PITCH, z: (r - (ROWS - 1) / 2) * PITCH });
    const tileAt = (c, r) => tiles[r * COLS + c];
    const topPoint = (c, r, up = 0.5) => { const t = tileAt(c, r), p = tilePos(c, r); return new THREE.Vector3(p.x, t.y + up, p.z); };
    const std = (color, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, flatShading: true, roughness: 0.8 }, extra || {}));

    function label(lines, color) {
        const c = document.createElement('canvas'); c.width = 512; c.height = 160;
        const x = c.getContext('2d');
        x.fillStyle = 'rgba(10,8,14,0.78)'; x.strokeStyle = color; x.lineWidth = 5;
        x.beginPath(); x.roundRect ? x.roundRect(6, 6, 500, 148, 22) : x.rect(6, 6, 500, 148); x.fill(); x.stroke();
        x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = 'bold 50px Cinzel, Georgia, serif';
        x.fillText(lines[0].slice(0, 18), 256, 70);
        x.fillStyle = color; x.font = '600 34px Inter, sans-serif'; x.fillText(lines[1] || '', 256, 120);
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
        s.scale.set(3.4, 1.06, 1); s.renderOrder = 10; return s;
    }

    // ---------- scene build ----------
    function init() {
        PR = ProgressionRegistry; COLS = PR.WORLD.cols; ROWS = PR.WORLD.rows;
        clock = new THREE.Clock();
        renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
        scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2(0x0b0814, 0.014);
        camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
        camera.position.set(0, 20, 21);
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true; controls.dampingFactor = 0.07;
        controls.maxPolarAngle = 1.3; controls.minDistance = 7; controls.maxDistance = 50;
        raycaster = new THREE.Raycaster();

        // sky dome + stars
        const sc = document.createElement('canvas'); sc.width = 4; sc.height = 256;
        const sx = sc.getContext('2d'), grd = sx.createLinearGradient(0, 0, 0, 256);
        grd.addColorStop(0, '#05030a'); grd.addColorStop(0.55, '#1a1030'); grd.addColorStop(1, '#3a1f2e');
        sx.fillStyle = grd; sx.fillRect(0, 0, 4, 256);
        const st = new THREE.CanvasTexture(sc); st.encoding = THREE.sRGBEncoding;
        scene.add(new THREE.Mesh(new THREE.SphereGeometry(200, 24, 16), new THREE.MeshBasicMaterial({ map: st, side: THREE.BackSide, fog: false })));
        const sp = [], rr = mulberry(7);
        for (let i = 0; i < 500; i++) { const a = rr() * 6.283, b = rr() * 1.4 - 0.1, R = 180; sp.push(Math.cos(a) * Math.cos(b) * R, Math.sin(b) * R + 20, Math.sin(a) * Math.cos(b) * R); }
        const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
        scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false, fog: false })));

        scene.add(new THREE.HemisphereLight(0x9a8cff, 0x2a1a14, 0.75));
        const sun = new THREE.DirectionalLight(0xffe2bd, 1.15);
        sun.position.set(14, 26, 12); sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 18, bottom: -18, near: 1, far: 80 });
        sun.shadow.bias = -0.0004; scene.add(sun);
        const fill = new THREE.PointLight(0xff7a3d, 0.6, 40); fill.position.set(-12, 6, -8); scene.add(fill);

        // tiles
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) tiles.push(buildTile(c, r));
        buildBridges();
        markerGroup = new THREE.Group(); routeGroup = new THREE.Group(); scene.add(markerGroup, routeGroup);

        selRing = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(TILE + 0.12, H + 0.12, TILE + 0.12)),
            new THREE.LineBasicMaterial({ color: 0xfbbf24 }));
        selRing.visible = false; scene.add(selRing);

        const dom = renderer.domElement; let down = null;
        dom.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
        dom.addEventListener('pointerup', (e) => {
            if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) click(e);
            down = null;
        });
        dom.addEventListener('pointermove', onHover);
        window.addEventListener('resize', resize);
        inited = true;
    }

    function geom(key, make) { return geo[key] || (geo[key] = make()); }

    function buildTile(c, r) {
        const biome = PR.biomeAt(c, r), th = THEMES[biome], rnd = mulberry(c * 31 + r * 17 + 1);
        const tx = getTextures(biome), p = tilePos(c, r);
        const g = new THREE.Group(); const dy = rnd() * 0.3; g.position.set(p.x, dy, p.z);
        const top = new THREE.MeshStandardMaterial({
            map: tx.map, bumpMap: tx.bump, bumpScale: 2.4, roughness: th.rough, metalness: 0.05,
            color: new THREE.Color(1, 1, 1).offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.1)
        });
        const side = std(th.side, { roughness: 0.95 });
        const box = new THREE.Mesh(new THREE.BoxGeometry(TILE, H, TILE), [side, side, top, side, side, side]);
        box.position.y = -H / 2; box.castShadow = box.receiveShadow = true;
        box.userData.tile = { c, r };
        const cone = new THREE.Mesh(new THREE.ConeGeometry(TILE * 0.72, 2.4, 4), side);
        cone.rotation.set(Math.PI, Math.PI / 4, 0); cone.position.y = -H - 1.2; cone.castShadow = true;
        g.add(box, cone); pickTargets.push(box);
        decorate(g, biome, rnd);
        scene.add(g);
        return { c, r, biome, group: g, top, y: dy, box };
    }

    function decorate(g, biome, rnd) {
        const n = 6 + Math.floor(rnd() * 4);
        for (let i = 0; i < n; i++) {
            const a = rnd() * 6.283, rad = 1.05 + rnd() * 0.85;
            const x = Math.max(-1.8, Math.min(1.8, Math.cos(a) * rad)), z = Math.max(-1.8, Math.min(1.8, Math.sin(a) * rad));
            const o = new THREE.Group(); o.position.set(x, 0, z);
            if (biome === 'Volcanic Basalt') {
                const h = 0.6 + rnd() * 0.9, m = new THREE.Mesh(new THREE.ConeGeometry(0.25 + rnd() * 0.25, h, 5), std(0x1d1514));
                m.position.y = h / 2; o.add(m);
                if (rnd() < 0.5) {
                    const lm = geom('lava', () => { const mt = new THREE.MeshBasicMaterial({ color: 0xff6a1f }); lavaMats.push(mt); return mt; });
                    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.3 + rnd() * 0.3, 14), lm);
                    pool.rotation.x = -Math.PI / 2; pool.position.set(0.5, 0.03, 0.2); o.add(pool);
                }
            } else if (biome === 'Mossy Cavern') {
                if (rnd() < 0.65) {
                    const s = 0.7 + rnd() * 0.6;
                    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.55, 6), std(0x5b3a1e)); tr.position.y = 0.27;
                    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 7), std(0x2f6b34)); c1.position.y = 0.95;
                    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.7, 7), std(0x3f8a3f)); c2.position.y = 1.4;
                    o.add(tr, c1, c2); o.scale.setScalar(s);
                } else {
                    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.25, 6), std(0xe5e7eb)); st.position.y = 0.12;
                    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 6, 0, 6.283, 0, 1.57), std(0x2dd4bf, { emissive: 0x0f766e, emissiveIntensity: 0.8 }));
                    cap.position.y = 0.25; o.add(st, cap);
                }
            } else if (biome === 'Crystal Wastes') {
                const col = [0x38bdf8, 0xa78bfa, 0x22d3ee][Math.floor(rnd() * 3)];
                const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 + rnd() * 0.2, 0), std(col, { emissive: col, emissiveIntensity: 0.55, roughness: 0.25 }));
                const h = 2 + rnd() * 2.2; m.scale.y = h; m.position.y = 0.28 * h * 0.6; m.rotation.y = rnd() * 3; o.add(m);
            } else {
                if (rnd() < 0.5) {
                    const m = new THREE.Mesh(new THREE.ConeGeometry(0.2 + rnd() * 0.15, 1 + rnd() * 1.1, 5), std(0xcfe8ff, { emissive: 0x1e3a5f, emissiveIntensity: 0.25, roughness: 0.3 }));
                    m.position.y = 0.5; o.add(m);
                } else if (rnd() < 0.6) {
                    for (let k = 0; k < 3; k++) {
                        const c = new THREE.Mesh(new THREE.ConeGeometry(0.46 - k * 0.1, 0.7, 7), std(k === 2 ? 0xf8fbff : 0x9bb9c9)); c.position.y = 0.55 + k * 0.45; o.add(c);
                    }
                } else {
                    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25 + rnd() * 0.2, 0), std(0xdbeafe)); b.position.y = 0.2; o.add(b);
                }
            }
            o.rotation.y = rnd() * 6; o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
            g.add(o);
        }
    }

    function buildBridges() {
        const wood = new THREE.MeshStandardMaterial({ map: plankTexture(), roughness: 0.9 });
        const rail = std(0x3a2412), torch = new THREE.MeshBasicMaterial({ color: 0xffa31a });
        const mk = (a, b, vertical) => {
            const pa = tilePos(a.c, a.r), pb = tilePos(b.c, b.r), len = GAP + 0.35;
            const g = new THREE.Group();
            g.position.set((pa.x + pb.x) / 2, (tileAt(a.c, a.r).y + tileAt(b.c, b.r).y) / 2 - 0.06, (pa.z + pb.z) / 2);
            if (vertical) g.rotation.y = Math.PI / 2;
            const deck = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 1.0), wood); deck.castShadow = deck.receiveShadow = true;
            g.add(deck);
            for (const s of [-1, 1]) {
                const rl = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.06), rail); rl.position.set(0, 0.32, s * 0.5); g.add(rl);
                for (const e of [-1, 1]) {
                    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.08), rail); post.position.set(e * len / 2.2, 0.18, s * 0.5);
                    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), torch); fl.position.set(e * len / 2.2, 0.42, s * 0.5);
                    g.add(post, fl);
                }
            }
            scene.add(g);
        };
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
            if (c < COLS - 1) mk({ c, r }, { c: c + 1, r }, false);
            if (r < ROWS - 1) mk({ c, r }, { c, r: r + 1 }, true);
        }
    }

    // ---------- markers ----------
    function tower(color, roof, scale) {
        const g = new THREE.Group();
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.74, 0.5, 10), std(0x57534e));
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 1.3, 10), std(color));
        const top = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.9, 10), std(roof, { emissive: roof, emissiveIntensity: 0.25 }));
        base.position.y = 0.25; shaft.position.y = 1.15; top.position.y = 2.25;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 5), std(0xd6d3d1)); pole.position.y = 3.1;
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.32), new THREE.MeshBasicMaterial({ color: roof, side: THREE.DoubleSide }));
        flag.position.set(0.3, 3.35, 0); flags.push(flag);
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.12, 32), new THREE.MeshBasicMaterial({ color: roof, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; pulses.push(ring);
        [base, shaft, top].forEach((m) => { m.castShadow = true; });
        g.add(base, shaft, top, pole, flag, ring); g.scale.setScalar(scale);
        return { g, hit: [base, shaft, top] };
    }

    function buildMarkers() {
        while (markerGroup.children.length) markerGroup.remove(markerGroup.children[0]);
        for (const m of pickTargets.filter((m) => m.userData.keeperId)) pickTargets.splice(pickTargets.indexOf(m), 1);
        flags.length = 0; pulses.length = 0; entries = [];
        const me = opts.getSelf(), peers = opts.getPeers().filter((p) => p.keeperId !== me.keeperId);
        const all = [{ self: true, keeperId: me.keeperId, name: me.name || 'You', wx: me.wx, wz: me.wz, online: true, biome: me.biome }].concat(peers);
        const byTile = {};
        all.forEach((e) => {
            e.c = Math.max(0, Math.min(COLS - 1, e.wx | 0)); e.r = Math.max(0, Math.min(ROWS - 1, e.wz | 0));
            (byTile[e.c + ',' + e.r] = byTile[e.c + ',' + e.r] || []).push(e);
        });
        Object.values(byTile).forEach((list) => list.forEach((e, i) => {
            const t = tileAt(e.c, e.r), p = tilePos(e.c, e.r);
            const color = e.self ? 0xf5c542 : e.online ? 0x34d399 : 0x94a3b8, roof = e.self ? 0xfbbf24 : e.online ? 0x10b981 : 0x64748b;
            const tw = tower(color, roof, e.self ? 1.15 : 0.95);
            let ox = 0, oz = 0;
            if (list.length > 1) { const a = i / list.length * 6.283; ox = Math.cos(a) * 0.95; oz = Math.sin(a) * 0.95; }
            tw.g.position.set(p.x + ox, t.y, p.z + oz);
            tw.hit.forEach((m) => { m.userData.keeperId = e.keeperId; pickTargets.push(m); });
            const lb = label([e.self ? 'YOU: ' + (e.name || '') : e.name || 'Keeper', e.self ? 'Your Sanctum' : (e.online ? 'ONLINE' : 'OFFLINE') + ' · ⚔' + (e.defenders ?? '?')], e.self ? '#fbbf24' : e.online ? '#34d399' : '#94a3b8');
            lb.position.set(p.x + ox, t.y + 4.4 * (e.self ? 1.1 : 0.95), p.z + oz);
            markerGroup.add(tw.g, lb); e.tower = tw.g; entries.push(e);
        }));
        // empty tiles get ancient rune circles
        tiles.forEach((t) => {
            if (entries.some((e) => e.c === t.c && e.r === t.r)) return;
            const p = tilePos(t.c, t.r);
            const rg = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.85, 6), new THREE.MeshBasicMaterial({ color: THEMES[t.biome].accent, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
            rg.rotation.x = -Math.PI / 2; rg.position.set(p.x, t.y + 0.04, p.z); pulses.push(rg); markerGroup.add(rg);
            for (let k = 0; k < 3; k++) {
                const h = 0.5 + ((t.c * 7 + t.r * 3 + k) % 5) * 0.2, a = k * 2.1 + t.c;
                const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, h, 6), std(0x78716c));
                pl.position.set(p.x + Math.cos(a) * 0.6, t.y + h / 2, p.z + Math.sin(a) * 0.6); pl.castShadow = true; markerGroup.add(pl);
            }
        });
    }

    function drawRoute(a, b) {
        while (routeGroup.children.length) routeGroup.remove(routeGroup.children[0]);
        marchers.length = 0;
        if (!a || !b || (a.c === b.c && a.r === b.r)) return;
        const pts = [topPoint(a.c, a.r, 0.7)]; let c = a.c, r = a.r;
        while (c !== b.c) { c += Math.sign(b.c - c); pts.push(topPoint(c, r, 0.7)); }
        while (r !== b.r) { r += Math.sign(b.r - r); pts.push(topPoint(c, r, 0.7)); }
        const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
        routeGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.05, 6, false), new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.55 })));
        for (let i = 0; i < 6; i++) {
            const m = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff1b8 }));
            routeGroup.add(m); marchers.push({ m, curve, t: i / 6 });
        }
    }

    // ---------- interaction ----------
    function ndc(e) {
        const r = renderer.domElement.getBoundingClientRect();
        return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    }
    function pick(e) {
        raycaster.setFromCamera(ndc(e), camera);
        const h = raycaster.intersectObjects(pickTargets, false)[0];
        return h ? h.object.userData : null;
    }
    function onHover(e) {
        const u = pick(e);
        const t = u && (u.tile ? tileAt(u.tile.c, u.tile.r) : (entries.find((x) => x.keeperId === u.keeperId) && tileAt(entries.find((x) => x.keeperId === u.keeperId).c, entries.find((x) => x.keeperId === u.keeperId).r)));
        if (hover && hover !== t) hover.top.emissive.setHex(0x000000);
        if (t && t !== hover) t.top.emissive.setHex(0x2a2418);
        hover = t || null;
        renderer.domElement.style.cursor = u ? 'pointer' : 'grab';
    }
    function click(e) {
        const u = pick(e);
        if (!u) return;
        if (u.keeperId) selectKeeper(u.keeperId);
        else if (u.tile) selectTile(u.tile.c, u.tile.r);
    }
    function setSel(c, r) {
        const t = tileAt(c, r); selected = t;
        selRing.visible = true; selRing.position.set(t.group.position.x, t.y - H / 2, t.group.position.z);
        const p = tilePos(c, r); focus = new THREE.Vector3(p.x, t.y, p.z);
    }
    function selectKeeper(id) {
        const e = entries.find((x) => x.keeperId === id); if (!e) return;
        setSel(e.c, e.r);
        const me = entries.find((x) => x.self);
        drawRoute(me, e);
        opts.onSelect && opts.onSelect({ peer: e.self ? null : e, self: !!e.self, col: e.c, row: e.r, biome: PR.biomeAt(e.c, e.r) });
    }
    function selectTile(c, r) {
        setSel(c, r);
        const inhabitants = entries.filter((e) => e.c === c && e.r === r);
        if (inhabitants.length) { selectKeeper(inhabitants[0].keeperId); return; }
        drawRoute(entries.find((x) => x.self), { c, r });
        opts.onSelect && opts.onSelect({ peer: null, self: false, empty: true, col: c, row: r, biome: PR.biomeAt(c, r) });
    }

    // ---------- loop ----------
    function resize() {
        if (!container || !renderer) return;
        const w = container.clientWidth || 600, h = container.clientHeight || 400;
        renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    function tick() {
        if (!running) return;
        raf = requestAnimationFrame(tick);
        const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
        if (focus) {
            const d = focus.clone().sub(controls.target);
            if (d.length() < 0.05) focus = null;
            else { const s = d.multiplyScalar(Math.min(1, dt * 4)); controls.target.add(s); camera.position.add(s); }
        }
        controls.update();
        lavaMats.forEach((m) => m.color.setHSL(0.05 + Math.sin(t * 2) * 0.01, 1, 0.5 + Math.sin(t * 3) * 0.08));
        flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 3 + i) * 0.5; });
        pulses.forEach((p, i) => { p.material.opacity = 0.35 + Math.abs(Math.sin(t * 1.6 + i)) * 0.45; });
        marchers.forEach((m) => { m.t = (m.t + dt * 0.14) % 1; m.m.position.copy(m.curve.getPointAt(m.t)); m.m.position.y += Math.sin(t * 6 + m.t * 9) * 0.05; });
        if (selRing.visible) selRing.material.color.setHSL(0.12, 1, 0.5 + Math.sin(t * 4) * 0.15);
        renderer.render(scene, camera);
    }

    // ---------- public ----------
    function open(el, o) {
        opts = o; container = el;
        container.innerHTML = '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fbbf24;font-family:Cinzel,serif">Forging the realm…</div>';
        setTimeout(() => {
            if (!inited) init();
            container.innerHTML = ''; container.appendChild(renderer.domElement);
            resize(); buildMarkers();
            const me = entries.find((x) => x.self);
            if (me) { const p = tilePos(me.c, me.r); controls.target.set(0, 0, 0); camera.position.set(0, 20, 21); focus = new THREE.Vector3(p.x * 0.6, 0, p.z * 0.6); }
            if (!running) { running = true; clock.start(); tick(); }
            opts.onSelect && me && opts.onSelect({ peer: null, self: true, col: me.c, row: me.r, biome: PR.biomeAt(me.c, me.r) });
        }, 40);
    }
    function refresh() {
        if (!inited || !running) return;
        const selId = selected && entries.find((e) => e.c === selected.c && e.r === selected.r);
        buildMarkers();
        if (selId) drawRoute(entries.find((x) => x.self), selected);
    }
    function close() { running = false; cancelAnimationFrame(raf); }
    return { open, close, refresh, selectKeeper, resize };
})();
window.WorldMap3D = WorldMap3D;
