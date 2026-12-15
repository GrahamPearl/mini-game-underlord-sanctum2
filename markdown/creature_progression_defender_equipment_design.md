# Underlord's Sanctum: Creature Progression & Defender Equipment System

To give players meaningful long-term progression across dungeon levels and LAN raids, creature unlocks and equipment upgrades should tie directly into your existing **three-resource economy** (**Gold `g`**, **Diamonds/Mana `d`**, and **Knowledge `exp`**) and your **five core combat roles** (**Tank**, **Healer**, **Ranged/AoE**, **Thief/Stealer**, and **Sapper**).

---

## 1. Tiered Creature Unlocks (By Underlord Level)

Each Underlord Level is gained by accumulating total **Knowledge (`exp`)** and completing successful LAN/World Map raids. Higher-tier creatures require a one-time **Knowledge (`exp`) research unlock** before they can be recruited with **Gold (`g`)** and **Diamonds (`d`)**.

| Underlord Level | Creature Name | Tactical Role | Unlock Cost (`exp`) | Recruitment Cost | Core Stats (`HP / ATK / SPD`) | Signature Ability / Mechanic |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Lv. 2** | **Bone Sentinel** | **Tank** | `120 exp` | `320g` | `310 / 28 / 2.0` | **Shield Wall:** Takes 40% reduced damage from Ranged/AoE attacks; immune to Frost slow. |
| **Lv. 2** | **Blood Acolyte** | **Healer** | `140 exp` | `340g + 20d` | `155 / 26 / 2.4` | **Siphon Mend:** Damages an enemy and heals the lowest-HP nearby defender for 100% of damage dealt. |
| **Lv. 3** | **Gargoyle Stalker** | **Thief / Stealer** | `200 exp` | `290g + 25d` | `145 / 32 / 3.9` | **Vault Snatch:** Can pickpocket carried loot directly off retreating Hero Thieves and return it to your Treasury. |
| **Lv. 3** | **Brimstone Alchemist** | **Sapper** | `220 exp` | `350g + 30d` | `175 / 42 / 2.5` | **Trap Overcharge:** Automatically resets and halves the cooldown of adjacent floor traps during a raid. |
| **Lv. 4** | **Crystal Lich** | **Ranged / AoE** | `320 exp` | `520g + 60d` | `190 / 48 / 2.1` | **Arcane Chain:** Bolts bounce to up to 3 invading raiders; deals bonus damage to heavily armored Tanks. |
| **Lv. 4** | **Obsidian Golem** | **Tank** | `350 exp` | `650g + 50d` | `540 / 46 / 1.4` | **Seismic Slam:** Periodically stuns melee attackers in a 1-tile radius for `1.5s`. |
| **Lv. 5** | **Vampire Matriarch** | **Healer / Hybrid** | `480 exp` | `750g + 90d` | `280 / 52 / 3.3` | **Crimson Mist:** Grants nearby defenders `+20%` life-steal and turns invisible at `<30%` HP to relocate. |
| **Lv. 6** | **Abyssal Horned Reaper** | **Ranged / AoE Berserker** | `700 exp` | `1,200g + 150d` | `620 / 85 / 3.4` | **Cleave of Ruin:** Sweeping melee AoE that hits all adjacent raiders; costs `2d/sec` upkeep while deployed. |

---

## 2. Defender Equipment & Armory Upgrades

Introduce an **Armory / Forge Room Tile** (`TILE.ARMORY = 9`) that increases maximum equipment slots and allows players to craft and equip up to **2 gear items** (1 Weapon/Focus + 1 Armor/Relic) onto any placed defender.

### A. Weapons & Arcane Foci (Offense)
* **Serrated Hellblade** (`250g` | *Tank / Thief*): `+14 ATK` and applies a `3s` bleed (`5 dmg/sec`).
* **Sapper's Demolition Satchel** (`300g + 20d` | *Sapper*): `+100%` damage to locked doors and enemy siege gear; drops a mini-blast rune upon death.
* **Void-Channeler Staff** (`350g + 40d` | *Ranged / AoE*): Increases attack range by `+1.2` tiles and adds splash damage (`50%` ATK) to adjacent enemies.
* **Chalice of Dark Grace** (`300g + 35d` | *Healer*): Increases healing output by `+35%` and cleanses Frost/Freeze debuffs on healed allies.

### B. Armor & Defensive Relics (Survivability & Utility)
* **Runed Iron Plate** (`280g` | *All Roles*): `+110 Max HP` and `-15%` incoming physical melee damage.
* **Warden's Keyring** (`200g + 15d` | *All Defenders*): Allows the equipped defender to pass freely through **Locked Doors** without slowing down or unlocking them for raiders.
* **Soul-Anchor Amulet** (`400g + 60d` | *Elite Defenders*): When slain during a raid, the defender revives once at the **Dungeon Heart** after `8 seconds` at `50%` HP.
* **Avarice Lantern** (`250g + 25d` | *Thief / Sentinel*): Reveals invisible/stealthed Hero Rogues within `4` tiles and increases Gold looted from slain raiders by `+50%`.

---

## 3. Veteran Ranks (Per-Creature Experience)

In addition to global Underlord Knowledge (`exp`), individual defenders placed in your dungeon can earn **Battle Veterancy** each time they survive a LAN or World Map invasion:

1. **Rank I — Blooded** *(1 Raid Survived)*: `+10% Max HP`, `+5% ATK` (Bronze ring glow under unit).
2. **Rank II — Dreadguard** *(3 Raids Survived)*: `+20% Max HP`, `+12% ATK`, `+10% Move Speed` (Silver ring glow).
3. **Rank III — Overlord's Champion** *(6 Raids Survived)*: `+35% Max HP`, `+25% ATK`, and unlocks a **2nd Relic Slot** (Gold/Crimson aura).

---

## 4. Suggested Data Schema Extension (`entities` JSON)

To integrate these unlocks and equipment items cleanly into your existing `server.js` and `main.js` state without breaking backward compatibility:

```json
{
  "id": "def_91a2",
  "category": "creatures",
  "type": "obsidian_golem",
  "role": "Tank",
  "x": 9,
  "z": 13,
  "level": 2,
  "raidsSurvived": 3,
  "equipment": {
    "weapon": "serrated_hellblade",
    "relic": "wardens_keyring"
  }
}
```