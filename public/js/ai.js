/**
 * Underlord's Sanctum - Creature AI decision engine.
 * Pure decision logic: think(unit, world) -> action. main.js executes the action.
 * Behaviour is driven by unit.ai.params (see AI_SCRIPTS in progressionExt.js).
 */
const AIEngine = (function () {
    'use strict';
    const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const DEFAULT = { targeting: 'nearest', aggro: 6.2, leash: 8 };
    const params = (u) => (u.ai && u.ai.params) || DEFAULT;

    function canSee(u, e, w) {
        if (e.phaseTimer > 0) return false;
        if (w.canSee && !w.canSee(u, e)) return false;
        if (e.stealth && u.team === 'defender') {
            const d = dist(u, e);
            const sight = ((u.effects && u.effects.trueSightRadius) || 0) * w.tileSize;
            return d <= 2.4 || d <= sight;
        }
        return true;
    }

    function score(u, e, p, w) {
        const d = dist(u, e);
        let s = -d;
        switch (p.targeting) {
            case 'weakest': s = -e.hp * 0.15 - d * 1.5; break;
            case 'objective': s = -dist(e, w.objective) * 1.2 - d * 0.4; break;
            case 'threat': s = -d + (e.targetId && w.allyIds.has(e.targetId) ? 25 : 0); break;
            case 'carrier': s = -d + (e.carrying ? 60 : 0); break;
            case 'priority': {
                const i = (p.priority || []).indexOf(e.role);
                s = -d + (i >= 0 ? 50 - i * 12 : 0);
                break;
            }
        }
        if (p.focusFire) s += 8 * w.targetCount(e.id);
        return s;
    }

    function pickTarget(u, w, p) {
        const overLeash = u.team === 'defender' && u.home && dist(u, u.home) > p.leash;
        const reach = overLeash ? u.range : p.aggro;
        const cands = w.enemies.filter((e) => canSee(u, e, w) && (!w.canReach || w.canReach(u, e)) && dist(u, e) <= Math.max(reach, 0.1));
        if (!cands.length) return null;
        let best = null, bs = -Infinity;
        for (const e of cands) {
            const s = score(u, e, p, w);
            if (s > bs) { bs = s; best = e; }
        }
        return best;
    }

    function pickHeal(u, p, w) {
        const th = p.healAt || 0.6;
        const list = w.allies.filter((a) => a.hp < a.maxHp * th && dist(u, a) <= u.range * 2.2);
        if (!list.length) return null;
        list.sort((a, b) => {
            const ra = a.hp / a.maxHp - (p.healMode === 'tankFirst' && a.role === 'Tank' ? 0.15 : 0);
            const rb = b.hp / b.maxHp - (p.healMode === 'tankFirst' && b.role === 'Tank' ? 0.15 : 0);
            return ra - rb;
        });
        return list[0];
    }

    function think(u, w) {
        const p = params(u);
        if (u.role === 'Healer') {
            const h = pickHeal(u, p, w);
            if (h) {
                const d = dist(u, h);
                if (d <= u.range) return { type: 'heal', target: h };
                return { type: 'move', goal: { x: h.x, z: h.z } };
            }
        }
        if (p.retreatHp && u.hp < u.maxHp * p.retreatHp) {
            const g = w.retreatPoint(u);
            if (g) return { type: 'flee', goal: g };
        }
        const t = pickTarget(u, w, p);
        if (t) {
            u.targetId = t.id;
            const d = dist(u, t);
            if (p.kite && u.range >= 3 && d < u.range * p.kite) return { type: 'kite', target: t };
            if (d <= u.range) return { type: 'attack', target: t };
            return { type: 'chase', target: t };
        }
        u.targetId = null;
        if (u.team === 'defender') {
            if (p.intercept) {
                const inv = w.enemies
                    .filter((e) => canSee(u, e, w) && dist(u, e) <= p.aggro * 1.8)
                    .sort((a, b) => (b.carrying ? 1 : 0) - (a.carrying ? 1 : 0) || dist(u, a) - dist(u, b));
                if (inv.length) return { type: 'chase', target: inv[0] };
            }
            if (p.protect) {
                const sq = w.allies.find((a) => a !== u && (a.role === 'Healer' || a.role === 'Ranged/AoE') && dist(u, a) > 4);
                if (sq) return { type: 'move', goal: { x: sq.x, z: sq.z } };
            }
            if (u.home && dist(u, u.home) > 0.8) return { type: 'move', goal: u.home };
            return { type: 'idle' };
        }
        if (p.regroup && !u.carrying && u.role !== 'Tank') {
            const tank = w.allies.find((a) => a.role === 'Tank' && a !== u);
            if (tank && w.enemies.some((e) => dist(e, tank) < 10) && dist(u, tank) > 5) {
                return { type: 'move', goal: { x: tank.x, z: tank.z } };
            }
        }
        return { type: 'objective' };
    }

    return { think, dist, params };
})();
window.AIEngine = AIEngine;
