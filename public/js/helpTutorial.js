/* Help Tutorial + card library. Card images go in public/assets/cards/ */
(() => {
  const DIR = '/assets/cards/';
  const GROUPS = {
    Creatures: ['Abyssal Horned Reaper','Battle Wizard','Bile Demon','Blood Acolyte','Bone Sentinel','Brimstone Alchemist','Crystal Lich','Dark Cleric','Dwarf Sapper','Gargoyle Stalker','Goblin Sapper','High Priestess','Obsidian Golem','Royal Paladin','Shadow Imp','Shadow Rogue','Vampire Matriarch','Warlock'],
    Spells: ['Arcane Haste','Blink & Recall','Divine Mend','Frost Nova','Lightning Bolt','Meteor Strike'],
    Upgrades: ['Fleetfoot Training','Hardened Hide','Honed Weapons','Warding Runes'],
    Traps: ['Blast Trap','Frost Trap','Spike Trap'],
    Treasure: ['Gold Chest','Diamond Node','Knowledge Tome']
  };
  const STEPS = [
    ['Build your dungeon','Use the bottom palette to place rooms and doors, defenders, loot and traps. Reset restores the starter layout.'],
    ['Watch your resources','Gold, Diamonds and Knowledge renew over time. The top bar shows how much you hold and how fast each grows.'],
    ['Publish your map','Publish Map saves your dungeon on the server, so others can raid it even when you are offline.'],
    ['Raid another Keeper','Hire a squad in the Warband tab, pick a realm in World & LAN Lobby, then launch the raid.'],
    ['Cast spells','Unlock spells with Knowledge, select one, then click the 3D map to cast it using Diamonds.'],
    ['Equip your forces','Build an Armory room to unlock equipment.'],
    ['Move the camera','Q and E orbit, Z and C tilt, + and − zoom. Select a defender to focus on it.']
  ];
  const url = name => DIR + encodeURIComponent(name + '.jpeg');

  // Preload through the loading screen; a missing card never blocks the game
  [...Object.values(GROUPS).flat(), 'wallpaper'].forEach(name => {
    const load = () => new Promise(done => {
      const img = new Image();
      img.onload = done;
      img.onerror = () => { console.warn('Missing card image:', url(name)); done(); };
      img.src = url(name);
    });
    window.SanctumLoader ? SanctumLoader.add('Gathering cards', load) : load();
  });

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };

  const style = el('style', '', `
#help-btn{position:fixed;right:12px;bottom:12px;z-index:40}
#help-dlg{width:min(900px,94vw);height:min(640px,90vh);padding:0;color:#e7e5e4;background:#17131c url("${url('wallpaper')}") center/cover;box-shadow:inset 0 0 0 100vmax rgba(15,11,20,.88);border:2px solid #b45309;border-radius:10px}
#help-dlg[open]{display:flex;flex-direction:column}
#help-dlg::backdrop,#help-zoom::backdrop{background:rgba(0,0,0,.8)}
#help-dlg nav{display:flex;flex-wrap:wrap;gap:6px;padding:12px;border-bottom:1px solid #44403c}
#help-body{overflow-y:auto;padding:16px;flex:1}
.help-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:12px}
.help-card{display:flex;flex-direction:column;gap:6px;font-size:12px;cursor:zoom-in}
.help-card img{width:100%;aspect-ratio:3/4;object-fit:contain;background:#000a;border-radius:6px}
#help-zoom{padding:0;border:0;background:transparent}
#help-zoom[open]{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;align-items:center;max-width:94vw;max-height:92vh;overflow:auto;color:#e7e5e4}
#help-zoom img{max-width:min(420px,88vw);max-height:80vh;cursor:zoom-out}
#help-info{width:min(320px,88vw);padding:16px;background:#17131c;border:2px solid #b45309;border-radius:10px;font-size:14px}
#help-info dl{display:grid;grid-template-columns:auto auto;gap:4px 12px;margin-top:10px}#help-info dt{color:#fbbf24}`);
  document.head.append(style);

  const btn = el('button', 'dk-btn px-3 py-2 rounded text-xs font-bold text-amber-300', '❓ Help');
  btn.id = 'help-btn';
  const dlg = el('dialog'); dlg.id = 'help-dlg';
  const nav = el('nav'), body = el('div'); body.id = 'help-body';
  const zoom = el('dialog'); zoom.id = 'help-zoom';
  const big = el('img'); const info = el('div'); info.id = 'help-info';
  zoom.append(big, info); big.onclick = () => zoom.close();
  zoom.onclick = e => { if (e.target === zoom) zoom.close(); };
  const data = fetch('/data/cards.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => ({}));
  async function details(name) {
    const c = (await data)[name];
    info.replaceChildren(el('h3', 'font-fantasy font-bold text-amber-400', name));
    if (!c) return info.append(el('p', '', 'No information yet.'));
    const dl = el('dl');
    Object.entries(c.stats).forEach(([k, v]) => dl.append(el('dt', '', k), el('dd', '', String(v))));
    info.append(el('p', '', c.info), el('p', 'mt-2 text-emerald-300', c.impact), dl);
  }

  function show(tab) {
    body.replaceChildren();
    body.scrollTop = 0;
    nav.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    if (!GROUPS[tab]) {
      STEPS.forEach(([title, text]) => body.append(el('h3', 'font-fantasy font-bold text-amber-400 mt-3', title), el('p', 'text-sm', text)));
      return;
    }
    const grid = el('div', 'help-grid');
    GROUPS[tab].forEach(name => {
      const card = el('button', 'help-card');
      const img = el('img'); img.src = url(name); img.alt = '';
      img.onerror = () => { card.disabled = true; img.replaceWith(el('span', 'text-stone-500', 'Image not found')); };
      card.onclick = () => { big.src = img.src; big.alt = name; details(name); zoom.showModal(); };
      card.append(img, el('span', '', name));
      grid.append(card);
    });
    body.append(grid);
  }

  ['How to play', ...Object.keys(GROUPS)].forEach(tab => {
    const b = el('button', 'dk-btn px-3 py-1 rounded text-xs font-bold', tab);
    b.dataset.tab = tab; b.onclick = () => show(tab); nav.append(b);
  });
  const close = el('button', 'dk-btn px-3 py-1 rounded text-xs ml-auto', 'Close');
  close.onclick = () => dlg.close();
  nav.append(close);
  dlg.append(nav, body);
  document.body.append(btn, dlg, zoom);
  btn.onclick = () => { show('How to play'); dlg.showModal(); };
  // Stop game shortcuts firing while Help is open
  ['keydown', 'keyup'].forEach(t => addEventListener(t, e => { if (dlg.open && e.type === 'keydown') e.stopPropagation(); }, true));
})();
