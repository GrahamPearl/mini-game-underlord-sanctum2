/**
 * Underlord's Sanctum - Progression Extension (load AFTER progressionData.js)
 * Adds: world-map helpers, purchasable AI script levels, creature levels,
 * armory/equipment slot helpers. Works in browser (<script>) and Node (require).
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./progressionData.js'));
    else root.ProgressionRegistry = factory(root.ProgressionRegistry);
}(typeof self !== 'undefined' ? self : this, function (PR) {
    'use strict';

    // ---------------- WORLD MAP ----------------
    const WORLD = { cols: 6, rows: 4, biomes: ['Volcanic Basalt', 'Mossy Cavern', 'Crystal Wastes', 'Frost Peaks'] };
    const biomeAt = (c, r) => WORLD.biomes[(r + c) % WORLD.biomes.length];
    function findFreeTile(occupied, px, pz) {
        const all = [];
        for (let r = 0; r < WORLD.rows; r++) for (let c = 0; c < WORLD.cols; c++) {
            all.push({ x: c, z: r, d: Math.abs(c - px) + Math.abs(r - pz) });
        }
        all.sort((a, b) => a.d - b.d);
        return all.find((t) => !occupied.has(`${t.x},${t.z}`)) || { x: px, z: pz };
    }

    // ---------------- CREATURE LEVELS ----------------
    const MAX_CREATURE_LEVEL = 5;
    const LEVEL_STAT_BONUS = 0.10;
    const maxCreatureLevelFor = (underlordLevel) => Math.min(MAX_CREATURE_LEVEL, underlordLevel + 1);
    function getCreatureLevelCost(entity) {
        const def = PR.CREATURE_ROSTER[entity.type];
        const lvl = entity.level || 1;
        if (!def) return { gold: 0, diamonds: 0, exp: 0 };
        return {
            gold: Math.round(def.recruitCost.gold * 0.4 * lvl),
            diamonds: Math.round((def.recruitCost.diamonds || 0) * 0.3 * lvl + (lvl >= 3 ? 10 : 0)),
            exp: 20 * lvl
        };
    }

    // ---------------- AI SCRIPTS (purchased per creature, level 0..3) ----------------
    // params understood by ai.js:
    //  targeting: nearest|weakest|objective|threat|carrier|priority   priority: [roles]
    //  aggro/leash (world units)  kite (ratio of range)  retreatHp (fraction)  focusFire
    //  healAt/healMode(lowest|tankFirst)  protect  intercept  regroup  avoidTraps  breachFirst
    const S = (level, name, desc, gold, exp, params) => ({
        level, name, desc,
        cost: { gold, diamonds: level >= 2 ? level * 15 : 0, exp },
        params
    });
    const AI_SCRIPTS = {
        'Tank': [
            S(0, 'Brawler', 'Attacks the nearest foe.', 0, 0, { targeting: 'nearest', aggro: 6.2, leash: 8 }),
            S(1, 'Guardian', 'Engages foes closest to the objective, focus-fires and holds its post.', 150, 30, { targeting: 'objective', aggro: 7.5, leash: 10, focusFire: true, regroup: true }),
            S(2, 'Bulwark', 'Taunts: prioritises foes who are hitting allies and shields squishy units.', 320, 70, { targeting: 'threat', aggro: 9, leash: 12, focusFire: true, protect: true, regroup: true, avoidTraps: true }),
            S(3, 'Warlord', 'Hunts loot carriers, intercepts at chokepoints, never breaks.', 600, 140, { targeting: 'carrier', aggro: 12, leash: 15, focusFire: true, protect: true, intercept: true, regroup: true, avoidTraps: true })
        ],
        'Healer': [
            S(0, 'Mender', 'Heals allies below 60% HP.', 0, 0, { targeting: 'nearest', aggro: 6.2, leash: 8, healAt: 0.6, healMode: 'lowest', kite: 0.5 }),
            S(1, 'Field Medic', 'Heals at 75% and keeps its distance from melee.', 150, 30, { targeting: 'weakest', aggro: 7, leash: 9, healAt: 0.75, healMode: 'lowest', kite: 0.7, retreatHp: 0.3 }),
            S(2, 'Triage', 'Prioritises tanks and the most wounded; retreats early.', 320, 70, { targeting: 'weakest', aggro: 8, leash: 10, healAt: 0.85, healMode: 'tankFirst', kite: 0.8, retreatHp: 0.35, protect: true, avoidTraps: true }),
            S(3, 'Saint', 'Heals pre-emptively, stays behind the front line, picks off the weakest.', 600, 140, { targeting: 'weakest', aggro: 9, leash: 12, healAt: 0.95, healMode: 'tankFirst', kite: 0.9, retreatHp: 0.4, protect: true, focusFire: true, avoidTraps: true })
        ],
        'Ranged/AoE': [
            S(0, 'Shooter', 'Fires at the nearest foe.', 0, 0, { targeting: 'nearest', aggro: 6.2, leash: 8 }),
            S(1, 'Skirmisher', 'Kites melee attackers and focus-fires.', 150, 30, { targeting: 'nearest', aggro: 7.5, leash: 9, kite: 0.6, focusFire: true, regroup: true }),
            S(2, 'Sniper', 'Snipes healers and casters first; withdraws when hurt.', 320, 70, { targeting: 'priority', priority: ['Healer', 'Ranged/AoE', 'Thief/Stealer'], aggro: 9, leash: 11, kite: 0.8, focusFire: true, retreatHp: 0.25, avoidTraps: true, regroup: true }),
            S(3, 'Arcanist', 'Kites perfectly, executes the weakest and intercepts runners.', 600, 140, { targeting: 'weakest', aggro: 11, leash: 14, kite: 0.9, focusFire: true, retreatHp: 0.3, intercept: true, avoidTraps: true, regroup: true })
        ],
        'Thief/Stealer': [
            S(0, 'Prowler', 'Attacks whatever is nearest.', 0, 0, { targeting: 'nearest', aggro: 5, leash: 7 }),
            S(1, 'Cutpurse', 'Hunts loot carriers and flees when hurt.', 150, 30, { targeting: 'carrier', aggro: 7, leash: 9, retreatHp: 0.3 }),
            S(2, 'Shadowblade', 'Assassinates healers and casters; avoids traps.', 320, 70, { targeting: 'priority', priority: ['Healer', 'Ranged/AoE'], aggro: 8, leash: 10, retreatHp: 0.35, avoidTraps: true }),
            S(3, 'Phantom', 'Intercepts across the map, hits squishies, vanishes when hurt.', 600, 140, { targeting: 'priority', priority: ['Healer', 'Ranged/AoE', 'Sapper'], aggro: 11, leash: 14, retreatHp: 0.4, intercept: true, avoidTraps: true })
        ],
        'Sapper': [
            S(0, 'Demolisher', 'Charges the nearest foe.', 0, 0, { targeting: 'nearest', aggro: 6, leash: 8 }),
            S(1, 'Breacher', 'Smashes locked doors before seeking loot.', 150, 30, { targeting: 'nearest', aggro: 6, leash: 8, breachFirst: true }),
            S(2, 'Trapbreaker', 'Disarms floor traps, breaches doors, targets the weakest.', 320, 70, { targeting: 'weakest', aggro: 7, leash: 9, breachFirst: true, avoidTraps: true }),
            S(3, 'Siegemaster', 'Breaches, disarms, regroups with the Tank and answers threats.', 600, 140, { targeting: 'threat', aggro: 8, leash: 10, breachFirst: true, avoidTraps: true, regroup: true, focusFire: true })
        ]
    };
    const getAIScript = (role, level) => {
        const list = AI_SCRIPTS[role] || AI_SCRIPTS.Tank;
        return list[Math.max(0, Math.min(level || 0, list.length - 1))];
    };
    const getMaxAILevel = (role) => ((AI_SCRIPTS[role] || AI_SCRIPTS.Tank).length - 1);
    const getNextAIScript = (role, level) => (AI_SCRIPTS[role] || [])[(level || 0) + 1] || null;
    function registerAIScript(role, def) {
        (AI_SCRIPTS[role] = AI_SCRIPTS[role] || []).push(def);
        AI_SCRIPTS[role].sort((a, b) => a.level - b.level);
    }

    // ---------------- ARMORY / EQUIPMENT HELPERS ----------------
    const ARMORY = { capacityPerTile: 6 };
    function getEquipSlots(entity) {
        const vet = PR.getVeteranRank(entity.raidsSurvived || 0);
        const slots = ['weapon', 'relic'];
        if (vet.extraRelicSlots > 0) slots.push('relic2');
        return slots;
    }
    function canEquip(entity, item) {
        const def = PR.CREATURE_ROSTER[entity.type];
        return !!def && (!item.allowedRoles || item.allowedRoles.includes(def.role));
    }

    // ---------------- STATS OVERRIDE (adds creature level + AI) ----------------
    const baseCompute = PR.computeEffectiveStats;
    function computeEffectiveStats(entity) {
        const s = baseCompute(entity);
        if (!s) return null;
        const level = Math.max(1, entity.level || 1);
        const m = 1 + LEVEL_STAT_BONUS * (level - 1);
        s.maxHp = Math.round(s.maxHp * m);
        s.atk = Math.round(s.atk * m);
        const upgrades = entity.globalUpgrades || {};
        const rank = (id) => Math.max(0, Math.min(3, Number(upgrades[id]) || 0));
        s.maxHp = Math.round(s.maxHp * (1 + 0.04 * rank('hardened_hide')));
        s.atk = Math.round(s.atk * (1 + 0.04 * rank('honed_weapons')));
        s.speed = Number((s.speed * (1 + 0.03 * rank('fleetfoot_training'))).toFixed(2));
        s.armor = Math.min(0.75, s.armor + 0.03 * rank('warding_runes'));
        s.level = level;
        s.aiLevel = Math.min(entity.aiLevel || 0, getMaxAILevel(s.role));
        s.ai = getAIScript(s.role, s.aiLevel);
        return s;
    }
    const power = (entity) => {
        const s = computeEffectiveStats(entity);
        return s ? Math.round(s.maxHp / 10 + s.atk * 2) : 0;
    };

    return Object.assign(PR, {
        WORLD, biomeAt, findFreeTile,
        MAX_CREATURE_LEVEL, LEVEL_STAT_BONUS, maxCreatureLevelFor, getCreatureLevelCost,
        AI_SCRIPTS, getAIScript, getMaxAILevel, getNextAIScript, registerAIScript,
        ARMORY, getEquipSlots, canEquip, computeEffectiveStats, power
    });
}));
