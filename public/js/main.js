/**
 * Underlord's Sanctum - Game Engine v2 (main.js)
 * 3D builder, 3-resource economy, progression (levels, AI scripts, Armory gear),
 * AI-driven raid simulation, sending creatures to invade other realms, LAN + 3D world map.
 */
const PR = ProgressionRegistry;
const GRID_SIZE = 20, TILE_SIZE = 2.0, HALF_WORLD = (GRID_SIZE * TILE_SIZE) / 2;
const TILE = { SOLID_ROCK: 0, DIRT: 1, FLOOR: 2, TREASURY: 3, LAIR: 4, HEART: 5, PORTAL: 6, MANA_VAULT: 7, LIBRARY: 8, ARMORY: 9 };

const $ = (id) => document.getElementById(id);
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtCost = (c) => [c.gold ? c.gold + 'g' : '', c.diamonds ? c.diamonds + 'd' : '', c.exp ? c.exp + 'exp' : ''].filter(Boolean).join(' ') || 'Free';

const TOOLS = {
  terrain: [
    { id: 'dig', name: 'Dig Dirt', cost: 10, icon: '⛏️', desc: 'Carve dirt wall into floor' },
    { id: 'wall', name: 'Dirt Wall', cost: 25, icon: '🧱', desc: 'Build earth wall' },
    { id: 'floor', name: 'Stone Floor', cost: 15, icon: '⬛', desc: 'Standard dungeon floor' },
    { id: 'treasury', name: 'Treasury', cost: 60, icon: '🟨', desc: '+5g/sec & +250g cap' },
    { id: 'mana_vault', name: 'Mana Vault', cost: 80, icon: '🔷', desc: '+3d/sec & +150d cap' },
    { id: 'library', name: 'Library', cost: 80, icon: '📚', desc: '+2exp/sec & +120exp cap' },
    { id: 'armory', name: 'Armory', cost: 90, icon: '⚒️', desc: 'Forge & store defender gear (+6 slots)' },
    { id: 'lair', name: 'Lair', cost: 40, icon: '🟥', desc: 'Defender resting chamber' },
    { id: 'door', name: 'Lockable Door', cost: 75, icon: '🚪', desc: 'Click placed door to Lock/Unlock' },
    { id: 'heart', name: 'Dungeon Heart', cost: 0, icon: '💜', desc: 'Relocate Dungeon Heart' },
    { id: 'portal', name: 'Hero Portal', cost: 0, icon: '🌀', desc: 'Relocate Hero Entrance' },
  ],
  creatures: [
    { id: 'inspect', name: 'Inspect', cost: 0, icon: '🔍', desc: 'Click a defender to manage it' },
    { id: 'erase_entity', name: 'Dismiss', cost: 0, icon: '❌' },
  ],
  loot_traps: [
    { id: 'gold_chest', name: 'Gold Chest', cost: 400, goldVal: 500, icon: '🧰' },
    { id: 'diamond_node', name: 'Diamond Cluster', cost: 350, diamondVal: 150, icon: '💎' },
    { id: 'knowledge_tome', name: 'Arcane Tome', cost: 350, expVal: 120, icon: '📖' },
    { id: 'spike_trap', name: 'Spike Trap', cost: 140, damage: 55, cooldown: 5, icon: '🗡️' },
    { id: 'frost_trap', name: 'Frost Trap', cost: 180, damage: 30, cooldown: 6, icon: '❄️' },
    { id: 'blast_trap', name: 'Blast Rune', cost: 260, damage: 115, cooldown: 9, icon: '💥' },
    { id: 'erase_entity', name: 'Remove', cost: 0, icon: '❌' },
  ],
};

const RAIDER_CATALOG = [
  { id: 'paladin', name: 'Royal Paladin', role: 'Tank', cost: 240, icon: '🛡️', hp: 280, atk: 26, speed: 2.1, range: 1.5, armor: 0.1, color: 0x3b82f6 },
  { id: 'priestess', name: 'High Priestess', role: 'Healer', cost: 220, icon: '✨', hp: 130, atk: 22, speed: 2.4, range: 4.5, armor: 0, color: 0xf472b6 },
  { id: 'wizard', name: 'Battle Wizard', role: 'Ranged/AoE', cost: 280, icon: '🔮', hp: 120, atk: 36, speed: 2.3, range: 4.8, armor: 0, color: 0x6366f1 },
  { id: 'rogue', name: 'Shadow Rogue', role: 'Thief/Stealer', cost: 190, icon: '🥷', hp: 125, atk: 24, speed: 3.5, range: 1.4, armor: 0, color: 0x10b981 },
  { id: 'dwarf_sapper', name: 'Dwarf Sapper', role: 'Sapper', cost: 230, icon: '🪓', hp: 195, atk: 34, speed: 2.5, range: 1.5, armor: 0.05, color: 0xf59e0b },
];

const SPELL_CATALOG = [
  { id: 'lightning', name: 'Lightning Bolt', expCost: 60, manaCost: 35, icon: '⚡', desc: '95 dmg to enemy unit' },
  { id: 'heal', name: 'Divine Mend', expCost: 50, manaCost: 30, icon: '💚', desc: 'Heal allies +90 HP' },
  { id: 'haste', name: 'Arcane Haste', expCost: 70, manaCost: 40, icon: '💨', desc: 'Boost ally speed 6s' },
  { id: 'freeze', name: 'Frost Nova', expCost: 80, manaCost: 45, icon: '🧊', desc: 'Freeze enemies 4s' },
  { id: 'recall', name: 'Blink / Recall', expCost: 90, manaCost: 50, icon: '🌀', desc: 'Teleport allies to target tile' },
  { id: 'meteor', name: 'Meteor Strike', expCost: 130, manaCost: 85, icon: '☄️', desc: '140 AoE damage' },
];

const BIOME_COLORS = { 'Volcanic Basalt': '#5a2222', 'Mossy Cavern': '#1d4a2e', 'Crystal Wastes': '#22407a', 'Frost Peaks': '#4a5f78' };
const GLOBAL_UPGRADE_CATALOG = [
  { id: 'hardened_hide', name: 'Hardened Hide', icon: '🛡️', desc: '+4% max HP per rank for every creature.', maxLevel: 3, stat: 'hp', step: 0.04, costs: [{ gold: 450 }, { gold: 800, diamonds: 20 }, { gold: 1300, diamonds: 50 }] },
  { id: 'honed_weapons', name: 'Honed Weapons', icon: '⚔️', desc: '+4% attack per rank for every creature.', maxLevel: 3, stat: 'atk', step: 0.04, costs: [{ gold: 500 }, { gold: 900, diamonds: 25 }, { gold: 1450, diamonds: 60 }] },
  { id: 'fleetfoot_training', name: 'Fleetfoot Training', icon: '👣', desc: '+3% movement speed per rank for every creature.', maxLevel: 3, stat: 'speed', step: 0.03, costs: [{ gold: 400 }, { gold: 750, diamonds: 20 }, { gold: 1200, diamonds: 45 }] },
  { id: 'warding_runes', name: 'Warding Runes', icon: '🔰', desc: '+0.03 armor per rank for every creature (armor cap 75%).', maxLevel: 3, stat: 'armor', step: 0.03, costs: [{ gold: 550 }, { gold: 950, diamonds: 30 }, { gold: 1550, diamonds: 70 }] },
];

// ---------------------------------------------------------------- profile / state
const PROFILE = new URLSearchParams(location.search).get('player') || 'default';
const LS = (k) => `dk_${PROFILE}_${k}`;
let _kid = localStorage.getItem(LS('keeper_id'));
if (!_kid) { _kid = 'keeper_' + Math.random().toString(36).slice(2, 8); localStorage.setItem(LS('keeper_id'), _kid); }
let _kname = localStorage.getItem(LS('keeper_name'));
if (!_kname) { _kname = 'Underlord_' + Math.floor(100 + Math.random() * 900); localStorage.setItem(LS('keeper_name'), _kname); }

let state = {
  keeperId: _kid, keeperName: _kname, biome: 'Volcanic Basalt', wx: 2, wz: 2,
  gold: 2500, diamonds: 120, exp: 150, totalExpEarned: 150,
  activeCategory: 'terrain', selectedTool: 'dig',
  unlockedSpells: ['lightning', 'heal'], activeSpell: null,
  grid: [], entities: [],
  hiredWarband: ['paladin', 'priestess', 'rogue', 'dwarf_sapper'],
  raiderAI: {}, // role -> purchased AI level for hired raiders
  unlockedCreatures: ['bile_demon', 'dark_cleric', 'warlock', 'shadow_thief', 'goblin_sapper'],
  armoryInventory: ['serrated_hellblade', 'wardens_keyring'], globalUpgrades: {},
  worldPeers: [], activeTargetKeeperId: null, viewingForeign: false, homeSave: null, foreignName: '', foreignBiome: '',
  isRaiding: false, raidUnits: [], raidInfo: null, raidStats: null, raidTime: 0, raidDrops: [],
  particles: [], projectiles: [], hoveredTile: null, dirty: false, openDefenderId: null,
};

let socket = null;
let scene, camera, renderer, controls, raycaster, mouse, cursorMesh, groundPlane;
let tileMeshes = [], entityMeshes = new Map(), raidUnitMeshes = new Map(), raidDropMeshes = new Map(), textures = {};
let clock = new THREE.Clock(), keysPressed = {}, resourceAccum = 0, saveAccum = 0;
let cameraTransition = null;
let raidFogGroup = null, raidFogMeshes = [], raidOrderMarker = null, hazardMarker = null;
let rivalRaidTimer = 130 + Math.random() * 90, raidVisibilityAccum = 0, rosterVisibilityKey = '';

// ---------------------------------------------------------------- home-realm helpers
const homeGrid = () => (state.viewingForeign ? state.homeSave.grid : state.grid);
const homeEntities = () => (state.viewingForeign ? state.homeSave.entities : state.entities);
const homeCreatures = () => homeEntities().filter((e) => e.category === 'creatures');
const isWounded = (e) => e.woundedUntil && Date.now() < e.woundedUntil;
const ulevel = () => PR.getUnderlordLevel(state.totalExpEarned);
const canAfford = (c) => state.gold >= (c.gold || 0) && state.diamonds >= (c.diamonds || 0) && state.exp >= (c.exp || 0);
function pay(c) { state.gold -= c.gold || 0; state.diamonds -= c.diamonds || 0; state.exp -= c.exp || 0; state.dirty = true; updateResourceHUD(); }
const armoryCount = () => state.grid.flat().filter((t) => t === TILE.ARMORY).length;
const creatureStats = (ent) => PR.computeEffectiveStats({ ...ent, globalUpgrades: state.globalUpgrades });

// ---------------------------------------------------------------- save / load
function saveGame() {
  if (!state.grid.length) return;
  try {
    localStorage.setItem(LS('save'), JSON.stringify({
      v: 2, gold: state.gold, diamonds: state.diamonds, exp: state.exp, totalExpEarned: state.totalExpEarned,
      unlockedSpells: state.unlockedSpells, unlockedCreatures: state.unlockedCreatures, armoryInventory: state.armoryInventory,
      globalUpgrades: state.viewingForeign ? state.homeSave.globalUpgrades : state.globalUpgrades,
      raiderAI: state.raiderAI, hiredWarband: state.hiredWarband, wx: state.wx, wz: state.wz, biome: state.biome,
      grid: homeGrid(), entities: homeEntities(),
    }));
  } catch (e) { /* storage full / unavailable */ }
}
function loadGame() {
  try {
    const s = JSON.parse(localStorage.getItem(LS('save')) || 'null');
    if (!s || s.v !== 2 || !Array.isArray(s.grid)) return false;
    ['gold', 'diamonds', 'exp', 'totalExpEarned', 'unlockedSpells', 'unlockedCreatures', 'armoryInventory', 'globalUpgrades', 'raiderAI', 'hiredWarband', 'wx', 'wz', 'biome']
      .forEach((k) => { if (s[k] !== undefined) state[k] = s[k]; });
    if (!state.globalUpgrades || typeof state.globalUpgrades !== 'object' || Array.isArray(state.globalUpgrades)) state.globalUpgrades = {};
    state.grid = s.grid; state.entities = s.entities || [];
    return true;
  } catch (e) { return false; }
}

// ---------------------------------------------------------------- socket / LAN
function initSocketLAN() {
  if (typeof io === 'undefined') { updateLanBadge(false, 'Standalone Mode'); state.worldPeers = mergeWorldPeers([]); renderWorldMaps(); renderLanPeerList(); return; }
  state.worldPeers = mergeWorldPeers([]); renderWorldMaps(); renderLanPeerList();
  socket = io();
  socket.on('connect', () => { updateLanBadge(true, 'LAN Connected'); publishMyDungeon(true); });
  socket.on('disconnect', () => { updateLanBadge(false, 'Offline Mode'); state.worldPeers = mergeWorldPeers([]); renderWorldMaps(); renderLanPeerList(); });
  socket.on('realm_assigned', ({ wx, wz, biome }) => {
    state.wx = wx; state.wz = wz; state.biome = biome;
    updateHudBiome(); renderWorldMaps(); WorldMap3D.refresh();
  });
  socket.on('world_lobby_update', (peers) => {
    state.worldPeers = mergeWorldPeers(Array.isArray(peers) ? peers : []);
    renderWorldMaps(); renderLanPeerList(); WorldMap3D.refresh();
  });
  socket.on('dungeon_snapshot_loaded', (doc) => loadRealm(doc));
  socket.on('under_attack_alert', (d) => {
 window.SFX?.play('raided_alarm');
    const name = d.attackerName || 'A neighboring Keeper';
    showToast(`🚨 ${name} is raiding your dungeon!`);
    addLog(`🚨 INCOMING PLAYER RAID: ${name}. Full visibility is enabled; click tiles to rally defenders and use spells.`, 'text-red-400 font-bold');
    if (!state.isRaiding && !state.viewingForeign) startRaidSimulation({ rival: { name, warband: d.warband || [], globalUpgrades: d.globalUpgrades || {}, networkRaid: true } });
  });
  socket.on('raid_defense_report', (r) => applyDefenseReport(r));
  socket.on('raid_error', ({ message }) => showToast(message || 'LAN Raid Error'));
}
function updateLanBadge(on, label) {
  const dot = $('lan-status-dot'), txt = $('lan-status-text');
  if (dot) dot.className = `inline-block w-2 h-2 rounded-full ${on ? 'bg-emerald-400' : 'bg-amber-500'}`;
  if (txt) txt.textContent = label;
}
function updateHudBiome() {
  const el = $('hud-biome-label');
  if (el) el.innerHTML = `<span>Biome: ${esc(state.biome)}</span><span>Coords: (${state.wx}, ${state.wz})</span>`;
}
/** Publish only creatures that are home & healthy: sent/wounded creatures cannot defend. */
function ownerKey() {
  let k = localStorage.getItem(LS('ownerKey'));
  if (!k) { k = Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => n.toString(36)).join(''); localStorage.setItem(LS('ownerKey'), k); }
  return k;
}
function publishMyDungeon(silent = false) {
  const ents = homeEntities().filter((e) => !(e.category === 'creatures' && (e.deployed || isWounded(e))));
  const payload = { keeperId: state.keeperId, name: state.keeperName, biome: state.biome, wx: state.wx, wz: state.wz, grid: homeGrid(), entities: ents,
    globalUpgrades: state.viewingForeign ? state.homeSave.globalUpgrades : state.globalUpgrades, warband: state.hiredWarband };
  if (!socket || !socket.connected) {
    window.OfflineEngine?.publishLocalSnapshot({ ...payload, keeperId: state.keeperId, keeperName: state.keeperName });
    state.worldPeers = mergeWorldPeers([]); renderWorldMaps(); renderLanPeerList();
    if (!silent) showToast('Dungeon published to local World Map.');
    return;
  }
  socket.emit('publish_dungeon', { ...payload, ownerKey: ownerKey() });
  state.dirty = false;
  if (!silent) { showToast('Dungeon published to LAN & World Map!'); addLog('📡 Published dungeon snapshot.', 'text-emerald-300'); }
}
function requestRaidTarget(id) {
  const localSnapshot = window.OfflineEngine?.getSnapshot(id);
  if (localSnapshot && (String(id).startsWith('npc_') || !socket || !socket.connected)) return loadRealm(localSnapshot);
  if (!socket || !socket.connected) return showToast('That dungeon snapshot is unavailable offline.');
  socket.emit('request_dungeon_snapshot', { targetKeeperId: id });
}

function mergeWorldPeers(livePeers) {
  const live = (livePeers || []).filter((p) => p.keeperId !== state.keeperId && !String(p.keeperId).startsWith('npc_'));
  if (!window.OfflineEngine) return live;
  const liveIds = new Set(live.map((p) => p.keeperId));
  const snapshots = Object.values(window.OfflineEngine.loadSnapshots()).filter((d) => d.keeperId !== state.keeperId && !liveIds.has(d.keeperId));
  const occupied = new Set(live.map((p) => `${p.wx},${p.wz}`));
  occupied.add(`${state.wx},${state.wz}`);
  const defaults = snapshots.map((d) => {
    if (!Number.isInteger(d.wx) || !Number.isInteger(d.wz) || d.wx < 0 || d.wx >= PR.WORLD.cols || d.wz < 0 || d.wz >= PR.WORLD.rows || occupied.has(`${d.wx},${d.wz}`)) {
      const candidates = [];
      for (let z = 0; z < PR.WORLD.rows; z++) for (let x = 0; x < PR.WORLD.cols; x++) {
        if (!occupied.has(`${x},${z}`) && PR.biomeAt(x, z) === d.biome) candidates.push({ x, z, distance: Math.abs(x - (d.wx || 0)) + Math.abs(z - (d.wz || 0)) });
      }
      candidates.sort((a, b) => a.distance - b.distance);
      const t = candidates[0] || PR.findFreeTile(occupied, Number.isInteger(d.wx) ? d.wx : 1, Number.isInteger(d.wz) ? d.wz : 1);
      window.OfflineEngine.moveSnapshot(d.keeperId, t.x, t.z, PR.biomeAt(t.x, t.z)); d.wx = t.x; d.wz = t.z; d.biome = PR.biomeAt(t.x, t.z);
    }
    occupied.add(`${d.wx},${d.wz}`);
    const creatures = (d.entities || []).filter((e) => e.category === 'creatures');
    return { keeperId: d.keeperId, name: d.name, biome: d.biome, wx: d.wx, wz: d.wz, online: false, isDefault: String(d.keeperId).startsWith('npc_'), globalUpgrades: d.globalUpgrades || {},
      defenders: creatures.length, warband: d.warband || [], power: creatures.reduce((sum, c) => sum + PR.power({ ...c, globalUpgrades: d.globalUpgrades || {} }), 0),
      treasure: (d.entities || []).reduce((sum, e) => sum + (e.goldVal || 0) + (e.diamondVal || 0) * 2 + (e.expVal || 0), 0) };
  });
  return [...live, ...defaults];
}
function applyDefenseReport(r) {
  window.SFX?.play('raided_report');
  state.gold = Math.max(0, state.gold - (r.stolenGold || 0));
  state.diamonds = Math.max(0, state.diamonds - (r.stolenDiamonds || 0));
  state.exp = Math.max(0, state.exp - (r.stolenExp || 0));
  state.gold += r.defenseBounty || 0;
  const xp = (r.invadersSlain || 0) * 10;
  state.exp += xp; state.totalExpEarned += xp;
  (r.survivors || []).forEach((id) => { const e = homeEntities().find((x) => x.id === id); if (e) e.raidsSurvived = (e.raidsSurvived || 0) + 1; });
  addLog(`🛡️ ${r.attackerName} raided you: lost ${r.stolenGold}g/${r.stolenDiamonds}d/${r.stolenExp}exp; your defenders slew ${r.invadersSlain || 0} (+${r.defenseBounty || 0}g bounty).`, 'text-orange-300 font-bold');
  showToast(`Defence report from ${r.attackerName}`);
  state.dirty = true; updateResourceHUD(); refreshPanels(); publishMyDungeon(true);
}

// ---------------------------------------------------------------- realm switching (invade / return home)
function loadRealm(doc) {
  if (state.isRaiding) stopRaidSimulation(true);

  clearRaidVisuals();
  if (!state.viewingForeign) state.homeSave = { grid: state.grid, entities: state.entities, globalUpgrades: state.globalUpgrades };
  state.viewingForeign = true; state.activeTargetKeeperId = doc.keeperId; state.foreignName = doc.name;
  state.foreignBiome = doc.biome || PR.biomeAt(doc.wx || 0, doc.wz || 0);
  state.grid = JSON.parse(JSON.stringify(doc.grid)); state.entities = JSON.parse(JSON.stringify(doc.entities || []));
  state.globalUpgrades = { ...(doc.globalUpgrades || {}) };
  rebuildEntire3DScene(); updateResourceHUD(); refreshPanels();
  focusDungeonEntrance();
  applyPreviewFog();
  $('home-btn')?.classList.remove('hidden');
  closeModal('lan-modal');
  showToast(`Loaded ${doc.name}'s dungeon (${doc.online ? 'ONLINE' : 'OFFLINE SNAPSHOT'})`);
  const warband = (doc.warband || []).map((id) => RAIDER_CATALOG.find((r) => r.id === id)?.name || id).join(', ');
  addLog(`🗺️ ${doc.name}'s ${doc.biome} realm. Rival Warband: ${warband || 'unknown'}. Select creatures to Send, then LAUNCH RAID!`, 'text-amber-300 font-bold');
}
function focusHeart() {
  for (let z = 0; z < GRID_SIZE; z++) for (let x = 0; x < GRID_SIZE; x++)
    if (state.grid[z][x] === TILE.HEART) { const p = gridToWorld(x, z); return focusCameraAt(p.x, p.z, { distance: 16, elevation: 0.9 }); }
}
function returnHome() {
  if (!state.viewingForeign) return;
  if (state.isRaiding) stopRaidSimulation(true);
  clearRaidVisuals(); state.previewVisible = null;
  const home = state.homeSave;
  state.grid = home.grid; state.entities = home.entities; state.globalUpgrades = home.globalUpgrades || {};
  state.homeSave = null; state.viewingForeign = false; state.activeTargetKeeperId = null; state.foreignBiome = '';
  rosterVisibilityKey = '';
  rebuildEntire3DScene(); updateResourceHUD(); refreshPanels(); focusHeart();
  $('home-btn')?.classList.add('hidden');
  showToast('Returned to your Sanctum');
}
/** Usable at any time from the map / lobby / HUD. */
function editMyDungeon() {
  closeModal('lan-modal'); closeModal('defender-modal');
  if (state.viewingForeign) returnHome();
  else if (state.isRaiding && state.raidInfo?.inbound) { showToast('Your dungeon is under attack — defend it first!'); return; }
  else if (state.isRaiding) stopRaidSimulation();
  state.activeSpell = null; state.activeCategory = 'terrain'; state.selectedTool = 'dig';
  renderToolbar(); renderSpellbook(); focusHeart();
  showToast('Build mode: sculpt rooms, place defenders, traps & loot.');
}
// ---------------------------------------------------------------- economy
function getResourceStats() {
  const g = homeGrid(), ents = homeEntities();
  let tr = 0, mv = 0, lib = 0;
  for (let z = 0; z < GRID_SIZE; z++) for (let x = 0; x < GRID_SIZE; x++) {
    const t = g[z][x];
    if (t === TILE.TREASURY) tr++; else if (t === TILE.MANA_VAULT) mv++; else if (t === TILE.LIBRARY) lib++;
  }
  const sum = (k) => ents.reduce((s, e) => s + (e[k] || 0), 0);
  return {
    goldRate: tr * 5, goldCap: 2500 + tr * 250 + sum('goldVal'),
    diamondRate: mv * 3, diamondCap: 150 + mv * 150 + sum('diamondVal'),
    expRate: lib * 2, expCap: 150 + lib * 120 + sum('expVal'),
  };
}
function tickResources(dt) {
  resourceAccum += dt;
  if (resourceAccum >= 1.0) {
    const ticks = Math.floor(resourceAccum); resourceAccum -= ticks;
    const r = getResourceStats();
    const grow = (cur, rate, cap) => (cur >= cap ? cur : Math.min(cap, cur + rate * ticks));
    state.gold = grow(state.gold, r.goldRate, r.goldCap);
    state.diamonds = grow(state.diamonds, r.diamondRate, r.diamondCap);
    const before = state.exp; state.exp = grow(state.exp, r.expRate, r.expCap);
    state.totalExpEarned += Math.max(0, state.exp - before);
    updateResourceHUD(); refreshLevelBadge();
  }
}
function updateResourceHUD() {
  const r = getResourceStats();
  const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
  set('gold-rate', `+${r.goldRate}/s`); set('gold-display', `${Math.floor(state.gold).toLocaleString()} / ${r.goldCap.toLocaleString()}`);
  set('diamond-rate', `+${r.diamondRate}/s`); set('diamond-display', `${Math.floor(state.diamonds)} / ${r.diamondCap}`);
  set('exp-rate', `+${r.expRate}/s`); set('exp-display', `${Math.floor(state.exp)} / ${r.expCap}`);
}
function refreshLevelBadge() {
  const l = ulevel(), el = $('level-badge');
  if (el) el.textContent = `Lv.${l.level} ${l.title} · Defenders ${homeCreatures().length}/${l.maxDefenders}`;
}

// ---------------------------------------------------------------- textures & three.js
function generateProceduralTextures() {
  const makeTex = (fn, size = 128) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    fn(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  };
  const framed = (bg, line) => makeTex((x, s) => { x.fillStyle = bg; x.fillRect(0, 0, s, s); x.strokeStyle = line; x.lineWidth = 6; x.strokeRect(6, 6, s - 12, s - 12); });
  textures.floor = makeTex((x, s) => { x.fillStyle = '#24202a'; x.fillRect(0, 0, s, s); x.strokeStyle = '#141118'; x.lineWidth = 4; x.strokeRect(2, 2, s - 4, s - 4); });
  textures.dirt = makeTex((x, s) => { x.fillStyle = '#4a3525'; x.fillRect(0, 0, s, s); for (let i = 0; i < 90; i++) { x.fillStyle = i % 2 ? '#5c4330' : '#382619'; x.fillRect(Math.random() * s, Math.random() * s, 8, 8); } });
  textures.rock = makeTex((x, s) => { x.fillStyle = '#18181b'; x.fillRect(0, 0, s, s); x.strokeStyle = '#09090b'; x.lineWidth = 5; x.strokeRect(0, 0, s, s); });
  textures.treasury = framed('#2e2412', '#f59e0b');
  textures.mana_vault = framed('#0f2936', '#22d3ee');
  textures.library = framed('#261438', '#c084fc');
  textures.lair = framed('#3b1219', '#991b1b');
  textures.armory = makeTex((x, s) => {
    x.fillStyle = '#2f3237'; x.fillRect(0, 0, s, s); x.strokeStyle = '#cd7f32'; x.lineWidth = 6; x.strokeRect(6, 6, s - 12, s - 12);
    x.fillStyle = '#9ca3af'; x.fillRect(40, 70, 48, 14); x.fillRect(52, 84, 24, 18); x.fillRect(34, 60, 60, 10);
  });
}

function initThreeJS() {
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x09070d); scene.fog = new THREE.FogExp2(0x09070d, 0.015);
  camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 200); camera.position.set(0, 28, 25);
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true;
  $('canvas-container').appendChild(renderer.domElement);
  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.07; controls.maxPolarAngle = Math.PI / 2.2; controls.minDistance = 4; controls.maxDistance = 55;
  controls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
  scene.add(new THREE.AmbientLight(0x52486b, 0.85));
  const dl = new THREE.DirectionalLight(0xffdcb0, 0.9); dl.position.set(16, 32, 18); dl.castShadow = true; scene.add(dl);
  raycaster = new THREE.Raycaster(); mouse = new THREE.Vector2(); groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  cursorMesh = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 1.01, 0.22, TILE_SIZE * 1.01), new THREE.MeshBasicMaterial({ color: 0xf5c542, transparent: true, opacity: 0.45 }));
  cursorMesh.visible = false; scene.add(cursorMesh);
  generateProceduralTextures();
  if (loadGame()) rebuildEntire3DScene(); else resetDefaultDungeon();
  setupInputEvents();
}

const gridToWorld = (gx, gz) => ({ x: (gx - GRID_SIZE / 2 + 0.5) * TILE_SIZE, z: (gz - GRID_SIZE / 2 + 0.5) * TILE_SIZE });
function worldToGrid(wx, wz) {
  const gx = Math.floor((wx + HALF_WORLD) / TILE_SIZE), gz = Math.floor((wz + HALF_WORLD) / TILE_SIZE);
  return gx >= 0 && gx < GRID_SIZE && gz >= 0 && gz < GRID_SIZE ? { x: gx, z: gz } : null;
}
function transitionCamera(target, position, duration = 0.65) {
  cameraTransition = { fromTarget: controls.target.clone(), fromPosition: camera.position.clone(), target: target.clone(), position: position.clone(), elapsed: 0, duration };
}
function focusCameraAt(x, z, options = {}) {
  const target = new THREE.Vector3(x, options.targetY ?? 0.55, z);
  const distance = options.distance ?? 12, elevation = options.elevation ?? 0.55, yaw = options.yaw ?? 0;
  const horizontal = distance * Math.cos(elevation);
  const position = target.clone().add(new THREE.Vector3(Math.sin(yaw) * horizontal, distance * Math.sin(elevation), Math.cos(yaw) * horizontal));
  transitionCamera(target, position);
}
function focusOnCreature(id) {
  const ent = state.entities.find((e) => e.id === id && e.category === 'creatures');
  if (!ent) return;
  const pos = gridToWorld(ent.x, ent.z);
  focusCameraAt(pos.x, pos.z, { distance: 8, elevation: 0.44, targetY: 0.8 });
}
function focusDungeonEntrance() {
  let door = state.entities.find((e) => e.type === 'door');
  if (!door) {
    for (let z = 0; z < GRID_SIZE && !door; z++) for (let x = 0; x < GRID_SIZE; x++) if (state.grid[z][x] === TILE.PORTAL) { door = { x, z }; break; }
  }
  if (!door) return;
  const heart = (() => { for (let z = 0; z < GRID_SIZE; z++) for (let x = 0; x < GRID_SIZE; x++) if (state.grid[z][x] === TILE.HEART) return { x, z }; return null; })();
  const d = gridToWorld(door.x, door.z), h = heart ? gridToWorld(heart.x, heart.z) : { x: d.x, z: d.z - 1 };
  const dx = h.x - d.x, dz = h.z - d.z, len = Math.hypot(dx, dz) || 1;
  const target = new THREE.Vector3(d.x, 0.75, d.z);
  const position = new THREE.Vector3(d.x - dx / len * 8, 7, d.z - dz / len * 8);
  transitionCamera(target, position, 0.9);
}

function resetDefaultDungeon() {
  if (state.viewingForeign) returnHome();
  if (state.isRaiding) stopRaidSimulation();
  state.activeTargetKeeperId = null;
  state.grid = Array.from({ length: GRID_SIZE }, (_, z) => Array.from({ length: GRID_SIZE }, (_, x) =>
    (x === 0 || x === GRID_SIZE - 1 || z === 0 || z === GRID_SIZE - 1) ? TILE.SOLID_ROCK : TILE.DIRT));
  const carve = (x1, z1, x2, z2, t) => { for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) state.grid[z][x] = t; };
  carve(8, 2, 11, 5, TILE.FLOOR); state.grid[2][9] = TILE.PORTAL;
  carve(9, 5, 10, 14, TILE.FLOOR);
  carve(5, 8, 7, 11, TILE.TREASURY); carve(12, 8, 14, 10, TILE.MANA_VAULT); carve(12, 11, 14, 13, TILE.LIBRARY);
  carve(7, 14, 12, 17, TILE.FLOOR); state.grid[16][9] = TILE.HEART;
  const mkC = (type, x, z) => ({ id: uid(), category: 'creatures', type, x, z, level: 1, aiLevel: 0, raidsSurvived: 0, equipment: { weapon: null, relic: null, relic2: null } });
  state.entities = [
    { id: uid(), category: 'terrain', type: 'door', x: 9, z: 6, locked: true, hp: 160, maxHp: 160 },
    { id: uid(), category: 'loot_traps', type: 'gold_chest', x: 6, z: 9, goldVal: 500 },
    { id: uid(), category: 'loot_traps', type: 'diamond_node', x: 13, z: 9, diamondVal: 150 },
    { id: uid(), category: 'loot_traps', type: 'knowledge_tome', x: 13, z: 12, expVal: 120 },
    { id: uid(), category: 'loot_traps', type: 'spike_trap', x: 9, z: 8, damage: 55, cooldown: 5, armTimer: 0, cdTimer: 0 },
    mkC('bile_demon', 9, 13), mkC('dark_cleric', 10, 14), mkC('warlock', 8, 14),
  ];
  state.dirty = true;
  rebuildEntire3DScene(); updateResourceHUD(); refreshPanels();
}

function rebuildEntire3DScene() {
  tileMeshes.flat().forEach((m) => m && scene.remove(m));
  tileMeshes = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
  for (let z = 0; z < GRID_SIZE; z++) for (let x = 0; x < GRID_SIZE; x++) updateTileMesh(x, z);
  entityMeshes.forEach((m) => scene.remove(m)); entityMeshes.clear();
  state.entities.forEach(spawnEntityMesh);
}

function updateTileMesh(x, z) {
  if (tileMeshes[z][x]) scene.remove(tileMeshes[z][x]);
  const t = state.grid[z][x], pos = gridToWorld(x, z), isWall = t === TILE.SOLID_ROCK || t === TILE.DIRT;
  const group = new THREE.Group(); group.position.set(pos.x, 0, pos.z);
  const texMap = { [TILE.SOLID_ROCK]: textures.rock, [TILE.DIRT]: textures.dirt, [TILE.FLOOR]: textures.floor, [TILE.TREASURY]: textures.treasury,
    [TILE.MANA_VAULT]: textures.mana_vault, [TILE.LIBRARY]: textures.library, [TILE.LAIR]: textures.lair, [TILE.ARMORY]: textures.armory };
  const box = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.99, isWall ? 2.1 : 0.3, TILE_SIZE * 0.99),
    new THREE.MeshStandardMaterial({ map: texMap[t] || textures.floor, roughness: 0.75 }));
  box.position.y = isWall ? 1.05 : -0.15; box.castShadow = isWall; box.receiveShadow = true; group.add(box);
  if (t === TILE.HEART) {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 0.9 }));
    c.position.y = 1.25; group.add(c); group.userData.animated = c;
  } else if (t === TILE.PORTAL) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.09, 8, 20), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    r.position.y = 1.05; group.add(r); group.userData.animated = r;
  }
  scene.add(group); tileMeshes[z][x] = group;
}

function createCreatureModel(type, color, role) {
  const g = new THREE.Group();
  const mat = (c, metalness = 0.05, roughness = 0.8) => new THREE.MeshStandardMaterial({ color: c, metalness, roughness });
  const skin = mat(color), cloth = mat(role === 'Tank' ? 0x29252b : role === 'Healer' ? 0x5b244b : role === 'Ranged/AoE' ? 0x31234c : role === 'Thief/Stealer' ? 0x243b34 : 0x533321);
  const metal = mat(0xa7a29b, 0.65, 0.35), glow = new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x0891b2, emissiveIntensity: 0.9, metalness: 0.25 });
  const part = (geo, material, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
  };
  const box = (m, x, y, z, sx, sy, sz) => part(new THREE.BoxGeometry(1, 1, 1), m, x, y, z, sx, sy, sz);
  const orb = (m, x, y, z, r = 0.2) => part(new THREE.SphereGeometry(r, 12, 8), m, x, y, z);
  const cone = (m, x, y, z, r = 0.18, h = 0.55, rot = 0) => { const o = part(new THREE.ConeGeometry(r, h, 7), m, x, y, z); o.rotation.z = rot; return o; };
  const limb = (m, x, y, z, h, r = 0.12, rot = 0) => { const o = part(new THREE.CylinderGeometry(r * 0.82, r, h, 7), m, x, y, z); o.rotation.z = rot; return o; };
  const isHeavy = ['bile_demon', 'obsidian_golem', 'paladin', 'dwarf_sapper', 'bone_sentinel'].includes(type);
  const bodyH = isHeavy ? 0.83 : 0.67;
  // Feet, articulated limbs, torso, head and waist make a readable humanoid silhouette.
  for (const x of [-0.19, 0.19]) {
    limb(cloth, x, 0.31, 0, 0.47, isHeavy ? 0.14 : 0.105, x * -0.25);
    box(metal, x, 0.075, 0.055, 0.23, 0.13, 0.34);
    limb(skin, x * 2.5, 0.81, 0, 0.4, isHeavy ? 0.14 : 0.095, x * 1.0);
  }
  part(isHeavy ? new THREE.BoxGeometry(0.79, bodyH, 0.46) : new THREE.ConeGeometry(0.43, bodyH, 8), isHeavy ? cloth : cloth, 0, 0.91, 0, 1, 1, 1);
  orb(skin, 0, 1.48, 0, type.includes('golem') || type.includes('demon') ? 0.28 : 0.22);
  box(metal, 0, 0.55, 0.02, 0.48, 0.13, 0.48);
  if (type.includes('demon') || type.includes('reaper') || type === 'paladin') {
    cone(metal, -0.17, 1.77, 0, 0.1, 0.44, -0.3); cone(metal, 0.17, 1.77, 0, 0.1, 0.44, 0.3);
  }
  if (type.includes('cleric') || type.includes('warlock') || type.includes('lich') || type.includes('wizard') || type.includes('priestess')) {
    const hood = part(new THREE.ConeGeometry(0.29, 0.43, 8), cloth, 0, 1.77, 0); hood.rotation.x = 0.08;
    limb(metal, -0.43, 0.88, 0.02, 0.58, 0.045, 0.12);
    orb(glow, -0.43, 1.2, 0.02, 0.13);
  }
  if (type.includes('thief') || type.includes('rogue') || type.includes('imp') || type.includes('stalker')) {
    cone(skin, -0.18, 1.63, 0, 0.1, 0.36, -0.55); cone(skin, 0.18, 1.63, 0, 0.1, 0.36, 0.55);
    for (const x of [-0.53, 0.53]) { limb(metal, x, 0.89, 0.02, 0.34, 0.045, x * 0.55); cone(metal, x * 1.15, 0.66, 0.04, 0.08, 0.35, Math.PI); }
  }
  if (type.includes('sapper') || type.includes('goblin') || type.includes('alchemist') || type.includes('dwarf')) {
    box(metal, 0.27, 0.83, -0.24, 0.36, 0.35, 0.28);
    orb(new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xea580c, emissiveIntensity: 0.6 }), 0.27, 1.08, -0.24, 0.08);
    if (type.includes('goblin')) { const goggles = part(new THREE.TorusGeometry(0.24, 0.045, 6, 14), metal, 0, 1.49, 0.18); goggles.scale.y = 0.55; }
  }
  if (type.includes('golem') || type.includes('sentinel')) {
    for (const x of [-0.42, 0.42]) cone(metal, x, 1.19, -0.06, 0.17, 0.34, x * 0.5);
    box(metal, 0, 1.48, 0.19, 0.36, 0.07, 0.06);
  }
  if (type.includes('bone') || type.includes('sentinel')) {
    const bone = mat(0xe7ddc7);
    for (let y = 0.77; y <= 1.13; y += 0.13) box(bone, 0, y, 0.25, 0.42, 0.055, 0.06);
    orb(bone, 0, 1.48, 0.2, 0.055);
  }
  if (type.includes('blood') || type.includes('acolyte')) {
    const blood = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x9f1239, emissiveIntensity: 0.45 });
    orb(blood, 0.42, 1.02, 0.05, 0.17);
    const hood = part(new THREE.ConeGeometry(0.29, 0.43, 8), mat(0x7f1d3b), 0, 1.75, -0.02);
    hood.rotation.x = 0.12;
  }
  if (type.includes('gargoyle') || type.includes('stalker')) {
    const wingMat = mat(0x475569, 0.2, 0.7);
    for (const x of [-0.48, 0.48]) {
      const wing = part(new THREE.ConeGeometry(0.4, 0.85, 3), wingMat, x, 1.13, -0.12);
      wing.rotation.z = x < 0 ? -1.15 : 1.15; wing.rotation.x = -0.65;
    }
  }
  if (type.includes('alchemist') || type.includes('brimstone')) {
    const vial = new THREE.MeshStandardMaterial({ color: 0x84cc16, emissive: 0x65a30d, emissiveIntensity: 0.5 });
    for (const x of [-0.34, 0.34]) { orb(vial, x, 0.91, 0.16, 0.12); box(metal, x, 1.05, 0.16, 0.08, 0.1, 0.08); }
  }
  if (type.includes('reaper')) {
    const shaft = limb(metal, 0.63, 0.95, 0, 1.25, 0.035, -0.2);
    const blade = part(new THREE.TorusGeometry(0.24, 0.055, 6, 12, Math.PI), metal, 0.68, 1.58, 0);
    blade.rotation.z = 0.3; shaft.rotation.z = -0.2;
  }
  if (type.includes('crystal') || type.includes('lich')) {
    for (const [x, z, h] of [[-0.33, 0, 0.54], [0.31, -0.08, 0.4], [0, -0.25, 0.47]]) {
      const shard = part(new THREE.OctahedronGeometry(0.2, 0), glow, x, 1.13 + h * 0.35, z); shard.scale.y = h * 2;
    }
  }
  if (type.includes('vampire') || type.includes('matriarch')) {
    for (const x of [-0.48, 0.48]) { const wing = part(new THREE.ConeGeometry(0.38, 0.9, 3), cloth, x, 1.07, -0.13); wing.rotation.z = x < 0 ? -0.9 : 0.9; wing.rotation.x = -0.5; }
    cone(mat(0xfca5a5), -0.08, 1.42, 0.2, 0.035, 0.12, Math.PI); cone(mat(0xfca5a5), 0.08, 1.42, 0.2, 0.035, 0.12, Math.PI);
  }
  if (type.includes('bile_demon') || type.includes('demon')) {
    for (const x of [-0.48, 0.48]) cone(skin, x, 1.28, 0, 0.17, 0.3, x * 0.5);
  }
  return g;
}

function spawnEntityMesh(ent) {
  const old = entityMeshes.get(ent.id); if (old) scene.remove(old);
  const pos = gridToWorld(ent.x, ent.z), g = new THREE.Group(); g.position.set(pos.x, 0, pos.z);
  if (ent.type === 'door') {
    const d = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.85, 0.32), new THREE.MeshStandardMaterial({ color: ent.locked ? 0xd97706 : 0x52525b, metalness: 0.65, roughness: 0.35 }));
    d.position.y = 0.92; d.castShadow = true; g.add(d);
  } else if (ent.category === 'creatures') {
    const def = PR.CREATURE_ROSTER[ent.type];
    const away = ent.deployed, hurt = isWounded(ent);
    const model = createCreatureModel(ent.type, hurt ? 0x57534e : def ? def.color : 0xffffff, def?.role || 'Tank');
    if (away) model.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.35; m.material.emissive?.setHex(0x0ea5e9); m.material.emissiveIntensity = 0.3; } });
    g.add(model);
    const vet = PR.getVeteranRank(ent.raidsSurvived || 0);
    if (vet.ringColor) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.64, 24), new THREE.MeshBasicMaterial({ color: vet.ringColor, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
    }
  } else {
    const cm = { gold_chest: 0xfbbf24, diamond_node: 0x22d3ee, knowledge_tome: 0xc084fc, spike_trap: 0x71717a, frost_trap: 0x38bdf8, blast_trap: 0xef4444 };
    const trap = ent.type.includes('trap');
    const m = new THREE.Mesh(trap ? new THREE.CylinderGeometry(0.65, 0.65, 0.12, 14) : new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({ color: cm[ent.type] || 0xffffff, emissive: cm[ent.type] || 0, emissiveIntensity: 0.35 }));
    m.position.y = trap ? 0.06 : 0.55; g.add(m);
  }
  scene.add(g); entityMeshes.set(ent.id, g);
}

// ---------------------------------------------------------------- input & building
function setupInputEvents() {
  const dom = renderer.domElement;
  dom.addEventListener('pointermove', (e) => {
    mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = -(e.clientY / innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const hit = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(groundPlane, hit)) {
      state.hoveredTile = worldToGrid(hit.x, hit.z);
      if (state.hoveredTile) {
        const w = gridToWorld(state.hoveredTile.x, state.hoveredTile.z), tt = state.grid[state.hoveredTile.z][state.hoveredTile.x];
        cursorMesh.position.set(w.x, tt === TILE.DIRT || tt === TILE.SOLID_ROCK ? 2.15 : 0.15, w.z);
        cursorMesh.visible = true; cursorMesh.material.color.setHex(state.activeSpell ? 0x22d3ee : 0xf5c542);
      } else cursorMesh.visible = false;
    }
  });
  dom.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !state.hoveredTile) return;
    const { x, z } = state.hoveredTile;
    if (state.activeSpell) return castActiveSpell(x, z);
    if (e.shiftKey) {
      const c = homeCreatures().find((c) => c.x === x && c.z === z && !state.viewingForeign);
      if (c) return openDefenderModal(c.id);
    }
    if (state.isRaiding) return setRaidObjective(x, z);
    applyToolAt(x, z);
  });
  addEventListener('keydown', (e) => {
    if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return;
    const key = e.key.toLowerCase(); keysPressed[key] = true;
    if (['+', '=', '-', '_'].includes(e.key)) e.preventDefault();
  });
  addEventListener('keyup', (e) => { keysPressed[e.key.toLowerCase()] = false; });
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
}

function applyToolAt(x, z) {
  if (state.viewingForeign) return showToast('Return Home to build!');
  const t = state.grid[z][x]; if (t === TILE.SOLID_ROCK) return;
  const existing = state.entities.find((e) => e.x === x && e.z === z);
  if (existing && existing.category === 'creatures' && state.selectedTool === 'inspect') return openDefenderModal(existing.id);
  if (state.selectedTool === 'inspect') return;
  if (existing && existing.type === 'door' && state.selectedTool !== 'erase_entity') {
    existing.locked = !existing.locked; spawnEntityMesh(existing); state.dirty = true;
    return showToast(existing.locked ? '🔒 Door LOCKED (Slows invaders)' : '🔓 Door UNLOCKED');
  }
  const all = [...TOOLS.terrain, ...TOOLS.creatures, ...TOOLS.loot_traps];
  const rc = PR.CREATURE_ROSTER[state.selectedTool];
  const tool = all.find((i) => i.id === state.selectedTool) || (rc ? { id: rc.id, cost: rc.recruitCost.gold, diamondCost: rc.recruitCost.diamonds || 0 } : null);
  if (!tool) return;

  if (tool.id === 'erase_entity') {
    if (!existing) return;
    if (existing.category === 'creatures') Object.values(existing.equipment || {}).filter(Boolean).forEach((i) => state.armoryInventory.push(i));
    state.entities = state.entities.filter((e) => e.id !== existing.id);
    const m = entityMeshes.get(existing.id); if (m) scene.remove(m); entityMeshes.delete(existing.id);
    state.dirty = true; updateResourceHUD(); refreshPanels(); return;
  }
  if (tool.cost > state.gold || (tool.diamondCost || 0) > state.diamonds) return showToast('Not enough resources!');

  const isTile = TOOLS.terrain.some((i) => i.id === tool.id) && tool.id !== 'door';
  if (isTile) {
    const tileMap = { dig: TILE.FLOOR, wall: TILE.DIRT, floor: TILE.FLOOR, treasury: TILE.TREASURY, mana_vault: TILE.MANA_VAULT, library: TILE.LIBRARY,
      armory: TILE.ARMORY, lair: TILE.LAIR, heart: TILE.HEART, portal: TILE.PORTAL };
    if (tool.id === 'dig' && t !== TILE.DIRT) return;
    if (tool.id !== 'dig' && t === TILE.DIRT) return;
    if (tool.id === 'heart' || tool.id === 'portal') {
      for (let gz = 0; gz < GRID_SIZE; gz++) for (let gx = 0; gx < GRID_SIZE; gx++)
        if (state.grid[gz][gx] === tileMap[tool.id]) { state.grid[gz][gx] = TILE.FLOOR; updateTileMesh(gx, gz); }
    }
    state.gold -= tool.cost; state.grid[z][x] = tileMap[tool.id]; updateTileMesh(x, z); window.SFX?.play('build_room');
  } else if (!existing && t !== TILE.DIRT) {
    let ent;
    if (rc) {
      if (!state.unlockedCreatures.includes(rc.id)) return showToast('Research this creature first!');
      const lv = ulevel();
      if (homeCreatures().length >= lv.maxDefenders) return showToast(`Defender cap ${lv.maxDefenders} reached — raise your Underlord Level.`);
      ent = { id: uid(), category: 'creatures', type: rc.id, x, z, level: 1, aiLevel: 0, raidsSurvived: 0, equipment: { weapon: null, relic: null, relic2: null } };
      state.diamonds -= tool.diamondCost || 0;
    } else {
      ent = { id: uid(), category: tool.id === 'door' ? 'terrain' : state.activeCategory, type: tool.id, x, z, locked: true, hp: 160, maxHp: 160,
        goldVal: tool.goldVal || 0, diamondVal: tool.diamondVal || 0, expVal: tool.expVal || 0, damage: tool.damage || 0, cooldown: tool.cooldown || 5, armTimer: 1.5, cdTimer: 0 };
    }
    state.gold -= tool.cost; state.entities.push(ent); spawnEntityMesh(ent);
    if (rc) window.SFX?.creature(rc.id, 'place'); else window.SFX?.play('build_room');
  }
  state.dirty = true; updateResourceHUD(); refreshPanels();
}

// ---------------------------------------------------------------- spells
function unlockOrSelectSpell(id) {
  const sp = SPELL_CATALOG.find((s) => s.id === id); if (!sp) return;
  if (!state.unlockedSpells.includes(id)) {
    if (state.exp < sp.expCost) return showToast(`Need ${sp.expCost} Knowledge (exp) to research!`);
    state.exp -= sp.expCost; state.unlockedSpells.push(id); state.dirty = true;
    updateResourceHUD(); renderSpellbook(); showToast(`Researched ${sp.name}!`); addLog(`📖 Researched spell: ${sp.name}`, 'text-purple-300');
    return;
  }
  state.activeSpell = state.activeSpell === id ? null : id; renderSpellbook();
  if (state.activeSpell) showToast(`Click the 3D map to cast ${sp.name} (-${sp.manaCost}d)`);
}
function castActiveSpell(gx, gz) {
  const sp = SPELL_CATALOG.find((s) => s.id === state.activeSpell);
  if (!sp || state.diamonds < sp.manaCost) { showToast('Insufficient Diamonds (Mana)!'); state.activeSpell = null; return renderSpellbook(); }
  state.diamonds -= sp.manaCost; updateResourceHUD(); window.SFX?.play('spell:' + sp.id);
  const w = gridToWorld(gx, gz); spawnParticles(gx, gz, 0x22d3ee, 14);
  addLog(`✨ Cast ${sp.name} at (${gx}, ${gz})!`, 'text-cyan-300');
  if (state.isRaiding) {
    const mine = state.activeTargetKeeperId ? 'attacker' : 'defender', foe = mine === 'attacker' ? 'defender' : 'attacker';
    state.raidUnits.forEach((u) => {
      if (u.hp <= 0 || u.extracted) return;
      const d = Math.hypot(u.x - w.x, u.z - w.z);
      if (sp.id === 'lightning' && u.team === foe && d < 2.2) dealDamage(u, 95, '#38bdf8', null, true);
      else if (sp.id === 'meteor' && u.team === foe && d < 3.6) dealDamage(u, 140, '#f97316', null, true);
      else if (sp.id === 'freeze' && u.team === foe && d < 3.2) freezeUnit(u, 4);
      else if (sp.id === 'heal' && u.team === mine && d < 3.2) u.hp = Math.min(u.maxHp, u.hp + 90);
      else if (sp.id === 'haste' && u.team === mine && d < 3.2) u.hasteTimer = 6;
      else if (sp.id === 'recall' && u.team === mine) { u.x = w.x; u.z = w.z; u.path = null; }
    });
  }
  state.activeSpell = null; renderSpellbook();
}

// ---------------------------------------------------------------- pathfinding
const isWalkableTile = (x, z) => x >= 0 && x < GRID_SIZE && z >= 0 && z < GRID_SIZE && state.grid[z][x] !== TILE.SOLID_ROCK && state.grid[z][x] !== TILE.DIRT;
const armedTrapAt = (x, z) => state.entities.some((e) => e.type && e.type.includes('trap') && e.x === x && e.z === z && e.cdTimer <= 0);
function findPathAStar(sx, sz, gx, gz, avoidTraps) {
  if (!isWalkableTile(gx, gz)) return [];
  const open = [{ x: sx, z: sz, g: 0, f: Math.hypot(gx - sx, gz - sz), parent: null }], closed = new Set();
  let guard = 0;
  while (open.length && guard++ < 1500) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift();
    if (cur.x === gx && cur.z === gz) { const p = []; let c = cur; while (c.parent) { p.unshift({ x: c.x, z: c.z }); c = c.parent; } return p; }
    closed.add(cur.x + ',' + cur.z);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, nz = cur.z + dz;
      if (closed.has(nx + ',' + nz) || !isWalkableTile(nx, nz)) continue;
      const g = cur.g + 1 + (avoidTraps && armedTrapAt(nx, nz) ? 8 : 0);
      const ex = open.find((n) => n.x === nx && n.z === nz);
      if (!ex) open.push({ x: nx, z: nz, g, f: g + Math.hypot(gx - nx, gz - nz), parent: cur });
      else if (g < ex.g) { ex.g = g; ex.f = g + Math.hypot(gx - nx, gz - nz); ex.parent = cur; }
    }
  }
  return [];
}

// ---------------------------------------------------------------- raid simulation
function toggleRaidSimulation() {
  if (!state.isRaiding) return startRaidSimulation();
  if (state.raidInfo?.inbound) return finishRaid();
  return setRaidObjective(state.raidInfo.portal.x, state.raidInfo.portal.z);
}

function raiderAILevel(role) { return Math.min(state.raiderAI[role] || 0, PR.getMaxAILevel(role)); }

function makeCreatureUnit(ent, team) {
  const c = creatureStats(ent); if (!c) return null;
  const p = gridToWorld(ent.x, ent.z);
  return {
    id: (team === 'defender' ? 'def_' : 'atkc_') + ent.id + '_' + uid(), team, role: c.role, name: `${c.name} Lv${c.level} (${c.veteranTitle})`,
    x: p.x, z: p.z, home: { x: p.x, z: p.z }, hp: c.maxHp, maxHp: c.maxHp, atk: c.atk, speed: c.speed, range: c.range, armor: c.armor,
    passives: c.passives, effects: c.effects, ai: c.ai, color: c.color, cd: 0, upkeep: c.upkeepDiamondsPerSec || 0,
    stealth: c.role === 'Thief/Stealer', sourceEntityId: ent.id, creatureType: ent.type,
  };
}

function startRaidSimulation(options = {}) {
  const rival = options.rival || null;
  let portal = null, heart = null;
  for (let z = 0; z < GRID_SIZE; z++) for (let x = 0; x < GRID_SIZE; x++) {
    if (state.grid[z][x] === TILE.PORTAL) portal = { x, z };
    if (state.grid[z][x] === TILE.HEART) heart = { x, z };
  }
  const foreign = state.viewingForeign;
  const sent = foreign ? homeCreatures().filter((c) => c.deployed && !isWounded(c)) : [];
  const hiredIds = rival ? (rival.warband || []) : state.hiredWarband;
  if (!portal || !heart || (hiredIds.length === 0 && sent.length === 0)) return showToast('Need a Portal, Dungeon Heart and ≥1 raider!');

  state.isRaiding = true; state.raidUnits = []; state.raidTime = 0;
  window.SFX?.play(rival ? 'raided_alarm' : 'raid_start'); window.SFX?.music(rival ? 'defend' : 'raid');
  state.raidDrops = []; raidDropMeshes.forEach((m) => scene.remove(m)); raidDropMeshes.clear();
  state.raidStats = { bounty: 0, invadersSlain: 0, defendersSlain: 0 };
  state.raidInfo = { scoutTimer: 0, portal, heart, heartW: gridToWorld(heart.x, heart.z), portalW: gridToWorld(portal.x, portal.z),
    inbound: !!rival, networkRaid: !!rival?.networkRaid, rivalName: rival?.name || '', biome: foreign ? state.foreignBiome : state.biome,
    order: null, heartHp: 500, exploredTiles: new Set(), visibleTiles: new Set(), scoutedTiles: new Set(), hazard: null, hazardCooldown: 13 + Math.random() * 8 };
  $('raid-btn-text').textContent = rival ? '🛡️ END DEFENCE' : '🏳️ EXTRACT PARTY';
  $('sim-status-pill').textContent = rival ? 'UNDER ATTACK' : foreign ? 'INVADING' : 'TRAINING';
  $('raid-scout-btn')?.classList.toggle('hidden', !foreign);

  state.entities.forEach((ent) => {
    if (ent.category === 'creatures') {
      if (!foreign && (ent.deployed || isWounded(ent))) return; // away or wounded: not defending
      const u = makeCreatureUnit(ent, 'defender'); if (!u) return;
      const m = entityMeshes.get(ent.id); if (m) m.visible = false;
      state.raidUnits.push(u); spawnRaidUnitMesh(u);
    } else if (ent.type && ent.type.includes('trap')) { ent.armTimer = 1.0; ent.cdTimer = 0; }
  });

  const pw = state.raidInfo.portalW;
  const mkAttacker = (u, i, count) => {
    const a = i / Math.max(1, count) * Math.PI * 2, r = 0.25 + Math.random() * 0.45;
    return Object.assign(u, { team: 'attacker', x: pw.x + Math.cos(a) * r, z: pw.z + Math.sin(a) * r, home: null,
      loot: { g: 0, d: 0, exp: 0 }, gearLoot: [], carriedNodes: [], carrying: false, extracted: false,
      squadIndex: i, startDriftTimer: 0.22 + Math.random() * 0.48,
      startDriftGoal: { x: pw.x + Math.cos(a) * (0.7 + Math.random() * 0.4), z: pw.z + Math.sin(a) * (0.7 + Math.random() * 0.4) },
      visionRadius: u.role === 'Thief/Stealer' ? 12 : 9 });
  };
  const attackers = hiredIds.map((hid) => RAIDER_CATALOG.find((r) => r.id === hid)).filter(Boolean);
  const totalRaiders = attackers.length + sent.length;
  const rivalUpgrades = rival?.globalUpgrades || {};
  const rank = (id) => Math.max(0, Math.min(3, Number(rivalUpgrades[id]) || 0));
  attackers.forEach((h, i) => {
    const lvl = rival ? 0 : raiderAILevel(h.role), ai = PR.getAIScript(h.role, lvl);
    const u = mkAttacker({ id: `atk_${i}_${uid()}`, role: h.role, creatureType: h.id, name: `${rival ? h.name : h.name + ' [' + ai.name + ']'}`,
      hp: Math.round(h.hp * (1 + 0.04 * rank('hardened_hide'))), maxHp: Math.round(h.hp * (1 + 0.04 * rank('hardened_hide'))),
      atk: Math.round(h.atk * (1 + 0.04 * rank('honed_weapons'))), speed: Number((h.speed * (1 + 0.03 * rank('fleetfoot_training'))).toFixed(2)),
      range: h.range, armor: Math.min(0.75, (h.armor || 0) + 0.03 * rank('warding_runes')), passives: [], effects: {}, ai, color: h.color, cd: 0, stealth: h.role === 'Thief/Stealer' }, i, totalRaiders);
    state.raidUnits.push(u); spawnRaidUnitMesh(u);
  });
  sent.forEach((ent) => {
    const u = makeCreatureUnit(ent, 'attacker'); if (!u) return;
    mkAttacker(u, state.raidUnits.length, totalRaiders); u.homeEntityId = ent.id; u.id = 'atkc_' + ent.id; u.sourceEntityId = null;
    state.raidUnits.push(u); spawnRaidUnitMesh(u);
  });
  buildRaidFog();
  if (rival && raidFogGroup) raidFogGroup.visible = false;
  updateRaidVisibility(true);
  if (rival) {
    $('sim-status-pill').textContent = 'UNDER ATTACK · NO FOG';
    showToast(`🚨 ${rival.name} is raiding your dungeon! Your full defenses are visible.`);
    addLog(`🚨 INCOMING RAID: ${rival.name} attacks with ${attackers.length} raiders. Full dungeon visibility is enabled—use your traps, rooms and defenders; click a tile to rally defenders there.`, 'text-red-300 font-bold');
  } else addLog(`⚔️ ${foreign ? 'Invasion of ' + state.foreignName : 'Training raid'} started: ${state.raidUnits.filter((u) => u.team === 'attacker').length} raiders. Click an objective to command the whole party; click your Portal to extract.`, 'text-red-400 font-bold');
  if (foreign && !rival && socket?.connected && state.activeTargetKeeperId) socket.emit('raid_started', {
    targetKeeperId: state.activeTargetKeeperId, attackerName: state.keeperName,
    warband: [...attackers.map((u) => u.creatureType), ...sent.map((ent) => RAIDER_CATALOG.find((r) => r.role === creatureStats(ent)?.role)?.id).filter(Boolean)].slice(0, 8),
    globalUpgrades: state.homeSave?.globalUpgrades || {},
  });
}

function launchRivalRaid() {
  const candidates = state.worldPeers.filter((p) => p.keeperId !== state.keeperId && (p.warband || []).length);
  if (!candidates.length) { rivalRaidTimer = 90 + Math.random() * 75; return; }
  const selected = candidates[Math.floor(Math.random() * candidates.length)];
  const party = [...selected.warband].sort(() => Math.random() - 0.5);
  const partySize = Math.min(party.length, 2 + Math.floor(Math.random() * 3));
  const rival = { ...selected, warband: party.slice(0, partySize) };
  startRaidSimulation({ rival });
  rivalRaidTimer = 165 + Math.random() * 145;
}
/** Fog-of-war while merely visiting a foreign realm (before/after raids): only the area around the Portal is visible. */
function applyPreviewFog() {
  if (!state.viewingForeign || !scene) return;
  let portal = null;
  for (let z = 0; z < GRID_SIZE; z++) for (let x = 0; x < GRID_SIZE; x++) if (state.grid[z][x] === TILE.PORTAL) portal = { x, z };
  buildRaidFog();
  const vis = new Set();
  if (portal) for (let z = 0; z < GRID_SIZE; z++) for (let x = 0; x < GRID_SIZE; x++)
    if (Math.hypot(x - portal.x, z - portal.z) <= 4.5 && lineOfSightTiles(portal.x, portal.z, x, z)) vis.add(`${x},${z}`);
  state.previewVisible = vis;
  for (let z = 0; z < GRID_SIZE; z++) for (let x = 0; x < GRID_SIZE; x++) raidFogMeshes[z][x].material.opacity = vis.has(`${x},${z}`) ? 0 : 0.96;
  state.entities.forEach((e) => {
    if (e.category !== 'creatures' && !(e.type && e.type.includes('trap'))) return;
    const m = entityMeshes.get(e.id); if (m) m.visible = vis.has(`${e.x},${e.z}`);
  });
  renderRoster();
}
function buildRaidFog() {
  if (raidFogGroup) scene.remove(raidFogGroup);
  raidFogGroup = new THREE.Group(); raidFogMeshes = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
  const geometry = new THREE.PlaneGeometry(TILE_SIZE * 0.99, TILE_SIZE * 0.99);
  for (let z = 0; z < GRID_SIZE; z++) for (let x = 0; x < GRID_SIZE; x++) {
    const material = new THREE.MeshBasicMaterial({ color: 0x05040a, transparent: true, opacity: 0.96, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geometry, material), p = gridToWorld(x, z);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(p.x, 2.65, p.z); mesh.renderOrder = 100;
    raidFogGroup.add(mesh); raidFogMeshes[z][x] = mesh;
  }
  scene.add(raidFogGroup);
  if (raidOrderMarker) scene.remove(raidOrderMarker);
  raidOrderMarker = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.9, 32), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
  raidOrderMarker.rotation.x = -Math.PI / 2; raidOrderMarker.visible = false; raidOrderMarker.position.y = 0.08; scene.add(raidOrderMarker);
  if (hazardMarker) scene.remove(hazardMarker);
  hazardMarker = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.15, 28), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
  hazardMarker.rotation.x = -Math.PI / 2; hazardMarker.visible = false; hazardMarker.position.y = 0.1; scene.add(hazardMarker);
}

function lineOfSightTiles(ax, az, bx, bz) {
  let x = ax, z = az;
  const dx = Math.abs(bx - ax), dz = Math.abs(bz - az), sx = ax < bx ? 1 : -1, sz = az < bz ? 1 : -1;
  let err = dx - dz;
  while (x !== bx || z !== bz) {
    const e2 = 2 * err;
    if (e2 > -dz) { err -= dz; x += sx; }
    if (e2 < dx) { err += dx; z += sz; }
    if (x === bx && z === bz) return true;
    if (state.grid[z]?.[x] === TILE.SOLID_ROCK || state.grid[z]?.[x] === TILE.DIRT) return false;
    if (state.entities.some((e) => e.type === 'door' && e.locked && e.x === x && e.z === z)) return false;
  }
  return true;
}

function unitCanSee(unit, target) {
  const a = worldToGrid(unit.x, unit.z), b = worldToGrid(target.x, target.z);
  if (!a || !b) return false;
  const radius = (unit.visionRadius || 9) * (unit.visionPenaltyTimer > 0 ? 0.55 : 1);
  return Math.hypot(target.x - unit.x, target.z - unit.z) <= radius && lineOfSightTiles(a.x, a.z, b.x, b.z);
}

function updateRaidVisibility(force = false) {
  if (!state.isRaiding || !state.raidInfo) return;
  const info = state.raidInfo, visible = new Set(), explored = info.exploredTiles;
  const fullReveal = info.inbound;
  for (let z = 0; z < GRID_SIZE; z++) for (let x = 0; x < GRID_SIZE; x++) {
    const key = `${x},${z}`;
    let seen = fullReveal || info.scoutedTiles.has(key);
    if (!seen) {
      const p = gridToWorld(x, z);
      seen = state.raidUnits.some((u) => u.team === 'attacker' && u.hp > 0 && !u.extracted && unitCanSee(u, p));
    }
    if (seen) { visible.add(key); explored.add(key); }
    const mesh = raidFogMeshes[z]?.[x];
    if (mesh) mesh.material.opacity = seen ? 0 : explored.has(key) ? 0.48 : 0.96;
  }
  if (state.viewingForeign) state.entities.forEach((e) => {
    if (e.category !== 'creatures' && !(e.type && e.type.includes('trap'))) return;
    const mesh = entityMeshes.get(e.id); if (mesh) mesh.visible = e.category !== 'creatures' && (fullReveal || visible.has(`${e.x},${e.z}`));
  });
  const signature = Array.from(visible).sort().join('|');
  info.visibleTiles = visible;
  if (force || signature !== rosterVisibilityKey) { rosterVisibilityKey = signature; renderRoster(); }
}

function setRaidObjective(x, z) {
  if (!state.isRaiding || !state.raidInfo) return;
  if (state.raidInfo.inbound) {
    const tile = state.grid[z]?.[x]; if (tile === undefined) return;
    const target = state.entities.find((e) => e.category === 'creatures' && e.x === x && e.z === z);
    state.raidInfo.defenseOrder = { x, z, entityId: target?.id || null };
    const p = gridToWorld(x, z); raidOrderMarker.position.set(p.x, 0.08, p.z); raidOrderMarker.visible = true;
    addLog(`🛡️ Defenders ordered to ${target ? (PR.CREATURE_ROSTER[target.type]?.name || 'that target') : `hold (${x}, ${z})`}.`, 'text-emerald-300');
    showToast('Defenders ordered to this position.'); return;
  }
  const onTile = state.entities.find((e) => e.x === x && e.z === z);
  const raidDrop = state.raidDrops.find((d) => !d.picked && d.x === x && d.z === z);
  const key = `${x},${z}`, revealed = state.raidInfo.visibleTiles.has(key);
  const isNode = onTile && !onTile.looted && (onTile.goldVal || onTile.diamondVal || onTile.expVal);
  const isEnemy = onTile?.category === 'creatures';
  const tile = state.grid[z][x];
  const mode = x === state.raidInfo.portal.x && z === state.raidInfo.portal.z ? 'extract' : !revealed ? 'move' : raidDrop ? 'loot' : isNode ? 'loot' : isEnemy ? 'attack' : tile === TILE.HEART ? 'heart' : [TILE.TREASURY, TILE.MANA_VAULT, TILE.LIBRARY].includes(tile) ? 'room' : 'move';
  state.raidInfo.order = { x, z, mode, entityId: revealed && raidDrop ? raidDrop.id : revealed && (isNode || isEnemy) ? onTile?.id : null, label: mode === 'extract' ? 'Portal · extract party' : !revealed ? 'Unexplored area' : raidDrop ? (raidDrop.gearId ? 'Equipment spoils' : 'Raider spoils') : isNode ? onTile.type.replaceAll('_', ' ') : isEnemy ? (PR.CREATURE_ROSTER[onTile.type]?.name || 'Defender') : tile === TILE.HEART ? 'Dungeon Heart' : 'Rally point' };
  const p = gridToWorld(x, z); raidOrderMarker.position.set(p.x, 0.08, p.z); raidOrderMarker.visible = true;
  addLog(`📍 Squad order: ${state.raidInfo.order.label} (${mode}).`, 'text-cyan-300 font-bold');
  showToast(`Raiding party ordered to ${state.raidInfo.order.label}`);
}

function scoutRaid() {
  if (!state.isRaiding || !state.viewingForeign || !state.raidInfo || state.raidInfo.inbound) return;
  if (state.diamonds < 45) return showToast('Scouting needs 45 Diamonds.');
  state.diamonds -= 45;
  const I = state.raidInfo, centers = [];
  for (let z = 1; z < GRID_SIZE - 1; z++) for (let x = 1; x < GRID_SIZE - 1; x++) centers.push({ x, z, score: Math.random() });
  centers.sort((a, b) => a.score - b.score);
  const blocks = 1 + Math.floor(Math.random() * 3);
  for (const c of centers) {
    if (I.scoutedCenters?.some((p) => Math.abs(p.x - c.x) < 3 && Math.abs(p.z - c.z) < 3)) continue;
    I.scoutedCenters = I.scoutedCenters || []; I.scoutedCenters.push(c);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) I.scoutedTiles.add(`${c.x + dx},${c.z + dz}`);
    if (I.scoutedCenters.length >= blocks) break;
  }
  updateResourceHUD(); updateRaidVisibility(true);
  addLog(`🔭 Scout revealed ${blocks} random 3×3 area(s), including any traps and defenders inside.`, 'text-cyan-300');
  showToast(`Scout revealed ${blocks} small area${blocks > 1 ? 's' : ''}.`);
}

function spawnRaidDropMesh(drop) {
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), new THREE.MeshStandardMaterial({ color: drop.gearId ? 0xa78bfa : 0xfbbf24, emissive: drop.gearId ? 0x6d28d9 : 0xb45309, emissiveIntensity: 0.9, metalness: 0.25 }));
  const p = gridToWorld(drop.x, drop.z); mesh.position.set(p.x, 0.6, p.z); mesh.userData.animated = true;
  scene.add(mesh); raidDropMeshes.set(drop.id, mesh);
}

function clearRaidVisuals() {
  raidUnitMeshes.forEach((m) => scene.remove(m)); raidUnitMeshes.clear();
  raidDropMeshes.forEach((m) => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }); raidDropMeshes.clear(); state.raidDrops = [];
  if (raidFogGroup) { scene.remove(raidFogGroup); raidFogGroup.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); } raidFogGroup = null; raidFogMeshes = [];
  if (raidOrderMarker) { scene.remove(raidOrderMarker); raidOrderMarker.geometry.dispose(); raidOrderMarker.material.dispose(); raidOrderMarker = null; }
  if (hazardMarker) { scene.remove(hazardMarker); hazardMarker.geometry.dispose(); hazardMarker.material.dispose(); hazardMarker = null; }
  $('raid-scout-btn')?.classList.add('hidden');
  const l = $('floating-ui-layer'); if (l) l.innerHTML = '';
  state.entities.forEach((e) => { e.looted = false; const m = entityMeshes.get(e.id); if (m) m.visible = true; });
}
/** Manual abort: no rewards. */
function stopRaidSimulation(skipPreview = false) {
  state.isRaiding = false; clearRaidVisuals(); state.raidUnits = []; window.SFX?.music('build');
  $('raid-btn-text').textContent = '⚔️ LAUNCH RAID'; $('sim-status-pill').textContent = 'BUILD';
  if (state.viewingForeign && !skipPreview) applyPreviewFog();
}

function finishRaid() {
  const foreign = state.viewingForeign, units = state.raidUnits, inbound = !!state.raidInfo?.inbound;
  const ext = units.filter((u) => u.team === 'attacker' && u.extracted && u.hp > 0);
  const g = ext.reduce((s, u) => s + u.loot.g, 0), d = ext.reduce((s, u) => s + u.loot.d, 0), exp = ext.reduce((s, u) => s + u.loot.exp, 0);
  if (inbound) window.SFX?.play(state.raidInfo.heartHp > 0 ? 'raided_held' : 'raided_breached');
  else if (foreign) window.SFX?.play(state.raidInfo.heartHp <= 0 || g + d + exp > 0 ? 'raid_win' : 'raid_lose');
  if (inbound) {
    const stolenGold = Math.min(state.gold, Math.round(state.raidInfo.stolenGold || g)), stolenDiamonds = Math.min(state.diamonds, Math.round(state.raidInfo.stolenDiamonds || d)), stolenExp = Math.min(state.exp, Math.round(state.raidInfo.stolenExp || exp));
    if (state.raidInfo.networkRaid) addLog('Live defence over. Your real losses arrive in the defence report.', 'text-stone-300');
    else {
      state.gold -= stolenGold; state.diamonds -= stolenDiamonds; state.exp -= stolenExp;
      state.gold += state.raidStats.bounty;
    }
    const repelled = state.raidInfo.heartHp > 0;
    addLog(repelled
      ? `🛡️ ${state.raidInfo.rivalName} raid repelled: raiders stole ${stolenGold}g/${stolenDiamonds}d; defenders earned ${state.raidStats.bounty}g.`
      : `💔 ${state.raidInfo.rivalName} breached your Heart and escaped with ${stolenGold}g/${stolenDiamonds}d; surviving defenders earned ${state.raidStats.bounty}g.`,
      repelled ? 'text-emerald-300 font-bold' : 'text-red-300 font-bold');
    showToast(`${repelled ? 'Raid defended' : 'Heart breached'} · lost ${stolenGold}g · +${state.raidStats.bounty}g bounty`);
  } else if (foreign) {
    state.gold += g; state.diamonds += d; state.exp += exp; state.totalExpEarned += exp;
    const recoveredGear = ext.flatMap((u) => u.gearLoot || []);
    recoveredGear.forEach((id) => { if (PR.EQUIPMENT_CATALOG[id]) state.armoryInventory.push(id); });
    if (recoveredGear.length) addLog(`⚒️ Recovered ${recoveredGear.length} equipment item(s) for your Armory.`, 'text-violet-300');
    addLog(`🏆 Invasion complete! Plundered ${g}g, ${d}d, ${exp}exp.`, 'text-amber-300 font-bold'); showToast(`Plunder: +${g}g +${d}d +${exp}exp`);
  } else { addLog('🏁 Training raid complete (loot returned to your vaults).', 'text-amber-300'); }

  const homeEnts = homeEntities();
  units.filter((u) => u.homeEntityId).forEach((u) => {
    const e = homeEnts.find((x) => x.id === u.homeEntityId); if (!e) return;
    if (u.hp > 0) { e.raidsSurvived = (e.raidsSurvived || 0) + 1; addLog(`🎖️ ${e.type} returns home a veteran.`, 'text-emerald-300'); }
    else { e.woundedUntil = Date.now() + 60000; e.deployed = false; addLog(`🩹 ${e.type} was gravely wounded (unavailable 60s).`, 'text-orange-300'); }
  });
  if (!foreign) units.filter((u) => u.team === 'defender' && u.sourceEntityId).forEach((u) => {
    const e = state.entities.find((x) => x.id === u.sourceEntityId); if (!e) return;
    if (u.hp > 0) e.raidsSurvived = (e.raidsSurvived || 0) + 1;
    else if (inbound) { e.woundedUntil = Date.now() + 45000; e.deployed = false; }
  });
  if (foreign && socket && socket.connected && state.activeTargetKeeperId) {
    socket.emit('raid_completed', {
      targetKeeperId: state.activeTargetKeeperId, stolenGold: g, stolenDiamonds: d, stolenExp: exp, attackerName: state.keeperName,
      invadersSlain: state.raidStats.invadersSlain, defenseBounty: state.raidStats.bounty,
      defendersSurvived: units.filter((u) => u.team === 'defender' && u.hp > 0 && u.sourceEntityId).map((u) => u.sourceEntityId),
    });
  }
  state.dirty = true;
  stopRaidSimulation(); updateResourceHUD(); refreshPanels(); publishMyDungeon(true);
}

function spawnRaidUnitMesh(u) {
  const old = raidUnitMeshes.get(u.id); if (old) scene.remove(old);
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.54, 18), new THREE.MeshBasicMaterial({ color: u.team === 'attacker' ? 0x38bdf8 : 0xef4444, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
  const model = createCreatureModel(u.creatureType || 'unit_' + u.role, u.color, u.role);
  if (u.stealth) model.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.65; } });
  g.add(ring, model); g.position.set(u.x, 0, u.z);
  scene.add(g); raidUnitMeshes.set(u.id, g);
  const layer = $('floating-ui-layer');
  if (layer) {
    const ex = $('hp_' + u.id); if (ex) ex.remove();
    const hb = document.createElement('div'); hb.id = 'hp_' + u.id; hb.className = 'floating-hp-bar';
    hb.innerHTML = `<div class="floating-hp-fill ${u.team === 'attacker' ? 'bg-sky-400' : 'bg-red-500'}" style="width:${(u.hp / u.maxHp) * 100}%"></div>`;
    layer.appendChild(hb);
  }
}

// ---- combat primitives
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const hasP = (u, p) => (u.passives || []).includes(p);
function freezeUnit(u, t) { if (hasP(u, 'frost_immune')) return; u.freezeTimer = Math.max(u.freezeTimer || 0, t); }
const livingUnits = () => state.raidUnits.filter((u) => u.hp > 0 && !u.extracted);

function dealDamage(t, amount, color, src, ignoreArmor) {
  if (t.hp <= 0) return 0;
  let a = amount * (ignoreArmor ? 1 : 1 - (t.armor || 0));
  if (hasP(t, 'shield_wall') && src && src.range >= 3) a *= 0.6;
  a = Math.max(1, Math.round(a));
  t.hp = Math.max(0, t.hp - a);
  window.SFX?.play('attack_hit'); if (t.hp > 0) window.SFX?.creature(t.creatureType, 'hurt');
  showDamagePopup(t.x, 1.5, t.z, `-${a}`, color || '#ef4444');
  const fill = document.querySelector(`#hp_${t.id} .floating-hp-fill`); if (fill) fill.style.width = `${(t.hp / t.maxHp) * 100}%`;
  if (t.hp <= 0) handleDeath(t, src);
  return a;
}
function hideUnit(u) {
  const m = raidUnitMeshes.get(u.id); if (m) scene.remove(m); raidUnitMeshes.delete(u.id);
  const hb = $('hp_' + u.id); if (hb) hb.remove();
}
function dropLoot(u) {
  if (u.loot && (u.loot.g || u.loot.d || u.loot.exp || u.gearLoot?.length)) {
    const g = worldToGrid(u.x, u.z) || worldToGrid(state.raidInfo.portalW.x, state.raidInfo.portalW.z);
    if (g) createRaidDrop(g.x, g.z, { gold: u.loot.g, diamonds: u.loot.d, exp: u.loot.exp, gearId: u.gearLoot?.[0] });
  }
  (u.carriedNodes || []).forEach((id) => { const n = state.entities.find((e) => e.id === id); if (n) { n.looted = false; const m = entityMeshes.get(n.id); if (m) m.visible = true; } });
  u.carriedNodes = []; if (u.loot) u.loot = { g: 0, d: 0, exp: 0 }; u.carrying = false;
}
function createRaidDrop(x, z, contents = {}) {
  const drop = { id: uid(), x, z, picked: false, ...contents }; state.raidDrops.push(drop); spawnRaidDropMesh(drop); return drop;
}
function handleDeath(u, src) {
  window.SFX?.creature(u.creatureType, 'death');
  hideUnit(u);
  if (u.team === 'defender' && u.effects && u.effects.reviveAtHeartDelay && !u.revived) {
    u.revived = true; u.reviveTimer = u.effects.reviveAtHeartDelay; addLog(`💠 ${u.name}'s Soul-Anchor flares — it will rise again!`, 'text-purple-300'); return;
  }
  u.dead = true; addLog(`☠️ ${u.name} was slain!`, 'text-stone-300');
  if (u.effects && u.effects.deathBlastDamage) {
    spawnParticlesAt(u.x, u.z, 0xf97316, 18);
    livingUnits().filter((e) => e.team !== u.team && dist2(e, u) < 2.6).forEach((e) => dealDamage(e, u.effects.deathBlastDamage, '#f97316', u, true));
  }
  if (u.team === 'attacker') { if (src && src.team === 'defender') { state.raidStats.invadersSlain++; state.raidStats.bounty += Math.round(40 * ((src.effects && src.effects.lootBountyMult) || 1)); } dropLoot(u); }
  else {
    state.raidStats.defendersSlain++;
    if (!state.raidInfo.inbound) {
      const victim = u.sourceEntityId && state.entities.find((e) => e.id === u.sourceEntityId);
      const gear = victim ? Object.values(victim.equipment || {}).filter(Boolean) : [];
      const gearId = gear.length && Math.random() < 0.3 ? gear[Math.floor(Math.random() * gear.length)] : null;
      createRaidDrop(worldToGrid(u.x, u.z)?.x ?? state.raidInfo.heart.x, worldToGrid(u.x, u.z)?.z ?? state.raidInfo.heart.z,
        { gold: 30 + Math.floor(Math.random() * 51), gearId });
    }
  }
}
function spawnBolt(a, b, color) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), new THREE.MeshBasicMaterial({ color }));
  m.position.set(a.x, 1, a.z); scene.add(m);
  state.projectiles.push({ m, from: { x: a.x, z: a.z }, to: b, t: 0 });
}
function performAttack(u, t) {
  window.SFX?.creature(u.creatureType, 'attack');
  const base = u.atk * (u.starved ? 0.5 : 1), fx = u.effects || {};
  const col = u.team === 'attacker' ? '#38bdf8' : '#ef4444';
  if (u.range >= 3) spawnBolt(u, t, u.team === 'attacker' ? 0x38bdf8 : 0xa855f7);
  const foes = livingUnits().filter((e) => e.team !== u.team);
  let dealt = dealDamage(t, base, col, u);
  if (fx.bleedDps) { t.bleedDps = fx.bleedDps; t.bleedT = fx.bleedDuration || 3; }
  if (fx.splashRatio) foes.filter((e) => e !== t && dist2(e, t) < 2.2).forEach((e) => dealDamage(e, base * fx.splashRatio, col, u));
  if (hasP(u, 'cleave_of_ruin')) foes.filter((e) => e !== t && dist2(e, u) < 2.4).forEach((e) => dealDamage(e, base * 0.7, col, u));
  if (hasP(u, 'arcane_chain')) {
    let prev = t; const hit = new Set([t.id]);
    for (let i = 0; i < 3; i++) {
      const nx = foes.filter((e) => e.hp > 0 && !hit.has(e.id) && dist2(e, prev) < 4.5).sort((a, b) => dist2(a, prev) - dist2(b, prev))[0];
      if (!nx) break; hit.add(nx.id); spawnBolt(prev, nx, 0x22d3ee);
      dealDamage(nx, base * 0.7 * (nx.role === 'Tank' ? 1.3 : 1), '#22d3ee', u); prev = nx;
    }
  }
  if (hasP(u, 'siphon_mend')) {
    const al = livingUnits().filter((a) => a.team === u.team && a.hp < a.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (al) al.hp = Math.min(al.maxHp, al.hp + dealt);
  }
  if (hasP(u, 'vault_snatch') && t.carrying && t.hp > 0) { dropLoot(t); addLog(`🦇 ${u.name} snatched stolen loot back to the vault!`, 'text-emerald-300'); }
  if (livingUnits().some((a) => a.team === u.team && hasP(a, 'crimson_mist') && dist2(a, u) < 6)) u.hp = Math.min(u.maxHp, u.hp + dealt * 0.2);
  u.cd = 1.0;
}
function doHeal(u, t) {
  if (u.cd > 0) return;
  window.SFX?.creature(u.creatureType, 'attack');
  const amt = Math.round(28 * ((u.effects && u.effects.healMultiplier) || 1));
  t.hp = Math.min(t.maxHp, t.hp + amt); showDamagePopup(t.x, 1.5, t.z, `+${amt}`, '#4ade80');
  if (u.effects && u.effects.cleanseFreeze) t.freezeTimer = 0;
  const fill = document.querySelector(`#hp_${t.id} .floating-hp-fill`); if (fill) fill.style.width = `${(t.hp / t.maxHp) * 100}%`;
  u.cd = 1.4;
}

// ---- movement
function stepUnitTowards(u, tx, tz, spd, dt) {
  const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz); if (d <= 0.04) return;
  const nx = u.x + (dx / d) * Math.min(d, spd * dt), nz = u.z + (dz / d) * Math.min(d, spd * dt), g = worldToGrid(nx, nz);
  if (!g || !isWalkableTile(g.x, g.z)) return;
  const door = state.entities.find((e) => e.type === 'door' && e.locked && e.x === g.x && e.z === g.z);
  if (door) {
    if (u.team === 'defender') { if (!(u.effects && u.effects.bypassLockedDoors)) return; }
    else { damageDoor(door, u, dt); return; }
  }
  u.x = nx; u.z = nz;
}
function damageDoor(door, u, dt) {
  const mult = ((u.effects && u.effects.doorDamageMult) || 1) * (hasP(u, 'door_breaker') ? 1.5 : 1);
  door.hp -= (u.role === 'Sapper' ? 65 : 14) * mult * dt;
  if (door.hp <= 0) { door.locked = false; spawnEntityMesh(door); addLog('💥 A locked door was shattered!', 'text-orange-400'); }
}
function moveToGrid(u, goal, spd, dt, avoid) {
  const g = worldToGrid(u.x, u.z); if (!g) return;
  if (g.x === goal.x && g.z === goal.z) { const w = gridToWorld(goal.x, goal.z); return stepUnitTowards(u, w.x, w.z, spd, dt); }
  u.pathT = (u.pathT || 0) - dt;
  const key = goal.x + ',' + goal.z;
  if (u.pathT <= 0 || u.pathKey !== key || !u.path || !u.path.length) { u.path = findPathAStar(g.x, g.z, goal.x, goal.z, avoid); u.pathKey = key; u.pathT = 0.6; }
  while (u.path.length && u.path[0].x === g.x && u.path[0].z === g.z) u.path.shift();
  const n = u.path[0]; if (!n) return;
  const w = gridToWorld(n.x, n.z); stepUnitTowards(u, w.x, w.z, spd, dt);
}
function moveToWorld(u, p, spd, dt, avoid) { const g = worldToGrid(p.x, p.z); if (g) moveToGrid(u, g, spd, dt, avoid); }

function formationGoal(unit, x, z) {
  const cacheKey = `${x},${z}`;
  if (unit.formationGoalKey === cacheKey && unit.formationGoal) return unit.formationGoal;
  const offsets = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  const start = unit.squadIndex % offsets.length;
  for (let i = 0; i < offsets.length; i++) {
    const [dx, dz] = offsets[(start + i) % offsets.length], gx = x + dx, gz = z + dz;
    if (isWalkableTile(gx, gz) && canPathToGrid(unit, gx, gz)) {
      unit.formationGoalKey = cacheKey; return (unit.formationGoal = { x: gx, z: gz });
    }
  }
  for (let r = 2; r < GRID_SIZE; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    const gx = x + dx, gz = z + dz;
    if (isWalkableTile(gx, gz) && canPathToGrid(unit, gx, gz)) {
      unit.formationGoalKey = cacheKey; return (unit.formationGoal = { x: gx, z: gz });
    }
  }
  const current = worldToGrid(unit.x, unit.z) || { x, z };
  unit.formationGoalKey = cacheKey; return (unit.formationGoal = current);
}
function canPathToGrid(unit, x, z) {
  const from = worldToGrid(unit.x, unit.z); if (!from || !isWalkableTile(x, z)) return false;
  return (from.x === x && from.z === z) || findPathAStar(from.x, from.z, x, z, false).length > 0;
}

function collectTreasureNode(unit, node) {
  if (!node || node.looted) return false;
  node.looted = true; window.SFX?.play('treasure:' + node.type); const mesh = entityMeshes.get(node.id); if (mesh) mesh.visible = false;
  unit.loot.g += node.goldVal || 0; unit.loot.d += node.diamondVal || 0; unit.loot.exp += node.expVal || 0;
  unit.carriedNodes.push(node.id); unit.carrying = true;
  spawnParticles(node.x, node.z, 0xfbbf24, 12); addLog(`🪙 ${unit.name} recovered ${node.type.replaceAll('_', ' ')} and is retreating.`, 'text-amber-300');
  return true;
}

function collectRaidDrop(unit, drop) {
  if (!drop || drop.picked) return;
  drop.picked = true; window.SFX?.play('treasure:drop'); unit.loot.g += drop.gold || 0; unit.loot.d += drop.diamonds || 0; unit.loot.exp += drop.exp || 0;
  if (drop.gearId) unit.gearLoot.push(drop.gearId);
  const mesh = raidDropMeshes.get(drop.id); if (mesh) scene.remove(mesh); raidDropMeshes.delete(drop.id);
  unit.carrying = true; addLog(`🎒 ${unit.name} picked up spoils${drop.gearId ? ` and ${PR.EQUIPMENT_CATALOG[drop.gearId]?.name || 'gear'}` : ''}.`, 'text-violet-300');
}

function applyBiomeHazard(dt) {
  const I = state.raidInfo; if (!I || I.inbound) return;
  if (I.hazard) {
    const h = I.hazard; h.timer -= dt;
    if (hazardMarker) { const p = gridToWorld(h.x, h.z); hazardMarker.position.set(p.x, 0.1, p.z); hazardMarker.visible = true; hazardMarker.material.opacity = h.timer > h.delay ? 0.8 : 0.3; }
    if (h.timer <= h.delay && !h.triggered) {
      h.triggered = true; const center = gridToWorld(h.x, h.z), volcanic = I.biome === 'Volcanic Basalt', crystal = I.biome === 'Crystal Wastes';
      spawnParticlesAt(center.x, center.z, volcanic ? 0xf97316 : crystal ? 0x67e8f9 : 0x93c5fd, 24);
      livingUnits().filter((u) => dist2(u, center) < 2.2).forEach((u) => {
        if (volcanic || crystal) dealDamage(u, volcanic ? 42 : 34, volcanic ? '#fb923c' : '#67e8f9', null, true);
        else { u.slowTimer = Math.max(u.slowTimer || 0, 4); u.visionPenaltyTimer = Math.max(u.visionPenaltyTimer || 0, 4); }
      });
      addLog(volcanic ? '🌋 Basalt vents erupt!' : crystal ? '💎 Crystal shards burst from the floor!' : I.biome === 'Frost Peaks' ? '❄️ A whiteout sweeps the halls!' : '🍃 Spore clouds drift through the cavern!', 'text-orange-300 font-bold');
    }
    if (h.timer <= 0) { I.hazard = null; if (hazardMarker) hazardMarker.visible = false; I.hazardCooldown = 13 + Math.random() * 9; }
    return;
  }
  I.hazardCooldown -= dt; if (I.hazardCooldown > 0) return;
  const candidates = [];
  for (let z = 1; z < GRID_SIZE - 1; z++) for (let x = 1; x < GRID_SIZE - 1; x++) if (isWalkableTile(x, z)) candidates.push({ x, z });
  if (!candidates.length) return;
  const tile = candidates[Math.floor(Math.random() * candidates.length)]; I.hazard = { ...tile, timer: 3.2, delay: 1.5, triggered: false };
  if (hazardMarker) { const p = gridToWorld(tile.x, tile.z); hazardMarker.position.set(p.x, 0.1, p.z); hazardMarker.visible = true; }
  addLog(`⚠️ ${I.biome} hazard forming — move your raiders!`, 'text-orange-300');
}

// ---- attacker objective logic (loot -> escape) incl. sapper breaching
function attackerObjective(u, spd, dt, p) {
  const I = state.raidInfo;
  if (I.inbound) {
    const lockedDoor = state.entities.filter((e) => e.type === 'door' && e.locked)
      .sort((a, b) => dist2(u, gridToWorld(a.x, a.z)) - dist2(u, gridToWorld(b.x, b.z)))[0];
    if (lockedDoor && dist2(u, I.heartW) > 3) {
      const doorPos = gridToWorld(lockedDoor.x, lockedDoor.z);
      if (dist2(u, doorPos) < 1.7) damageDoor(lockedDoor, u, dt);
      else moveToGrid(u, formationGoal(u, lockedDoor.x, lockedDoor.z), spd, dt, p.avoidTraps);
      return;
    }
    if (dist2(u, I.heartW) < 1.6) {
      const hit = u.atk * 0.28 * dt; I.heartHp = Math.max(0, I.heartHp - hit);
      I.stolenGold = (I.stolenGold || 0) + hit * 0.7; I.stolenDiamonds = (I.stolenDiamonds || 0) + hit * 0.08;
    } else moveToGrid(u, formationGoal(u, I.heart.x, I.heart.z), spd, dt, p.avoidTraps);
    return;
  }
  u.carrying = u.loot.g > 0 || u.loot.d > 0 || u.loot.exp > 0 || u.gearLoot?.length > 0;
  const leave = () => {
    if (dist2(u, I.portalW) < 0.9) { u.extracted = true; hideUnit(u); addLog(u.carrying ? `💰 ${u.name} escaped through the Portal with loot!` : `🚪 ${u.name} withdrew.`, 'text-emerald-300'); }
    else moveToGrid(u, I.portal, spd, dt, p.avoidTraps);
  };
  if (I.order?.mode === 'extract') return leave();
  if (!I.order) {
    const rally = u.startDriftGoal || I.portalW;
    if (dist2(u, rally) > 0.55) moveToWorld(u, rally, spd, dt, p.avoidTraps);
    return;
  }
  const nearbyDrop = state.raidDrops.find((d) => !d.picked && dist2(u, gridToWorld(d.x, d.z)) < 0.9);
  if (nearbyDrop) { collectRaidDrop(u, nearbyDrop); return; }
  const order = I.order;
  if (order) {
    const at = gridToWorld(order.x, order.z);
    if (order.mode === 'loot' || order.mode === 'room') {
      if (order.mode === 'loot') {
        const drop = state.raidDrops.find((d) => d.id === order.entityId && !d.picked);
        if (drop) {
          const w = gridToWorld(drop.x, drop.z);
          if (dist2(u, w) < 0.9) collectRaidDrop(u, drop);
          else moveToGrid(u, formationGoal(u, drop.x, drop.z), spd, dt, p.avoidTraps);
          return;
        }
      }
      let node = order.mode === 'loot' ? state.entities.find((e) => e.id === order.entityId && !e.looted) : null;
      if (!node) node = state.entities.filter((e) => !e.looted && (e.goldVal || e.diamondVal || e.expVal))
        .filter((e) => unitCanSee(u, gridToWorld(e.x, e.z)) && canPathToGrid(u, e.x, e.z))
        .filter((e) => order.mode !== 'room' || Math.hypot(e.x - order.x, e.z - order.z) <= 3)
        .sort((a, b) => dist2(u, gridToWorld(a.x, a.z)) - dist2(u, gridToWorld(b.x, b.z)))[0];
      if (node) {
        const w = gridToWorld(node.x, node.z);
        if (dist2(u, w) < 0.9) collectTreasureNode(u, node);
        else moveToGrid(u, formationGoal(u, node.x, node.z), spd, dt, p.avoidTraps);
        return;
      }
    }
    if (order.mode === 'heart') {
      const defendersNear = livingUnits().some((e) => e.team === 'defender' && dist2(e, I.heartW) < 3.5);
      if (dist2(u, I.heartW) < 1.6 && !defendersNear) {
        I.heartHp = Math.max(0, I.heartHp - (u.atk * 0.34) * dt);
        if (Math.floor(I.heartHp) % 50 < 2) addLog(`💜 Dungeon Heart integrity: ${Math.ceil(I.heartHp)}%`, 'text-fuchsia-300');
      } else moveToGrid(u, formationGoal(u, order.x, order.z), spd, dt, p.avoidTraps);
      return;
    }
    if (order.mode === 'attack') {
      const target = state.entities.find((e) => e.id === order.entityId && e.category === 'creatures');
      const liveTarget = target && livingUnits().find((u2) => u2.sourceEntityId === target.id && u2.team === 'defender');
      if (liveTarget && unitCanSee(u, liveTarget)) return moveToWorld(u, liveTarget, spd, dt, p.avoidTraps);
    }
    const goal = formationGoal(u, order.x, order.z);
    if (Math.hypot(u.x - gridToWorld(goal.x, goal.z).x, u.z - gridToWorld(goal.x, goal.z).z) > 0.55) moveToGrid(u, goal, spd, dt, p.avoidTraps);
    return;
  }
  if (u.role === 'Sapper' && p.breachFirst) {
    const targets = state.entities.filter((e) => (e.type === 'door' && e.locked) || (e.type && e.type.includes('trap') && e.cdTimer < 20))
      .map((e) => ({ e, w: gridToWorld(e.x, e.z) })).filter((o) => dist2(u, o.w) < 9).sort((a, b) => dist2(u, a.w) - dist2(u, b.w));
    if (targets.length) {
      const { e, w } = targets[0];
      if (dist2(u, w) < 1.7) {
        if (e.type === 'door') damageDoor(e, u, dt);
        else { e.cdTimer = 60; e.armTimer = 0; spawnParticlesAt(w.x, w.z, 0x9ca3af, 6); addLog(`🔧 ${u.name} disarmed a ${e.type}.`, 'text-orange-300'); }
      } else moveToWorld(u, w, spd, dt, false);
      return;
    }
  }
  const drops = state.raidDrops.filter((d) => !d.picked).sort((a, b) => dist2(u, gridToWorld(a.x, a.z)) - dist2(u, gridToWorld(b.x, b.z)));
  if (drops.length) { const d = drops[0], w = gridToWorld(d.x, d.z); if (dist2(u, w) < 0.9) collectRaidDrop(u, d); else moveToGrid(u, { x: d.x, z: d.z }, spd, dt, p.avoidTraps); return; }
  const nodes = state.entities.filter((e) => !e.looted && (e.goldVal || e.diamondVal || e.expVal) && unitCanSee(u, gridToWorld(e.x, e.z)) && canPathToGrid(u, e.x, e.z));
  if (!nodes.length) return leave();
  const n = nodes.sort((a, b) => dist2(u, gridToWorld(a.x, a.z)) - dist2(u, gridToWorld(b.x, b.z)))[0], lw = gridToWorld(n.x, n.z);
  if (dist2(u, lw) < 0.9) collectTreasureNode(u, n);
  else moveToGrid(u, { x: n.x, z: n.z }, spd, dt, p.avoidTraps);
}

function stepRaidSimulation(dt) {
  const I = state.raidInfo; state.raidTime += dt;
  I.scoutTimer = Math.max(0, I.scoutTimer - dt);
  if (raidVisibilityAccum > 0.18) { raidVisibilityAccum = 0; updateRaidVisibility(); } else raidVisibilityAccum += dt;
  applyBiomeHazard(dt);
  // trap timers (+ Alchemist overcharge)
  const alch = state.raidUnits.filter((u) => u.hp > 0 && hasP(u, 'trap_overcharge'));
  state.entities.forEach((ent) => {
    if (!(ent.type && ent.type.includes('trap'))) return;
    if (ent.armTimer > 0) ent.armTimer = Math.max(0, ent.armTimer - dt);
    if (ent.cdTimer > 0) {
      const w = gridToWorld(ent.x, ent.z), boost = alch.some((a) => dist2(a, w) < 5) ? 2 : 1;
      ent.cdTimer = Math.max(0, ent.cdTimer - dt * boost);
    }
  });
  // revivals
  state.raidUnits.forEach((u) => {
    if (u.hp <= 0 && u.reviveTimer > 0) {
      u.reviveTimer -= dt;
      if (u.reviveTimer <= 0) { u.hp = Math.round(u.maxHp * (u.effects.reviveHpRatio || 0.5)); u.x = I.heartW.x; u.z = I.heartW.z; u.path = null; u.home = { x: I.heartW.x, z: I.heartW.z }; spawnRaidUnitMesh(u); addLog(`✨ ${u.name} rises at the Dungeon Heart!`, 'text-purple-300'); }
    }
  });
  const alive = livingUnits();
  const attackers = alive.filter((u) => u.team === 'attacker');
  if (attackers.length === 0) return finishRaid();

  // upkeep for units you own
  alive.forEach((u) => {
    if (u.upkeep > 0 && (u.team === 'attacker' || !state.viewingForeign)) {
      state.diamonds = Math.max(0, state.diamonds - u.upkeep * dt);
      if (state.diamonds <= 0 && !u.starved) { u.starved = true; addLog(`⚠️ ${u.name} weakens — no Diamonds for upkeep!`, 'text-red-300'); }
      else if (state.diamonds > 0) u.starved = false;
    }
  });
  const tc = { attacker: {}, defender: {} };
  alive.forEach((u) => { if (u.targetId) tc[u.team][u.targetId] = (tc[u.team][u.targetId] || 0) + 1; });

  for (const u of alive) {
    if (u.hp <= 0 || u.extracted) continue;
    if (u.bleedT > 0) { u.bleedT -= dt; u.hp -= u.bleedDps * dt; u.bleedAcc = (u.bleedAcc || 0) + u.bleedDps * dt; if (u.bleedAcc >= 5) { showDamagePopup(u.x, 1.5, u.z, `-${Math.round(u.bleedAcc)}`, '#dc2626'); u.bleedAcc = 0; } if (u.hp <= 0) { handleDeath(u, null); continue; } }
    u.cd = Math.max(0, u.cd - dt);
    if (u.phaseTimer > 0) u.phaseTimer -= dt;
    if (u.stunT > 0) { u.stunT -= dt; continue; }
    if (u.freezeTimer > 0) { u.freezeTimer -= dt; continue; }
    const spd = u.speed * (u.hasteTimer > 0 ? 1.5 : 1) * (u.slowTimer > 0 ? 0.55 : 1); if (u.hasteTimer > 0) u.hasteTimer -= dt;
    if (u.slowTimer > 0) u.slowTimer -= dt; if (u.visionPenaltyTimer > 0) u.visionPenaltyTimer -= dt;
    if (u.team === 'attacker' && u.startDriftTimer > 0) { u.startDriftTimer -= dt; stepUnitTowards(u, u.startDriftGoal.x, u.startDriftGoal.z, spd, dt); continue; }
    const ug = worldToGrid(u.x, u.z) || { x: 9, z: 2 };
    const p = AIEngine.params(u);
    const allies = alive.filter((a) => a.team === u.team && a.hp > 0), enemies = alive.filter((a) => a.team !== u.team && a.hp > 0);

    // floor traps vs attackers
    if (u.team === 'attacker') {
      const trap = state.entities.find((e) => e.type && e.type.includes('trap') && e.armTimer <= 0 && e.cdTimer <= 0 && e.x === ug.x && e.z === ug.z);
      if (trap) {
        trap.cdTimer = trap.cooldown || 5; window.SFX?.play('trap:' + trap.type); dealDamage(u, trap.damage, '#f97316', null, true);
        if (trap.type === 'frost_trap') freezeUnit(u, 3);
        spawnParticles(trap.x, trap.z, 0xef4444, 14); addLog(`💥 ${u.name} triggered ${trap.type} (-${trap.damage})!`, 'text-orange-400');
        if (u.hp <= 0) continue;
      }
    }
    // passives
    if (hasP(u, 'seismic_slam')) {
      u.slamT = (u.slamT || 0) - dt;
      if (u.slamT <= 0) { const near = alive.filter((e) => e.team !== u.team && e.range < 3 && dist2(e, u) < 2.4); if (near.length) { near.forEach((e) => { e.stunT = 1.5; }); spawnParticlesAt(u.x, u.z, 0xa8a29e, 14); u.slamT = 6; } else u.slamT = 0.5; }
    }
    if (hasP(u, 'shadow_escape') && !u.escaped && u.hp < u.maxHp * 0.3) { u.escaped = true; u.x = I.heartW.x; u.z = I.heartW.z; u.phaseTimer = 3; u.path = null; addLog(`🦇 ${u.name} dissolves into shadow and relocates!`, 'text-purple-300'); }

    // The player owns movement orders during an invasion. Raiders may fight enemies
    // already in weapon range, but must not abandon the selected objective to chase.
    if (u.team === 'attacker' && !I.inbound) {
      if (!I.order) { attackerObjective(u, spd, dt, p); continue; }
      const immediateThreat = enemies.filter((e) => unitCanSee(u, e) && dist2(u, e) <= u.range)
        .sort((a, b) => dist2(u, a) - dist2(u, b))[0];
      if (immediateThreat && u.cd <= 0) performAttack(u, immediateThreat);
      attackerObjective(u, spd, dt, p); continue;
    }
    if (u.team === 'defender' && I.inbound && I.defenseOrder) {
      const immediateThreat = enemies.filter((e) => unitCanSee(u, e) && dist2(u, e) <= u.range)
        .sort((a, b) => dist2(u, a) - dist2(u, b))[0];
      if (immediateThreat && u.cd <= 0) performAttack(u, immediateThreat);
      const goal = formationGoal(u, I.defenseOrder.x, I.defenseOrder.z);
      if (Math.hypot(u.x - gridToWorld(goal.x, goal.z).x, u.z - gridToWorld(goal.x, goal.z).z) > 0.65) moveToGrid(u, goal, spd, dt, p.avoidTraps);
      continue;
    }

    // AI decision
    const reachCache = new Map();
    const w = {
      allies, enemies, allyIds: new Set(allies.map((a) => a.id)), tileSize: TILE_SIZE,
      canSee: unitCanSee,
      canReach: (me, target) => { const key = `${me.id}:${target.id}`; if (!reachCache.has(key)) { const a = worldToGrid(me.x, me.z), b = worldToGrid(target.x, target.z); reachCache.set(key, !!a && !!b && (a.x === b.x && a.z === b.z || findPathAStar(a.x, a.z, b.x, b.z, false).length > 0)); } return reachCache.get(key); },
      objective: I.heartW, targetCount: (id) => tc[u.team][id] || 0,
      retreatPoint: (me) => (me.team === 'attacker' ? I.portalW : (allies.find((a) => a !== me && a.role === 'Healer') || { x: me.home.x, z: me.home.z })),
    };
    u.carrying = !!(u.loot && (u.loot.g || u.loot.d || u.loot.exp)) || !!u.gearLoot?.length;
    const act = AIEngine.think(u, w);
    switch (act.type) {
      case 'heal': doHeal(u, act.target); break;
      case 'attack': if (u.cd <= 0) performAttack(u, act.target); break;
      case 'chase': moveToWorld(u, act.target, spd, dt, p.avoidTraps); break;
      case 'kite':
        if (u.cd <= 0 && dist2(u, act.target) <= u.range) performAttack(u, act.target);
        else { const dx = u.x - act.target.x, dz = u.z - act.target.z, d = Math.hypot(dx, dz) || 1; stepUnitTowards(u, u.x + (dx / d) * 3, u.z + (dz / d) * 3, spd, dt); }
        break;
      case 'flee':
        if (u.team === 'attacker' && dist2(u, I.portalW) < 0.9) { u.extracted = true; hideUnit(u); addLog(`🏃 ${u.name} fled the fight!`, 'text-stone-300'); dropLoot(u); }
        else moveToWorld(u, act.goal, spd * 1.1, dt, false);
        break;
      case 'move': moveToWorld(u, act.goal, spd, dt, p.avoidTraps); break;
      case 'objective': if (u.team === 'attacker') attackerObjective(u, spd, dt, p); break;
      default: break;
    }
  }
  if (I.inbound && I.heartHp <= 0) return finishRaid();
}

// ---------------------------------------------------------------- effects
function spawnParticlesAt(wx, wz, color, count = 10) {
  const geo = new THREE.BoxGeometry(0.14, 0.14, 0.14), mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat); m.position.set(wx, 0.6, wz); scene.add(m);
    state.particles.push({ mesh: m, vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 3, vz: (Math.random() - 0.5) * 4, life: 0.6 });
  }
}
function spawnParticles(gx, gz, color, count) { const p = gridToWorld(gx, gz); spawnParticlesAt(p.x, p.z, color, count); }
function showDamagePopup(wx, wy, wz, text, color) {
  const v = new THREE.Vector3(wx, wy, wz).project(camera); if (v.z > 1) return;
  const layer = $('floating-ui-layer'); if (!layer) return;
  const el = document.createElement('div'); el.className = 'damage-popup';
  el.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`; el.style.top = `${(-(v.y * 0.5) + 0.5) * innerHeight}px`; el.style.color = color; el.textContent = text;
  layer.appendChild(el); setTimeout(() => el.remove(), 950);
}
function addLog(msg, cls = 'text-stone-300') {
  const box = $('event-log'); if (!box) return;
  const d = document.createElement('div'); d.className = cls; d.textContent = msg; box.appendChild(d);
  while (box.children.length > 120) box.removeChild(box.firstChild);
  box.scrollTop = box.scrollHeight;
}
function showToast(msg) {
  const b = $('toast-box'), t = $('toast-msg'); if (!b || !t) return;
  t.textContent = msg; b.style.opacity = '1'; clearTimeout(window._tt); window._tt = setTimeout(() => { b.style.opacity = '0'; }, 2600);
}

// ---------------------------------------------------------------- creature management
function unlockCreature(id) {
  const c = PR.CREATURE_ROSTER[id]; if (!c || state.unlockedCreatures.includes(id)) return;
  if (ulevel().level < c.requiredLevel) return showToast(`Requires Underlord Level ${c.requiredLevel}`);
  if (state.exp < c.unlockExpCost) return showToast(`Need ${c.unlockExpCost} exp`);
  pay({ exp: c.unlockExpCost }); state.unlockedCreatures.push(id); refreshPanels(); showToast(`Researched ${c.name}!`);
}
function upgradeCreatureLevel(id) {
  const e = homeEntities().find((x) => x.id === id); if (!e) return;
  const max = PR.maxCreatureLevelFor(ulevel().level), cost = PR.getCreatureLevelCost(e);
  if ((e.level || 1) >= max) return showToast(`Max level for your rank is ${max} — raise your Underlord Level.`);
  if (!canAfford(cost)) return showToast('Cannot afford: ' + fmtCost(cost));
  pay(cost); e.level = (e.level || 1) + 1; showToast(`Leveled up to Lv.${e.level}!`); afterCreatureChange(e);
}
function buyCreatureAI(id) {
  const e = homeEntities().find((x) => x.id === id); if (!e) return;
  const role = PR.CREATURE_ROSTER[e.type].role, next = PR.getNextAIScript(role, e.aiLevel || 0);
  if (!next) return; if (!canAfford(next.cost)) return showToast('Cannot afford: ' + fmtCost(next.cost));
  pay(next.cost); e.aiLevel = next.level; showToast(`AI upgraded: ${next.name}`); addLog(`🧠 ${PR.CREATURE_ROSTER[e.type].name} learned "${next.name}".`, 'text-purple-300'); afterCreatureChange(e);
}
function trainRaiderAI(role) {
  const next = PR.getNextAIScript(role, raiderAILevel(role)); if (!next) return;
  if (!canAfford(next.cost)) return showToast('Cannot afford: ' + fmtCost(next.cost));
  pay(next.cost); state.raiderAI[role] = next.level; showToast(`Raiders (${role}) now use "${next.name}"`); refreshPanels();
}
function toggleDeploy(id) {
  const e = homeEntities().find((x) => x.id === id); if (!e) return;
  if (isWounded(e)) return showToast('Wounded — recovering…');
  if (!e.deployed && homeCreatures().filter((c) => c.deployed).length >= 6) return showToast('Max 6 creatures per invasion party.');
  e.deployed = !e.deployed; afterCreatureChange(e);
  showToast(e.deployed ? 'Creature joins your next invasion (leaves your defence!)' : 'Creature recalled to defend');
  publishMyDungeon(true);
}
function afterCreatureChange(e) { state.dirty = true; if (!state.viewingForeign) spawnEntityMesh(e); updateResourceHUD(); refreshPanels(); }

function equipItemToDefender(entId, itemId) {
  const ent = homeEntities().find((e) => e.id === entId && e.category === 'creatures'), item = PR.EQUIPMENT_CATALOG[itemId], idx = state.armoryInventory.indexOf(itemId);
  if (!ent || !item || idx === -1) return;
  if (!PR.canEquip(ent, item)) return showToast('This creature cannot use that item.');
  ent.equipment = ent.equipment || { weapon: null, relic: null, relic2: null };
  const slots = PR.getEquipSlots(ent); let slot = item.slot;
  if (slot === 'relic') slot = !ent.equipment.relic ? 'relic' : (slots.includes('relic2') && !ent.equipment.relic2 ? 'relic2' : 'relic');
  if (ent.equipment[slot]) state.armoryInventory.push(ent.equipment[slot]);
  ent.equipment[slot] = itemId; state.armoryInventory.splice(idx, 1);
  showToast(`Equipped ${item.name}`); afterCreatureChange(ent);
}
function unequipSlot(entId, slot) {
  const ent = homeEntities().find((e) => e.id === entId); if (!ent || !ent.equipment || !ent.equipment[slot]) return;
  state.armoryInventory.push(ent.equipment[slot]); ent.equipment[slot] = null; afterCreatureChange(ent);
}
function craftEquipment(id) {
  const item = PR.EQUIPMENT_CATALOG[id]; if (!item) return;
  if (state.viewingForeign) return showToast('Return to your Sanctum to forge equipment.');
  const n = armoryCount();
  if (n < 1) return showToast('Build an Armory room first!');
  if (state.armoryInventory.length >= n * PR.ARMORY.capacityPerTile) return showToast('Armory full — build more Armory tiles.');
  if (!canAfford(item.craftCost)) return showToast('Insufficient resources to forge ' + item.name);
  pay(item.craftCost); state.armoryInventory.push(id); showToast(`⚒️ Forged ${item.name}!`); refreshPanels();
}
function purchaseGlobalUpgrade(id) {
  if (state.viewingForeign) return showToast('Return to your Sanctum to research upgrades.');
  if (armoryCount() < 1) return showToast('Build an Armory room first!');
  const def = GLOBAL_UPGRADE_CATALOG.find((u) => u.id === id); if (!def) return;
  const level = Math.max(0, Math.min(def.maxLevel, Number(state.globalUpgrades[id]) || 0));
  if (level >= def.maxLevel) return;
  const cost = def.costs[level]; if (!canAfford(cost)) return showToast('Insufficient resources for ' + def.name);
  pay(cost); state.globalUpgrades[id] = level + 1; state.dirty = true;
  refreshPanels(); publishMyDungeon(true);
  showToast(`${def.name} upgraded to rank ${level + 1}; all creatures benefit.`);
}

// ---------------------------------------------------------------- modals
function openDefenderModal(id) { window.SFX?.creature(state.entities.find((e) => e.id === id)?.type, 'select'); state.openDefenderId = id; $('defender-modal').classList.replace('hidden', 'flex'); renderDefenderModal(); }
function renderDefenderModal() {
  const body = $('defender-modal-body'), e = homeEntities().find((x) => x.id === state.openDefenderId);
  if (!e) return closeModal('defender-modal');
  const def = PR.CREATURE_ROSTER[e.type], s = creatureStats(e), vet = PR.getVeteranRank(e.raidsSurvived || 0), role = def.role;
  const ulv = ulevel().level, maxLv = PR.maxCreatureLevelFor(ulv), lvCost = PR.getCreatureLevelCost(e);
  const aiLv = s.aiLevel, next = PR.getNextAIScript(role, aiLv);
  const scripts = PR.AI_SCRIPTS[role].map((sc) => {
    const owned = sc.level <= aiLv, isNext = next && sc.level === next.level;
    return `<div class="flex items-center justify-between gap-2 p-1.5 rounded border ${owned ? 'border-emerald-700/60 bg-emerald-950/30' : 'border-stone-700 bg-black/30'}">
      <div><div class="text-xs font-bold ${owned ? 'text-emerald-300' : 'text-stone-300'}">${owned ? '✓' : '🔒'} L${sc.level} ${esc(sc.name)}</div><div class="text-[10px] text-stone-400">${esc(sc.desc)}</div></div>
      ${isNext ? `<button onclick="buyCreatureAI('${e.id}')" class="dk-btn px-2 py-1 rounded text-[10px] font-bold text-purple-300" ${canAfford(sc.cost) ? '' : 'disabled'}>Buy ${fmtCost(sc.cost)}</button>` : ''}</div>`;
  }).join('');
  const slotNames = { weapon: '⚔️ Weapon', relic: '🛡️ Relic', relic2: '💍 2nd Relic' };
  const slots = PR.getEquipSlots(e).map((sl) => {
    const it = e.equipment && e.equipment[sl] ? PR.EQUIPMENT_CATALOG[e.equipment[sl]] : null;
    return `<div class="flex items-center justify-between p-1.5 rounded border border-stone-700 bg-black/30"><div class="text-xs"><span class="text-stone-400">${slotNames[sl]}:</span> ${it ? `<b class="text-amber-300">${esc(it.name)}</b> <span class="text-[10px] text-stone-400">${esc(it.desc)}</span>` : '<span class="text-stone-500">empty</span>'}</div>
      ${it ? `<button onclick="unequipSlot('${e.id}','${sl}')" class="dk-btn px-2 py-0.5 rounded text-[10px]">Unequip</button>` : ''}</div>`;
  }).join('');
  const inv = state.armoryInventory.map((id) => ({ id, it: PR.EQUIPMENT_CATALOG[id] })).filter((o) => o.it && PR.canEquip(e, o.it));
  const invHtml = inv.length ? inv.map((o, i) => `<div class="flex items-center justify-between p-1.5 rounded border border-stone-800 bg-black/20"><div class="text-xs"><b>${esc(o.it.name)}</b> <span class="text-[10px] text-stone-400">(${o.it.slot}) ${esc(o.it.desc)}</span></div><button onclick="equipItemToDefender('${e.id}','${o.id}')" class="dk-btn px-2 py-0.5 rounded text-[10px] text-amber-300">Equip</button></div>`).join('')
    : '<div class="text-[11px] text-stone-500">No compatible gear in the Armory — forge some!</div>';
  body.innerHTML = `
    <div class="flex items-start justify-between border-b border-stone-700 pb-2">
      <div><h2 class="font-fantasy text-lg font-bold text-amber-400">${def.icon} ${esc(def.name)} <span class="text-sm text-stone-300">Lv.${s.level}</span></h2>
        <div class="text-xs text-stone-400">${esc(role)} · ${esc(vet.title)} (${e.raidsSurvived || 0} raids) · AI: <b class="text-purple-300">${esc(s.ai.name)}</b>${isWounded(e) ? ' · <span class="text-red-400">WOUNDED</span>' : ''}${e.deployed ? ' · <span class="text-sky-300">AWAY ON INVASION</span>' : ''}</div></div>
      <button onclick="closeModal('defender-modal')" class="dk-btn px-2.5 py-1 rounded text-xs">✕</button></div>
    <div class="grid grid-cols-5 gap-2 text-center text-xs">
      ${[['HP', s.maxHp], ['ATK', s.atk], ['SPD', s.speed], ['RNG', s.range], ['ARM', Math.round(s.armor * 100) + '%']].map(([k, v]) => `<div class="bg-black/40 border border-stone-700 rounded p-1.5"><div class="text-[9px] text-stone-400">${k}</div><div class="font-bold text-amber-200">${v}</div></div>`).join('')}</div>
    <div class="text-[11px] text-stone-400">${esc(def.desc || '')}${s.passives.length ? ' Passives: ' + s.passives.map(esc).join(', ') : ''}</div>
    <div class="flex flex-wrap gap-2">
      <button onclick="upgradeCreatureLevel('${e.id}')" class="dk-btn px-3 py-1.5 rounded text-xs font-bold text-emerald-300" ${(s.level >= maxLv || !canAfford(lvCost)) ? 'disabled' : ''}>⬆ Level ${s.level}→${s.level + 1} (${s.level >= maxLv ? 'max for rank ' + maxLv : fmtCost(lvCost)})</button>
      <button onclick="toggleDeploy('${e.id}')" class="dk-btn px-3 py-1.5 rounded text-xs font-bold text-sky-300">${e.deployed ? '🏠 Recall to defend' : '⚔️ Send on invasions'}</button></div>
    <div><div class="font-fantasy text-xs font-bold text-purple-300 mb-1">🧠 AI SCRIPTS — purchased levels improve tactics</div><div class="space-y-1">${scripts}</div></div>
    <div><div class="font-fantasy text-xs font-bold text-orange-300 mb-1">⚒️ EQUIPMENT</div><div class="space-y-1">${slots}</div>
      <div class="text-[11px] text-stone-400 mt-2 mb-1">Armory stock</div><div class="space-y-1 max-h-40 overflow-y-auto">${invHtml}</div></div>`;
}

function openArmory() { $('armory-modal').classList.replace('hidden', 'flex'); renderArmory(); }
function renderArmoryPalette() {
  const n = armoryCount(), inv = state.armoryInventory.length, cap = n * PR.ARMORY.capacityPerTile;
  const upgrades = GLOBAL_UPGRADE_CATALOG.map((u) => {
    const level = Math.max(0, Math.min(u.maxLevel, Number(state.globalUpgrades[u.id]) || 0));
    const cost = u.costs[level], maxed = level >= u.maxLevel;
    const disabled = state.viewingForeign || maxed || !canAfford(cost);
    return `<div class="min-w-52 max-w-52 p-2 rounded border border-emerald-800/70 bg-black/45 flex flex-col justify-between">
      <div><div class="text-xs font-bold text-emerald-200">${u.icon} ${u.name}</div><div class="text-[10px] text-stone-400 mt-1">${u.desc}</div>
      <div class="text-[10px] text-emerald-300 mt-1">Rank ${level}/${u.maxLevel} · affects all current and future creatures</div></div>
      <button onclick="purchaseGlobalUpgrade('${u.id}')" ${disabled ? 'disabled' : ''} class="dk-btn px-2 py-1 rounded text-[10px] mt-2">${maxed ? 'MAX RANK' : `Research ${fmtCost(cost)}`}</button></div>`;
  }).join('');
  const gear = Object.values(PR.EQUIPMENT_CATALOG).map((it) => {
    const owned = inv >= cap, locked = state.viewingForeign || owned || !canAfford(it.craftCost);
    const roles = (it.allowedRoles || []).join(', ') || 'All roles';
    return `<div class="min-w-52 max-w-52 p-2 rounded border border-orange-900/70 bg-black/45 flex flex-col justify-between">
      <div><div class="text-xs font-bold text-orange-200">⚒️ ${esc(it.name)}</div><div class="text-[10px] text-stone-400 mt-1">${esc(it.desc)}</div>
      <div class="text-[9px] text-stone-500 mt-1">${esc(it.slot)} · ${esc(roles)}</div></div>
      <button onclick="craftEquipment('${it.id}')" ${locked ? 'disabled' : ''} class="dk-btn px-2 py-1 rounded text-[10px] mt-2">${owned ? 'STOCK FULL' : `Forge ${fmtCost(it.craftCost)}`}</button></div>`;
  }).join('');
  return `<div class="flex items-stretch gap-2 py-1">
    <div class="min-w-36 p-2 rounded border border-stone-700 bg-black/60 text-[10px] text-stone-300 flex flex-col justify-center">
      <b class="font-fantasy text-amber-300">ARMORY · ${n} room${n === 1 ? '' : 's'}</b><span>Gear stock ${inv}/${cap}</span>
      <span class="mt-1 text-emerald-300">GLOBAL UPGRADES</span></div>${upgrades}
    <div class="min-w-36 p-2 rounded border border-stone-700 bg-black/60 text-[10px] text-orange-300 flex flex-col justify-center"><b class="font-fantasy">INDIVIDUAL GEAR</b><span>Equip crafted items to selected defenders using Inspect or Shift-click.</span></div>${gear}
  </div>`;
}
function renderArmory() {
  const n = armoryCount(), cap = n * PR.ARMORY.capacityPerTile, body = $('armory-modal-body');
  const items = Object.values(PR.EQUIPMENT_CATALOG).map((it) => `<div class="flex items-center justify-between p-1.5 rounded border border-stone-700 bg-black/30">
      <div><div class="text-xs font-bold text-amber-200">${esc(it.name)} <span class="text-[10px] text-stone-400">${it.slot} · ${esc((it.allowedRoles || []).join('/'))}</span></div><div class="text-[10px] text-stone-400">${esc(it.desc)}</div></div>
      <button onclick="craftEquipment('${it.id}')" class="dk-btn px-2 py-1 rounded text-[10px] font-bold text-orange-300" ${n < 1 || !canAfford(it.craftCost) ? 'disabled' : ''}>Forge ${fmtCost(it.craftCost)}</button></div>`).join('');
  const stock = {}; state.armoryInventory.forEach((id) => { stock[id] = (stock[id] || 0) + 1; });
  body.innerHTML = `<div class="flex items-center justify-between border-b border-stone-700 pb-2"><div><h2 class="font-fantasy text-lg font-bold text-orange-300">⚒️ ARMORY</h2>
    <div class="text-xs text-stone-400">${n} Armory tile(s) · stock ${state.armoryInventory.length}/${cap}${n < 1 ? ' — <span class="text-red-400">build an Armory room to forge gear</span>' : ''}</div></div>
    <button onclick="closeModal('armory-modal')" class="dk-btn px-2.5 py-1 rounded text-xs">✕</button></div>
    <div class="text-[11px] text-stone-300">In stock: ${Object.keys(stock).length ? Object.entries(stock).map(([id, c]) => `${esc(PR.EQUIPMENT_CATALOG[id]?.name || id)} ×${c}`).join(', ') : 'nothing'}. Equip items from a defender's Manage panel (shift+click or Roster tab).</div>
    <div class="space-y-1.5">${items}</div>`;
}

function closeModal(id) {
  const m = $(id); if (m) m.classList.replace('flex', 'hidden');
  if (id === 'lan-modal') WorldMap3D.close();
  if (id === 'defender-modal') state.openDefenderId = null;
}

// ---------------------------------------------------------------- world map UI (2D HUD minimap + 3D modal)
function renderWorldMaps() {
  const c = $('hud-world-canvas'); if (!c) return;
  const ctx = c.getContext('2d'), { cols, rows } = PR.WORLD, cw = c.width / cols, ch = c.height / rows;
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) { ctx.fillStyle = BIOME_COLORS[PR.biomeAt(q, r)]; ctx.fillRect(q * cw, r * ch, cw - 1, ch - 1); }
  state.worldPeers.forEach((p) => { if (p.keeperId === state.keeperId) return; ctx.fillStyle = p.online ? '#34d399' : '#94a3b8'; ctx.beginPath(); ctx.arc(((p.wx || 0) + 0.5) * cw, ((p.wz || 0) + 0.5) * ch, 6, 0, 6.283); ctx.fill(); });
  ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc((state.wx + 0.5) * cw, (state.wz + 0.5) * ch, 7, 0, 6.283); ctx.fill();
}
function openLanModal() {
  $('lan-modal').classList.replace('hidden', 'flex'); renderLanPeerList();
  WorldMap3D.open($('world3d-container'), {
    getSelf: () => ({ keeperId: state.keeperId, name: state.keeperName, wx: state.wx, wz: state.wz, biome: state.biome }),
    getPeers: () => state.worldPeers, onSelect: showWorldInfo,
  });
}
function showWorldInfo(info) {
  const el = $('world3d-info'); if (!el) return;
  const strike = state.hiredWarband.length + homeCreatures().filter((c) => c.deployed && !isWounded(c)).length;
  if (info.self) {
    el.innerHTML = `<div class="font-fantasy text-sm text-amber-400">🏰 ${esc(state.keeperName)} (You)</div><div>${esc(info.biome)} · tile (${info.col}, ${info.row})</div>
      <div class="mt-1">Level ${ulevel().level} ${esc(ulevel().title)} · Defenders ${homeCreatures().filter((c) => !c.deployed && !isWounded(c)).length} home / ${homeCreatures().filter((c) => c.deployed).length} away</div>`;
  } else if (info.peer) {
    const p = info.peer;
    const warband = (p.warband || []).map((id) => RAIDER_CATALOG.find((r) => r.id === id)?.name || id).join(', ') || 'Not listed';
    el.innerHTML = `<div class="font-fantasy text-sm ${p.online ? 'text-emerald-300' : 'text-slate-300'}">${esc(p.name)} <span class="text-[10px]">[${p.online ? 'ONLINE' : 'OFFLINE SNAPSHOT'}]</span></div>
      <div>${esc(p.biome)} · tile (${info.col}, ${info.row})</div><div class="mt-1">Defenders ${p.defenders ?? '?'} · Power ${p.power ?? '?'} · Loot ${p.treasure ?? '?'}</div>
      <div class="text-stone-400 mt-1">Rival Warband: ${esc(warband)}</div>
      <div class="text-stone-400 mt-1">Your strike force: ${strike} units (${state.hiredWarband.length} hired + ${strike - state.hiredWarband.length} sent creatures)</div>
      <button onclick="requestRaidTarget('${p.keeperId}')" class="dk-btn-crimson px-3 py-1.5 rounded text-xs font-bold mt-2">⚔️ Invade ${esc(p.name)}</button>
      <div><button onclick="editMyDungeon()" class="dk-btn px-3 py-1.5 rounded text-xs font-bold text-amber-300 mt-2">🏰 Edit my dungeon</button></div>`;
  } else {
    el.innerHTML = `<div class="font-fantasy text-sm text-stone-300">Unclaimed wilds</div><div>${esc(info.biome)} · tile (${info.col}, ${info.row})</div><div class="text-stone-400 mt-1">No keeper has built here yet.<div><button onclick="editMyDungeon()" class="dk-btn px-3 py-1.5 rounded text-xs font-bold text-amber-300 mt-2">🏰 Edit my dungeon</button></div></div>`;
  }
}
function renderLanPeerList() {
  const list = $('lan-peer-list'); if (!list) return;
  const peers = state.worldPeers.filter((p) => p.keeperId !== state.keeperId);
  if (!peers.length) { list.innerHTML = '<div class="text-xs text-stone-400 p-3 bg-black/40 rounded">No neighbouring keepers yet. Open another tab at <code>?player=2</code> (or another PC on the LAN) and click "Publish Map".</div>'; return; }
  list.innerHTML = peers.map((p) => `<div class="bg-black/50 border border-stone-700 rounded p-2 flex items-center justify-between gap-2">
      <div class="min-w-0"><div class="text-xs font-bold text-amber-300 truncate">${esc(p.name)} <span class="text-[10px] ${p.online ? 'text-emerald-400' : 'text-stone-400'}">[${p.online ? 'ONLINE' : 'OFFLINE'}]</span></div>
      <div class="text-[10px] text-stone-400">${esc(p.biome)} (${p.wx},${p.wz}) · ⚔${p.defenders} · pwr ${p.power ?? '?'} · 💰${p.treasure}</div>
      <div class="text-[9px] text-stone-500 truncate">Warband: ${(p.warband || []).map((id) => RAIDER_CATALOG.find((r) => r.id === id)?.name || id).map(esc).join(', ') || 'unknown'}</div></div>
      <div class="flex gap-1"><button onclick="WorldMap3D.selectKeeper('${esc(p.keeperId)}')" class="dk-btn px-2 py-1 rounded text-[10px]">📍</button>
      <button onclick="requestRaidTarget('${esc(p.keeperId)}')" class="dk-btn-crimson px-2 py-1 rounded text-[10px] font-bold">⚔️</button></div></div>`).join('');
}

// ---------------------------------------------------------------- HUD panels
function toolBtn(t, w = 78) {
  return `<button onclick="state.selectedTool='${t.id}';renderToolbar()" class="dk-btn px-2.5 py-1.5 rounded flex flex-col items-center min-w-[${w}px] ${state.selectedTool === t.id ? 'active' : ''}" title="${esc(t.desc || '')}">
    <span class="text-base">${t.icon}</span><span class="text-[10px] font-bold">${esc(t.name)}</span><span class="text-[9px] text-amber-400">${t.cost ? t.cost + 'g' : 'Free'}</span></button>`;
}
function renderCreaturePalette() {
  const lv = ulevel().level;
  const list = Object.values(PR.CREATURE_ROSTER).map((c) => {
    if (!state.unlockedCreatures.includes(c.id)) {
      const ok = lv >= c.requiredLevel;
      return `<button onclick="unlockCreature('${c.id}')" ${ok ? '' : 'disabled'} class="dk-btn px-2.5 py-1.5 rounded flex flex-col items-center min-w-[88px]" title="${esc(c.desc || '')}">
        <span class="text-base">🔒 ${c.icon}</span><span class="text-[10px] font-bold">${esc(c.name)}</span><span class="text-[9px] text-purple-300">${ok ? 'Unlock ' + c.unlockExpCost + 'exp' : 'Req Lv.' + c.requiredLevel}</span></button>`;
    }
    return `<button onclick="state.selectedTool='${c.id}';renderToolbar()" class="dk-btn px-2.5 py-1.5 rounded flex flex-col items-center min-w-[88px] ${state.selectedTool === c.id ? 'active' : ''}" title="${esc(c.desc || c.role)}">
      <span class="text-base">${c.icon}</span><span class="text-[10px] font-bold">${esc(c.name)}</span><span class="text-[9px] text-amber-400">${c.recruitCost.gold}g${c.recruitCost.diamonds ? ' + ' + c.recruitCost.diamonds + 'd' : ''}</span></button>`;
  }).join('');
  return toolBtn(TOOLS.creatures[0], 70) + list + toolBtn(TOOLS.creatures[1], 70);
}
function renderToolbar() {
  ['terrain', 'creatures', 'loot_traps', 'armory'].forEach((c) => {
    const el = $('tab-' + c); if (!el) return;
    const available = c !== 'armory' || armoryCount() > 0;
    el.disabled = !available;
    el.classList.toggle('active', c === state.activeCategory);
    el.classList.toggle('opacity-50', !available);
    el.title = c === 'armory' && !available ? 'Build an Armory room to unlock equipment.' : '';
  });
  const row = $('tool-buttons-row'); if (!row) return;
  if (state.activeCategory === 'armory') row.innerHTML = renderArmoryPalette();
  else row.innerHTML = state.activeCategory === 'creatures' ? renderCreaturePalette() : TOOLS[state.activeCategory].map((t) => toolBtn(t)).join('');
}
function setToolCategory(c) {
  if (c === 'armory' && armoryCount() < 1) return showToast('Build an Armory room to unlock equipment.');
  state.activeCategory = c; state.selectedTool = c === 'creatures' ? 'inspect' : (TOOLS[c]?.[0]?.id || null); renderToolbar();
}
function setLeftTab(tab) {
  ['warband', 'roster', 'spells'].forEach((t) => {
    const v = $('left-view-' + t); if (v) { v.classList.toggle('hidden', t !== tab); v.classList.toggle('flex', t === tab); }
    $('left-tab-' + t)?.classList.toggle('tab-on', t === tab);
  });
}
function renderHireRoster() {
  const list = $('hire-roster-list'); if (!list) return;
  list.innerHTML = RAIDER_CATALOG.map((h) => {
    const lvl = raiderAILevel(h.role), cur = PR.getAIScript(h.role, lvl), nx = PR.getNextAIScript(h.role, lvl);
    return `<div class="bg-black/45 border border-stone-700 rounded p-1.5">
      <div class="flex items-center justify-between"><div><div class="text-xs font-bold">${h.icon} ${h.name}</div><div class="text-[10px] text-stone-400">${h.role} • HP ${h.hp} • ATK ${h.atk}</div></div>
        <button onclick="hireRaider('${h.id}')" class="dk-btn px-2 py-1 rounded text-[10px] font-bold text-amber-300">+${h.cost}g</button></div>
      <div class="flex items-center justify-between mt-1 text-[10px]"><span class="text-purple-300" title="${esc(cur.desc)}">🧠 ${esc(cur.name)}</span>
        ${nx ? `<button onclick="trainRaiderAI('${h.role}')" class="dk-btn px-1.5 py-0.5 rounded text-[9px] text-purple-200" ${canAfford(nx.cost) ? '' : 'disabled'} title="${esc(nx.desc)}">→ ${esc(nx.name)} ${fmtCost(nx.cost)}</button>` : '<span class="text-stone-500">AI maxed</span>'}</div></div>`;
  }).join('');
  updateWarbandChips();
}
function hireRaider(id) {
  const h = RAIDER_CATALOG.find((x) => x.id === id);
  if (!h || state.hiredWarband.length >= 8 || state.gold < h.cost) return showToast('Cannot hire unit!');
  state.gold -= h.cost; state.hiredWarband.push(id); window.SFX?.creature(id, 'place'); state.dirty = true; updateResourceHUD(); updateWarbandChips();
}
function clearWarband() { state.hiredWarband = []; state.dirty = true; updateWarbandChips(); }
function updateWarbandChips() {
  const b = $('warband-count-badge'), c = $('active-warband-chips');
  if (b) b.textContent = `${state.hiredWarband.length}/8`;
  if (c) c.innerHTML = state.hiredWarband.map((id) => { const h = RAIDER_CATALOG.find((x) => x.id === id); return `<span class="bg-sky-950 border border-sky-700 text-sky-200 text-[10px] px-1.5 py-0.5 rounded">${h.icon} ${h.role}</span>`; }).join('');
}
function renderRoster() {
  const list = $('roster-list'); if (!list) return;
  const allCreatures = state.entities.filter((e) => e.category === 'creatures');
const fogSet = state.viewingForeign ? (state.isRaiding && state.raidInfo && !state.raidInfo.inbound ? state.raidInfo.visibleTiles : state.previewVisible) : null;
const hiddenCount = fogSet ? allCreatures.filter((e) => !fogSet.has(`${e.x},${e.z}`)).length : 0;
const cs = fogSet ? allCreatures.filter((e) => fogSet.has(`${e.x},${e.z}`)) : allCreatures;

  const fogNote = hiddenCount ? `<div class="text-[10px] text-amber-300 p-1">🌫️ ${hiddenCount} defender(s) remain unscouted.</div>` : '';
  if (!cs.length) { list.innerHTML = fogNote + (hiddenCount ? '' : '<div class="text-xs text-stone-500 p-2">No defenders in this dungeon.</div>'); return; }
  list.innerHTML = fogNote + cs.map((e) => {
    const d = PR.CREATURE_ROSTER[e.type]; if (!d) return '';
    const s = creatureStats(e), wounded = isWounded(e), left = wounded ? Math.ceil((e.woundedUntil - Date.now()) / 1000) : 0;
    return `<div class="bg-black/45 border ${e.deployed ? 'border-sky-600' : 'border-stone-700'} rounded p-1.5">
      <button onclick="focusOnCreature('${e.id}')" class="text-left text-xs font-bold hover:text-amber-200">${d.icon} ${esc(d.name)} <span class="text-stone-400">Lv${s.level} · ${esc(d.role)}</span></button>
      <div class="flex items-center justify-between">
        <div class="text-[9px] ${wounded ? 'text-red-400' : e.deployed ? 'text-sky-300' : 'text-emerald-400'}">${wounded ? 'wounded ' + left + 's' : e.deployed ? 'AWAY' : 'home'}</div></div>
      <div class="text-[10px] text-stone-400">${esc(s.veteranTitle)} · 🧠 ${esc(s.ai.name)} · ${Object.values(e.equipment || {}).filter(Boolean).length} items</div>
      <div class="flex gap-1 mt-1"><button onclick="focusOnCreature('${e.id}')" class="dk-btn px-2 py-0.5 rounded text-[10px] text-cyan-300">Focus</button>
        ${!state.viewingForeign ? `<button onclick="openDefenderModal('${e.id}')" class="dk-btn px-2 py-0.5 rounded text-[10px] text-amber-300">Manage</button>
        <button onclick="toggleDeploy('${e.id}')" class="dk-btn px-2 py-0.5 rounded text-[10px] text-sky-300" ${wounded ? 'disabled' : ''}>${e.deployed ? 'Recall' : 'Send ⚔️'}</button>` : ''}</div></div>`;
  }).join('');
}
function renderSpellbook() {
  const list = $('spellbook-list'); if (!list) return;
  list.innerHTML = SPELL_CATALOG.map((s) => {
    const un = state.unlockedSpells.includes(s.id), act = state.activeSpell === s.id;
    return `<div class="bg-black/45 border ${act ? 'border-cyan-400' : 'border-stone-700'} rounded p-2 flex items-center justify-between">
      <div><div class="text-xs font-bold text-cyan-200">${s.icon} ${s.name}</div><div class="text-[10px] text-stone-400">${s.desc}</div></div>
      <button onclick="unlockOrSelectSpell('${s.id}')" class="dk-btn px-2 py-1 rounded text-[10px] font-bold ${un ? 'text-cyan-300' : 'text-purple-300'}">${un ? (act ? 'Targeting...' : s.manaCost + 'd') : 'Unlock ' + s.expCost + 'exp'}</button></div>`;
  }).join('');
}
function refreshPanels() {
  renderToolbar(); renderHireRoster(); renderRoster(); renderSpellbook(); refreshLevelBadge(); updateHudBiome();
  const defenderModal = $('defender-modal');
  const armoryModal = $('armory-modal');
  if (state.openDefenderId && defenderModal && !defenderModal.classList.contains('hidden')) renderDefenderModal();
  if (armoryModal && !armoryModal.classList.contains('hidden')) renderArmory();
}

// ---------------------------------------------------------------- main loop
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05), elapsed = clock.getElapsedTime();
  const pan = 18 * dt, fwd = new THREE.Vector3(); camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
  const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
  const mv = (v, s) => { camera.position.addScaledVector(v, s); controls.target.addScaledVector(v, s); };
  if (keysPressed.w || keysPressed.arrowup) mv(fwd, pan);
  if (keysPressed.s || keysPressed.arrowdown) mv(fwd, -pan);
  if (keysPressed.a || keysPressed.arrowleft) mv(right, -pan);
  if (keysPressed.d || keysPressed.arrowright) mv(right, pan);
  if (cameraTransition) {
    cameraTransition.elapsed += dt;
    const t = Math.min(1, cameraTransition.elapsed / cameraTransition.duration), eased = t * t * (3 - 2 * t);
    controls.target.lerpVectors(cameraTransition.fromTarget, cameraTransition.target, eased);
    camera.position.lerpVectors(cameraTransition.fromPosition, cameraTransition.position, eased);
    if (t >= 1) cameraTransition = null;
  }
  controls.update(); tickResources(dt);
  const orbit = ((keysPressed.e ? 1 : 0) - (keysPressed.q ? 1 : 0)) * dt * 1.25;
  const tilt = ((keysPressed.c ? 1 : 0) - (keysPressed.z ? 1 : 0)) * dt * 0.9;
  const zoom = ((keysPressed['-'] || keysPressed._ ? 1 : 0) - (keysPressed['+'] || keysPressed['='] ? 1 : 0)) * dt * 2;
  if (orbit || tilt || zoom) {
    const offset = camera.position.clone().sub(controls.target), spherical = new THREE.Spherical().setFromVector3(offset);
    spherical.theta -= orbit;
    spherical.phi = Math.max(0.18, Math.min(1.45, spherical.phi + tilt));
    spherical.radius = Math.max(controls.minDistance, Math.min(controls.maxDistance, spherical.radius * Math.exp(zoom)));
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
    camera.lookAt(controls.target);
  }

  saveAccum += dt;
  if (saveAccum > 8) { saveAccum = 0; if (!state.isRaiding) { saveGame(); if (state.dirty && !state.viewingForeign) publishMyDungeon(true); } }

  for (let z = 0; z < GRID_SIZE; z++) for (let x = 0; x < GRID_SIZE; x++) { const a = tileMeshes[z]?.[x]?.userData?.animated; if (a) a.rotation.y += dt * 1.8; }

  if (!state.isRaiding && !state.viewingForeign) {
    rivalRaidTimer -= dt;
    if (rivalRaidTimer <= 0) launchRivalRaid();
  }
  if (state.isRaiding) {
    stepRaidSimulation(dt);
    if (state.isRaiding) for (const u of state.raidUnits) {
      if (u.hp <= 0 || u.extracted) continue;
      const gt = worldToGrid(u.x, u.z);
const seen = u.team === 'attacker' || !state.viewingForeign || !!(gt && state.raidInfo.visibleTiles.has(`${gt.x},${gt.z}`));
const m = raidUnitMeshes.get(u.id);
if (m) { m.position.set(u.x, Math.abs(Math.sin(elapsed * 9 + u.x)) * 0.1, u.z); m.visible = seen && !(u.phaseTimer > 0); }
const hb = $('hp_' + u.id);
if (hb) { hb.style.display = seen ? 'block' : 'none'; const v = new THREE.Vector3(u.x, 1.75, u.z).project(camera); if (v.z <= 1) { hb.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`; hb.style.top = `${(-(v.y * 0.5) + 0.5) * innerHeight}px`; } }  
    }
    raidDropMeshes.forEach((m) => { m.rotation.y += dt * 1.6; m.position.y = 0.55 + Math.sin(elapsed * 3 + m.position.x) * 0.09; });
    if (raidOrderMarker) raidOrderMarker.rotation.z += dt * 0.6;
  }
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i]; p.t += dt / 0.18;
    p.m.position.set(p.from.x + (p.to.x - p.from.x) * p.t, 1 + Math.sin(p.t * 3.14) * 0.4, p.from.z + (p.to.z - p.from.z) * p.t);
    if (p.t >= 1) { scene.remove(p.m); state.projectiles.splice(i, 1); }
  }
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i]; pt.life -= dt; pt.vy -= 9.8 * dt;
    pt.mesh.position.x += pt.vx * dt; pt.mesh.position.y += pt.vy * dt; pt.mesh.position.z += pt.vz * dt;
    if (pt.life <= 0) { scene.remove(pt.mesh); state.particles.splice(i, 1); }
  }
  renderer.render(scene, camera);
}

window.addEventListener('beforeunload', saveGame);
window.onload = function () {
  initThreeJS(); setLeftTab('warband'); refreshPanels(); updateResourceHUD(); renderWorldMaps(); initSocketLAN();
  setInterval(() => { if (!state.isRaiding) renderRoster(); }, 5000);
  animate();
};
