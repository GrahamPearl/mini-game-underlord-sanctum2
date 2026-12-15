/**
 * Underlord's Sanctum - Offline Fallback & Local Snapshot Engine
 * Designed for ./public/js/offlineFallback.js
 *
 * Allows the game to run offline when:
 * 1. No LAN server.js is running (or socket.io is disconnected)
 * 2. External CDN scripts (Tailwind, Three.js, OrbitControls, Google Fonts) are unreachable
 * 3. Players want pre-seeded neighboring dungeon snapshots stored in localStorage
 */

(function (global) {
    'use strict';

    const STORAGE_KEY = 'underlords_offline_snapshots_v1';

    // Fallback 2D canvas renderer if WebGL / Three.js fails to load offline
    function mountCanvasFallbackIfNeeded(state) {
        if (typeof THREE !== 'undefined') return false;

        const container = document.getElementById('canvas-container');
        if (!container) return false;

        container.innerHTML = '';
        const canvas = document.createElement('canvas');
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        container.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        const draw2D = () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            ctx.fillStyle = '#09070d';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            const gridN = (state && state.grid && state.grid.length) || 20;
            const size = Math.min(canvas.width, canvas.height) * 0.72 / gridN;
            const ox = (canvas.width - size * gridN) / 2;
            const oy = (canvas.height - size * gridN) / 2;

            const colors = {
                0: '#18181b', 1: '#4a3525', 2: '#26222c', 3: '#854d0e',
                4: '#7f1d1d', 5: '#7e22ce', 6: '#0284c7', 7: '#0e7490', 8: '#581c87'
            };

            if (state && Array.isArray(state.grid)) {
                for (let z = 0; z < gridN; z++) {
                    for (let x = 0; x < gridN; x++) {
                        ctx.fillStyle = colors[state.grid[z][x]] || '#26222c';
                        ctx.fillRect(ox + x * size, oy + z * size, size - 1, size - 1);
                    }
                }
            }

            if (state && Array.isArray(state.entities)) {
                state.entities.forEach((ent) => {
                    ctx.fillStyle = ent.category === 'creatures' ? '#f87171' : '#fbbf24';
                    ctx.beginPath();
                    ctx.arc(ox + (ent.x + 0.5) * size, oy + (ent.z + 0.5) * size, size * 0.28, 0, Math.PI * 2);
                    ctx.fill();
                });
            }

            requestAnimationFrame(draw2D);
        };

        draw2D();
        return true;
    }

    function createDefaultOfflineSnapshots() {
        const makeGrid = (portal, heart, corridors, rooms) => {
            const g = Array.from({ length: 20 }, (_, z) => Array.from({ length: 20 }, (_, x) =>
                (x === 0 || x === 19 || z === 0 || z === 19) ? 0 : 1));
            const carve = ([x1, z1, x2, z2, type = 2]) => {
                for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) g[z][x] = type;
            };
            corridors.forEach((c) => carve(c)); rooms.forEach((r) => carve(r));
            g[portal.z][portal.x] = 6; g[heart.z][heart.x] = 5; return g;
        };
        const door = (id, x, z, locked = true) => ({ id, category: 'terrain', type: 'door', x, z, locked, hp: 180, maxHp: 180 });
        const trap = (id, type, x, z, damage, cooldown) => ({ id, category: 'loot_traps', type, x, z, damage, cooldown, armTimer: 0, cdTimer: 0 });
        const creature = (id, type, x, z, equipment = {}, raidsSurvived = 0) => ({ id, category: 'creatures', type, x, z,
            level: 1, aiLevel: 0, raidsSurvived, equipment: { weapon: null, relic: null, relic2: null, ...equipment } });
        const defaults = {
            npc_basalt_keep: {
                keeperId: 'npc_basalt_keep', name: 'Ashfang Bastion', biome: 'Volcanic Basalt', wx: 0, wz: 0, online: false,
                warband: ['paladin', 'wizard', 'dwarf_sapper'], globalUpgrades: { hardened_hide: 1, honed_weapons: 1 },
                grid: makeGrid({ x: 9, z: 2 }, { x: 9, z: 16 }, [[8, 2, 11, 17], [4, 8, 15, 10], [6, 12, 13, 15]], [[4, 7, 7, 10, 3], [12, 7, 15, 10, 7], [5, 12, 8, 15, 4], [11, 12, 15, 15, 9]]),
                entities: [door('ash_door', 9, 6), trap('ash_spike', 'spike_trap', 9, 7, 65, 5), trap('ash_blast', 'blast_trap', 10, 12, 110, 9),
                    { id: 'ash_gold', category: 'loot_traps', type: 'gold_chest', x: 5, z: 8, goldVal: 500 },
                    creature('ash_demon', 'bile_demon', 9, 13, { weapon: 'serrated_hellblade', relic: 'runed_iron_plate' }, 2),
                    creature('ash_warlock', 'warlock', 12, 13, { weapon: 'void_staff' }), creature('ash_sapper', 'goblin_sapper', 8, 14)]
            },
            npc_frost_crypt: {
                keeperId: 'npc_frost_crypt', name: 'Frostveil Crypt', biome: 'Frost Peaks', wx: 5, wz: 2, online: false,
                warband: ['paladin', 'priestess', 'rogue'], globalUpgrades: { hardened_hide: 2, warding_runes: 1 },
                grid: makeGrid({ x: 10, z: 2 }, { x: 10, z: 16 }, [[9, 2, 11, 17], [5, 7, 14, 9], [7, 12, 15, 14]], [[3, 7, 6, 12, 8], [13, 7, 16, 10, 3], [6, 13, 9, 16, 4]]),
                entities: [door('frost_door', 10, 6), trap('frost_nova', 'frost_trap', 10, 7, 42, 6), trap('frost_blast', 'blast_trap', 10, 13, 100, 9),
                    { id: 'frost_tome', category: 'loot_traps', type: 'knowledge_tome', x: 4, z: 10, expVal: 120 },
                    creature('frost_bone', 'bone_sentinel', 9, 12, { relic: 'runed_iron_plate' }, 1),
                    creature('frost_lich', 'crystal_lich', 12, 13, { weapon: 'void_staff' }, 2),
                    creature('frost_acolyte', 'blood_acolyte', 8, 14, { weapon: 'chalice_dark_grace' })]
            },
            npc_moss_maze: {
                keeperId: 'npc_moss_maze', name: 'Thornroot Warren', biome: 'Mossy Cavern', wx: 0, wz: 1, online: false,
                warband: ['paladin', 'rogue', 'dwarf_sapper', 'priestess'], globalUpgrades: { fleetfoot_training: 2, honed_weapons: 1 },
                grid: makeGrid({ x: 2, z: 10 }, { x: 17, z: 10 }, [[2, 8, 17, 11], [4, 4, 6, 15], [13, 3, 15, 16]], [[4, 3, 8, 6, 3], [11, 3, 15, 6, 7], [4, 13, 8, 16, 8], [12, 13, 16, 16, 4]]),
                entities: [door('moss_door', 7, 10), door('moss_inner_door', 12, 10, false), trap('moss_spike', 'spike_trap', 9, 10, 55, 5), trap('moss_frost', 'frost_trap', 14, 10, 34, 6),
                    { id: 'moss_diamond', category: 'loot_traps', type: 'diamond_node', x: 13, z: 4, diamondVal: 150 },
                    creature('moss_imp', 'shadow_thief', 6, 5, { relic: 'wardens_keyring' }, 3), creature('moss_gargoyle', 'gargoyle_stalker', 14, 5, { relic: 'avarice_lantern' }, 2),
                    creature('moss_alchemist', 'brimstone_alchemist', 7, 14, { weapon: 'demolition_satchel' }), creature('moss_demon', 'bile_demon', 15, 14, { relic: 'soul_anchor_amulet' }, 1)]
            },
            npc_crystal_observatory: {
                keeperId: 'npc_crystal_observatory', name: 'Prismfall Observatory', biome: 'Crystal Wastes', wx: 5, wz: 1, online: false,
                warband: ['wizard', 'priestess', 'rogue', 'dwarf_sapper'], globalUpgrades: { honed_weapons: 2, warding_runes: 2, fleetfoot_training: 1 },
                grid: makeGrid({ x: 10, z: 2 }, { x: 10, z: 16 }, [[8, 2, 12, 17], [4, 6, 15, 8], [5, 12, 16, 15]], [[3, 5, 6, 8, 7], [13, 5, 16, 8, 8], [3, 12, 7, 15, 9], [13, 12, 17, 15, 3]]),
                entities: [door('prism_door', 10, 6), trap('prism_blast', 'blast_trap', 10, 8, 125, 9), trap('prism_spike', 'spike_trap', 9, 12, 65, 5),
                    { id: 'prism_gold', category: 'loot_traps', type: 'gold_chest', x: 4, z: 6, goldVal: 500 },
                    creature('prism_golem', 'obsidian_golem', 9, 13, { relic: 'runed_iron_plate' }, 3),
                    creature('prism_lich', 'crystal_lich', 12, 13, { weapon: 'void_staff', relic: 'avarice_lantern' }, 2),
                    creature('prism_vampire', 'vampire_matriarch', 10, 11, { weapon: 'chalice_dark_grace' }, 4)]
            }
        };
        Object.values(defaults).forEach((d) => { d.version = 3; });
        return defaults;
    }

    const OfflineEngine = {
        loadSnapshots() {
            try {
                const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
                if (saved && typeof saved === 'object') {
                    const defaults = createDefaultOfflineSnapshots(), merged = { ...saved };
                    for (const [id, snapshot] of Object.entries(defaults)) if (!merged[id] || (merged[id].version || 0) < 3) merged[id] = snapshot;
                    if (Object.keys(merged).length !== Object.keys(saved).length || Object.values(defaults).some((d) => !saved[d.keeperId] || (saved[d.keeperId].version || 0) < 3)) this.saveSnapshots(merged);
                    return merged;
                }
            } catch (_) {}
            const seeded = createDefaultOfflineSnapshots();
            this.saveSnapshots(seeded);
            return seeded;
        },

        saveSnapshots(mapObj) {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(mapObj));
            } catch (_) {}
        },

        publishLocalSnapshot(state) {
            const all = this.loadSnapshots();
            all[state.keeperId] = {
                keeperId: state.keeperId,
                name: state.keeperName + ' (Local Save)',
                biome: state.biome,
                wx: state.wx,
                wz: state.wz,
                online: false,
                grid: state.grid,
                entities: state.entities,
                globalUpgrades: state.globalUpgrades || {}, warband: state.hiredWarband || [],
                updatedAt: Date.now()
            };
            this.saveSnapshots(all);
            return this.getLobbySummaries(state.keeperId);
        },

        getLobbySummaries(selfId) {
            const all = this.loadSnapshots();
            return Object.values(all)
                .filter((d) => d.keeperId !== selfId)
                .map((d) => ({
                    keeperId: d.keeperId,
                    name: d.name,
                    biome: d.biome,
                    wx: d.wx,
                    wz: d.wz,
                    online: false,
                    isDefault: d.keeperId.startsWith('npc_'),
                    defenders: (d.entities || []).filter((e) => e.category === 'creatures').length,
                    warband: d.warband || [],
                    treasure: (d.entities || []).reduce(
                        (s, e) => s + (e.goldVal || 0) + (e.diamondVal || 0) * 2 + (e.expVal || 0),
                        0
                    )
                }));
        },

        getSnapshot(targetKeeperId) {
            const all = this.loadSnapshots();
            return all[targetKeeperId] || null;
        },

        moveSnapshot(keeperId, wx, wz, biome) {
            const all = this.loadSnapshots(), snapshot = all[keeperId];
            if (!snapshot) return;
            snapshot.wx = wx; snapshot.wz = wz; if (biome) snapshot.biome = biome;
            this.saveSnapshots(all);
        },

        mountCanvasFallbackIfNeeded
    };

    global.OfflineEngine = OfflineEngine;
}(typeof window !== 'undefined' ? window : this));
