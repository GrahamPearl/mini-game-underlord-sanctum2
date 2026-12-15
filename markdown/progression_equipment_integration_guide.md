# Integration Guide: Creature Progression, Defender Equipment & Future Extensibility

This guide shows the exact places in your existing project files to wire up `public/js/progressionData.js` so that:
1. Players unlock new creatures as their Underlord Level increases.
2. Players build **Armory** tiles, craft equipment, and equip gear onto placed defenders.
3. All new creatures, gear, and veteran ranks remain **100% data-driven**, allowing future updates without rewriting combat or UI loops.

---

## 1. `public/index.html` — Load the Progression Registry

Add `<script src="/js/progressionData.js"></script>` right before `main.js` so `window.ProgressionRegistry` is available to all client modules:

```html
<!-- Modular Client Scripts -->
<script src="/js/progressionData.js"></script>
<script src="/js/pathfinding.js"></script>
<script src="/js/dungeonBuilder.js"></script>
<script src="/js/network.js"></script>
<script src="/js/main.js"></script>
```

---

## 2. `public/js/main.js` — State, Unlocks, Armory Crafting & Combat Hooks

### A. Extend `TILE` and `state`
Add the **Armory** room tile (`TILE.ARMORY = 9`) and track player progression, unlocked creatures, and crafted Armory inventory inside `state`:

```javascript
const TILE = {
    SOLID_ROCK: 0, DIRT: 1, FLOOR: 2, TREASURY: 3,
    LAIR: 4, HEART: 5, PORTAL: 6, MANA_VAULT: 7, LIBRARY: 8,
    ARMORY: 9 // <-- NEW: Increases max craftable equipment capacity
};

// Inside state = { ... }
totalExpEarned: Number(localStorage.getItem('dk_total_exp') || 150),
unlockedCreatures: ['bile_demon', 'dark_cleric', 'warlock', 'shadow_thief', 'goblin_sapper'],
armoryInventory: ['serrated_hellblade', 'wardens_keyring'], // Crafted unequipped items
selectedDefenderId: null, // Currently clicked defender on the 3D map for equipping gear
```

### B. Track Cumulative Knowledge (`exp`) for Underlord Level-Ups
Inside `tickResources(dt)` (and whenever loot is extracted from a raid), increment `state.totalExpEarned` alongside `state.exp` so spending Knowledge on spells/unlocks never lowers the player's Underlord Level:

```javascript
const gainedExp = r.expRate * ticks;
state.exp = Math.min(r.expCap, state.exp + gainedExp);
state.totalExpEarned += gainedExp;
localStorage.setItem('dk_total_exp', String(Math.floor(state.totalExpEarned)));
```

### C. Dynamically Render Defenders from `ProgressionRegistry.CREATURE_ROSTER`
Replace the hardcoded `TOOLS.creatures` loop inside `renderToolbar()` with a dynamic read from `ProgressionRegistry.CREATURE_ROSTER`. This ensures any creature added in future updates automatically appears in the UI:

```javascript
function renderCreaturePalette() {
    const levelInfo = ProgressionRegistry.getUnderlordLevel(state.totalExpEarned);
    const roster = Object.values(ProgressionRegistry.CREATURE_ROSTER);

    return roster.map((c) => {
        const isUnlocked = state.unlockedCreatures.includes(c.id);
        const meetsLevel = levelInfo.level >= c.requiredLevel;

        if (!isUnlocked) {
            return `
                <button onclick="unlockCreature('${c.id}')" ${!meetsLevel ? 'disabled' : ''}
                    class="dk-btn px-2.5 py-1.5 rounded flex flex-col items-center min-w-[88px] ${!meetsLevel ? 'opacity-50' : ''}">
                    <span class="text-base">🔒 ${c.icon}</span>
                    <span class="text-[10px] font-bold">${c.name}</span>
                    <span class="text-[9px] text-purple-300">
                        ${meetsLevel ? `Unlock ${c.unlockExpCost}exp` : `Req Lv.${c.requiredLevel}`}
                    </span>
                </button>`;
        }

        return `
            <button onclick="state.selectedTool='${c.id}';renderToolbar()"
                class="dk-btn px-2.5 py-1.5 rounded flex flex-col items-center min-w-[88px] ${state.selectedTool === c.id ? 'active' : ''}">
                <span class="text-base">${c.icon}</span>
                <span class="text-[10px] font-bold">${c.name}</span>
                <span class="text-[9px] text-amber-400">
                    ${c.recruitCost.gold}g${c.recruitCost.diamonds ? ` + ${c.recruitCost.diamonds}d` : ''}
                </span>
            </button>`;
    }).join('');
}
```

### D. Craft & Equip Gear onto Placed Defenders
Add helper functions to craft gear into `state.armoryInventory` and attach items to any placed defender (`ent.equipment = { weapon, relic, extraRelic }`):

```javascript
function craftEquipment(equipId) {
    const item = ProgressionRegistry.EQUIPMENT_CATALOG[equipId];
    if (!item) return;
    if (state.gold < (item.craftCost.gold || 0) || state.diamonds < (item.craftCost.diamonds || 0)) {
        return showToast('Insufficient Gold or Diamonds to forge ' + item.name);
    }
    state.gold -= item.craftCost.gold || 0;
    state.diamonds -= item.craftCost.diamonds || 0;
    state.armoryInventory.push(equipId);
    updateResourceHUD();
    showToast(`⚒️ Forged ${item.name}!`);
}

function equipItemToDefender(defenderEntityId, equipId) {
    const ent = state.entities.find((e) => e.id === defenderEntityId && e.category === 'creatures');
    const item = ProgressionRegistry.EQUIPMENT_CATALOG[equipId];
    const invIdx = state.armoryInventory.indexOf(equipId);
    if (!ent || !item || invIdx === -1) return;

    ent.equipment = ent.equipment || { weapon: null, relic: null };
    const slot = item.slot; // 'weapon' or 'relic'

    // Return previously equipped item back to Armory inventory
    if (ent.equipment[slot]) {
        state.armoryInventory.push(ent.equipment[slot]);
    }
    ent.equipment[slot] = equipId;
    state.armoryInventory.splice(invIdx, 1);
    showToast(`Equipped ${item.name} onto defender!`);
}
```

### E. Use `computeEffectiveStats()` When Spawning Raid Defenders
Inside `startRaidSimulation()`, compute merged stats (Base + Gear + Veteran Rank) instead of reading raw base stats:

```javascript
const computed = ProgressionRegistry.computeEffectiveStats(ent);
const unit = {
    id: 'def_' + ent.id,
    sourceEntityId: ent.id,
    team: 'defender',
    role: computed.role,
    name: `${computed.name} (${computed.veteranTitle})`,
    x: p.x,
    z: p.z,
    hp: computed.maxHp,
    maxHp: computed.maxHp,
    atk: computed.atk,
    speed: computed.speed,
    range: computed.range,
    armor: computed.armor,
    passives: computed.passives,
    effects: computed.effects,
    color: computed.color,
    cd: 0
};
```

And inside `stopRaidSimulation()`, promote surviving defenders so they earn **Veteran Ranks**:

```javascript
state.raidUnits
    .filter((u) => u.team === 'defender' && u.hp > 0)
    .forEach((survivor) => {
        const ent = state.entities.find((e) => e.id === survivor.sourceEntityId);
        if (ent) ent.raidsSurvived = (ent.raidsSurvived || 0) + 1;
    });
```

---

## 3. `public/js/dungeonBuilder.js` & `public/js/pathfinding.js` — Door Bypass & Armory Tile

1. **Armory Tile Texture (`dungeonBuilder.js`):**
   Add `this.textures.armory` (steel-grey floor with anvil/bronze trim) and map `[TILE.ARMORY]: this.textures.armory` in `updateTileMesh()`.
2. **Veteran Aura Ring (`dungeonBuilder.js`):**
   In `spawnEntityMesh()`, call `ProgressionRegistry.getVeteranRank(ent.raidsSurvived || 0)` and render a glowing ring (`vet.ringColor`) beneath promoted defenders.
3. **Warden's Keyring Door Pass-Through (`pathfinding.js` & `main.js`):**
   In `stepUnitTowards()` inside `main.js`, allow defenders equipped with `effects.bypassLockedDoors === true` (**Warden's Keyring**) to walk straight through locked doors without damaging or unlocking them:

```javascript
const door = state.entities.find((e) => e.type === 'door' && e.locked && e.x === g.x && e.z === g.z);
if (door) {
    if (u.team === 'defender' && u.effects?.bypassLockedDoors) {
        // Defender uses Warden's Keyring to slip through locked door unhindered
    } else {
        door.hp -= (u.role === 'Sapper' ? 65 : 14) * dt;
        // ...
        return;
    }
}
```

---

## 4. `server.js` — Preserving Equipment & Veterancy in LAN Snapshots

Because `server.js` already stores and broadcasts the full `entities` array inside `publish_dungeon` and `dungeon_snapshot_loaded`, `equipment`, `raidsSurvived`, and new creature `type` IDs are **automatically persisted to `data/dungeons.json`** and synced to invading LAN peers with zero breaking schema changes.

If you add server-side validation in `server.js`, simply import the shared module at the top of `server.js`:

```javascript
const ProgressionRegistry = require('./public/js/progressionData.js');
```

---

## 5. How to Add Future Expansion Content (Zero Core Edits)

To release future creatures, weapons, relics, or veteran tiers, create an expansion script (e.g., `public/js/dlc_abyssal_pack.js`) and register new entries at startup:

```javascript
ProgressionRegistry.registerCreature({
    id: 'hellhound_alpha',
    name: 'Hellhound Alpha',
    role: 'Thief/Stealer',
    requiredLevel: 4,
    unlockExpCost: 260,
    recruitCost: { gold: 410, diamonds: 35 },
    icon: '🐺',
    color: 0xdc2626,
    stats: { hp: 210, atk: 44, speed: 4.2, range: 1.5, armor: 0.05 },
    passives: ['scent_of_gold']
});

ProgressionRegistry.registerEquipment({
    id: 'crown_of_greed',
    slot: 'relic',
    name: 'Crown of Avarice',
    allowedRoles: ['Tank', 'Healer', 'Ranged/AoE', 'Thief/Stealer', 'Sapper'],
    craftCost: { gold: 600, diamonds: 80 },
    statMods: { hp: 80, atk: 15 },
    effects: { lootBountyMult: 2.0 },
    desc: 'Doubles Gold dropped by slain raiders.'
});
```