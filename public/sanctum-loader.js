/* Underlord Sanctum loading screen. Load first inside <body>:
   <script src="/sanctum-loader.js"></script>
   Add your own steps before the page finishes loading:
   SanctumLoader.add('Loading dungeon tiles', () => myPromise);            */
(() => {
  // Files to download before the game is shown, e.g. '/textures/stone.png'
  const ASSETS = [];
  const TIMEOUT = 15000;
  const ART = "\n<defs>\n<radialGradient id=\"sl-g\"><stop offset=\"0\" stop-color=\"#b56cff\" stop-opacity=\".85\"></stop><stop offset=\"1\" stop-color=\"#b56cff\" stop-opacity=\"0\"></stop></radialGradient>\n<radialGradient id=\"sl-f\"><stop offset=\"0\" stop-color=\"#ff9a2e\" stop-opacity=\".7\"></stop><stop offset=\"1\" stop-color=\"#ff9a2e\" stop-opacity=\"0\"></stop></radialGradient>\n<pattern id=\"sl-b\" width=\"120\" height=\"80\" patternUnits=\"userSpaceOnUse\"><path d=\"M0 0H120M0 40H120M0 0V40M60 40V80\" stroke=\"#2b2438\" stroke-width=\"3\" fill=\"none\"></path></pattern>\n<path id=\"sl-t\" d=\"M0 0 60 30 0 60-60 30Z\"></path>\n<g id=\"sl-torch\"><circle r=\"130\" fill=\"url(#sl-f)\"></circle><path d=\"M-7 8H7L3 80H-3Z\" fill=\"#4a3426\"></path><path d=\"M0-44Q24-12 12 6Q0 18-12 6Q-24-12 0-44Z\" fill=\"#ff8a1f\"></path><path d=\"M0-20Q11-2 5 6Q0 11-5 6Q-11-2 0-20Z\" fill=\"#ffe27a\"></path></g>\n</defs>\n<rect width=\"1280\" height=\"720\" fill=\"url(#sl-b)\"></rect>\n<path d=\"M390 560V300C390 150 500 70 640 70S890 150 890 300V560Z\" fill=\"#07050b\" stroke=\"#4b4060\" stroke-width=\"34\"></path>\n<path d=\"M390 560V300C390 150 500 70 640 70S890 150 890 300V560\" fill=\"none\" stroke=\"#1a1524\" stroke-width=\"34\" stroke-dasharray=\"4 52\"></path>\n<g fill=\"#2a2338\" stroke=\"#5a4c72\" stroke-width=\"2\">\n<use href=\"#sl-t\" x=\"640\" y=\"440\"></use><use href=\"#sl-t\" x=\"580\" y=\"470\"></use><use href=\"#sl-t\" x=\"700\" y=\"470\"></use><use href=\"#sl-t\" x=\"520\" y=\"500\"></use><use href=\"#sl-t\" x=\"640\" y=\"500\"></use><use href=\"#sl-t\" x=\"760\" y=\"500\"></use><use href=\"#sl-t\" x=\"580\" y=\"530\"></use><use href=\"#sl-t\" x=\"700\" y=\"530\"></use>\n</g>\n<circle cx=\"640\" cy=\"330\" r=\"230\" fill=\"url(#sl-g)\"></circle>\n<path d=\"M640 215 706 320 640 450 574 320Z\" fill=\"#8e3fe0\"></path>\n<path d=\"M640 215V450L574 320Z\" fill=\"#b977ff\"></path>\n<path d=\"M640 215 706 320 640 345 574 320Z\" fill=\"#e3c4ff\" opacity=\".65\"></path>\n<path d=\"M545 372 562 405 540 415ZM735 362 718 400 744 405ZM600 228 590 252 578 240Z\" fill=\"#b977ff\"></path>\n<use href=\"#sl-torch\" x=\"300\" y=\"300\"></use><use href=\"#sl-torch\" x=\"980\" y=\"300\"></use>\n<g fill=\"#ff4d3d\"><path d=\"M430 420l22 7-20 5ZM482 420l-22 7 20 5Z\"></path></g>\n<g fill=\"#7dffa8\"><path d=\"M806 390l20 6-18 4ZM852 390l-20 6 18 4Z\"></path></g>\n<path d=\"M0 720V430L90 500 150 470 240 590 330 640 0 720ZM1280 720V430L1190 500 1130 470 1040 590 950 640Z\" fill=\"#050308\"></path>\n<rect y=\"520\" width=\"1280\" height=\"200\" fill=\"#07050b\" opacity=\".75\"></rect>\n";

  const root = document.createElement('div');
  root.id = 'sl-root';
  root.innerHTML = `<style>
#sl-root{position:fixed;inset:0;z-index:2147483647;background:#0d0a14;transition:opacity .6s;font-family:Cinzel,Georgia,serif}
#sl-root svg{width:100%;height:100%}
#sl-root text{text-anchor:middle;font-weight:600}
#sl-retry{display:none;position:absolute;left:50%;bottom:12px;transform:translateX(-50%);padding:10px 24px;font:600 16px Cinzel,Georgia,serif;background:#f6dc9a;color:#140f1d;border:0;border-radius:6px;cursor:pointer}
@media (prefers-reduced-motion:reduce){#sl-root,#sl-root *{transition:none!important}}
</style>
<svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid meet">${ART}
<text x="640" y="584" font-size="58" style="font-weight:900" letter-spacing="4" fill="#f6dc9a">UNDERLORD SANCTUM</text>
<rect x="360" y="606" width="560" height="14" rx="7" fill="#140f1d" stroke="#b8975a" stroke-width="2"/>
<rect id="sl-fill" x="363" y="609" width="0" height="8" rx="4" fill="#a95cf5" style="transition:width .3s"/>
<text id="sl-status" role="status" x="640" y="648" font-size="16" fill="#e8e0f2">Awakening the Sanctum\u2026</text>
<text x="640" y="678" font-size="15" fill="#b9adc9">Tip: a strong raid means little if your own realm is left undefended.</text>
</svg><button id="sl-retry" type="button">Try again</button>`;
  document.body.prepend(root);

  const font = document.createElement('link'); // optional: falls back to Georgia offline
  font.rel = 'stylesheet';
  font.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;900&display=swap';
  document.head.append(font);

  const fetchOk = async url => {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(url + ' returned ' + r.status);
    await r.blob();
  };

  const tasks = [
    ['Checking 3D graphics', () => {
      if (!document.createElement('canvas').getContext('webgl2'))
        throw new Error('This browser cannot run WebGL 2. Turn on hardware acceleration or use another browser.');
    }],
    ['Contacting the game server', () => fetchOk(location.pathname)],
    ['Checking the multiplayer link', () => fetchOk('/socket.io/socket.io.js')],
    ...ASSETS.map(url => ['Gathering relics', () => fetchOk(url)])
  ];
  window.SanctumLoader = { add: (label, run) => tasks.push([label, run]) };

  const $ = id => document.getElementById(id);
  const limit = p => new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error('Timed out. Check that the server is still running.')), TIMEOUT);
    p.then(ok, fail).finally(() => clearTimeout(t));
  });

  async function start() {
    const began = Date.now();
    let done = 0;
    for (const [label, run] of tasks) {
      const pct = Math.round(done / tasks.length * 100);
      $('sl-status').textContent = `${label}\u2026 ${pct}%`;
      try {
        await limit(Promise.resolve().then(run));
      } catch (e) {
        console.error('[loader]', label, e);
        $('sl-status').textContent = `${label} failed. ${e.message}`;
        $('sl-retry').style.display = 'block';
        return;
      }
      $('sl-fill').setAttribute('width', 554 * ++done / tasks.length);
      $('sl-fill').style.width = 554 * done / tasks.length + 'px';
    }
    $('sl-status').textContent = 'The Sanctum is ready. 100%';
    setTimeout(() => {
      root.style.opacity = 0;
      setTimeout(() => { root.remove(); dispatchEvent(new Event('sanctum:ready')); }, 600);
    }, Math.max(400, 1500 - (Date.now() - began)));
  }

  $('sl-retry').onclick = () => location.reload();
  if (document.readyState === 'complete') start();
  else addEventListener('load', start);
})();
