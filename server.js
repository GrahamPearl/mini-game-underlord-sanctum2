/**
 * Underlord's Sanctum - Node.js + Express + Socket.IO LAN Server (v2)
 * - Serves ./public, persists published dungeons to ./data/dungeons.json
 * - Assigns every Keeper a unique World Map tile (biome derived from tile)
 * - Relays raid results to defenders (online instantly, offline as pending reports)
 */
const express = require('express');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { Server } = require('socket.io');

const PR = require('./public/js/progressionExt.js'); // also loads progressionData.js

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const SNAPSHOT_FILE = path.join(DATA_DIR, 'dungeons.json');

app.use(express.static(PUBLIC_DIR));
app.use(express.json({ limit: '2mb' }));

// --- sound editor ---
const SOUND_DIR = path.join(PUBLIC_DIR, 'assets', 'sounds');
const SOUND_CFG = path.join(PUBLIC_DIR, 'data', 'sounds.json');
app.get('/api/sound-files', (_req, res) =>
    res.json(fs.existsSync(SOUND_DIR) ? fs.readdirSync(SOUND_DIR).filter((f) => /\.(mp3|ogg|wav|m4a)$/i.test(f)) : []));
app.post('/api/sounds', (req, res) => {
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)) return res.sendStatus(403);
    if (!req.body || typeof req.body.events !== 'object') return res.sendStatus(400);
    fs.writeFileSync(SOUND_CFG, JSON.stringify({ events: req.body.events }, null, 2));
    res.sendStatus(204);
});

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const savedDungeons = new Map();
const pendingReports = new Map(); // keeperId -> [report]

const inBounds = (x, z) => Number.isInteger(x) && Number.isInteger(z) && x >= 0 && z >= 0 && x < PR.WORLD.cols && z < PR.WORLD.rows;

function occupiedTiles(exceptId) {
    const s = new Set();
    for (const [id, r] of savedDungeons) if (id !== exceptId) s.add(`${r.wx},${r.wz}`);
    return s;
}
function resolveTile(record) {
    const occ = occupiedTiles(record.keeperId);
    if (!inBounds(record.wx, record.wz) || occ.has(`${record.wx},${record.wz}`)) {
        const t = PR.findFreeTile(occ, inBounds(record.wx, record.wz) ? record.wx : 2, inBounds(record.wx, record.wz) ? record.wz : 2);
        record.wx = t.x; record.wz = t.z;
    }
    record.biome = PR.biomeAt(record.wx, record.wz);
}

if (fs.existsSync(SNAPSHOT_FILE)) {
    try {
        const raw = JSON.parse(fs.readFileSync(SNAPSHOT_FILE, 'utf8'));
        for (const [keeperId, record] of Object.entries(raw)) {
            const rec = { ...record, globalUpgrades: record.globalUpgrades || {}, online: false, socketId: null };
            resolveTile(rec); // separates legacy keepers that all sat on tile (2,2)
            savedDungeons.set(keeperId, rec);
        }
        console.log(`[Snapshot Store] Loaded ${savedDungeons.size} dungeon(s) from disk.`);
    } catch (err) {
        console.warn('[Snapshot Store] Failed to parse dungeons.json:', err.message);
    }
}

function persistSnapshotsToDisk() {
    try {
        const out = {};
        for (const [id, r] of savedDungeons.entries()) {
            out[id] = { ownerHash: r.ownerHash, keeperId: r.keeperId, name: r.name, biome: r.biome, wx: r.wx, wz: r.wz, grid: r.grid, entities: r.entities, globalUpgrades: r.globalUpgrades || {}, warband: r.warband || [], updatedAt: r.updatedAt };
        }
        fs.writeFileSync(SNAPSHOT_FILE, JSON.stringify(out), 'utf8');
    } catch (err) {
        console.error('[Snapshot Store] Error writing dungeons.json:', err.message);
    }
}

function getWorldLobbySummary() {
    return Array.from(savedDungeons.values()).map((d) => {
        const entities = Array.isArray(d.entities) ? d.entities : [];
        const creatures = entities.filter((e) => e.category === 'creatures');
        const treasure = entities.reduce((s, e) => s + (e.goldVal || e.value || 0) + (e.diamondVal || 0) * 2 + (e.expVal || 0), 0);
        let power = 0;
        creatures.forEach((c) => { power += PR.power({ ...c, globalUpgrades: d.globalUpgrades || {} }); });
        return {
            keeperId: d.keeperId, name: d.name, biome: d.biome, wx: d.wx, wz: d.wz,
            online: Boolean(d.online), defenders: creatures.length, power, treasure, updatedAt: d.updatedAt,
            warband: d.warband || [], globalUpgrades: d.globalUpgrades || {}
        };
    });
}


// --- raid integrity ---
const crypto = require('crypto');
const hashKey = (k) => crypto.createHash('sha256').update(String(k)).digest('hex');
const lastRaid = new Map(); // "attacker>target" -> time
function lootCaps(t) {
    const list = t.entities || [];
    const sum = (k, max) => list.reduce((s, e) => s + Math.max(0, Math.min(max, Number(e[k]) || 0)), 0);
    const creatures = list.filter((e) => e.category === 'creatures').length;
    return { g: sum('goldVal', 500) + 80 * creatures, d: sum('diamondVal', 150), exp: sum('expVal', 120) };
}

app.get('/api/world', (_req, res) => res.json({ count: savedDungeons.size, keepers: getWorldLobbySummary() }));

io.on('connection', (socket) => {
    let boundKeeperId = null;
    console.log(`[LAN +] Client connected: ${socket.id}`);
    socket.emit('world_lobby_update', getWorldLobbySummary());

    socket.on('publish_dungeon', (payload) => {
        if (!payload || !payload.keeperId || !Array.isArray(payload.grid)) {
            socket.emit('raid_error', { message: 'Invalid dungeon payload.' });
            return;
        }
        const id = String(payload.keeperId);
        const prev = savedDungeons.get(id);
        const key = typeof payload.ownerKey === 'string' && payload.ownerKey.length >= 16 ? hashKey(payload.ownerKey) : null;
        if (!key || (prev?.ownerHash && prev.ownerHash !== key)) {
            socket.emit('raid_error', { message: 'Publish refused: this dungeon belongs to another player.' });
            return;
        }
        boundKeeperId = id;
        const record = {
            keeperId: boundKeeperId,
            ownerHash: key,
            socketId: socket.id,
            name: String(payload.name || `Keeper_${boundKeeperId.slice(0, 4)}`).slice(0, 32),
            wx: prev ? prev.wx : (Number.isInteger(payload.wx) ? payload.wx : 2),
            wz: prev ? prev.wz : (Number.isInteger(payload.wz) ? payload.wz : 2),
            grid: payload.grid,
            entities: Array.isArray(payload.entities) ? payload.entities : [],
            globalUpgrades: payload.globalUpgrades && typeof payload.globalUpgrades === 'object' ? payload.globalUpgrades : (prev?.globalUpgrades || {}),
            warband: Array.isArray(payload.warband) ? payload.warband.slice(0, 8).map((id) => String(id).slice(0, 40)) : (prev?.warband || []),
            online: true,
            updatedAt: Date.now()
        };
        savedDungeons.set(boundKeeperId, record);
        resolveTile(record);
        persistSnapshotsToDisk();

        socket.emit('realm_assigned', { wx: record.wx, wz: record.wz, biome: record.biome });
        const pend = pendingReports.get(boundKeeperId);
        if (pend && pend.length) {
            pend.forEach((r) => socket.emit('raid_defense_report', r));
            pendingReports.delete(boundKeeperId);
        }
        io.emit('world_lobby_update', getWorldLobbySummary());
        console.log(`[World Map] ${record.name} @ (${record.wx},${record.wz}) ${record.biome}`);
    });

    socket.on('request_dungeon_snapshot', ({ targetKeeperId }) => {
        const target = savedDungeons.get(targetKeeperId);
        if (!target) { socket.emit('raid_error', { message: 'Target dungeon snapshot not found.' }); return; }
        socket.emit('dungeon_snapshot_loaded', {
            keeperId: target.keeperId, name: target.name, biome: target.biome, wx: target.wx, wz: target.wz,
            online: target.online, grid: target.grid, entities: target.entities, globalUpgrades: target.globalUpgrades || {}, warband: target.warband || []
        });
        socket.data.raid = { target: target.keeperId, caps: lootCaps(target), startedAt: 0 };
    });

    socket.on('raid_started', (p = {}) => {
        const raid = socket.data.raid, me = savedDungeons.get(boundKeeperId), target = savedDungeons.get(p.targetKeeperId);
        if (!raid || !me || !target || raid.target !== target.keeperId || target.keeperId === boundKeeperId) return;
        const pair = `${boundKeeperId}>${target.keeperId}`;
        if (Date.now() - (lastRaid.get(pair) || 0) < 30000) {
            socket.emit('raid_error', { message: 'Raid not counted: wait 30s before raiding this Keeper again.' });
            return;
        }
        lastRaid.set(pair, Date.now());
        raid.startedAt = Date.now();
        if (target.online && target.socketId) {
            io.to(target.socketId).emit('under_attack_alert', {
                attackerName: me.name,
                warband: (Array.isArray(p.warband) ? p.warband : []).slice(0, 8).map(String),
                globalUpgrades: me.globalUpgrades || {}
            });
        }
    });

    socket.on('raid_completed', (p = {}) => {
        const target = savedDungeons.get(p.targetKeeperId);
        const raid = socket.data.raid;
        if (!target) return;
        if (!raid || raid.target !== target.keeperId || !raid.startedAt) {
            socket.emit('raid_error', { message: 'Raid not verified, so the defender was not charged.' });
            return;
        }
        raid.startedAt = 0; // one report per raid
        const num = (v, max) => Math.round(Math.max(0, Math.min(max, Number(v) || 0)));
        const survivors = Array.isArray(p.defendersSurvived) ? p.defendersSurvived.map(String).slice(0, 64) : [];
        // Persist veterancy on the saved snapshot
        (target.entities || []).forEach((e) => {
            if (e.category === 'creatures' && survivors.includes(e.id)) e.raidsSurvived = (e.raidsSurvived || 0) + 1;
        });
        persistSnapshotsToDisk();
        const report = {
            attackerName: savedDungeons.get(boundKeeperId)?.name || 'Unknown Keeper',
            stolenGold: num(p.stolenGold, raid.caps.g), stolenDiamonds: num(p.stolenDiamonds, raid.caps.d), stolenExp: num(p.stolenExp, raid.caps.exp),
            defenseBounty: num(p.defenseBounty, 80 * num(p.invadersSlain, 8)), invadersSlain: num(p.invadersSlain, 8), survivors
        };
        if (target.online && target.socketId) io.to(target.socketId).emit('raid_defense_report', report);
        else {
            const list = pendingReports.get(target.keeperId) || [];
            list.push(report);
            pendingReports.set(target.keeperId, list.slice(-20));
        }
    });

    socket.on('disconnect', () => {
        if (boundKeeperId && savedDungeons.has(boundKeeperId)) {
            const r = savedDungeons.get(boundKeeperId);
            if (r.socketId === socket.id) { r.online = false; r.socketId = null; }
            persistSnapshotsToDisk();
            io.emit('world_lobby_update', getWorldLobbySummary());
        }
        console.log(`[LAN -] Client disconnected: ${socket.id}`);
    });
});

server.listen(PORT, '0.0.0.0', () => {
    const lanIp = Object.values(os.networkInterfaces()).flat().find((i) => i && i.family === 'IPv4' && !i.internal)?.address;
    console.log('==========================================================');
    console.log(" Underlord's Sanctum - LAN Server Running");
    console.log(` Local URL:   http://localhost:${PORT}`);
    if (lanIp) console.log(` Network URL: http://${lanIp}:${PORT}`);
    console.log(' Tip: second player on same PC => http://localhost:' + PORT + '/?player=2');
    console.log('==========================================================');
});
