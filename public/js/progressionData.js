/**
 * Underlord's Sanctum - Extensible Creature Progression & Defender Equipment Data
 * Save as: ./public/js/progressionData.js
 *
 * Designed for future expansion:
 * - Add new Underlord Levels, Creatures, Equipment, or Veteran Ranks either by
 *   appending to the default tables below OR calling ProgressionRegistry.register*()
 *   from future DLC / expansion scripts without modifying core engine code.
 * - Universal UMD export: works via <script> in browser AND require() in Node.js server.js.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.ProgressionRegistry = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    // ========================================================================
    // 1. UNDERLORD LEVEL THRESHOLDS (Driven by cumulative Knowledge `exp` + Raids)
    // ========================================================================
    const LEVEL_THRESHOLDS = [
        { level: 1, title: 'Novice Underlord', minTotalExp: 0, maxDefenders: 6 },
        { level: 2, title: 'Crypt Warden', minTotalExp: 200, maxDefenders: 8 },
        { level: 3, title: 'Shadow Taskmaster', minTotalExp: 500, maxDefenders: 10 },
        { level: 4, title: 'Abyssal Architect', minTotalExp: 950, maxDefenders: 12 },
        { level: 5, title: 'Dread Sovereign', minTotalExp: 1600, maxDefenders: 15 },
        { level: 6, title: 'Supreme Overlord', minTotalExp: 2500, maxDefenders: 18 }
    ];

    // ========================================================================
    // 2. CREATURE ROSTER (Starter + Unlockable Progression Tiers)
    // ========================================================================
    const CREATURE_ROSTER = {
        // --- Level 1 Starter Creatures ---
        bile_demon: {
            id: 'bile_demon',
            name: 'Bile Demon',
            role: 'Tank',
            requiredLevel: 1,
            unlockExpCost: 0,
            recruitCost: { gold: 450, diamonds: 0 },
            upkeepDiamondsPerSec: 0,
            icon: '👹',
            color: 0x16a34a,
            stats: { hp: 360, atk: 38, speed: 1.6, range: 1.6, armor: 0.1 },
            passives: []
        },
        dark_cleric: {
            id: 'dark_cleric',
            name: 'Dark Cleric',
            role: 'Healer',
            requiredLevel: 1,
            unlockExpCost: 0,
            recruitCost: { gold: 300, diamonds: 0 },
            upkeepDiamondsPerSec: 0,
            icon: '🩺',
            color: 0xec4899,
            stats: { hp: 140, atk: 24, speed: 2.2, range: 4.5, armor: 0 },
            passives: ['basic_heal']
        },
        warlock: {
            id: 'warlock',
            name: 'Warlock',
            role: 'Ranged/AoE',
            requiredLevel: 1,
            unlockExpCost: 0,
            recruitCost: { gold: 280, diamonds: 0 },
            upkeepDiamondsPerSec: 0,
            icon: '🧙‍♂️',
            color: 0x7c3aed,
            stats: { hp: 135, atk: 32, speed: 2.3, range: 4.8, armor: 0 },
            passives: []
        },
        shadow_thief: {
            id: 'shadow_thief',
            name: 'Shadow Imp',
            role: 'Thief/Stealer',
            requiredLevel: 1,
            unlockExpCost: 0,
            recruitCost: { gold: 180, diamonds: 0 },
            upkeepDiamondsPerSec: 0,
            icon: '🗡️',
            color: 0xd97706,
            stats: { hp: 110, atk: 22, speed: 3.6, range: 1.4, armor: 0 },
            passives: []
        },
        goblin_sapper: {
            id: 'goblin_sapper',
            name: 'Goblin Sapper',
            role: 'Sapper',
            requiredLevel: 1,
            unlockExpCost: 0,
            recruitCost: { gold: 240, diamonds: 0 },
            upkeepDiamondsPerSec: 0,
            icon: '💣',
            color: 0xea580c,
            stats: { hp: 150, atk: 45, speed: 2.6, range: 1.5, armor: 0 },
            passives: ['door_breaker']
        },

        // --- Level 2+ Unlockable Progression Creatures ---
        bone_sentinel: {
            id: 'bone_sentinel',
            name: 'Bone Sentinel',
            role: 'Tank',
            requiredLevel: 2,
            unlockExpCost: 120,
            recruitCost: { gold: 320, diamonds: 0 },
            upkeepDiamondsPerSec: 0,
            icon: '💀',
            color: 0xd6d3d1,
            stats: { hp: 310, atk: 28, speed: 2.0, range: 1.6, armor: 0.15 },
            passives: ['shield_wall', 'frost_immune'],
            desc: 'Takes 40% less Ranged/AoE damage; immune to Frost slow.'
        },
        blood_acolyte: {
            id: 'blood_acolyte',
            name: 'Blood Acolyte',
            role: 'Healer',
            requiredLevel: 2,
            unlockExpCost: 140,
            recruitCost: { gold: 340, diamonds: 20 },
            upkeepDiamondsPerSec: 0,
            icon: '🩸',
            color: 0xbe123c,
            stats: { hp: 155, atk: 26, speed: 2.4, range: 4.2, armor: 0 },
            passives: ['siphon_mend'],
            desc: 'Damages an enemy and heals lowest-HP ally for 100% of damage dealt.'
        },
        gargoyle_stalker: {
            id: 'gargoyle_stalker',
            name: 'Gargoyle Stalker',
            role: 'Thief/Stealer',
            requiredLevel: 3,
            unlockExpCost: 200,
            recruitCost: { gold: 290, diamonds: 25 },
            upkeepDiamondsPerSec: 0,
            icon: '🦇',
            color: 0x57534e,
            stats: { hp: 145, atk: 32, speed: 3.9, range: 1.5, armor: 0.05 },
            passives: ['vault_snatch'],
            desc: 'Pickpockets carried loot from retreating Hero Thieves and returns it.'
        },
        brimstone_alchemist: {
            id: 'brimstone_alchemist',
            name: 'Brimstone Alchemist',
            role: 'Sapper',
            requiredLevel: 3,
            unlockExpCost: 220,
            recruitCost: { gold: 350, diamonds: 30 },
            upkeepDiamondsPerSec: 0,
            icon: '⚗️',
            color: 0xf97316,
            stats: { hp: 175, atk: 42, speed: 2.5, range: 3.2, armor: 0 },
            passives: ['trap_overcharge'],
            desc: 'Halves cooldown of adjacent floor traps during a raid.'
        },
        crystal_lich: {
            id: 'crystal_lich',
            name: 'Crystal Lich',
            role: 'Ranged/AoE',
            requiredLevel: 4,
            unlockExpCost: 320,
            recruitCost: { gold: 520, diamonds: 60 },
            upkeepDiamondsPerSec: 0,
            icon: '❄️',
            color: 0x06b6d4,
            stats: { hp: 190, atk: 48, speed: 2.1, range: 5.2, armor: 0.05 },
            passives: ['arcane_chain'],
            desc: 'Bolts bounce to up to 3 invaders; bonus damage vs Tanks.'
        },
        obsidian_golem: {
            id: 'obsidian_golem',
            name: 'Obsidian Golem',
            role: 'Tank',
            requiredLevel: 4,
            unlockExpCost: 350,
            recruitCost: { gold: 650, diamonds: 50 },
            upkeepDiamondsPerSec: 0,
            icon: '🗿',
            color: 0x27272a,
            stats: { hp: 540, atk: 46, speed: 1.4, range: 1.7, armor: 0.25 },
            passives: ['seismic_slam'],
            desc: 'Periodically stuns adjacent melee attackers for 1.5s.'
        },
        vampire_matriarch: {
            id: 'vampire_matriarch',
            name: 'Vampire Matriarch',
            role: 'Healer',
            requiredLevel: 5,
            unlockExpCost: 480,
            recruitCost: { gold: 750, diamonds: 90 },
            upkeepDiamondsPerSec: 0,
            icon: '🧛‍♀️',
            color: 0x881337,
            stats: { hp: 280, atk: 52, speed: 3.3, range: 2.8, armor: 0.1 },
            passives: ['crimson_mist', 'shadow_escape'],
            desc: 'Grants nearby allies +20% lifesteal and phases out below 30% HP.'
        },
        horned_reaper: {
            id: 'horned_reaper',
            name: 'Abyssal Horned Reaper',
            role: 'Ranged/AoE',
            requiredLevel: 6,
            unlockExpCost: 700,
            recruitCost: { gold: 1200, diamonds: 150 },
            upkeepDiamondsPerSec: 2,
            icon: '🔱',
            color: 0xdc2626,
            stats: { hp: 620, atk: 85, speed: 3.4, range: 2.2, armor: 0.2 },
            passives: ['cleave_of_ruin'],
            desc: 'Sweeping AoE cleave hitting all adjacent enemies; costs 2d/sec upkeep.'
        }
    };

    // ========================================================================
    // 3. DEFENDER EQUIPMENT & ARMORY UPGRADES
    // ========================================================================
    const EQUIPMENT_CATALOG = {
        // --- Weapons & Arcane Foci (Slot: 'weapon') ---
        serrated_hellblade: {
            id: 'serrated_hellblade',
            slot: 'weapon',
            name: 'Serrated Hellblade',
            allowedRoles: ['Tank', 'Thief/Stealer', 'Sapper', 'Ranged/AoE'],
            craftCost: { gold: 250, diamonds: 0 },
            statMods: { atk: 14 },
            effects: { bleedDps: 5, bleedDuration: 3 },
            desc: '+14 ATK and inflicts 5 dmg/sec bleed for 3s.'
        },
        demolition_satchel: {
            id: 'demolition_satchel',
            slot: 'weapon',
            name: "Sapper's Demolition Satchel",
            allowedRoles: ['Sapper'],
            craftCost: { gold: 300, diamonds: 20 },
            statMods: { atk: 10 },
            effects: { doorDamageMult: 2.0, deathBlastDamage: 80 },
            desc: '+100% door/siege damage; detonates for 80 AoE dmg on death.'
        },
        void_staff: {
            id: 'void_staff',
            slot: 'weapon',
            name: 'Void-Channeler Staff',
            allowedRoles: ['Ranged/AoE', 'Healer'],
            craftCost: { gold: 350, diamonds: 40 },
            statMods: { atk: 12, range: 1.2 },
            effects: { splashRatio: 0.5 },
            desc: '+1.2 tile range and 50% ATK splash damage to adjacent foes.'
        },
        chalice_dark_grace: {
            id: 'chalice_dark_grace',
            slot: 'weapon',
            name: 'Chalice of Dark Grace',
            allowedRoles: ['Healer'],
            craftCost: { gold: 300, diamonds: 35 },
            statMods: { atk: 6 },
            effects: { healMultiplier: 1.35, cleanseFreeze: true },
            desc: '+35% healing output and cleanses Frost/Freeze on healed allies.'
        },

        // --- Armor & Defensive Relics (Slot: 'relic') ---
        runed_iron_plate: {
            id: 'runed_iron_plate',
            slot: 'relic',
            name: 'Runed Iron Plate',
            allowedRoles: ['Tank', 'Healer', 'Ranged/AoE', 'Thief/Stealer', 'Sapper'],
            craftCost: { gold: 280, diamonds: 0 },
            statMods: { hp: 110, armor: 0.15 },
            effects: {},
            desc: '+110 Max HP and +15% physical damage reduction.'
        },
        wardens_keyring: {
            id: 'wardens_keyring',
            slot: 'relic',
            name: "Warden's Keyring",
            allowedRoles: ['Tank', 'Healer', 'Ranged/AoE', 'Thief/Stealer', 'Sapper'],
            craftCost: { gold: 200, diamonds: 15 },
            statMods: { speed: 0.2 },
            effects: { bypassLockedDoors: true },
            desc: 'Allows defender to walk through Locked Doors without slowing down.'
        },
        soul_anchor_amulet: {
            id: 'soul_anchor_amulet',
            slot: 'relic',
            name: 'Soul-Anchor Amulet',
            allowedRoles: ['Tank', 'Healer', 'Ranged/AoE', 'Thief/Stealer', 'Sapper'],
            craftCost: { gold: 400, diamonds: 60 },
            statMods: { hp: 40 },
            effects: { reviveAtHeartDelay: 8, reviveHpRatio: 0.5 },
            desc: 'Revives once at Dungeon Heart 8s after death with 50% HP.'
        },
        avarice_lantern: {
            id: 'avarice_lantern',
            slot: 'relic',
            name: 'Avarice Lantern',
            allowedRoles: ['Thief/Stealer', 'Tank', 'Ranged/AoE'],
            craftCost: { gold: 250, diamonds: 25 },
            statMods: { range: 0.5 },
            effects: { trueSightRadius: 4, lootBountyMult: 1.5 },
            desc: 'Reveals stealthed Hero Rogues within 4 tiles; +50% gold from kills.'
        }
    };

    // ========================================================================
    // 4. VETERAN RANKS (Earned by surviving raids)
    // ========================================================================
    const VETERAN_RANKS = [
        { rank: 0, title: 'Recruit', minRaids: 0, hpMult: 1.0, atkMult: 1.0, speedMult: 1.0, extraRelicSlots: 0, ringColor: null },
        { rank: 1, title: 'Blooded', minRaids: 1, hpMult: 1.1, atkMult: 1.05, speedMult: 1.0, extraRelicSlots: 0, ringColor: 0xcd7f32 },
        { rank: 2, title: 'Dreadguard', minRaids: 3, hpMult: 1.2, atkMult: 1.12, speedMult: 1.1, extraRelicSlots: 0, ringColor: 0xc0c0c0 },
        { rank: 3, title: "Overlord's Champion", minRaids: 6, hpMult: 1.35, atkMult: 1.25, speedMult: 1.15, extraRelicSlots: 1, ringColor: 0xf59e0b }
    ];

    // ========================================================================
    // 5. STAT COMPUTATION & EXTENSION API
    // ========================================================================
    function getUnderlordLevel(totalExpEarned = 0) {
        let current = LEVEL_THRESHOLDS[0];
        for (const tier of LEVEL_THRESHOLDS) {
            if (totalExpEarned >= tier.minTotalExp) current = tier;
        }
        return current;
    }

    function getVeteranRank(raidsSurvived = 0) {
        let current = VETERAN_RANKS[0];
        for (const v of VETERAN_RANKS) {
            if (raidsSurvived >= v.minRaids) current = v;
        }
        return current;
    }

    /**
     * Compute final combat stats for a placed defender entity by merging:
     * Base Creature Stats + Equipped Gear + Veteran Rank Multipliers
     */
    function computeEffectiveStats(entity) {
        const baseDef = CREATURE_ROSTER[entity.type];
        if (!baseDef) return null;

        const vet = getVeteranRank(entity.raidsSurvived || 0);
        const equippedIds = Object.values(entity.equipment || {}).filter(Boolean);

        let bonusHp = 0;
        let bonusAtk = 0;
        let bonusSpeed = 0;
        let bonusRange = 0;
        let bonusArmor = 0;
        const mergedEffects = {};
        const mergedPassives = new Set(baseDef.passives || []);

        for (const eqId of equippedIds) {
            const item = EQUIPMENT_CATALOG[eqId];
            if (!item) continue;
            bonusHp += item.statMods?.hp || 0;
            bonusAtk += item.statMods?.atk || 0;
            bonusSpeed += item.statMods?.speed || 0;
            bonusRange += item.statMods?.range || 0;
            bonusArmor += item.statMods?.armor || 0;
            Object.assign(mergedEffects, item.effects || {});
        }

        return {
            id: baseDef.id,
            name: baseDef.name,
            role: baseDef.role,
            icon: baseDef.icon,
            color: baseDef.color,
            veteranTitle: vet.title,
            veteranRingColor: vet.ringColor,
            maxHp: Math.round((baseDef.stats.hp + bonusHp) * vet.hpMult),
            atk: Math.round((baseDef.stats.atk + bonusAtk) * vet.atkMult),
            speed: Number(((baseDef.stats.speed + bonusSpeed) * vet.speedMult).toFixed(2)),
            range: Number((baseDef.stats.range + bonusRange).toFixed(2)),
            armor: Math.min(0.75, (baseDef.stats.armor || 0) + bonusArmor),
            upkeepDiamondsPerSec: baseDef.upkeepDiamondsPerSec || 0,
            passives: Array.from(mergedPassives),
            effects: mergedEffects
        };
    }

    // --- Future-Proof Registration Hooks for New Content ---
    function registerCreature(creatureDef) {
        if (!creatureDef || !creatureDef.id) throw new Error('Creature definition requires an id.');
        CREATURE_ROSTER[creatureDef.id] = creatureDef;
        return creatureDef;
    }

    function registerEquipment(equipDef) {
        if (!equipDef || !equipDef.id) throw new Error('Equipment definition requires an id.');
        EQUIPMENT_CATALOG[equipDef.id] = equipDef;
        return equipDef;
    }

    function registerVeteranRank(rankDef) {
        VETERAN_RANKS.push(rankDef);
        VETERAN_RANKS.sort((a, b) => a.minRaids - b.minRaids);
        return rankDef;
    }

    return {
        LEVEL_THRESHOLDS,
        CREATURE_ROSTER,
        EQUIPMENT_CATALOG,
        VETERAN_RANKS,
        getUnderlordLevel,
        getVeteranRank,
        computeEffectiveStats,
        registerCreature,
        registerEquipment,
        registerVeteranRank
    };
}));