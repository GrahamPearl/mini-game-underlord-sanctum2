# Underlord's Sanctum v2 — what changed

Drop these into your project (same paths); `progressionData.js`, `pathfinding.js`, css and vendor files stay as-is.

| File | Status |
|---|---|
| server.js | replaced (unique world tiles, offline defence reports) |
| public/index.html | replaced (3D map modal, Roster tab, Armory/Defender modals) |
| public/js/main.js | replaced (full engine rewrite) |
| public/js/progressionExt.js | NEW (AI script levels, creature levels, armory helpers, world helpers) |
| public/js/ai.js | NEW (AI decision engine) |
| public/js/worldMap3D.js | NEW (3D regional map) |
| public/js/network.js, dungeonBuilder.js, root index.html | no longer used |

Test with two players on one PC: http://localhost:3000/?player=1 and ?player=2
(each profile keeps its own save + keeper id). Delete data/dungeons.json for a clean world.
