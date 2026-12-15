/**
 * Underlord's Sanctum - 3D Dungeon Builder & Raycast Grid Editor
 * Designed for ./public/js/dungeonBuilder.js
 *
 * Handles:
 * - Procedural canvas textures (Stone, Dirt, Rock, Treasury, Mana Vault, Library, Lair)
 * - 20x20 3D tile mesh construction & updates (including Dungeon Heart & Hero Portal)
 * - 3D entity mesh builders (Lockable Doors, Floor Traps, Loot Nodes, Defenders)
 * - Raycast tile cursor & map editing rules
 */

const DungeonBuilder = {
    textures: {},

    /**
     * Generate procedural tile textures on offscreen HTML5 canvases
     */
    initTextures() {
        const makeTex = (drawFn, size = 128) => {
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            drawFn(ctx, size);
            const tex = new THREE.CanvasTexture(canvas);
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            return tex;
        };

        this.textures.floor = makeTex((ctx, s) => {
            ctx.fillStyle = '#24202a';
            ctx.fillRect(0, 0, s, s);
            ctx.strokeStyle = '#141118';
            ctx.lineWidth = 4;
            ctx.strokeRect(2, 2, s - 4, s - 4);
        });

        this.textures.dirt = makeTex((ctx, s) => {
            ctx.fillStyle = '#4a3525';
            ctx.fillRect(0, 0, s, s);
            for (let i = 0; i < 90; i++) {
                ctx.fillStyle = i % 2 === 0 ? '#382619' : '#5c4330';
                ctx.fillRect(Math.random() * s, Math.random() * s, 8, 8);
            }
        });

        this.textures.rock = makeTex((ctx, s) => {
            ctx.fillStyle = '#18181b';
            ctx.fillRect(0, 0, s, s);
            ctx.strokeStyle = '#09090b';
            ctx.lineWidth = 5;
            ctx.strokeRect(0, 0, s, s);
        });

        this.textures.treasury = makeTex((ctx, s) => {
            ctx.fillStyle = '#2e2412';
            ctx.fillRect(0, 0, s, s);
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 6;
            ctx.strokeRect(6, 6, s - 12, s - 12);
        });

        this.textures.mana_vault = makeTex((ctx, s) => {
            ctx.fillStyle = '#0f2936';
            ctx.fillRect(0, 0, s, s);
            ctx.strokeStyle = '#22d3ee';
            ctx.lineWidth = 6;
            ctx.strokeRect(6, 6, s - 12, s - 12);
        });

        this.textures.library = makeTex((ctx, s) => {
            ctx.fillStyle = '#261438';
            ctx.fillRect(0, 0, s, s);
            ctx.strokeStyle = '#c084fc';
            ctx.lineWidth = 6;
            ctx.strokeRect(6, 6, s - 12, s - 12);
        });

        this.textures.lair = makeTex((ctx, s) => {
            ctx.fillStyle = '#3b1219';
            ctx.fillRect(0, 0, s, s);
            ctx.strokeStyle = '#991b1b';
            ctx.lineWidth = 6;
            ctx.strokeRect(6, 6, s - 12, s - 12);
        });

        this.textures.armory = makeTex((ctx, s) => {
            
    },

    /**
     * Rebuild all 3D tiles and entities from current state
     */
    rebuildScene(scene, state, tileMeshes, entityMeshes) {
        tileMeshes.flat().forEach((m) => m && scene.remove(m));
        for (let z = 0; z < GRID_SIZE; z++) {
            tileMeshes[z] = Array(GRID_SIZE).fill(null);
            for (let x = 0; x < GRID_SIZE; x++) {
                this.updateTileMesh(scene, state, tileMeshes, x, z);
            }
        }

        entityMeshes.forEach((m) => scene.remove(m));
        entityMeshes.clear();
        state.entities.forEach((ent) => this.spawnEntityMesh(scene, entityMeshes, ent));
    },

    /**
     * Build or replace a single grid tile mesh at (x, z)
     */
    updateTileMesh(scene, state, tileMeshes, x, z) {
        if (tileMeshes[z][x]) scene.remove(tileMeshes[z][x]);

        const t = state.grid[z][x];
        const pos = gridToWorld(x, z);
        const isWall = t === TILE.SOLID_ROCK || t === TILE.DIRT;
        const group = new THREE.Group();
        group.position.set(pos.x, 0, pos.z);

        const texMap = {
            [TILE.SOLID_ROCK]: this.textures.rock,
            [TILE.DIRT]: this.textures.dirt,
            [TILE.FLOOR]: this.textures.floor,
            [TILE.TREASURY]: this.textures.treasury,
            [TILE.MANA_VAULT]: this.textures.mana_vault,
            [TILE.LIBRARY]: this.textures.library,
            [TILE.LAIR]: this.textures.lair
        };

        const mat = new THREE.MeshStandardMaterial({
            map: texMap[t] || this.textures.floor,
            roughness: 0.75
        });

        const box = new THREE.Mesh(
            new THREE.BoxGeometry(TILE_SIZE * 0.99, isWall ? 2.1 : 0.3, TILE_SIZE * 0.99),
            mat
        );
        box.position.y = isWall ? 1.05 : -0.15;
        box.castShadow = isWall;
        box.receiveShadow = true;
        group.add(box);

        if (t === TILE.HEART) {
            const crystal = new THREE.Mesh(
                new THREE.OctahedronGeometry(0.65, 0),
                new THREE.MeshStandardMaterial({
                    color: 0xa855f7,
                    emissive: 0x7e22ce,
                    emissiveIntensity: 0.9
                })
            );
            crystal.position.y = 1.25;
            group.add(crystal);
            group.userData.animated = crystal;
        } else if (t === TILE.PORTAL) {
            const ring = new THREE.Mesh(
                new THREE.TorusGeometry(0.55, 0.09, 8, 20),
                new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
            );
            ring.position.y = 1.05;
            group.add(ring);
            group.userData.animated = ring;
        }

        scene.add(group);
        tileMeshes[z][x] = group;
    },

    /**
     * Construct and register 3D mesh for a door, trap, loot node, or defender
     */
    spawnEntityMesh(scene, entityMeshes, ent) {
        const pos = gridToWorld(ent.x, ent.z);
        const g = new THREE.Group();
        g.position.set(pos.x, 0, pos.z);

        if (ent.type === 'door') {
            const door = new THREE.Mesh(
                new THREE.BoxGeometry(1.85, 1.85, 0.32),
                new THREE.MeshStandardMaterial({
                    color: ent.locked ? 0xd97706 : 0x52525b,
                    metalness: 0.65,
                    roughness: 0.35
                })
            );
            door.position.y = 0.92;
            door.castShadow = true;
            g.add(door);
        } else if (ent.category === 'creatures') {
            const def = TOOLS.creatures.find((c) => c.id === ent.type);
            const body = new THREE.Mesh(
                new THREE.CylinderGeometry(0.32, 0.4, 1.05, 8),
                new THREE.MeshStandardMaterial({ color: def ? def.color : 0xffffff })
            );
            body.position.y = 0.55;
            body.castShadow = true;
            g.add(body);
        } else {
            const colorMap = {
                gold_chest: 0xfbbf24,
                diamond_node: 0x22d3ee,
                knowledge_tome: 0xc084fc,
                spike_trap: 0x71717a,
                frost_trap: 0x38bdf8,
                blast_trap: 0xef4444
            };
            const isTrap = ent.type.includes('trap');
            const mesh = new THREE.Mesh(
                isTrap ? new THREE.CylinderGeometry(0.65, 0.65, 0.12, 14) : new THREE.OctahedronGeometry(0.45, 0),
                new THREE.MeshStandardMaterial({
                    color: colorMap[ent.type] || 0xffffff,
                    emissive: colorMap[ent.type] || 0x000000,
                    emissiveIntensity: 0.35
                })
            );
            mesh.position.y = isTrap ? 0.06 : 0.55;
            g.add(mesh);
        }

        scene.add(g);
        entityMeshes.set(ent.id, g);
    },

    /**
     * Apply selected architect tool or toggle lockable door at grid (x, z)
     */
    applyToolAt(scene, state, tileMeshes, entityMeshes, x, z) {
        const t = state.grid[z][x];
        if (t === TILE.SOLID_ROCK) return;

        const existing = state.entities.find((e) => e.x === x && e.z === z);

        // Toggle lockable door state on click
        if (existing && existing.type === 'door' && state.selectedTool !== 'erase_entity') {
            existing.locked = !existing.locked;
            scene.remove(entityMeshes.get(existing.id));
            this.spawnEntityMesh(scene, entityMeshes, existing);
            showToast(existing.locked ? '🔒 Door LOCKED (Slows invaders)' : '🔓 Door UNLOCKED');
            return;
        }

        const allTools = [...TOOLS.terrain, ...TOOLS.creatures, ...TOOLS.loot_traps];
        const tool = allTools.find((i) => i.id === state.selectedTool);
        if (!tool) return;

        if (tool.id === 'erase_entity') {
            if (existing) {
                state.entities = state.entities.filter((e) => e.id !== existing.id);
                scene.remove(entityMeshes.get(existing.id));
                entityMeshes.delete(existing.id);
                updateResourceHUD();
            }
            return;
        }

        if (tool.cost > state.gold) {
            showToast('Not enough Gold!');
            return;
        }

        if (state.activeCategory === 'terrain' && tool.id !== 'door') {
            const tileMap = {
                dig: TILE.FLOOR,
                wall: TILE.DIRT,
                floor: TILE.FLOOR,
                treasury: TILE.TREASURY,
                mana_vault: TILE.MANA_VAULT,
                library: TILE.LIBRARY,
                lair: TILE.LAIR,
                heart: TILE.HEART,
                portal: TILE.PORTAL
            };

            if (tool.id === 'dig' && t !== TILE.DIRT) return;
            if (tool.id !== 'dig' && t === TILE.DIRT) return;

            if (tool.id === 'heart' || tool.id === 'portal') {
                const uniqueType = tileMap[tool.id];
                for (let gz = 0; gz < GRID_SIZE; gz++) {
                    for (let gx = 0; gx < GRID_SIZE; gx++) {
                        if (state.grid[gz][gx] === uniqueType) {
                            state.grid[gz][gx] = TILE.FLOOR;
                            this.updateTileMesh(scene, state, tileMeshes, gx, gz);
                        }
                    }
                }
            }

            state.gold -= tool.cost;
            state.grid[z][x] = tileMap[tool.id];
            this.updateTileMesh(scene, state, tileMeshes, x, z);
        } else if (!existing && t !== TILE.DIRT) {
            state.gold -= tool.cost;
            const ent = {
                id: uid(),
                category: tool.id === 'door' ? 'terrain' : state.activeCategory,
                type: tool.id,
                x,
                z,
                locked: true,
                hp: 160,
                maxHp: 160,
                goldVal: tool.goldVal || 0,
                diamondVal: tool.diamondVal || 0,
                expVal: tool.expVal || 0,
                damage: tool.damage || 0,
                cooldown: tool.cooldown || 5,
                armTimer: 1.5,
                cdTimer: 0
            };
            state.entities.push(ent);
            this.spawnEntityMesh(scene, entityMeshes, ent);
        }

        updateResourceHUD();
    }
};

window.DungeonBuilder = DungeonBuilder;