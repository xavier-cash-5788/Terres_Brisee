import {
  ADULT_AGE, ANIMAL_DEFS, ANIMAL_ORDER, BUILD_DEFS, CHILD_AGE_MULT, COLONIST_NAMES, COLONY_NAMES, DIFFICULTIES,
  MAP_H, MAP_W, MINS_PER_SEC, ORE_OF_REGION, ORE_ORDER, POP_CAP, PREGNANCY_DAYS, RES_INFO,
  RES_ORDER, SEASON_DAYS, SKILL_ORDER, STONE_OF_REGION, STONE_ORDER, STORYTELLERS, TECHS, TOOLS, TOOL_ORDER,
  TRAITS, TRAIT_IDS, YEAR_DAYS,
} from "./types";
import type {
  AnimalSpecies, FxState, GameState, GObj, ObjKind, Pawn, Res, SkillKey,
  TechId, Temperament, ToolKind, TraitDef, WorkKey,
} from "./types";
import {
  adjacentFree, blockValue, dist, findPath, genTerrain, idx, inMap,
  markTerrainDirty, mulberry32, nearestFreeNear, rebuildBlock, regionOf, setBlockAt, terrainWalkable,
} from "./world";
import {
  PAWN_VISION, STORAGE_LEVELS, T, TOTEM_RADIUS, TOWER_VISION,
  TRAIL_ANIMAL_LIFE, TRAIL_COLONY_LIFE, UPGRADE_COSTS,
} from "./types";
import { sfx } from "./audio";

const rand = Math.random;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function addLog(s: GameState, msg: string, kind: "good" | "bad" | "info") {
  s.logs.push({ t: `${String(Math.floor(s.hour)).padStart(2, "0")}h`, day: Math.floor(s.day) + 1, msg, kind });
  if (s.logs.length > 40) s.logs.shift();
}

export function particles(s: GameState, x: number, y: number, color: string, n: number, sp = 3) {
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, v = sp * (0.4 + rand());
    s.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 0, maxLife: 0.4 + rand() * 0.4, color, size: 2 + rand() * 2.5 });
  }
  if (s.particles.length > 320) s.particles.splice(0, s.particles.length - 320);
}

/* ============================ ADN / traits ============================ */
function rollTraits(rng: () => number, count = 2, forbidden: string[] = []): string[] {
  const out: string[] = [];
  let guard = 0;
  while (out.length < count && guard++ < 60) {
    const t = TRAIT_IDS[Math.floor(rng() * TRAIT_IDS.length)];
    if (out.includes(t) || forbidden.includes(t)) continue;
    const def = TRAITS[t];
    if (def.opposite && out.includes(def.opposite)) continue;
    out.push(t);
  }
  return out;
}
export function traitDefs(p: Pawn): TraitDef[] { return p.traits.map((t) => TRAITS[t]).filter(Boolean); }
function tMod(p: Pawn, key: keyof TraitDef["mods"]): number {
  let v = 0;
  for (const t of traitDefs(p)) { const m = (t.mods as Record<string, number | boolean | undefined>)[key]; if (typeof m === "number") v += m; }
  return v;
}
function hasTrait(p: Pawn, id: string): boolean {
  return p.traits.includes(id);
}

/* ============================ Mémoire & moral ============================ */
export function addMemory(p: Pawn, text: string, mood: number, dur: number) {
  const scale = tMod(p, "memoryScale") || (hasTrait(p, "paisible") ? 0.7 : hasTrait(p, "nerveux") ? 1.4 : 1);
  p.memories.push({ text, mood: mood * scale, age: 0, dur });
  if (p.memories.length > 14) p.memories.shift();
}
function memoryMood(p: Pawn): number {
  let m = 0;
  for (const mem of p.memories) m += mem.mood * clamp(1 - mem.age / mem.dur, 0, 1);
  return m;
}
function computeMood(s: GameState, p: Pawn): number {
  const t = p.personality.temperament;
  let m = p.personality.baseMood + tMod(p, "mood");
  if (t === "mélancolique") m -= 6;
  if (t === "enjoué") m += 6;
  m += memoryMood(p);
  m += s.fx.mood;
  m += (p.needs.food - 0.5) * 14 + (p.needs.energy - 0.5) * 10 + (p.needs.recreation - 0.5) * 12;
  if (s.season === 3) m -= 4;
  if (p.hp < p.maxHp * 0.5) m -= 8;
  if (p.pregnant !== null) m += 4;
  return clamp(Math.round(m), 3, 100);
}

/* ============================ Compétences ============================ */
const xpNext = (lv: number) => Math.floor(35 * Math.pow(lv + 1, 1.35));
/** XP requise pour passer du niveau `lv` au suivant (pour l'UI). */
export const xpForLevel = (lv: number) => xpNext(lv);
function gainXp(s: GameState, p: Pawn, sk: SkillKey, amt: number) {
  const skill = p.skills[sk];
  skill.xp += amt * (tMod(p, "xpMult") || 1);
  while (skill.xp >= xpNext(skill.level)) {
    skill.xp -= xpNext(skill.level); skill.level++;
    addLog(s, `${p.name} — ${sk} niveau ${skill.level}`, "good");
  }
}
export function skillOfJob(p: Pawn): SkillKey {
  if (p.works.fight) return "combat";
  if (p.works.build) return "construction";
  if (p.works.mine) return "minage";
  if (p.works.grow) return "agriculture";
  if (p.works.care) return "soins";
  if (p.works.forage) return "cuisine";
  return "construction";
}
function bestSkill(p: Pawn): SkillKey {
  let best = SKILL_ORDER[0];
  for (const k of SKILL_ORDER) if (p.skills[k].level > p.skills[best].level) best = k;
  return best;
}

/* ============================ Création ============================ */
const SKIN_TONES = ["#e8b98a", "#d9a06b", "#c68863", "#a9714b", "#8d5a3b", "#f0c9a0"];
const SHIRT_TONES = ["#b4543c", "#3f7d5c", "#4a6b96", "#b08a3e", "#7c4f77", "#5c8a8a", "#8a5c3c", "#a06a2e", "#617245", "#994f43"];
const HAIR_TONES = ["#3a2a1e", "#5c3d24", "#8a6a3e", "#222", "#b8b0a0", "#7a3b24", "#d8c070"];

function makeSkills(rng: () => number, child = false): Pawn["skills"] {
  const out = {} as Pawn["skills"];
  for (const k of SKILL_ORDER) out[k] = { xp: 0, level: child ? 0 : Math.floor(rng() * (rand() < 0.3 ? 7 : 4)) };
  return out;
}

/** L'ADN transmet une part des compétences (XP) des parents à l'enfant. */
function inheritSkills(rng: () => number, parents: Pawn[]): Pawn["skills"] {
  const out = {} as Pawn["skills"];
  for (const k of SKILL_ORDER) {
    const best = Math.max(...parents.map((p) => p.skills[k].level), 0);
    const level = Math.floor(best * 0.35);
    out[k] = { level, xp: level > 0 ? Math.floor(rng() * xpNext(level) * 0.5) : 0 };
  }
  return out;
}

function makePawn(s: GameState, opts: {
  name?: string; team: "colony"; x: number; y: number;
  child?: boolean; age?: number; sex?: "M" | "F";
  parents?: Pawn[];
}): Pawn {
  const rng = s.rng;
  const child = !!opts.child;
  const sex = opts.sex ?? (rng() < 0.5 ? "M" : "F");
  const age = opts.age ?? (child ? 0 : 20 + Math.floor(rng() * 26));

  let traits: string[];
  if (opts.parents && opts.parents.length) {
    traits = [];
    for (const par of opts.parents) {
      if (par.traits.length && rng() < 0.85) traits.push(par.traits[Math.floor(rng() * par.traits.length)]);
    }
    traits = [...new Set(traits)];
    if (rng() < 0.35 || traits.length < 2) {
      for (const t of rollTraits(rng, 2 - traits.length, traits)) if (!traits.includes(t)) traits.push(t);
    }
  } else {
    traits = rollTraits(rng, 2);
  }

  const temperaments: Temperament[] = ["calme", "fougueux", "mélancolique", "enjoué"];
  const maxHp = 70 + Math.floor(rng() * 30) + Math.round(tModNum(traits, "hp"));
  const works: Record<WorkKey, boolean> = {
    haul: true, chop: true, mine: true, build: true, grow: true, forage: true, care: true, fight: true,
  };
  if (child) {
    works.haul = false; works.chop = false; works.mine = false; works.build = false;
    works.grow = false; works.forage = false; works.care = false; works.fight = false;
  }

  const p: Pawn = {
    id: s.nextId++,
    name: opts.name ?? COLONIST_NAMES[Math.floor(rng() * COLONIST_NAMES.length)],
    sex, x: opts.x, y: opts.y, fx: opts.x, fy: opts.y, px: opts.x, py: opts.y,
    team: "colony", hp: maxHp, maxHp,
    needs: { energy: child ? 1 : 0.65 + rng() * 0.3, food: child ? 0.9 : 0.6 + rng() * 0.3, recreation: 0.7 + rng() * 0.3 },
    mood: 60,
    personality: {
      baseMood: Math.round(48 + rng() * 26),
      temperament: temperaments[Math.floor(rng() * temperaments.length)],
    },
    traits, memories: [],
    age, birthday: Math.floor(rng() * YEAR_DAYS),
    partnerId: null, pregnant: null, parentIds: (opts.parents ?? []).map((q) => q.id),
    skills: opts.parents && opts.parents.length ? inheritSkills(rng, opts.parents) : makeSkills(rng, child),
    inherited: !!(opts.parents && opts.parents.length),
    works,
    job: null, path: null, pi: 0,
    carrying: undefined, carry: null,
    workT: 0, atkCd: 0, repT: rng() * 0.4, repick: 0,
    stateLabel: "Arrive au camp",
    seed: Math.floor(rng() * 100000), walk: 0,
  };
  p.mood = computeMood(s, p);
  return p;
}

/** Crée un animal sauvage (faune, aucune hostilité). */
export function makeAnimal(s: GameState, species: AnimalSpecies, x: number, y: number): Pawn {
  const rng = s.rng;
  const def = ANIMAL_DEFS[species];
  const p: Pawn = {
    id: s.nextId++,
    name: def.label,
    sex: rng() < 0.5 ? "M" : "F",
    x, y, fx: x, fy: y, px: x, py: y,
    team: "animal", species,
    hp: def.hp, maxHp: def.hp,
    needs: { energy: 1, food: 1, recreation: 1 },
    mood: 50,
    personality: { baseMood: 50, temperament: "calme" },
    traits: [], memories: [],
    age: 2 + Math.floor(rng() * 6), birthday: 0,
    partnerId: null, pregnant: null, parentIds: [],
    skills: makeSkills(rng, false),
    inherited: false,
    works: { haul: false, chop: false, mine: false, build: false, grow: false, forage: false, care: false, fight: false },
    job: null, path: null, pi: 0,
    carrying: undefined, carry: null,
    workT: 0, atkCd: 0, repT: rng() * 0.4, repick: 0,
    stateLabel: "Vit sa vie",
    seed: Math.floor(rng() * 100000), walk: 0,
  };
  return p;
}
function tModNum(traits: string[], key: keyof TraitDef["mods"]): number {
  let v = 0;
  for (const t of traits) { const m = (TRAITS[t]?.mods as Record<string, number | boolean | undefined>)?.[key]; if (typeof m === "number") v += m; }
  return v;
}

function makeObj(s: GameState, kind: ObjKind, x: number, y: number, extra: Partial<GObj> = {}): GObj {
  const o: GObj = { id: s.nextId++, kind, x, y, hp: 30, maxHp: 30, ...extra };
  s.objects.set(o.id, o);
  s.tileObj.set(`${x},${y}`, o.id);
  const bv = blockValue(o);
  if (bv) setBlockAt(s, x, y, bv);
  return o;
}
function removeObject(s: GameState, id: number) {
  const o = s.objects.get(id);
  if (!o) return;
  s.objects.delete(id);
  if (s.tileObj.get(`${o.x},${o.y}`) === id) s.tileObj.delete(`${o.x},${o.y}`);
  if (blockValue(o)) setBlockAt(s, o.x, o.y, 0);
  s.reserved.delete(id);
  recomputeFx(s);
  for (const p of s.pawns) {
    if (p.job && (p.job.type === "work" || p.job.type === "haul") && p.job.objId === id) { p.job = null; p.path = null; }
    if (p.job?.type === "sleep" && p.job.bedId === id) { p.job = null; p.path = null; }
  }
}

/* ============================ Effets globaux des bâtiments ============================ */
export function recomputeFx(s: GameState) {
  const f: FxState = { agri: 0, cons: 0, mine: 0, allWork: 0, mood: 0, wander: 1, heal: 1, research: 1, cook: 1, school: false, forge: false };
  for (const o of s.objects.values()) {
    if (o.bp) continue;
    switch (o.kind) {
      case "well": f.agri = Math.min(0.24, f.agri + 0.08); break;
      case "workbench": f.cons = Math.min(0.24, f.cons + 0.08); break;
      case "forge": f.mine = Math.min(0.24, f.mine + 0.08); f.forge = true; break;
      case "windmill": f.allWork = Math.min(0.18, f.allWork + 0.06); break;
      case "monument": f.mood += 4; break;
      case "lighthouse": f.wander = Math.max(0.35, f.wander * 0.6); break;
      case "hospital": f.heal = Math.max(f.heal, 2); break;
      case "school": f.research = 2; f.school = true; break;
      case "kitchen": f.cook = Math.max(f.cook, 2); break;
      default: break;
    }
  }
  s.fx = f;
}

/* ============================ Création de la partie ============================ */
export function createGame(storytellerIdx: number, diffIdx: number, colonyName: string): GameState {
  const seed = Math.floor(rand() * 1e9);
  const rng = mulberry32(seed);
  const { terrain, noise, spawn } = genTerrain(seed);
  const resources = {} as Record<Res, number>;
  for (const r of RES_ORDER) resources[r] = 0;
  resources.wood = 300; resources.food = 120; resources.rock = 150; resources.steel = 30; resources.sapling = 10;
  const tools = {} as Record<ToolKind, number>;
  for (const t of TOOL_ORDER) tools[t] = 0;
  const s: GameState = {
    seed, rng, storyteller: storytellerIdx, diffMult: DIFFICULTIES[diffIdx].mult,
    colonyName: colonyName || COLONY_NAMES[0],
    timeMin: 8 * 60, day: 0, hour: 8, season: 0, year: 1,
    terrain, noise, block: new Uint8Array(MAP_W * MAP_H),
    pawns: [], objects: new Map(), tileObj: new Map(), nextId: 1,
    stockpile: new Set(), reserved: new Map(),
    resources, tools,
    research: { points: 0, current: null, done: [] },
    fx: { agri: 0, cons: 0, mine: 0, allWork: 0, mood: 0, wander: 1, heal: 1, research: 1, cook: 1, school: false, forge: false },
    particles: [], shake: 0, flash: 0,
    nextWanderDay: 0, coupleT: 60, researchT: 0, animalT: 0, warnT: 0,
    trails: new Map(), regrowT: 0,
    seen: new Uint8Array(MAP_W * MAP_H), seenVersion: 0, storageLevel: 1,
    logs: [], kills: 0, wealth: 0, spawn, gameOver: null,
  };

  // végétation & ressources naturelles
  for (let i = 0; i < 1500; i++) {
    const x = Math.floor(rng() * MAP_W), y = Math.floor(rng() * MAP_H);
    if (!terrainWalkable(terrain[idx(x, y)])) continue;
    if (Math.hypot(x - spawn.x, y - spawn.y) < 7) continue;
    if (s.tileObj.has(`${x},${y}`)) continue;
    makeObj(s, "tree", x, y, { hp: 30, maxHp: 30 });
  }
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(rng() * MAP_W), y = Math.floor(rng() * MAP_H);
    if (s.terrain[idx(x, y)] !== 4 && !terrainWalkable(terrain[idx(x, y)])) continue;
    if (s.tileObj.has(`${x},${y}`)) continue;
    makeObj(s, "rock", x, y, { hp: 40, maxHp: 40, stone: STONE_OF_REGION[regionOf(x, y)] });
  }
  // filons de minerai : chaque région abrite son propre minerai
  for (let i = 0; i < 75; i++) {
    const x = Math.floor(rng() * MAP_W), y = Math.floor(rng() * MAP_H);
    if (!terrainWalkable(terrain[idx(x, y)]) || s.tileObj.has(`${x},${y}`)) continue;
    if (Math.hypot(x - spawn.x, y - spawn.y) < 8) continue;
    makeObj(s, "vein", x, y, { hp: 45, maxHp: 45, vein: ORE_OF_REGION[regionOf(x, y)] });
  }
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(rng() * MAP_W), y = Math.floor(rng() * MAP_H);
    if (!terrainWalkable(terrain[idx(x, y)]) || s.tileObj.has(`${x},${y}`)) continue;
    makeObj(s, "steel", x, y, { hp: 35, maxHp: 35 });
  }
  for (let i = 0; i < 150; i++) {
    const x = Math.floor(rng() * MAP_W), y = Math.floor(rng() * MAP_H);
    if (!terrainWalkable(terrain[idx(x, y)]) || s.tileObj.has(`${x},${y}`)) continue;
    makeObj(s, "bush", x, y, { hp: 10, maxHp: 10, hasBerries: true });
  }
  for (let i = 0; i < 100; i++) {
    const x = Math.floor(rng() * MAP_W), y = Math.floor(rng() * MAP_H);
    if (!terrainWalkable(terrain[idx(x, y)]) || s.tileObj.has(`${x},${y}`)) continue;
    makeObj(s, "flower", x, y, { hp: 5, maxHp: 5, hasBerries: true });
  }

  // forêts denses
  for (let f = 0; f < 10; f++) {
    const cx = 20 + rng() * (MAP_W - 40), cy = 20 + rng() * (MAP_H - 40);
    if (Math.hypot(cx - spawn.x, cy - spawn.y) < 26) continue;
    const r = 5 + rng() * 6;
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if (!inMap(x, y) || Math.hypot(x - cx, y - cy) > r) continue;
        if (s.terrain[idx(x, y)] !== T.GRASS || s.tileObj.has(`${x},${y}`)) continue;
        if (rng() < 0.62) makeObj(s, "tree", x, y, { hp: 30, maxHp: 30 });
      }
    }
  }
  // champs de roche (terrain rocheux + rochers + un filon au cœur)
  for (let f = 0; f < 8; f++) {
    const cx = 20 + rng() * (MAP_W - 40), cy = 20 + rng() * (MAP_H - 40);
    if (Math.hypot(cx - spawn.x, cy - spawn.y) < 30) continue;
    const r = 3.5 + rng() * 4;
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) {
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        if (!inMap(x, y)) continue;
        if (Math.hypot(x - cx, y - cy) + rng() * 0.8 > r) continue;
        s.terrain[idx(x, y)] = T.ROCK;
      }
    }
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if (!inMap(x, y) || s.terrain[idx(x, y)] !== T.ROCK || s.tileObj.has(`${x},${y}`)) continue;
        if (Math.hypot(x - cx, y - cy) > r) continue;
        if (rng() < 0.55) makeObj(s, "rock", x, y, { hp: 40, maxHp: 40, stone: STONE_OF_REGION[regionOf(x, y)] });
      }
    }
    const vx = Math.round(cx), vy = Math.round(cy);
    if (inMap(vx, vy) && !s.tileObj.has(`${vx},${vy}`)) {
      makeObj(s, "vein", vx, vy, { hp: 50, maxHp: 50, vein: ORE_OF_REGION[regionOf(vx, vy)] });
    }
  }
  rebuildBlock(s);

  // trois fondateurs
  const names = [...COLONIST_NAMES].sort(() => rand() - 0.5);
  const sexes: ("M" | "F")[] = ["F", "M", "F"];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const p = makePawn(s, { name: names[i], team: "colony", sex: sexes[i], x: spawn.x + Math.round(Math.cos(a) * 2), y: spawn.y + Math.round(Math.sin(a) * 2) });
    gainXp(s, p, skillOfJob(p), 1);
    s.pawns.push(p);
  }
  // ressources de départ + zone
  const drops: [Res, number][] = [["wood", 40], ["food", 16], ["rock", 20]];
  drops.forEach(([r, n], i) => {
    const dx = [-2, 2, 0][i], dy = [1, 1, -2][i];
    makeObj(s, "item", spawn.x + dx, spawn.y + dy, { res: r, amount: n });
  });
  for (let y = spawn.y + 2; y <= spawn.y + 4; y++)
    for (let x = spawn.x - 3; x <= spawn.x - 1; x++) s.stockpile.add(`${x},${y}`);

  const st = STORYTELLERS[storytellerIdx];
  s.nextWanderDay = st.wanderEvery[0] + rng() * (st.wanderEvery[1] - st.wanderEvery[0]);

  // camp de départ : totem + mirador déjà construits
  makeObj(s, "totem", spawn.x, spawn.y, { hp: 90, maxHp: 90, level: 1 });
  const tw = nearestFreeNear(s, spawn.x + 4, spawn.y - 2, "colony", 3) ?? { x: spawn.x + 3, y: spawn.y };
  makeObj(s, "watchtower", tw.x, tw.y, { hp: 100, maxHp: 100, level: 1 });
  reveal(s, spawn.x + 0.5, spawn.y + 0.5, 14);
  reveal(s, tw.x + 0.5, tw.y + 0.5, TOWER_VISION[0]);

  // faune initiale
  seedAnimals(s, 26);

  addLog(s, `La colonie « ${s.colonyName} » est fondée.`, "good");
  addLog(s, `Un totem et un mirador marquent le camp de base — vos colons vivent dans leur cercle.`, "info");
  addLog(s, `${st.name} ${st.title.toLowerCase()} veillera sur votre histoire.`, "info");
  return s;
}

/* ============================ Divers ============================ */
function campsOf(s: GameState): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (const o of s.objects.values()) if (o.kind === "totem" && !o.bp) out.push({ x: o.x, y: o.y });
  return out;
}
function nearestCamp(s: GameState, p: Pawn): { x: number; y: number } | null {
  let b: { x: number; y: number } | null = null, bd = 1e9;
  for (const c of campsOf(s)) { const d = dist(c.x, c.y, p.x, p.y); if (d < bd) { bd = d; b = c; } }
  return b;
}
/** Les traces au sol laissées par les colons et les animaux. */
function addTrail(s: GameState, x: number, y: number, team: "colony" | "animal") {
  if (s.trails.size > 9000) {
    const it = s.trails.keys();
    for (let i = 0; i < 900; i++) { const k = it.next(); if (k.done) break; s.trails.delete(k.value); }
  }
  s.trails.set(`${x},${y}`, { x, y, team, age: 0 });
}
/* ============================ Brouillard & territoire ============================ */
/** Révèle le brouillard autour d'un point. */
function reveal(s: GameState, cx: number, cy: number, r: number) {
  let changed = false;
  const r2 = r * r;
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(MAP_H - 1, Math.ceil(cy + r)); y++) {
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(MAP_W - 1, Math.ceil(cx + r)); x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx * dx + dy * dy > r2) continue;
      const i = idx(x, y);
      if (!s.seen[i]) { s.seen[i] = 1; changed = true; }
    }
  }
  if (changed) s.seenVersion++;
}
const isSeen = (s: GameState, x: number, y: number) => !!s.seen[idx(x, y)];

const totemRadius = (o: GObj) => TOTEM_RADIUS[Math.min(2, Math.max(0, (o.level ?? 1) - 1))];
const towerVision = (o: GObj) => TOWER_VISION[Math.min(2, Math.max(0, (o.level ?? 1) - 1))];

/**
 * Territoire autorisé : un colon ne peut pas sortir des cercles de totems et de
 * miradors (ni de la clairière de départ tant que rien n'est construit).
 */
function inBounds(s: GameState, x: number, y: number): boolean {
  let hasCircle = false;
  for (const o of s.objects.values()) {
    if (o.bp) continue;
    if (o.kind === "totem") {
      hasCircle = true;
      if (dist(x, y, o.x, o.y) <= totemRadius(o)) return true;
    } else if (o.kind === "watchtower") {
      hasCircle = true;
      if (dist(x, y, o.x, o.y) <= towerVision(o)) return true;
    }
  }
  if (!hasCircle) return dist(x, y, s.spawn.x, s.spawn.y) <= 14;
  return false;
}

function colonyCenter(s: GameState): { x: number; y: number } {
  const camps = campsOf(s);
  if (camps.length) {
    let x = 0, y = 0;
    for (const c of camps) { x += c.x; y += c.y; }
    return { x: x / camps.length, y: y / camps.length };
  }
  let x = 0, y = 0, n = 0;
  for (const p of s.pawns) if (p.team === "colony") { x += p.x; y += p.y; n++; }
  return n ? { x: x / n, y: y / n } : s.spawn;
}

function spawnItem(s: GameState, x: number, y: number, res: Res, amount: number) {
  if (amount <= 0) return;
  const spot = nearestFreeNear(s, x, y, "colony", 3) ?? { x, y };
  makeObj(s, "item", spot.x, spot.y, { res, amount });
}

function freeBed(s: GameState): GObj | null {
  let best: GObj | null = null, bd = 1e9;
  const c = colonyCenter(s);
  for (const o of s.objects.values()) {
    if ((o.kind !== "bed" && o.kind !== "bedroll" && o.kind !== "bigBed" && o.kind !== "hospital") || o.bp) continue;
    if (!inBounds(s, o.x, o.y)) continue;
    const cap = o.kind === "bigBed" ? 2 : 1;
    if ((o.sleepers ?? []).length >= cap) continue;
    const d = dist(o.x, o.y, c.x, c.y);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

function goto(s: GameState, p: Pawn, tx: number, ty: number): boolean {
  if (p.x === tx && p.y === ty) return true;
  const path = findPath(s, p.x, p.y, tx, ty, p.team);
  if (!path || path.length === 0) return false;
  p.path = path; p.pi = 0;
  return true;
}

/* ============================ Choix de travail ============================ */
function nearestOf(s: GameState, p: Pawn, pred: (o: GObj) => boolean, maxDist = 1e9): GObj | null {
  let best: GObj | null = null, bd = maxDist;
  for (const o of s.objects.values()) {
    if (!pred(o)) continue;
    const d = dist(o.x, o.y, p.x, p.y);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

function findJob(s: GameState, p: Pawn) {
  if (p.team !== "colony" || p.dead) return;
  const child = p.age < ADULT_AGE;

  // — faim : manger direct (baies) ou prendre un repas (au feu si possible, sinon au stock) —
  if (p.needs.food < 0.5) {
    if (!child && p.works.forage && p.needs.food < 0.35) {
      const bush = nearestOf(s, p, (o) => o.kind === "bush" && !o.bp && !!o.hasBerries && !s.reserved.has(o.id), 9);
      if (bush && goto(s, p, bush.x, bush.y)) {
        p.job = { type: "work", objId: bush.id }; p.stateLabel = "Mange des baies"; return;
      }
    }
    if (s.resources.food >= 1) {
      const fire = nearestOf(s, p, (o) => (o.kind === "campfire" || o.kind === "kitchen") && !o.bp);
      if (fire && goto(s, p, fire.x, fire.y)) { p.job = { type: "eat" }; p.stateLabel = "Prend un repas chaud"; return; }
      // pas de feu : manger directement depuis le stock (ne meurt jamais de faim si des repas existent)
      p.job = { type: "eat" }; p.path = null; p.stateLabel = "Mange un repas"; return;
    }
  }

  // — sommeil —
  if (p.needs.energy < 0.4 || (s.hour >= 22 || s.hour < 6)) {
    const bed = freeBed(s);
    if (bed && goto(s, p, bed.x, bed.y)) { p.job = { type: "sleep", bedId: bed.id }; p.stateLabel = "Va dormir"; return; }
    if (p.needs.energy < 0.3) { p.job = { type: "sleep", bedId: null }; p.path = null; p.stateLabel = "Dort à la belle étoile"; return; }
  }

  if (child) {
    findChildJob(s, p);
    return;
  }

  // — chasse (à vue, ou en suivant les traces animales — dans le territoire) —
  if (p.works.fight) {
    let target: Pawn | null = null, td = 1e9;
    for (const q of s.pawns) {
      if (q.team !== "animal" || q.dead) continue;
      if (!isSeen(s, q.x, q.y) || !inBounds(s, q.x, q.y)) continue;
      const d = dist(q.x, q.y, p.x, p.y);
      if (d < td) { td = d; target = q; }
    }
    if (target && td < 60 && goto(s, p, target.x, target.y)) {
      p.job = { type: "fight", targetId: target.id }; p.stateLabel = "Chasse"; return;
    }
    if (!target) {
      // suivre la trace animale la plus fraîche
      let fresh: { x: number; y: number } | null = null, ba = 1e9;
      for (const t of s.trails.values()) {
        if (t.team !== "animal" || t.age > 1.2) continue;
        if (!inBounds(s, t.x, t.y)) continue;
        const d = dist(t.x, t.y, p.x, p.y);
        if (d > 3 && d < 70 && t.age < ba) { ba = t.age; fresh = t; }
      }
      if (fresh && goto(s, p, fresh.x, fresh.y)) {
        p.job = { type: "track" }; p.stateLabel = "Suit une piste"; return;
      }
    }
  }

  // — soin des blessés (hôpital) —
  if (p.works.care && s.fx.heal > 1) {
    let hurt: Pawn | null = null, hd = 1e9;
    for (const q of s.pawns) {
      if (q.team !== "colony" || q.dead || q.hp >= q.maxHp - 4) continue;
      const d = dist(q.x, q.y, p.x, p.y);
      if (d < hd) { hd = d; hurt = q; }
    }
    if (hurt && goto(s, p, hurt.x, hurt.y)) { p.job = { type: "tend", pawnId: hurt.id }; p.stateLabel = `Soigne ${hurt.name}`; return; }
  }

  // — enterrer les morts —
  if (p.works.care) {
    let corpse: GObj | null = null, cd = 1e9;
    for (const o of s.objects.values()) {
      if (o.kind !== "corpse" || s.reserved.has(o.id)) continue;
      const d = dist(o.x, o.y, p.x, p.y);
      if (d < cd) { cd = d; corpse = o; }
    }
    if (corpse) {
      let grave: GObj | null = null, gd = 1e9;
      for (const o of s.objects.values()) {
        if (o.kind !== "grave" || o.bp || o.occupied) continue;
        const d = dist(o.x, o.y, corpse.x, corpse.y);
        if (d < gd) { gd = d; grave = o; }
      }
      if (grave && goto(s, p, corpse.x, corpse.y)) {
        s.reserved.set(corpse.id, p.id); s.reserved.set(grave.id, p.id);
        p.job = { type: "bury", corpseId: corpse.id, graveId: grave.id };
        p.stateLabel = "Enterre un défunt"; return;
      }
    }
  }

  // — construction —
  if (p.works.build) {
    let best: GObj | null = null, bd = 1e9;
    for (const o of s.objects.values()) {
      if (!o.bp || s.reserved.has(o.id)) continue;
      if (!inBounds(s, o.x, o.y)) continue;
      const d = dist(o.x, o.y, p.x, p.y);
      if (d < bd) { bd = d; best = o; }
    }
    if (best) {
      const adj = adjacentFree(s, best.x, best.y, "colony");
      if (adj && goto(s, p, adj.x, adj.y)) {
        s.reserved.set(best.id, p.id);
        p.job = { type: "work", objId: best.id }; p.stateLabel = "Construit"; return;
      }
    }
  }

  // — récolte parcelles mûres —
  if (p.works.grow) {
    let best: GObj | null = null, bd = 1e9;
    for (const o of s.objects.values()) {
      if (o.kind !== "plot" && o.kind !== "greenhouse") continue;
      if (o.bp || o.plotState !== 2 || s.reserved.has(o.id)) continue;
      const d = dist(o.x, o.y, p.x, p.y);
      if (d < bd) { bd = d; best = o; }
    }
    if (best) {
      const adj = adjacentFree(s, best.x, best.y, "colony");
      if (adj && goto(s, p, adj.x, adj.y)) {
        s.reserved.set(best.id, p.id);
        p.job = { type: "work", objId: best.id }; p.stateLabel = "Récolte"; return;
      }
    }
  }

  // — transport vers le stock —
  if (p.works.haul && !p.carry && s.stockpile.size > 0) {
    let best: GObj | null = null, bd = 1e9;
    for (const o of s.objects.values()) {
      if (o.kind !== "item" || o.bp || s.reserved.has(o.id)) continue;
      const isFlower = o.res === "flower";
      if (isFlower && !p.works.care) continue;
      // par famine, on ne transporte que l'essentiel (repas, minerais, pousses, acier)
      const r = o.res as Res;
      const priority = isFlower || r === "food" || r === "steel" || r === "sapling" ||
        (ORE_ORDER as string[]).includes(r) || (STONE_ORDER as string[]).includes(r);
      if (!priority && s.resources.food < 4) continue;
      if (!inBounds(s, o.x, o.y)) continue;
      const d = dist(o.x, o.y, p.x, p.y);
      if (d < bd) { bd = d; best = o; }
    }
    if (best && goto(s, p, best.x, best.y)) {
      s.reserved.set(best.id, p.id);
      p.job = { type: "haul", objId: best.id }; p.stateLabel = "Va chercher des ressources"; return;
    }
  }

  // — récolte / extraction / cueillette / semis —
  if (!child) {
    type Cand = { o: GObj; d: number; prio: number };
    let bestW: Cand | null = null;
    for (const o of s.objects.values()) {
      if (p.needs.food < 0.25 && o.kind !== "bush") continue;
      if (o.bp) {
        continue;
      } else if (o.kind === "tree") { if (!p.works.chop) continue; }
      else if (o.kind === "rock" || o.kind === "steel" || o.kind === "vein" || o.kind === "mine") { if (!p.works.mine) continue; }
      else if (o.kind === "bush" || o.kind === "flower") {
        if (!p.works.forage || !o.hasBerries) continue;
        if (o.kind === "bush" && p.needs.food < 0.35) continue;
      }
      else if (o.kind === "plot" || o.kind === "greenhouse") {
        if (!p.works.grow || o.plotState !== 0) continue;
      }
      else continue;
      if (s.reserved.has(o.id)) continue;
      if (!inBounds(s, o.x, o.y) || !isSeen(s, o.x, o.y)) continue;
      const d = dist(o.x, o.y, p.x, p.y);
      if (d > 90) continue;
      const prio = o.kind === "plot" || o.kind === "greenhouse" ? 3 : o.kind === "bush" || o.kind === "flower" ? 2 : 1;
      const score = d - prio * 6;
      if (!bestW || score < bestW.d) bestW = { o, d: score, prio };
    }
    if (bestW) {
      const adj = adjacentFree(s, bestW.o.x, bestW.o.y, "colony");
      if (adj && goto(s, p, adj.x, adj.y)) {
        s.reserved.set(bestW.o.id, p.id);
        p.job = { type: "work", objId: bestW.o.id };
        p.stateLabel = bestW.o.kind === "tree" ? "Coupe du bois"
          : bestW.o.kind === "rock" ? "Extrait de la pierre"
          : bestW.o.kind === "steel" ? "Récupère de l'acier"
          : bestW.o.kind === "vein" ? "Extrait du minerai"
          : bestW.o.kind === "mine" ? "Travaille à la mine"
          : bestW.o.kind === "bush" ? "Cueille des baies"
          : bestW.o.kind === "flower" ? "Cueille des fleurs"
          : "Sème";
        return;
      }
    }
  }

  // — détente —
  if (p.needs.recreation < (child ? 0.8 : 0.55)) {
    const seat = nearestOf(s, p, (o) => (o.kind === "chair" || o.kind === "recTable") && !o.bp && !s.reserved.has(o.id), 40);
    if (seat && goto(s, p, seat.x, seat.y)) {
      s.reserved.set(seat.id, p.id);
      p.job = { type: "recreation", seatId: seat.id };
      p.stateLabel = seat.kind === "recTable" ? "Joue aux dés" : "Se repose"; return;
    }
  }

  // — jamais inactif : occupations productives par défaut —
  // 1. glaner les ressources qui traînent
  if (p.works.haul && !p.carry && s.stockpile.size > 0 && storageUsed(s) < storageCap(s)) {
    const item = nearestOf(s, p, (o) => o.kind === "item" && !o.bp && !s.reserved.has(o.id) && o.res !== "flower" && inBounds(s, o.x, o.y), 16);
    if (item && goto(s, p, item.x, item.y)) {
      s.reserved.set(item.id, p.id);
      p.job = { type: "haul", objId: item.id }; p.stateLabel = "Glane des ressources"; return;
    }
  }
  // 2. cueillir à proximité
  if (p.works.forage) {
    const bush = nearestOf(s, p, (o) => (o.kind === "bush" || o.kind === "flower") && !o.bp && !!o.hasBerries && !s.reserved.has(o.id) && inBounds(s, o.x, o.y), 16);
    if (bush) {
      const adj = adjacentFree(s, bush.x, bush.y, "colony");
      if (adj && goto(s, p, adj.x, adj.y)) {
        s.reserved.set(bush.id, p.id);
        p.job = { type: "work", objId: bush.id }; p.stateLabel = "Cueille aux alentours"; return;
      }
    }
  }
  // 3. semer les parcelles libres proches
  if (p.works.grow) {
    const plot = nearestOf(s, p, (o) => (o.kind === "plot" || o.kind === "greenhouse") && !o.bp && o.plotState === 0 && !s.reserved.has(o.id) && inBounds(s, o.x, o.y), 16);
    if (plot) {
      const adj = adjacentFree(s, plot.x, plot.y, "colony");
      if (adj && goto(s, p, adj.x, adj.y)) {
        s.reserved.set(plot.id, p.id);
        p.job = { type: "work", objId: plot.id }; p.stateLabel = "Sème au camp"; return;
      }
    }
  }
  // 4. explorer le brouillard (révèle la carte)
  const exp = findExploreTarget(s, p);
  if (exp && goto(s, p, exp.x, exp.y)) {
    p.job = { type: "explore" }; p.stateLabel = "Explore la région"; return;
  }

  // 5. patrouiller dans le camp
  p.job = { type: "wander" };
  p.stateLabel = child ? "Joue au camp" : "Patrouille au camp";
}

/** Une case inexplorée, dans le territoire, pas trop loin. */
function findExploreTarget(s: GameState, p: Pawn): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null, bd = 1e9;
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2, rr = 6 + rand() * 22;
    const x = Math.round(p.x + Math.cos(a) * rr), y = Math.round(p.y + Math.sin(a) * rr);
    if (!inMap(x, y) || s.seen[idx(x, y)] || !inBounds(s, x, y)) continue;
    if (!terrainWalkable(s.terrain[idx(x, y)])) continue;
    const d = dist(x, y, p.x, p.y);
    if (d < bd) { bd = d; best = { x, y }; }
  }
  return best;
}

function findChildJob(s: GameState, p: Pawn) {
  if (p.needs.recreation < 0.8) {
    const seat = nearestOf(s, p, (o) => (o.kind === "chair" || o.kind === "recTable") && !o.bp && !s.reserved.has(o.id) && inBounds(s, o.x, o.y), 60);
    if (seat && goto(s, p, seat.x, seat.y)) {
      s.reserved.set(seat.id, p.id);
      p.job = { type: "recreation", seatId: seat.id }; p.stateLabel = "Joue"; return;
    }
  }
  p.job = { type: "wander" };
  p.stateLabel = "Joue au camp";
}

/* ============================ Déplacement ============================ */
function speedOf(s: GameState, p: Pawn): number {
  let sp = 3.2 + tMod(p, "speed");
  if (p.carry) sp *= 0.85;
  const floorId = s.tileObj.get(`${p.x},${p.y}`);
  if (floorId) {
    const fo = s.objects.get(floorId);
    if (fo && (fo.kind === "floorWood" || fo.kind === "stoneFloor")) sp *= 1.15;
  }
  return Math.max(1.6, sp);
}

function moveAlong(s: GameState, p: Pawn, dt: number): boolean {
  if (!p.path || p.pi >= p.path.length) { p.path = null; return false; }
  const n = p.path[p.pi];
  // un colon ne franchit jamais la limite du territoire
  if (p.team === "colony" && !inBounds(s, n.x, n.y)) { p.path = null; return false; }
  const dx = n.x - p.fx, dy = n.y - p.fy;
  const d = Math.hypot(dx, dy);
  const sp = speedOf(s, p) * dt;
  if (d <= sp) {
    const ox = p.x, oy = p.y;
    p.px = p.fx; p.py = p.fy;
    p.fx = n.x; p.fy = n.y; p.x = n.x; p.y = n.y;
    if (p.x !== ox || p.y !== oy) addTrail(s, p.x, p.y, p.team === "colony" ? "colony" : "animal");
    p.pi++;
    if (p.pi >= p.path.length) p.path = null;
  } else {
    p.px = p.fx; p.py = p.fy;
    p.fx += (dx / d) * sp; p.fy += (dy / d) * sp;
  }
  p.walk += dt * 7;
  return true;
}

/* ============================ Travail sur chantier / ressources ============================ */
const WORK_SKILL: Partial<Record<ObjKind, SkillKey>> = {
  tree: "agriculture", rock: "minage", steel: "minage", vein: "minage", mine: "minage",
  bush: "agriculture", flower: "soins", plot: "agriculture", greenhouse: "agriculture",
};
const WORK_MAX: Partial<Record<ObjKind, number>> = {
  tree: 4.2, rock: 5.5, steel: 4.5, vein: 6, mine: 7, bush: 2.6, flower: 2.2, plot: 2.4, greenhouse: 2.4,
};

function fxForKind(s: GameState, k: ObjKind): number {
  let f = 1 + s.fx.allWork;
  if (k === "tree") f *= 1 + s.fx.mine;
  if (k === "rock" || k === "steel" || k === "vein" || k === "mine") f *= 1 + s.fx.mine;
  if (k === "plot" || k === "greenhouse" || k === "bush") f *= 1 + s.fx.agri;
  return f;
}

/** Bonus des outils forgés, selon la nature du travail en cours. */
function toolMultFor(s: GameState, o: GObj, isBp: boolean): number {
  let m = 1;
  const has = (t: ToolKind) => (s.tools[t] ?? 0) > 0;
  if (has("chisel")) m *= TOOLS.chisel.mult;
  if (isBp) { if (has("hammer")) m *= TOOLS.hammer.mult; return m; }
  switch (o.kind) {
    case "tree": if (has("axe")) m *= TOOLS.axe.mult; break;
    case "rock": case "steel": case "vein": case "mine": if (has("pick")) m *= TOOLS.pick.mult; break;
    case "plot": case "greenhouse": case "bush": case "flower": if (has("hoe")) m *= TOOLS.hoe.mult; break;
    default: break;
  }
  return m;
}

function finishWork(s: GameState, p: Pawn, o: GObj) {
  switch (o.kind) {
    case "tree": {
      const amt = 12 + Math.floor(rand() * 8);
      spawnItem(s, o.x, o.y, "wood", amt);
      // une pousse pour reboiser
      if (rand() < 0.45) {
        spawnItem(s, o.x, o.y, "sapling", 1);
        addLog(s, `${p.name} a récupéré une pousse d'arbre.`, "info");
      }
      gainXp(s, p, "agriculture", 22);
      removeObject(s, o.id);
      break;
    }
    case "rock": {
      const amt = 10 + Math.floor(rand() * 7);
      spawnItem(s, o.x, o.y, "rock", amt);
      if (o.stone) spawnItem(s, o.x, o.y, o.stone, 3 + Math.floor(rand() * 3));
      gainXp(s, p, "minage", 24);
      removeObject(s, o.id);
      break;
    }
    case "steel": {
      const amt = 6 + Math.floor(rand() * 5);
      spawnItem(s, o.x, o.y, "steel", amt);
      gainXp(s, p, "minage", 26);
      removeObject(s, o.id);
      break;
    }
    case "vein": {
      if (o.vein) spawnItem(s, o.x, o.y, o.vein, 2 + Math.floor(rand() * 3));
      spawnItem(s, o.x, o.y, "rock", 3);
      gainXp(s, p, "minage", 30);
      removeObject(s, o.id);
      addLog(s, `Filon de ${o.vein ? RES_INFO[o.vein].label.toLowerCase() : "minerai"} épuisé.`, "info");
      break;
    }
    case "mine": {
      spawnItem(s, o.x, o.y, "rock", 6 + Math.floor(rand() * 5));
      const reg = regionOf(o.x, o.y);
      spawnItem(s, o.x, o.y, STONE_OF_REGION[reg], 2 + Math.floor(rand() * 2));
      if (rand() < 0.16) {
        const ore = ORE_OF_REGION[reg];
        spawnItem(s, o.x, o.y, ore, 1 + Math.floor(rand() * 2));
        addLog(s, `La mine a révélé du ${RES_INFO[ore].label.toLowerCase()} !`, "good");
      }
      gainXp(s, p, "minage", 28);
      break;
    }
    case "bush": {
      o.hasBerries = false;
      if (p.needs.food < 0.6) {
        p.needs.food = clamp(p.needs.food + 0.22, 0, 1);
        addMemory(p, "A grignoté des baies sauvages", 2, 1);
      } else spawnItem(s, o.x, o.y, "food", 2);
      gainXp(s, p, "agriculture", 10);
      break;
    }
    case "flower": {
      o.hasBerries = false;
      spawnItem(s, o.x, o.y, "food", 2);
      gainXp(s, p, "soins", 12);
      break;
    }
    case "plot":
    case "greenhouse": {
      const amt = o.kind === "greenhouse" ? 6 : 4;
      spawnItem(s, o.x, o.y, "food", amt);
      o.plotState = 0; o.growth = 0;
      gainXp(s, p, "agriculture", 26);
      break;
    }
    default: break;
  }
  particles(s, o.x + 0.5, o.y + 0.5, o.kind === "tree" ? "#8fb565" : o.kind === "rock" ? "#aab0b8" : "#d9a05b", 8);
}

function progressWork(s: GameState, p: Pawn, o: GObj, dt: number) {
  let rate = (0.8 + p.skills.construction.level * 0.12) * (tMod(p, "workSpeed") || 1) * (0.75 + p.mood / 200);
  if (o.bp) rate *= 1 + s.fx.cons + s.fx.allWork;
  else rate *= fxForKind(s, o.kind);
  rate *= toolMultFor(s, o, !!o.bp);
  p.workT += dt * rate;
  if (o.bp) {
    o.bp.work += dt * rate;
    if (o.bp.work >= o.bp.workMax) completeBuild(s, o);
  } else {
    const max = WORK_MAX[o.kind] ?? 3;
    if (p.workT >= max) {
      p.workT = 0;
      finishWork(s, p, o);
      s.reserved.delete(o.id);
      p.job = null;
    }
  }
}

function completeBuild(s: GameState, o: GObj) {
  const def = BUILD_DEFS[o.bp!.def];
  o.bp = undefined;
  o.hp = o.maxHp = def.hp;
  const bv = blockValue(o);
  if (bv) setBlockAt(s, o.x, o.y, bv);
  if (o.kind === "zone") s.stockpile.add(`${o.x},${o.y}`);
  if (o.kind === "plot" || o.kind === "greenhouse") o.plotState = 0;
  if (o.kind === "bed" || o.kind === "bedroll" || o.kind === "bigBed" || o.kind === "hospital") o.sleepers = [];
  if (o.kind === "totem" || o.kind === "watchtower") {
    o.level = o.level ?? 1;
    reveal(s, o.x + 0.5, o.y + 0.5, o.kind === "totem" ? totemRadius(o) : towerVision(o));
  }
  recomputeFx(s);
  particles(s, o.x + 0.5, o.y + 0.5, "#d9973b", 10);
  addLog(s, `${def.name} terminé(e).`, "good");
}

/* ============================ Colon ============================ */
function updateColonist(s: GameState, p: Pawn, dtSim: number, simMin: number) {
  const isNight = s.hour >= 21 || s.hour < 6;
  const child = p.age < ADULT_AGE;

  // besoins — drain ralenti pour une survie plus clémente (surtout inactif)
  let energyDrain = 0.0005;
  if (isNight && hasTrait(p, "noctambule")) energyDrain *= 0.5;
  if (child) energyDrain *= 1.15;
  p.needs.energy = clamp(p.needs.energy - energyDrain * simMin, 0, 1);
  p.needs.food = clamp(p.needs.food - (child ? 0.0004 : 0.0003) * simMin, 0, 1);
  p.needs.recreation = clamp(p.needs.recreation - (child ? 0.0006 : 0.0004) * simMin, 0, 1);

  // guérison
  p.hp = clamp(p.hp + 0.0022 * s.fx.heal * simMin, 0, p.maxHp);
  if (p.hp <= 0) { killPawn(s, p, "blessures"); return; }

  // faim extrême
  // famine : lente et tolérante — un colon inactif ne meurt pas si vite
  if (p.needs.food <= 0.001) {
    p.hp -= 0.012 * simMin;
    if (p.hp <= 0) { killPawn(s, p, "famine"); return; }
  }

  // moral
  p.mood = computeMood(s, p);
  for (const m of p.memories) m.age += simMin / 1440;
  p.memories = p.memories.filter((m) => m.age < m.dur);

  p.atkCd -= dtSim;
  p.repick -= dtSim;

  // interruption : chasse (on finit d'abord de transporter sa cargaison)
  if (p.works.fight && !p.carry && !child && p.job?.type !== "fight" && p.job?.type !== "sleep") {
    let near = false;
    for (const q of s.pawns) if (q.team === "animal" && !q.dead && dist(q.x, q.y, p.x, p.y) < 26) { near = true; break; }
    if (near) {
      if (p.job && (p.job.type === "work" || p.job.type === "haul")) s.reserved.delete(p.job.objId);
      p.job = null; p.path = null;
    }
  }
  // interruption : épuisement / faim critique
  if (p.needs.energy < 0.12 && !p.carry && p.job?.type !== "sleep") p.job = null;
  if (p.needs.food < 0.18 && !p.carry && p.job && p.job.type !== "eat" && p.job.type !== "sleep") p.job = null;

  // validité du travail en cours
  if (p.job && (p.job.type === "work" || p.job.type === "haul")) {
    const jobId = p.job.objId;
    const o = s.objects.get(jobId);
    if (!o) { s.reserved.delete(jobId); p.job = null; }
    else if (p.job.type === "work" && (o.kind === "plot" || o.kind === "greenhouse") && o.plotState === 1) p.job = null;
  }
  if (p.job?.type === "bury") {
    if (!s.objects.has(p.job.corpseId) || !s.objects.has(p.job.graveId)) {
      s.reserved.delete(p.job.corpseId); s.reserved.delete(p.job.graveId);
      p.job = null; p.path = null; p.carrying = undefined;
    }
  }

  // hors du territoire (camp détruit, frontières changées) : retour immédiat au camp
  if (!inBounds(s, p.x, p.y)) {
    if (p.job && (p.job.type === "work" || p.job.type === "haul")) s.reserved.delete(p.job.objId);
    p.job = null; p.path = null;
    const c = nearestCamp(s, p) ?? s.spawn;
    if (goto(s, p, c.x, c.y)) { p.job = { type: "explore" }; p.stateLabel = "Rentre au camp"; }
    return;
  }

  // la nuit, les colons isolés rentrent au camp le plus proche (en suivant leurs traces)
  if (!p.job && isNight && p.repick <= 0) {
    const c = nearestCamp(s, p);
    if (c && dist(p.x, p.y, c.x, c.y) > 15 && goto(s, p, c.x, c.y)) {
      p.stateLabel = "Rentre au camp";
      p.repick = 4;
      p.repT = 2.5;
    }
  }

  p.repT -= dtSim;
  if (!p.job && p.repT <= 0) { p.repT = 0.35 + rand() * 0.3; findJob(s, p); }

  const moving = moveAlong(s, p, dtSim);
  if (moving) return;

  const job = p.job;
  if (!job) { p.stateLabel = child ? "Regarde les nuages" : "S'occupe au camp"; return; }

  switch (job.type) {
    case "explore": {
      if (!p.path) p.job = null;
      break;
    }
    case "track": {
      // arrivé sur la piste : cherche une proie alentour
      let prey: Pawn | null = null, pd = 12;
      for (const q of s.pawns) {
        if (q.team !== "animal" || q.dead) continue;
        const d = dist(q.x, q.y, p.x, p.y);
        if (d < pd) { pd = d; prey = q; }
      }
      if (prey && goto(s, p, prey.x, prey.y)) {
        p.job = { type: "fight", targetId: prey.id }; p.stateLabel = "Chasse";
      } else {
        p.job = null; p.stateLabel = "Piste perdue";
      }
      break;
    }
    case "wander": {
      if (p.repick <= 0) {
        p.repick = 1.5 + rand() * 2.5;
        for (let tries = 0; tries < 8; tries++) {
          const tx = clamp(p.x + Math.floor(rand() * 9 - 4), 1, MAP_W - 2);
          const ty = clamp(p.y + Math.floor(rand() * 9 - 4), 1, MAP_H - 2);
          if (!inBounds(s, tx, ty)) continue;
          const path = findPath(s, p.x, p.y, tx, ty, p.team);
          if (path && path.length <= 8) { p.path = path; p.pi = 0; }
          break;
        }
      }
      break;
    }
    case "sleep": {
      p.stateLabel = "Dort";
      p.needs.energy = clamp(p.needs.energy + 0.009 * simMin, 0, 1);
      p.needs.recreation = clamp(p.needs.recreation + 0.0025 * simMin, 0, 1);
      p.hp = clamp(p.hp + 0.004 * simMin, 0, p.maxHp);
      if (job.bedId !== null) {
        const bed = s.objects.get(job.bedId);
        if (bed) {
          bed.sleepers = bed.sleepers ?? [];
          if (!bed.sleepers.includes(p.id)) bed.sleepers.push(p.id);
        }
      }
      if (p.needs.energy > 0.96 || (s.hour >= 7 && s.hour < 21 && p.needs.energy > 0.5)) {
        if (job.bedId !== null) {
          const bed = s.objects.get(job.bedId);
          if (bed?.sleepers) bed.sleepers = bed.sleepers.filter((i) => i !== p.id);
        }
        p.job = null; p.path = null;
      }
      break;
    }
    case "eat": {
      if (s.resources.food >= 1) {
        s.resources.food -= 1;
        p.needs.food = clamp(p.needs.food + 0.42, 0, 1);
        p.needs.recreation = clamp(p.needs.recreation + 0.06, 0, 1);
        gainXp(s, p, "cuisine", 4);
        addMemory(p, "Un bon repas chaud", 3, 1.5);
        particles(s, p.fx + 0.5, p.fy + 0.3, "#d98f4e", 5, 2);
      }
      p.job = null; p.path = null;
      break;
    }
    case "work": {
      const o = s.objects.get(job.objId);
      if (!o) { s.reserved.delete(job.objId); p.job = null; break; }
      if (dist(p.x, p.y, o.x, o.y) > 1.6) {
        const adj = adjacentFree(s, o.x, o.y, "colony");
        if (adj && goto(s, p, adj.x, adj.y)) break;
        s.reserved.delete(job.objId); p.job = null; break;
      }
      progressWork(s, p, o, dtSim);
      break;
    }
    case "haul": {
      const o = s.objects.get(job.objId);
      if (!o || o.kind !== "item") { s.reserved.delete(job.objId); p.job = null; break; }
      if (!p.carry) {
        if (dist(p.x, p.y, o.x, o.y) > 1.2) {
          if (goto(s, p, o.x, o.y)) break;
          s.reserved.delete(job.objId); p.job = null; break;
        }
        p.carry = { res: o.res as Res, amount: o.amount ?? 1 };
        p.carrying = { kind: "res", res: o.res as Res, amount: o.amount ?? 1 };
        removeObject(s, o.id);
        p.stateLabel = "Transporte";
        if (!gotoStock(s, p)) { dropCarry(s, p); p.job = null; }
      } else {
        if (!gotoStock(s, p)) { dropCarry(s, p); p.job = null; }
      }
      break;
    }
    case "bury": {
      const corpse = s.objects.get(job.corpseId);
      const grave = s.objects.get(job.graveId);
      if (!corpse || !grave || grave.occupied) {
        s.reserved.delete(job.corpseId); s.reserved.delete(job.graveId);
        p.job = null; p.carrying = undefined; break;
      }
      if (!p.carrying || p.carrying.kind !== "corpse") {
        if (dist(p.x, p.y, corpse.x, corpse.y) > 1.2) { if (goto(s, p, corpse.x, corpse.y)) break; p.job = null; break; }
        p.carrying = { kind: "corpse", corpseId: corpse.id };
        removeObject(s, corpse.id);
        p.stateLabel = "Porte le défunt";
      }
      if (dist(p.x, p.y, grave.x, grave.y) > 1.2) { if (goto(s, p, grave.x, grave.y)) break; p.job = null; break; }
      grave.occupied = corpse.corpseName ?? "Inconnu";
      p.carrying = undefined;
      s.reserved.delete(job.corpseId); s.reserved.delete(job.graveId);
      addMemory(p, `A enterré ${grave.occupied}`, 8, 4);
      addLog(s, `${p.name} a enterré ${grave.occupied} avec respect.`, "good");
      particles(s, grave.x + 0.5, grave.y + 0.5, "#9aa0a8", 8, 2);
      p.job = null;
      break;
    }
    case "tend": {
      const q = s.pawns.find((w) => w.id === job.pawnId);
      if (!q || q.dead || q.hp >= q.maxHp - 2) { p.job = null; break; }
      if (dist(p.x, p.y, q.x, q.y) > 1.6) { if (goto(s, p, q.x, q.y)) break; p.job = null; break; }
      p.workT += dtSim;
      if (p.workT > 2.5) {
        p.workT = 0;
        q.hp = clamp(q.hp + 14, 0, q.maxHp);
        gainXp(s, p, "soins", 12);
        particles(s, q.fx + 0.5, q.fy + 0.4, "#d97b6c", 6, 2);
        addMemory(q, `A été soigné par ${p.name}`, 6, 3);
        p.job = null;
      }
      break;
    }
    case "recreation": {
      const seat = job.seatId !== null ? s.objects.get(job.seatId) : null;
      if (job.seatId !== null && !seat) { s.reserved.delete(job.seatId); p.job = null; break; }
      p.stateLabel = seat?.kind === "recTable" ? "Joue aux dés" : child ? "Joue" : "Se détend";
      const rate = seat?.kind === "recTable" ? 0.008 : 0.005;
      p.needs.recreation = clamp(p.needs.recreation + rate * simMin, 0, 1);
      p.needs.energy = clamp(p.needs.energy + 0.0015 * simMin, 0, 1);
      if (p.needs.recreation > 0.92) {
        if (job.seatId !== null) s.reserved.delete(job.seatId);
        p.job = null; p.path = null;
      }
      break;
    }
    case "fight": {
      const t = s.pawns.find((q) => q.id === job.targetId && q.team === "animal" && !q.dead);
      if (!t) { p.job = null; p.path = null; break; }
      const d = dist(p.x, p.y, t.x, t.y);
      if (d > 1.6) {
        if (p.repick <= 0) { p.repick = 0.7; goto(s, p, t.x, t.y); }
        break;
      }
      if (p.atkCd <= 0) {
        p.atkCd = 0.9;
        const dmg = Math.max(2, 4 + p.skills.combat.level + Math.round(tMod(p, "dmg")) + (p.personality.temperament === "fougueux" ? 2 : 0) - Math.floor(rand() * 3));
        t.hp -= dmg;
        gainXp(s, p, "combat", 6);
        particles(s, t.fx + 0.5, t.fy + 0.4, "#d95d4a", 5, 2.5);
        sfx.play("hit");
        if (t.hp <= 0) killPawn(s, t, p.name);
      }
      break;
    }
  }
}

function gotoStock(s: GameState, p: Pawn): boolean {
  if (s.stockpile.size === 0) return false;
  let bx = 0, by = 0, bd = 1e9;
  for (const key of s.stockpile) {
    const [x, y] = key.split(",").map(Number);
    const d = dist(x, y, p.x, p.y);
    if (d < bd) { bd = d; bx = x; by = y; }
  }
  if (p.x === bx && p.y === by) {
    if (p.carry && p.carry.res && p.carry.res !== "flower") {
      s.resources[p.carry.res] += p.carry.amount ?? 0;
      gainXp(s, p, skillOfJob(p), 2);
    }
    p.carry = null; p.carrying = undefined;
    p.job = null; p.path = null;
    return true;
  }
  return goto(s, p, bx, by);
}

function dropCarry(s: GameState, p: Pawn) {
  if (p.carry && p.carry.res !== "flower") {
    spawnItem(s, p.x, p.y, p.carry.res, p.carry.amount ?? 1);
  }
  p.carry = null; p.carrying = undefined;
}

/* ============================ Mort & cadavres ============================ */
function killPawn(s: GameState, p: Pawn, cause: string) {
  if (p.dead) return;
  p.dead = true;
  const i = s.pawns.indexOf(p);
  if (i >= 0) s.pawns.splice(i, 1);
  for (const [oid, pid] of s.reserved) if (pid === p.id) s.reserved.delete(oid);
  for (const o of s.objects.values()) if (o.sleepers) o.sleepers = o.sleepers.filter((x) => x !== p.id);

  // cadavre (colons uniquement — la faune ne laisse que de la viande)
  if (p.team !== "animal") {
    makeObj(s, "corpse", p.x, p.y, {
      hp: 1, maxHp: 1, corpseName: p.name, corpseTeam: p.team,
      timer: 10,
    });
  }

  particles(s, p.fx + 0.5, p.fy + 0.5, "#c23b2e", 14, 3);
  sfx.play("die");

  // faune chassée : viande + trophée, pas de cadavre à enterrer
  if (p.team === "animal" && p.species) {
    const def = ANIMAL_DEFS[p.species];
    s.kills++;
    spawnItem(s, p.x, p.y, "food", def.meat);
    addLog(s, `Un ${def.label.toLowerCase()} a été chassé (+${def.meat} repas).`, "good");
    for (const q of s.pawns) if (q.team === "colony" && dist(q.x, q.y, p.x, p.y) < 16) addMemory(q, `A vu chasser un ${def.label.toLowerCase()}`, 4, 2);
    // l'objet cadavre créé plus haut ne sert pas pour la faune : on le retire
    return;
  }

  // colon décédé
  addLog(s, `${p.name} est mort (${cause}).`, "bad");
  for (const q of s.pawns) {
    if (q.team !== "colony" || q.dead) continue;
    const d = dist(q.x, q.y, p.x, p.y);
    if (q.partnerId === p.id) { addMemory(q, `A perdu ${p.name}, son amour`, -28, 8); q.partnerId = null; }
    else if (q.parentIds.includes(p.id)) addMemory(q, `A perdu son parent ${p.name}`, -24, 7);
    else if (d < 14) addMemory(q, `A vu mourir ${p.name}`, -14, 5);
    else addMemory(q, `Deuil de ${p.name}`, -7, 4);
  }
  s.shake = 0.5;
  const alive = s.pawns.filter((q) => q.team === "colony").length;
  if (alive === 0) {
    s.gameOver = { day: Math.floor(s.day) + 1, wealth: s.wealth, kills: s.kills, people: 0 };
    addLog(s, "Le dernier colon est tombé. La colonie s'éteint.", "bad");
  }
}

/* ============================ Faune (aucune hostilité — broute, fuit, se laisse chasser) ============================ */
function updateAnimal(s: GameState, p: Pawn, dtSim: number, simMin: number) {
  if (!p.species) return;
  const def = ANIMAL_DEFS[p.species];
  p.atkCd -= dtSim;
  p.repick -= dtSim;
  p.hp = clamp(p.hp + 0.0015 * simMin, 0, p.maxHp);

  // un animal proche d'un colon prend la fuite
  let threat: Pawn | null = null, td = 7;
  for (const q of s.pawns) {
    if (q.team !== "colony" || q.dead) continue;
    const d = dist(q.x, q.y, p.x, p.y);
    if (d < td) { td = d; threat = q; }
  }
  if (threat && p.repick <= 0) {
    p.repick = 0.9 + rand() * 0.6;
    const ax = p.x - threat.x, ay = p.y - threat.y;
    const len = Math.hypot(ax, ay) || 1;
    const fx = clamp(Math.round(p.x + (ax / len) * (4 + rand() * 3)), 1, MAP_W - 2);
    const fy = clamp(Math.round(p.y + (ay / len) * (4 + rand() * 3)), 1, MAP_H - 2);
    const path = findPath(s, p.x, p.y, fx, fy, "animal");
    if (path && path.length) { p.path = path; p.pi = 0; }
    p.stateLabel = "Fuit";
  } else if (!threat && p.repick <= 0) {
    // broute / vagabonde paisiblement
    p.repick = 2.5 + rand() * 3;
    if (rand() < 0.55) { p.path = null; p.stateLabel = "Broute"; }
    else {
      const tx = clamp(p.x + Math.floor(rand() * 9 - 4), 1, MAP_W - 2);
      const ty = clamp(p.y + Math.floor(rand() * 9 - 4), 1, MAP_H - 2);
      const path = findPath(s, p.x, p.y, tx, ty, "animal");
      if (path && path.length <= 8) { p.path = path; p.pi = 0; p.stateLabel = "Se déplace"; }
    }
  }

  // vitesse propre à l'espèce
  const moving = moveAlongSpeed(s, p, dtSim, def.speed * 0.8);
  void moving;
}

/** Déplace le long du chemin avec une vitesse donnée (pour la faune). */
function moveAlongSpeed(s: GameState, p: Pawn, dt: number, sp: number): boolean {
  if (!p.path || p.pi >= p.path.length) { p.path = null; return false; }
  const n = p.path[p.pi];
  const dx = n.x - p.fx, dy = n.y - p.fy;
  const d = Math.hypot(dx, dy);
  const step = sp * dt;
  if (d <= step) {
    p.px = p.fx; p.py = p.fy;
    p.fx = n.x; p.fy = n.y; p.x = n.x; p.y = n.y;
    p.pi++;
    if (p.pi >= p.path.length) p.path = null;
  } else {
    p.px = p.fx; p.py = p.fy;
    p.fx += (dx / d) * step; p.fy += (dy / d) * step;
  }
  p.walk += dt * 7;
  return true;
}

/** Choisit une espèce selon les poids. */
function pickSpecies(rng: () => number): AnimalSpecies {
  const total = ANIMAL_ORDER.reduce((a, sp) => a + ANIMAL_DEFS[sp].weight, 0);
  let r = rng() * total;
  for (const sp of ANIMAL_ORDER) {
    r -= ANIMAL_DEFS[sp].weight;
    if (r <= 0) return sp;
  }
  return "cerf";
}

/* ============================ Repousse naturelle ============================ */
function nearKind(s: GameState, x: number, y: number, r: number, kind: ObjKind): boolean {
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const id = s.tileObj.get(`${x + dx},${y + dy}`);
      if (id !== undefined && s.objects.get(id)?.kind === kind) return true;
    }
  }
  return false;
}

/** L'herbe regagne du terrain, arbres/buissons/fleurs se ressèment seuls. */
function regenNature(s: GameState, simMin: number) {
  s.regrowT += simMin;
  while (s.regrowT >= 40) {
    s.regrowT -= 40;
    for (let i = 0; i < 150; i++) {
      const x = 1 + Math.floor(rand() * (MAP_W - 2));
      const y = 1 + Math.floor(rand() * (MAP_H - 2));
      const t = s.terrain[idx(x, y)];
      if (t === T.DIRT || t === T.SAND) {
        if (
          s.terrain[idx(x + 1, y)] === T.GRASS || s.terrain[idx(x - 1, y)] === T.GRASS ||
          s.terrain[idx(x, y + 1)] === T.GRASS || s.terrain[idx(x, y - 1)] === T.GRASS
        ) {
          if (rand() < 0.22) { s.terrain[idx(x, y)] = T.GRASS; markTerrainDirty(); }
        }
        continue;
      }
      if (t !== T.GRASS || s.tileObj.has(`${x},${y}`)) continue;
      const r = rand();
      if (r < 0.45) {
        if (s.objects.size < 4600 && nearKind(s, x, y, 3, "tree")) {
          makeObj(s, "sapling", x, y, { hp: 5, maxHp: 5, growth: 0 });
        }
      } else if (r < 0.7) {
        if (nearKind(s, x, y, 4, "bush")) makeObj(s, "bush", x, y, { hp: 10, maxHp: 10, hasBerries: false, timer: 2500 });
      } else if (r < 0.82) {
        if (nearKind(s, x, y, 4, "flower")) makeObj(s, "flower", x, y, { hp: 5, maxHp: 5, hasBerries: false, timer: 3200 });
      }
    }
  }
}

/** Sème la faune initiale, loin du camp. */
function seedAnimals(s: GameState, count: number) {
  const rng = s.rng;
  let placed = 0, guard = 0;
  while (placed < count && guard++ < count * 12) {
    const x = Math.floor(rng() * MAP_W), y = Math.floor(rng() * MAP_H);
    if (!terrainWalkable(s.terrain[idx(x, y)])) continue;
    if (s.block[idx(x, y)] !== 0 || s.tileObj.has(`${x},${y}`)) continue;
    if (Math.hypot(x - s.spawn.x, y - s.spawn.y) < 14) continue;
    s.pawns.push(makeAnimal(s, pickSpecies(rng), x, y));
    placed++;
  }
}

/** Réapparition progressive de la faune autour de la carte. */
function spawnAnimalWave(s: GameState) {
  const st = STORYTELLERS[s.storyteller];
  const animals = s.pawns.filter((p) => p.team === "animal").length;
  const target = Math.round(24 * st.animalMult);
  if (animals >= target) return;
  const n = Math.min(3, target - animals);
  for (let i = 0; i < n; i++) {
    const spot = edgeSpawn(s);
    s.pawns.push(makeAnimal(s, pickSpecies(s.rng), spot.x, spot.y));
  }
}

/* ============================ Tourelles ============================ */
function updateTurrets(s: GameState, dtSim: number) {
  for (const o of s.objects.values()) {
    if (o.kind !== "turret" || o.bp) continue;
    o.cooldown = (o.cooldown ?? 0) - dtSim;
    let target: Pawn | null = null, td = 8.5;
    for (const q of s.pawns) {
      if (q.team !== "animal" || q.dead) continue;
      const d = dist(q.x, q.y, o.x, o.y);
      if (d < td) { td = d; target = q; }
    }
    if (target) {
      o.angle = Math.atan2(target.fy - o.y, target.fx - o.x);
      if ((o.cooldown ?? 0) <= 0) {
        o.cooldown = 1.05;
        target.hp -= 10 + Math.floor(rand() * 5);
        particles(s, target.fx + 0.5, target.fy + 0.4, "#f0b25b", 4, 3);
        s.shake = Math.max(s.shake, 0.12);
        sfx.play("shoot");
        if (target.hp <= 0) killPawn(s, target, "une tourelle");
      }
    }
  }
}

/* ============================ Raids & vagabonds ============================ */
function edgeSpawn(s: GameState): { x: number; y: number } {
  for (let i = 0; i < 40; i++) {
    const side = Math.floor(rand() * 4);
    const x = side === 0 ? 1 : side === 1 ? MAP_W - 2 : 1 + Math.floor(rand() * (MAP_W - 2));
    const y = side === 2 ? 1 : side === 3 ? MAP_H - 2 : 1 + Math.floor(rand() * (MAP_H - 2));
    if (terrainWalkable(s.terrain[idx(x, y)]) && s.block[idx(x, y)] === 0) return { x, y };
  }
  return { x: 1, y: 1 };
}

function tryWanderer(s: GameState) {
  const st = STORYTELLERS[s.storyteller];
  const adults = s.pawns.filter((p) => p.team === "colony").length;
  if (adults < 8 && s.pawns.length < POP_CAP) {
    const c = colonyCenter(s);
    const spot = nearestFreeNear(s, Math.round(c.x) + (rand() < 0.5 ? -9 : 9), Math.round(c.y), "colony", 5) ?? c;
    const p = makePawn(s, { team: "colony", x: spot.x, y: spot.y });
    s.pawns.push(p);
    addLog(s, `${p.name}, vagabond, rejoint la colonie.`, "good");
    for (const q of s.pawns) if (q.team === "colony" && q.id !== p.id) addMemory(q, `Accueil de ${p.name}`, 3, 2);
    sfx.play("ui");
  }
  const [a, b] = st.wanderEvery;
  s.nextWanderDay = s.day + (a + rand() * (b - a)) * s.fx.wander;
}

/* ============================ Couples & enfants ============================ */
function isAdult(p: Pawn) { return p.age >= ADULT_AGE; }

function updateFamilies(s: GameState, simMin: number) {
  s.coupleT -= simMin;
  if (s.coupleT <= 0) {
    s.coupleT = 240 + rand() * 300; // ~4-9 h simulées
    const singles = s.pawns.filter((p) => p.team === "colony" && !p.dead && isAdult(p) && p.partnerId === null && p.mood > 50);
    for (let i = 0; i < singles.length; i++) {
      for (let j = i + 1; j < singles.length; j++) {
        const a = singles[i], b = singles[j];
        if (a.sex === b.sex) continue;
        if (dist(a.x, a.y, b.x, b.y) > 10) continue;
        let chance = 0.25;
        if (hasTrait(a, "charmant") || hasTrait(b, "charmant")) chance += 0.3;
        if (rand() < chance) {
          a.partnerId = b.id; b.partnerId = a.id;
          addMemory(a, `Est tombé amoureux de ${b.name}`, 12, 6);
          addMemory(b, `Est tombée amoureuse de ${a.name}`, 12, 6);
          addLog(s, `${a.name} et ${b.name} forment un couple.`, "good");
          sfx.play("ui");
          return;
        }
      }
    }
  }

  // grossesses (la nuit, si un lit est libre et la colonie pas trop grande)
  if (s.hour >= 22 || s.hour < 5) {
    if (s.pawns.length < POP_CAP) {
      for (const p of s.pawns) {
        if (p.team !== "colony" || p.dead || p.sex !== "F" || !isAdult(p) || p.pregnant !== null || p.partnerId === null) continue;
        const partner = s.pawns.find((q) => q.id === p.partnerId && !q.dead);
        if (!partner || !isAdult(partner)) continue;
        if (dist(p.x, p.y, partner.x, partner.y) > 4) continue;
        let chance = 0.0011 * simMin;
        if (hasTrait(p, "fertile") || hasTrait(partner, "fertile")) chance *= 2;
        if (p.mood < 55) chance *= 0.4;
        if (rand() < chance) {
          p.pregnant = PREGNANCY_DAYS;
          addLog(s, `${p.name} attend un enfant.`, "good");
          addMemory(p, "Attend un enfant", 10, PREGNANCY_DAYS);
          addMemory(partner, `Attend un enfant avec ${p.name}`, 10, PREGNANCY_DAYS);
          break;
        }
      }
    }
  }

  // accouchements
  for (const p of [...s.pawns]) {
    if (p.pregnant === null) continue;
    p.pregnant -= simMin / 1440;
    if (p.pregnant <= 0) {
      p.pregnant = null;
      const father = s.pawns.find((q) => q.id === p.partnerId && !q.dead) ?? undefined;
      const parents = father ? [p, father] : [p];
      const baby = makePawn(s, {
        team: "colony", child: true, age: 0,
        x: p.x, y: p.y, parents,
        sex: rand() < 0.5 ? "M" : "F",
      });
      const spot = nearestFreeNear(s, p.x, p.y, "colony", 2);
      if (spot) { baby.x = baby.fx = baby.px = spot.x; baby.y = baby.fy = baby.py = spot.y; }
      s.pawns.push(baby);
      addMemory(p, `A donné naissance à ${baby.name}`, 16, 8);
      if (father) addMemory(father, `Est parent de ${baby.name}`, 14, 8);
      for (const q of s.pawns) if (q.team === "colony" && q.id !== p.id && q.id !== baby.id) addMemory(q, `Naissance du petit ${baby.name}`, 6, 4);
      addLog(s, `${p.name} a donné naissance à ${baby.name} !`, "good");
      particles(s, baby.fx + 0.5, baby.fy + 0.5, "#e8b6c7", 12, 2.5);
      sfx.play("ui");
    }
  }
}

function agePawns(s: GameState, simMin: number) {
  const days = simMin / 1440;
  for (const p of [...s.pawns]) {
    if (p.dead) continue;
    const child = p.age < ADULT_AGE;
    p.age += (days / YEAR_DAYS) * (child ? CHILD_AGE_MULT : 1);

    // anniversaire
    const dayOfYear = s.day % YEAR_DAYS;
    if (Math.abs(dayOfYear - p.birthday) < days + 0.01 && s.day > 1) {
      const yrs = Math.floor(p.age);
      addMemory(p, `A fêté ses ${yrs} ans`, 5, 2);
      if (yrs % 10 === 0) addLog(s, `${p.name} a ${yrs} ans.`, "info");
    }

    // passage à l'âge adulte
    if (child && p.age >= ADULT_AGE) {
      p.works = { haul: true, chop: true, mine: true, build: true, grow: true, forage: true, care: true, fight: true };
      p.skills[bestSkill(p)].level += 1;
      addLog(s, `${p.name} est devenu(e) adulte !`, "good");
      addMemory(p, "Est entré(e) dans l'âge adulte", 8, 4);
      sfx.play("ui");
    }

    // apprentissage des enfants
    if (p.age < ADULT_AGE) {
      const sk = SKILL_ORDER[(Math.floor(s.day) + p.id) % SKILL_ORDER.length];
      p.skills[sk].xp += (s.fx.school ? 1.6 : 0.4) * days * (tMod(p, "xpMult") || 1);
      if (p.skills[sk].xp >= xpNext(p.skills[sk].level)) {
        p.skills[sk].xp = 0; p.skills[sk].level++;
      }
    }

    // mort de vieillesse
    if (p.age > 72) {
      const risk = ((p.age - 72) / 160) * days;
      if (rand() < risk) {
        addLog(s, `${p.name} s'est éteint paisiblement à ${Math.floor(p.age)} ans.`, "info");
        killPawn(s, p, "vieillesse");
      }
    }
  }
}

/* ============================ Recherche ============================ */
function updateResearch(s: GameState, simMin: number) {
  const cur = s.research.current;
  if (!cur) return;
  const tech = TECHS.find((t) => t.id === cur);
  if (!tech) return;
  const adults = s.pawns.filter((p) => p.team === "colony" && isAdult(p) && !p.dead).length;
  const rate = (2 + 0.7 * adults) * s.fx.research; // points par jour
  s.research.points += rate * (simMin / 1440);
  if (s.research.points >= tech.cost) {
    s.research.points = 0;
    s.research.done.push(cur);
    s.research.current = null;
    addLog(s, `Technologie acquise : ${tech.name} !`, "good");
    for (const p of s.pawns) if (p.team === "colony") addMemory(p, `Nouvelle technologie : ${tech.name}`, 6, 4);
    sfx.play("ui");
    s.flash = 0.25;
  }
}

export function startResearch(s: GameState, id: string): boolean {
  const tech = TECHS.find((t) => t.id === id);
  if (!tech || s.research.done.includes(tech.id)) return false;
  if (tech.req && !s.research.done.includes(tech.req)) return false;
  s.research.current = tech.id;
  addLog(s, `Recherche lancée : ${tech.name}.`, "info");
  return true;
}

/* ============================ Boucle principale ============================ */
export function update(s: GameState, dtReal: number, speedIdx: number, paused: boolean) {
  const speed = [0, 1, 2, 3][clamp(speedIdx, 0, 3)];
  const dtSim = paused ? 0 : dtReal * speed;
  if (dtSim <= 0) return;
  const simMin = dtSim * MINS_PER_SEC;
  s.timeMin += simMin;
  const newDay = Math.floor(s.timeMin / 1440);
  s.hour = (s.timeMin % 1440) / 60;
  s.season = Math.floor((s.day % (SEASON_DAYS * 4)) / SEASON_DAYS);
  if (newDay > s.day) {
    s.day = newDay;
    s.year = Math.floor(s.day / YEAR_DAYS) + 1;
    s.season = Math.floor((s.day % (SEASON_DAYS * 4)) / SEASON_DAYS);
    const prevSeason = Math.floor(((s.day - 1) % (SEASON_DAYS * 4)) / SEASON_DAYS);
    if (s.season !== prevSeason) addLog(s, `${["Printemps", "Été", "Automne", "Hiver"][s.season]} commence.`, "info");
  }

  s.shake = Math.max(0, s.shake - dtSim * 1.6);
  s.flash = Math.max(0, s.flash - dtSim * 0.8);

  agePawns(s, simMin);
  updateFamilies(s, simMin);
  updateResearch(s, simMin);

  for (const p of [...s.pawns]) {
    if (p.dead) continue;
    if (p.team === "colony") updateColonist(s, p, dtSim, simMin);
    else updateAnimal(s, p, dtSim, simMin);
  }

  updateTurrets(s, dtSim);

  // cultures
  for (const o of s.objects.values()) {
    if ((o.kind === "plot" || o.kind === "greenhouse") && !o.bp && o.plotState === 1) {
      let g = 0.0024 * simMin * (1 + s.fx.agri);
      if (o.kind === "greenhouse") g *= 1.5;
      else if (s.season === 3) g = 0;
      else if (s.season === 1) g *= 1.2;
      o.growth = (o.growth ?? 0) + g;
      if (o.growth >= 1) { o.plotState = 2; o.growth = 1; }
    }
    // pousse plantée → arbre (3 étapes)
    if (o.kind === "sapling" && !o.bp) {
      let g = 0.0011 * simMin * (1 + s.fx.agri);
      if (s.season === 3) g *= 0.3;
      o.growth = (o.growth ?? 0) + g;
      if (o.growth >= 1) {
        removeObject(s, o.id);
        makeObj(s, "tree", o.x, o.y, { hp: 30, maxHp: 30 });
        addLog(s, "Un arbre planté a pris racine.", "good");
      }
    }
    if (o.kind === "bush" && !o.hasBerries) {
      o.timer = (o.timer ?? 0) + simMin;
      if (o.timer > 4320) { o.hasBerries = true; o.timer = 0; }
    }
    if (o.kind === "flower" && !o.hasBerries) {
      o.timer = (o.timer ?? 0) + simMin;
      if (o.timer > 5760) { o.hasBerries = true; o.timer = 0; }
    }
    if (o.kind === "corpse") {
      o.timer = (o.timer ?? 0) - simMin / 1440;
      if (o.timer <= 0) {
        addLog(s, `Le corps de ${o.corpseName ?? "l'inconnu"} s'est décomposé sans sépulture…`, "bad");
        for (const q of s.pawns) if (q.team === "colony") addMemory(q, "Un mort sans sépulture", -8, 4);
        removeObject(s, o.id);
      }
    }
  }

  // particules
  for (let i = s.particles.length - 1; i >= 0; i--) {
    const pt = s.particles[i];
    pt.life += dtSim;
    if (pt.life > pt.maxLife) { s.particles.splice(i, 1); continue; }
    pt.x += pt.vx * dtSim; pt.y += pt.vy * dtSim;
    pt.vy += 6 * dtSim;
  }

  // faune & vagabonds
  s.animalT += simMin;
  if (s.animalT > 2880) { s.animalT = 0; spawnAnimalWave(s); } // nouvelle vague toutes les 2 journées

  // traces qui s'estompent avec le temps
  const dayFrac = simMin / 1440;
  for (const [k, t] of s.trails) {
    t.age += dayFrac;
    if (t.age > (t.team === "animal" ? TRAIL_ANIMAL_LIFE : TRAIL_COLONY_LIFE)) s.trails.delete(k);
  }

  // les colons révèlent le brouillard autour d'eux
  for (const p of s.pawns) {
    if (p.team === "colony" && !p.dead) reveal(s, p.fx + 0.5, p.fy + 0.5, PAWN_VISION);
  }

  regenNature(s, simMin);
  if (s.day >= s.nextWanderDay) tryWanderer(s);

  // alerte famine (une fois par journée simulée)
  s.warnT += simMin;
  if (s.warnT > 720) {
    s.warnT = 0;
    const hungry = s.pawns.filter((p) => p.team === "colony" && p.needs.food < 0.25).length;
    if (hungry > 0) addLog(s, `⚠ ${hungry} colon${hungry > 1 ? "s" : ""} a faim — pensez à stocker des repas !`, "bad");
    if (s.resources.food === 0) addLog(s, "⚠ Plus aucun repas en stock !", "bad");
  }

  // richesse
  s.wealth = Math.floor(
    s.resources.wood * 1 + s.resources.food * 2 + s.resources.rock * 1.5 + s.resources.steel * 5 +
    ORE_ORDER.reduce((a, r) => a + s.resources[r] * 8, 0) +
    STONE_ORDER.reduce((a, r) => a + s.resources[r] * 3, 0) +
    TOOL_ORDER.reduce((a, t) => a + s.tools[t] * 40, 0) +
    s.pawns.filter((p) => p.team === "colony").length * 40 + s.objects.size * 2 + s.research.done.length * 60
  );
}

/* ============================ Actions joueur ============================ */
export function toggleSound(): boolean {
  sfx.muted = !sfx.muted;
  return !sfx.muted;
}

/** Rappelle tous les colons au camp le plus proche. */
export function recallToCamp(s: GameState) {
  let n = 0;
  for (const p of [...s.pawns]) {
    if (p.team !== "colony" || p.dead) continue;
    const c = nearestCamp(s, p) ?? s.spawn;
    if (p.job && (p.job.type === "work" || p.job.type === "haul")) s.reserved.delete(p.job.objId);
    if (p.job?.type === "recreation" && p.job.seatId !== null) s.reserved.delete(p.job.seatId);
    if (p.job?.type === "sleep" && p.job.bedId !== null) {
      const b = s.objects.get(p.job.bedId);
      if (b?.sleepers) b.sleepers = b.sleepers.filter((i) => i !== p.id);
    }
    p.job = null; p.path = null;
    if (goto(s, p, c.x, c.y)) { p.stateLabel = "Rappelé au camp"; p.repT = 2; n++; }
  }
  if (n) {
    addLog(s, `${n} colon${n > 1 ? "s" : ""} rappelé${n > 1 ? "s" : ""} au camp.`, "info");
    sfx.play("ui");
  }
}

export function techUnlocked(s: GameState, tech: string): boolean {
  return tech === "innate" || s.research.done.includes(tech as TechId);
}

/* ============================ Stockage & améliorations ============================ */
export function storageUsed(s: GameState): number {
  return RES_ORDER.reduce((a, r) => a + s.resources[r], 0);
}
export function storageCap(s: GameState): number {
  return STORAGE_LEVELS[Math.min(STORAGE_LEVELS.length - 1, Math.max(0, s.storageLevel - 1))].cap;
}
export function upgradeStorage(s: GameState): "ok" | string {
  if (s.storageLevel >= STORAGE_LEVELS.length) return "Niveau maximum atteint";
  const next = STORAGE_LEVELS[s.storageLevel];
  for (const [r, n] of Object.entries(next.cost)) {
    if (s.resources[r as Res] < (n ?? 0)) return `${RES_INFO[r as Res].label} insuffisant`;
  }
  for (const [r, n] of Object.entries(next.cost)) s.resources[r as Res] -= n ?? 0;
  s.storageLevel++;
  addLog(s, `Stock amélioré (niv. ${s.storageLevel}) — capacité ${next.cap}.`, "good");
  sfx.play("ui");
  s.flash = 0.2;
  return "ok";
}
export function upgradeAt(s: GameState, x: number, y: number): "ok" | string {
  const id = s.tileObj.get(`${x},${y}`);
  if (id === undefined) return "Rien à améliorer ici";
  const o = s.objects.get(id);
  if (!o || (o.kind !== "totem" && o.kind !== "watchtower")) return "Ce bâtiment ne s'améliore pas";
  if (o.bp) return "Chantier en cours";
  const lvl = o.level ?? 1;
  if (lvl >= 3) return "Niveau maximum atteint";
  const cost = UPGRADE_COSTS[o.kind][lvl];
  for (const [r, n] of Object.entries(cost)) {
    if (s.resources[r as Res] < (n ?? 0)) return `${RES_INFO[r as Res].label} insuffisant`;
  }
  for (const [r, n] of Object.entries(cost)) s.resources[r as Res] -= n ?? 0;
  o.level = lvl + 1;
  if (o.kind === "totem") {
    reveal(s, o.x + 0.5, o.y + 0.5, TOTEM_RADIUS[o.level - 1]);
    addLog(s, `Totem amélioré (niv. ${o.level}) — le camp s'agrandit (rayon ${TOTEM_RADIUS[o.level - 1]}).`, "good");
  } else {
    reveal(s, o.x + 0.5, o.y + 0.5, TOWER_VISION[o.level - 1]);
    addLog(s, `Mirador amélioré (niv. ${o.level}) — vision ${TOWER_VISION[o.level - 1]}.`, "good");
  }
  particles(s, o.x + 0.5, o.y + 0.5, "#e8c05b", 14, 3);
  sfx.play("ui");
  return "ok";
}

/** Forge un outil (nécessite une forge construite). Retourne "ok" ou un message d'erreur. */
export function craftTool(s: GameState, tool: ToolKind): "ok" | string {
  const def = TOOLS[tool];
  if (!def) return "Outil inconnu";
  if (!s.fx.forge) return "Construisez d'abord une forge";
  if (s.resources.wood < def.wood) return "Bois insuffisant";
  if (s.resources[def.stone] < 10) return `${RES_INFO[def.stone].label} insuffisant (10)`;
  if (s.resources[def.ore] < 8) return `${RES_INFO[def.ore].label} insuffisant (8)`;
  s.resources.wood -= def.wood;
  s.resources[def.stone] -= 10;
  s.resources[def.ore] -= 8;
  s.tools[tool] = (s.tools[tool] ?? 0) + 1;
  addLog(s, `Outil forgé : ${def.label} (${def.desc}).`, "good");
  sfx.play("build");
  s.flash = 0.2;
  return "ok";
}

export function buildAt(s: GameState, defId: string, x: number, y: number): "ok" | string {
  const def = BUILD_DEFS[defId];
  if (!def) return "Construction inconnue";
  if (!inMap(x, y)) return "Hors carte";
  if (!isSeen(s, x, y)) return "Brouillard — zone inexplorée";
  if (!techUnlocked(s, def.tech)) return "Technologie manquante";
  if (!terrainWalkable(s.terrain[idx(x, y)])) return "Terrain impossible";
  const existing = s.tileObj.get(`${x},${y}`);
  if (existing !== undefined) {
    const o = s.objects.get(existing);
    if (!o) s.tileObj.delete(`${x},${y}`);
    else if (def.paint) return "Case occupée";
    else return "Case occupée";
  }
  for (const [r, n] of Object.entries(def.cost)) {
    if (s.resources[r as Res] < (n ?? 0)) return `${RES_INFO[r as Res].label} insuffisant`;
  }
  for (const [r, n] of Object.entries(def.cost)) s.resources[r as Res] -= n ?? 0;
  makeObj(s, def.id, x, y, {
    hp: 1, maxHp: def.hp,
    bp: { def: defId, work: 0, workMax: 2 + Math.min(8, Object.values(def.cost).reduce((a, b) => a + (b ?? 0), 0) * 0.5) },
  });
  reveal(s, x + 0.5, y + 0.5, 2);
  return "ok";
}

export function demolish(s: GameState, x: number, y: number): boolean {
  const id = s.tileObj.get(`${x},${y}`);
  if (id === undefined) return false;
  const o = s.objects.get(id);
  if (!o) return false;
  if (o.kind === "tree" || o.kind === "rock" || o.kind === "steel" || o.kind === "vein" || o.kind === "bush" || o.kind === "flower" || o.kind === "item" || o.kind === "corpse") return false;
  const def = BUILD_DEFS[o.kind];
  if (def) {
    for (const [r, n] of Object.entries(def.cost)) s.resources[r as Res] += Math.floor((n ?? 0) / 2);
    if (o.kind === "zone") s.stockpile.delete(`${x},${y}`);
    if (o.sleepers) for (const p of s.pawns) if (p.job?.type === "sleep" && p.job.bedId === o.id) { p.job = null; p.path = null; }
  }
  removeObject(s, id);
  particles(s, x + 0.5, y + 0.5, "#8a8f96", 6, 2);
  return true;
}

export function cancelAt(s: GameState, x: number, y: number): boolean {
  const id = s.tileObj.get(`${x},${y}`);
  if (id === undefined) return false;
  const o = s.objects.get(id);
  if (!o || !o.bp) return false;
  const def = BUILD_DEFS[o.bp.def];
  for (const [r, n] of Object.entries(def.cost)) s.resources[r as Res] += n ?? 0;
  removeObject(s, id);
  return true;
}

export function baseLabel(s: GameState, o: GObj): string {
  switch (o.kind) {
    case "tree": return "Arbre";
    case "rock": return o.stone ? `Roche de ${RES_INFO[o.stone].label.toLowerCase()}` : "Roche";
    case "steel": return "Ferraille";
    case "vein": return o.vein ? `Filon de ${RES_INFO[o.vein].label.toLowerCase()}` : "Filon";
    case "mine": return "Mine";
    case "sapling": {
      const g = o.growth ?? 0;
      return g < 0.34 ? "Jeune pousse" : g < 0.7 ? "Arbuste" : "Jeune arbre";
    }
    case "bush": return o.hasBerries ? "Buisson (baies)" : "Buisson (vide)";
    case "flower": return o.hasBerries ? "Fleurs médicinales" : "Fleurs (repaussent)";
    case "item": return `${o.amount} ${RES_INFO[(o.res ?? "wood") as Res].label.toLowerCase()}`;
    case "plot":
      return o.plotState === 2 ? "Parcelle mûre" : o.plotState === 1 ? `Parcelle (${Math.floor((o.growth ?? 0) * 100)} %)` : "Parcelle à semer";
    case "corpse": return `Corps de ${o.corpseName ?? "?"}`;
    default: {
      const def = BUILD_DEFS[o.kind];
      if (!def) return "Objet";
      if (o.kind === "grave") return o.occupied ? `Tombe de ${o.occupied}` : "Tombe libre";
      if (o.kind === "totem") return `Totem de camp — niv. ${o.level ?? 1}`;
      if (o.kind === "watchtower") return `Mirador — niv. ${o.level ?? 1}`;
      return def.name;
    }
  }
}

export function tileInfo(s: GameState, x: number, y: number): { terrain: string; obj: string | null; lines: string[] } {
  const t = s.terrain[idx(x, y)];
  const lines: string[] = [];
  const oid = s.tileObj.get(`${x},${y}`);
  const o = oid !== undefined ? s.objects.get(oid) : undefined;
  let objName: string | null = null;
  if (o) {
    objName = o.bp ? `Chantier : ${BUILD_DEFS[o.bp.def]?.name ?? "?"} (${Math.floor((o.bp.work / o.bp.workMax) * 100)} %)` : baseLabel(s, o);
    if (o.bp) lines.push(`${Math.floor(o.bp.work)}/${Math.floor(o.bp.workMax)} travail`);
    else if (o.maxHp > 1 && o.hp < o.maxHp) lines.push(`${Math.ceil(o.hp)}/${o.maxHp} PV`);
    if (o.kind === "grave" && o.occupied) lines.push("Repose en paix");
  }
  if (s.stockpile.has(`${x},${y}`) && (!o || o.kind === "zone")) lines.push("Zone de stockage");
  return { terrain: ["Herbe", "Terre", "Sable", "Eau", "Roche"][t] ?? "?", obj: objName, lines };
}

export function randomColonyName(): string {
  return COLONY_NAMES[Math.floor(Math.random() * COLONY_NAMES.length)];
}
