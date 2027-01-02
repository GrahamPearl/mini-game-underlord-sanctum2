/* Sound engine. SFX.play(event) / SFX.creature(type, action) / SFX.music(name) */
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
