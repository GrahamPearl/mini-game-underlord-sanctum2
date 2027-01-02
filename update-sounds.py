#!/usr/bin/env python3
"""Adds sound effects + editor. Run from the dungeon-lan folder:  python update-sounds.py"""
import pathlib, shutil, sys, re

ENGINE = r'''/* Sound engine. SFX.play(event) / SFX.creature(type, action) / SFX.music(name) */
(() => {
  const DIR = '/assets/sounds/', KEY = 'sanctum_audio';
  let cfg = {}, track = null, wanted = 'build', active = 0;
  const last = {}, opt = { mute: false, music: 0.5, sfx: 0.8 };
  try { Object.assign(opt, JSON.parse(localStorage.getItem(KEY))); } catch (_) {}
  const url = f => DIR + encodeURIComponent(f);
  const has = k => cfg[k] && cfg[k].files && cfg[k].files.length;
  const pick = e => url(e.files[Math.floor(Math.random() * e.files.length)]);
  function play(key) {
    const e = cfg[key], now = Date.now();
    if (!has(key) || opt.mute || active >= 8 || now - (last[key] || 0) < (e.cooldown ?? 200)) return;
    last[key] = now; active++;
    const a = new Audio(pick(e)); let over = false;
    const end = () => { if (!over) { over = true; active--; a.pause(); } };
    a.volume = (e.volume ?? 1) * opt.sfx; a.loop = false; a.onended = a.onerror = end;
    a.play().catch(end); setTimeout(end, 8000);
  }
  function creature(type, action) {
    const k = `creature:${type}:${action}`;
    play(has(k) ? k : `creature:default:${action}`);
  }
  function fade(a, to, done) {
    clearInterval(a.fader);
    const step = (to - a.volume) / 20; let n = 0;
    a.fader = setInterval(() => {
      a.volume = Math.min(1, Math.max(0, a.volume + step));
      if (++n >= 20) { clearInterval(a.fader); done && done(); }
    }, 50);
  }
  function music(name) {
    wanted = name;
    const e = cfg['music:' + name], vol = opt.mute || !e ? 0 : (e.volume ?? 1) * opt.music;
    if (track && track.name === name) { track.volume = vol; return; }
    if (track) { const old = track; fade(old, 0, () => old.pause()); track = null; }
    if (!has('music:' + name)) return;
    const a = track = new Audio(pick(e));
    a.name = name; a.loop = e.loop !== false; a.volume = 0;
    a.play().then(() => fade(a, vol)).catch(() => { if (track === a) track = null; });
  }
  // Browsers block audio until the first click or key press
  ['pointerdown', 'keydown'].forEach(t => addEventListener(t, () => { if (!track) music(wanted); }, true));

  async function load() {
    try { cfg = (await (await fetch('/data/sounds.json', { cache: 'no-cache' })).json()).events || {}; }
    catch (e) { console.warn('sounds.json not loaded', e); return; }
    const files = [...new Set(Object.values(cfg).flatMap(e => e.files || []))];
    await Promise.all(files.map(f => new Promise(done => {
      const a = new Audio(); a.preload = 'auto';
      a.oncanplaythrough = done; a.onerror = () => { console.warn('Missing sound', f); done(); };
      setTimeout(done, 5000); a.src = url(f); a.load();
    })));
  }
  function controls() {
    const box = document.createElement('details');
    box.className = 'dk-panel text-xs text-stone-200 p-2';
    box.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:40';
    box.innerHTML = '<summary>🔊 Sound</summary><label class="block"><input type="checkbox" data-k="mute"> Mute</label>' +
      ['music', 'sfx'].map(k => `<label class="block">${k === 'sfx' ? 'Effects' : 'Music'} <input type="range" min="0" max="1" step="0.05" data-k="${k}"></label>`).join('');
    box.querySelectorAll('input').forEach(i => {
      const k = i.dataset.k, p = k === 'mute' ? 'checked' : 'value';
      i[p] = opt[k];
      i.oninput = () => {
        opt[k] = p === 'checked' ? i.checked : Number(i.value);
        try { localStorage.setItem(KEY, JSON.stringify(opt)); } catch (_) {}
        music(wanted);
      };
    });
    document.body.append(box);
  }
  window.SFX = { play, creature, music };
  controls();
  if (window.SanctumLoader) SanctumLoader.add('Tuning the war drums', load); else load();
})();
'''

EDITOR = r'''<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>Sound Events Editor</title>
<style>
body{font:14px system-ui;background:#17131c;color:#eee;max-width:980px;margin:auto;padding:16px}
button,select,input{font:inherit}button.on{background:#f6dc9a}
fieldset{border:1px solid #555;margin:8px 0;display:flex;flex-wrap:wrap;gap:10px;align-items:center}
</style></head><body>
<h2>Sound Events Editor</h2>
<p>Put audio files in <code>public/assets/sounds/</code>, then reload this page.</p>
<nav id="tabs"></nav><p><select id="who"></select></p><div id="rows"></div>
<button id="save">Save</button> <button id="export">Export JSON</button> <span id="msg" role="status"></span>
<script>
const CREATURES = ['default','bile_demon','dark_cleric','warlock','shadow_thief','goblin_sapper','bone_sentinel','blood_acolyte','gargoyle_stalker','brimstone_alchemist','crystal_lich','obsidian_golem','vampire_matriarch','horned_reaper','paladin','priestess','wizard','rogue','dwarf_sapper'];
const list = (p, s) => s.split(' ').map(x => p + x);
const TABS = {
  'Game events': ['build_room','attack_hit', ...list('raid_', 'start win lose'), ...list('raided_', 'alarm held breached report')],
  Creatures: null,
  'Spells, traps, loot': [...list('spell:', 'lightning heal haste freeze recall meteor'), ...list('trap:', 'spike_trap frost_trap blast_trap'), ...list('treasure:', 'gold_chest diamond_node knowledge_tome drop')],
  Music: list('music:', 'build raid defend')
};
const $ = id => document.getElementById(id);
const el = (tag, props) => Object.assign(document.createElement(tag), props);
let events = {}, files = [], tab = 'Game events';
const entry = k => events[k] || (events[k] = { files: [], volume: 1, cooldown: 200 });
function draw() {
  [...$('tabs').children].forEach(b => b.className = b.textContent === tab ? 'on' : '');
  $('who').hidden = tab !== 'Creatures';
  const keys = TABS[tab] || ['select','place','attack','hurt','death'].map(a => `creature:${$('who').value}:${a}`);
  $('rows').replaceChildren(...keys.map(row));
}
function row(k) {
  const e = events[k] || { files: [], volume: 1, cooldown: 200 };
  const box = el('fieldset'); box.append(el('legend', { textContent: k }));
  e.files.forEach((f, i) => {
    const b = el('button', { textContent: f + ' ✕', title: 'Remove' });
    b.onclick = () => { e.files.splice(i, 1); draw(); };
    box.append(b);
  });
  const add = el('select'); add.append(new Option('+ add file', ''), ...files.map(f => new Option(f, f)));
  add.onchange = () => { entry(k).files.push(add.value); draw(); };
  const vol = el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: e.volume ?? 1, title: 'Volume' });
  vol.oninput = () => entry(k).volume = Number(vol.value);
  box.append(add, 'Volume', vol);
  if (k.startsWith('music:')) {
    const loop = el('input', { type: 'checkbox', checked: e.loop !== false });
    loop.onchange = () => entry(k).loop = loop.checked;
    box.append(loop, 'Loop');
  } else {
    const cd = el('input', { type: 'number', min: 0, step: 50, value: e.cooldown ?? 200, style: 'width:80px' });
    cd.oninput = () => entry(k).cooldown = Number(cd.value);
    box.append('Cooldown ms', cd);
  }
  const test = el('button', { textContent: '▶ Test' });
  let playing;
  test.onclick = () => {
    if (playing) { playing.pause(); playing = null; return; }
    const cur = events[k];
    if (!cur || !cur.files.length) return $('msg').textContent = 'Add a file first.';
    playing = new Audio('/assets/sounds/' + encodeURIComponent(cur.files[Math.floor(Math.random() * cur.files.length)]));
    playing.volume = cur.volume ?? 1; playing.onended = () => playing = null;
    playing.play().catch(err => $('msg').textContent = err.message);
  };
  box.append(test);
  return box;
}
Object.keys(TABS).forEach(t => $('tabs').append(el('button', { textContent: t, onclick: () => { tab = t; draw(); } })));
CREATURES.forEach(c => $('who').append(new Option(c.replaceAll('_', ' '), c)));
$('who').onchange = draw;
const body = () => JSON.stringify({ events }, null, 2);
$('save').onclick = async () => {
  const r = await fetch('/api/sounds', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body() });
  $('msg').textContent = r.ok ? 'Saved. Refresh the game to hear it.' : 'Save failed: open this page on the server PC using localhost.';
};
$('export').onclick = () => el('a', { href: URL.createObjectURL(new Blob([body()])), download: 'sounds.json' }).click();
(async () => {
  files = await (await fetch('/api/sound-files')).json();
  events = (await (await fetch('/data/sounds.json', { cache: 'no-cache' })).json()).events || {};
  draw();
})().catch(e => $('msg').textContent = 'Could not load: ' + e.message);
</script></body></html>
'''

ROUTES = r'''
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
'''

# (file, text to find, code, position) ; each text must occur exactly once
def after(f, find, code): return (f, find, find + code)
def before(f, find, code): return (f, find, code + find)
M = 'public/js/main.js'
S = ' window.SFX?.'
PATCHES = [
    after('server.js', "app.use(express.json({ limit: '2mb' }));", '\n' + ROUTES),
    before('public/index.html', '<script src="/js/pathfinding.js"></script>', '<script src="/js/sound.js"></script>\n    '),
    after(M, 'state.grid[z][x] = tileMap[tool.id]; updateTileMesh(x, z);', S + "play('build_room');"),
    after(M, 'state.entities.push(ent); spawnEntityMesh(ent);', "\n    if (rc) window.SFX?.creature(rc.id, 'place'); else window.SFX?.play('build_room');"),
    after(M, 'state.hiredWarband.push(id);', S + "creature(id, 'place');"),
    after(M, 'function openDefenderModal(id) {', " window.SFX?.creature(state.entities.find((e) => e.id === id)?.type, 'select');"),
    after(M, 'state.diamonds -= sp.manaCost; updateResourceHUD();', S + "play('spell:' + sp.id);"),
    after(M, 'trap.cdTimer = trap.cooldown || 5;', S + "play('trap:' + trap.type);"),
    after(M, 'node.looted = true;', S + "play('treasure:' + node.type);"),
    after(M, 'drop.picked = true;', S + "play('treasure:drop');"),
    after(M, 't.hp = Math.max(0, t.hp - a);', "\n  window.SFX?.play('attack_hit'); if (t.hp > 0) window.SFX?.creature(t.creatureType, 'hurt');"),
    after(M, 'function handleDeath(u, src) {', "\n  window.SFX?.creature(u.creatureType, 'death');"),
    after(M, 'function performAttack(u, t) {', "\n  window.SFX?.creature(u.creatureType, 'attack');"),
    after(M, 'if (u.cd > 0) return;\n  const amt = Math.round(28', ''),
    after(M, 'state.isRaiding = true; state.raidUnits = []; state.raidTime = 0;',
          "\n  window.SFX?.play(rival ? 'raided_alarm' : 'raid_start'); window.SFX?.music(rival ? 'defend' : 'raid');"),
    after(M, "state.isRaiding = false; clearRaidVisuals(); state.raidUnits = [];", S + "music('build');"),
    before(M, '  if (inbound) {\n    const stolenGold',
           "  if (inbound) window.SFX?.play(state.raidInfo.heartHp > 0 ? 'raided_held' : 'raided_breached');\n"
           "  else if (foreign) window.SFX?.play(state.raidInfo.heartHp <= 0 || g + d + exp > 0 ? 'raid_win' : 'raid_lose');\n"),
    after(M, 'function applyDefenseReport(r) {', "\n  window.SFX?.play('raided_report');"),
]
# healer attack sound (replaces the placeholder entry above)
PATCHES[13] = (M, 'if (u.cd > 0) return;\n  const amt = Math.round(28', "if (u.cd > 0) return;\n  window.SFX?.creature(u.creatureType, 'attack');\n  const amt = Math.round(28")
# live "someone is raiding you" alert
ALERT = re.compile(r"\.on\(\s*['\"]under_attack_alert['\"][^{]*?(?:\{[^}]*\}[^{]*?)?=>\s*\{")

def main():
    root = pathlib.Path(__file__).resolve().parent
    names = sorted({p[0] for p in PATCHES})
    missing = [n for n in names if not (root / n).is_file()]
    if missing: sys.exit('Put this script in dungeon-lan. Not found: ' + ', '.join(missing))
    raw = {n: (root / n).read_bytes().decode('utf-8') for n in names + ['public/js/network.js'] if (root / n).is_file()}
    text = {n: t.replace('\r\n', '\n') for n, t in raw.items()}
    if "window.SFX" in text[M]: sys.exit('Already updated. Nothing changed.')
    errors = []
    for f, find, new in PATCHES:
        count = text[f].count(find)
        if count != 1: errors.append(f'{f}: expected 1 match, found {count}: {find.strip()[:60]}')
        else: text[f] = text[f].replace(find, new)
    alerts = 0
    for f in (M, 'public/js/network.js'):
        if f in text:
            text[f], n = ALERT.subn(lambda m: m.group(0) + "\n window.SFX?.play('raided_alarm');", text[f])
            alerts += n
    if errors: sys.exit('Nothing changed.\n' + '\n'.join(errors))
    for f, t in text.items():
        if t == raw[f].replace('\r\n', '\n'): continue
        shutil.copy2(root / f, root / (f + '.bak'))
        if '\r\n' in raw[f]: t = t.replace('\n', '\r\n')
        (root / f).write_bytes(t.encode('utf-8'))
        print('updated', f)
    for d in ('public/assets/sounds', 'public/data'): (root / d).mkdir(parents=True, exist_ok=True)
    (root / 'public/js/sound.js').write_text(ENGINE, encoding='utf-8')
    (root / 'public/sound-editor.html').write_text(EDITOR, encoding='utf-8')
    cfg = root / 'public/data/sounds.json'
    if not cfg.exists(): cfg.write_text('{"events": {}}', encoding='utf-8')
    print(f'Done. Live raid alert hooks: {alerts}. Restart the server, then open /sound-editor.html')

if __name__ == '__main__': main()
