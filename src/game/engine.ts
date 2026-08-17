import {
  BUILD_DEFS, COLONIST_NAMES, COLONY_NAMES, MAP_H, MAP_W, MINS_PER_SEC, RAIDER_NAMES,
  RES_INFO, SHIRT_COLORS, SKIN_COLORS, SKILL_ORDER,
} from "./types";
import type { BuildKind, GameState, GObj, ObjKind, Pawn, Res, SkillKey, WorkKey } from "./types";
import { adjacentFree, dist, findPath, genTerrain, idx, inMap, mulberry32, nearestFreeNear, rebuildBlock, setBlockAt, blockValue, tileBlocked, terrainWalkable } from "./world";

const key = (x: number, y: number) => `${x},${y}`;
const rand = Math.random;

export const dayOf = (s: GameState) => Math.floor(s.time / 1440) + 1;
export const hourOf = (s: GameState) => Math.floor((s.time % 1440) / 60);
export const fmtTime = (s: GameState) => {
  const h = hourOf(s);
  const m = Math.floor(s.time % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};
export const isNight = (s: GameState) => { const h = hourOf(s); return h >= 21 || h < 6; };

export function seasonOf(day: number): { name: string; mult: number } {
  const i = Math.floor((day - 1) / 8) % 4;
  return [{ name: "Printemps", mult: 1.05 }, { name: "Été", mult: 1.3 }, { name: "Automne", mult: 0.85 }, { name: "Hiver", mult: 0.4 }][i];
}

export function addLog(s: GameState, text: string, kind: "info" | "good" | "bad" | "raid" = "info") {
  s.log.unshift({ id: s.logId++, day: dayOf(s), time: fmtTime(s), text, kind });
  if (s.log.length > 60) s.log.length = 60;
}

export function skillLevel(xp: number): number { return Math.min(20, Math.floor(Math.sqrt(xp / 12))); }

function gainXp(s: GameState, p: Pawn, sk: SkillKey, amt: number) {
  const before = skillLevel(p.xp[sk]);
  p.xp[sk] += amt;
  const after = skillLevel(p.xp[sk]);
  if (after > before) { s.events.push("levelup"); addLog(s, `${p.name} atteint le niveau ${after} en ${sk}.`, "good"); }
}

// ---------- objets ----------

function addObj(s: GameState, o: GObj) {
  s.objects.set(o.id, o);
  s.tileObj.set(key(o.x, o.y), o.id);
  setBlockAt(s, o.x, o.y, blockValue(o));
}

function removeObj(s: GameState, id: number) {
  const o = s.objects.get(id);
  if (!o) return;
  s.objects.delete(id);
  if (s.tileObj.get(key(o.x, o.y)) === id) s.tileObj.delete(key(o.x, o.y));
  if (blockValue(o)) setBlockAt(s, o.x, o.y, 0);
  s.reserved.delete(id);
  for (const p of s.pawns) {
    if (p.job && "objId" in p.job && p.job.objId === id) p.job = null;
    if (p.targetObj === id) p.targetObj = null;
  }
}

function spawnItem(s: GameState, x: number, y: number, res: Res, amount: number) {
  const o: GObj = { id: s.nextId++, kind: "item", x, y, hp: 1, maxHp: 1, maxWork: 0, res, amount };
  addObj(s, o);
}

export function objLabel(o: GObj): string {
  if (o.bp) return `Chantier : ${baseLabel(o.bp.of)}`;
  return baseLabel(o.kind, o);
}

function baseLabel(kind: ObjKind, o?: GObj): string {
  switch (kind) {
    case "tree": return "Arbre";
    case "rock": return "Roche";
    case "steel": return "Ferraille";
    case "bush": return o?.hasBerries ? "Buisson de baies" : "Buisson épuisé";
    case "flower": return o?.hasBerries ? "Fleurs sauvages" : "Fleurs fanées";
    case "wall": return "Mur";
    case "door": return "Porte";
    case "floor": return "Plancher";
    case "bed": return "Lit";
    case "campfire": return "Feu de camp";
    case "torch": return "Torche";
    case "trap": return "Piège à pointes";
    case "turret": return "Tourelle";
    case "item": return `${o?.amount ?? 0} ${RES_INFO[(o?.res ?? "wood") as Res].label.toLowerCase()}`;
    case "plot":
      return o?.plotState === 2 ? "Parcelle mûre" : o?.plotState === 1 ? `Parcelle semée (${Math.floor((o?.growth ?? 0) * 100)} %)` : "Parcelle vide";
  }
}

// ---------- pions ----------

function makePawn(s: GameState, team: "colony" | "raider", x: number, y: number): Pawn {
  const names = team === "colony" ? COLONIST_NAMES : RAIDER_NAMES;
  const used = new Set(s.pawns.map((p) => p.name));
  let name = names[Math.floor(rand() * names.length)];
  for (let i = 0; i < 20 && used.has(name); i++) name = names[Math.floor(rand() * names.length)];
  if (used.has(name)) name = `${name} ${["II", "le Vieux", "la Rousse", "Borgne"][Math.floor(rand() * 4)]}`;
  const xp: Record<SkillKey, number> = { construction: 0, agriculture: 0, minage: 0, combat: 0, soins: 0 };
  if (team === "colony") for (const k of SKILL_ORDER) xp[k] = Math.floor(rand() * rand() * 900);
  const works: Record<WorkKey, boolean> = { haul: true, wood: true, mine: true, build: true, farm: true, forage: true, heal: team === "colony", fight: team === "colony" };
  const day = dayOf(s);
  return {
    id: s.nextId++, name, team,
    color: team === "colony" ? SHIRT_COLORS[Math.floor(rand() * SHIRT_COLORS.length)] : ["#5c2f28", "#4a3222", "#3d3d46", "#57303c"][Math.floor(rand() * 4)],
    skin: SKIN_COLORS[Math.floor(rand() * SKIN_COLORS.length)],
    x: x + 0.5, y: y + 0.5,
    hp: team === "colony" ? 100 : Math.min(130, 55 + day * 3),
    maxHp: team === "colony" ? 100 : Math.min(130, 55 + day * 3),
    needs: { energy: 0.7 + rand() * 0.3, food: 0.6 + rand() * 0.4, joy: 0.5 + rand() * 0.4 },
    mood: 0.65, xp, works,
    job: null, path: null, carry: null,
    attackCd: 0, workT: 0, repT: rand() * 0.4, retargetT: 0, refuseT: 0,
    bedId: null, targetId: null, targetObj: null, sndT: 0,
    stateLabel: team === "colony" ? "Arrive" : "Rôde",
  };
}

// ---------- création de partie ----------

export function createGame(storyteller: number, difficulty: number, colonyName: string): GameState {
  const seed = (Date.now() ^ (Math.floor(rand() * 1e9))) >>> 0;
  const { terrain, noise, spawn } = genTerrain(seed);
  const s: GameState = {
    time: 8 * 60, speed: 1, storyteller, difficulty,
    colonyName: colonyName || COLONY_NAMES[Math.floor(rand() * COLONY_NAMES.length)],
    seed, terrain, noise,
    block: new Uint8Array(MAP_W * MAP_H),
    objects: new Map(), tileObj: new Map(), nextId: 1,
    stockpile: new Set(), pawns: [], projectiles: [],
    resources: { wood: 55, stone: 35, food: 32, steel: 0, herbs: 6 },
    reserved: new Map(), log: [], logId: 1, events: [],
    raidActive: false, nextRaidAt: 0, nextJoinAt: 0,
    kills: 0, wealth: 0, spawn,
    deathGloom: 0, euphoria: 0, wealthT: 0, gameOver: null,
  };
  const rng = mulberry32(seed ^ 0x9e3779b9);

  const scatter = (kind: ObjKind, count: number, minDist: number) => {
    let placed = 0, guard = 0;
    while (placed < count && guard++ < count * 40) {
      const x = Math.floor(rng() * MAP_W), y = Math.floor(rng() * MAP_H);
      const t = terrain[idx(x, y)];
      if (t !== 0 && t !== 1) continue;
      if (s.tileObj.has(key(x, y))) continue;
      if (dist(x, y, spawn.x, spawn.y) < minDist) continue;
      const o: GObj = { id: s.nextId++, kind, x, y, hp: 100, maxHp: 100, maxWork: 4 };
      if (kind === "bush" || kind === "flower") { o.hasBerries = true; o.regrow = 0; }
      addObj(s, o);
      placed++;
    }
  };
  scatter("tree", 105, 4);
  scatter("rock", 38, 4);
  scatter("steel", 7, 5);
  scatter("bush", 17, 5);
  scatter("flower", 11, 5);

  // installation de départ
  const cf: GObj = { id: s.nextId++, kind: "campfire", x: spawn.x - 1, y: spawn.y, hp: 50, maxHp: 50, maxWork: 0 };
  addObj(s, cf);
  for (let y = spawn.y - 1; y <= spawn.y + 1; y++)
    for (let x = spawn.x + 2; x <= spawn.x + 4; x++) s.stockpile.add(key(x, y));

  for (let i = 0; i < 3; i++) {
    const spot = nearestFreeNear(s, spawn.x + (i - 1), spawn.y + 2, "colony", 3) ?? spawn;
    const p = makePawn(s, "colony", spot.x, spot.y);
    s.pawns.push(p);
  }

  scheduleNextRaid(s, true);
  s.nextJoinAt = s.time + days(4 + rand() * 3);
  addLog(s, `Trois survivants fondent « ${s.colonyName} ».`, "good");
  addLog(s, "Désignez une zone de stockage, coupez du bois, semez des parcelles.", "info");
  rebuildBlock(s);
  return s;
}

const days = (d: number) => d * 1440;

function scheduleNextRaid(s: GameState, first = false) {
  const day = dayOf(s);
  const diff = [0.7, 1, 1.4][s.difficulty] ?? 1;
  const interval = [1.45, 1, 0.7][s.difficulty] ?? 1;
  let gap: number;
  if (s.storyteller === 0) gap = days((first ? 4 : 6.5) + rand() * 2.5) * interval;
  else if (s.storyteller === 1) gap = days(2.5 + rand() * 10) * interval;
  else gap = days((first ? 6 : 10) + rand() * 4) * interval;
  s.nextRaidAt = s.time + Math.max(days(1.2), gap / diff);
  if (day < 2) s.nextRaidAt = Math.max(s.nextRaidAt, days(2) - (s.time - 0));
}

// ---------- construction ----------

export function canBuildAt(s: GameState, kind: BuildKind, x: number, y: number): boolean {
  if (!inMap(x, y)) return false;
  if (!terrainWalkable(s.terrain[idx(x, y)])) return false;
  if (s.tileObj.has(key(x, y))) return false;
  if (kind === "zone") return !s.stockpile.has(key(x, y));
  return true;
}

export function affordCost(s: GameState, cost: Partial<Record<Res, number>>): boolean {
  for (const r in cost) if (s.resources[r as Res] < (cost[r as Res] ?? 0)) return false;
  return true;
}

export function tryBuild(s: GameState, kind: BuildKind, x: number, y: number): boolean {
  if (!canBuildAt(s, kind, x, y)) return false;
  const def = BUILD_DEFS[kind];
  if (!affordCost(s, def.cost)) {
    s.events.push("error");
    return false;
  }
  for (const r in def.cost) s.resources[r as Res] -= def.cost[r as Res] ?? 0;
  if (kind === "zone") {
    s.stockpile.add(key(x, y));
    s.events.push("place");
    return true;
  }
  if (kind === "plot") {
    addObj(s, { id: s.nextId++, kind: "plot", x, y, hp: def.hp, maxHp: def.hp, maxWork: 0, plotState: 0, growth: 0 });
    s.events.push("place");
    return true;
  }
  const of: ObjKind = kind as ObjKind;
  addObj(s, {
    id: s.nextId++, kind: "wall", x, y, hp: def.hp, maxHp: def.hp, maxWork: def.work,
    bp: { of, progress: 0, total: def.work, cost: { ...def.cost } },
  });
  s.events.push("place");
  return true;
}

export function demolish(s: GameState, id: number) {
  const o = s.objects.get(id);
  if (!o) return;
  if (o.bp) {
    for (const r in o.bp.cost) s.resources[r as Res] += o.bp.cost[r as Res] ?? 0;
    addLog(s, "Chantier annulé, matériaux récupérés.", "info");
  } else {
    addLog(s, `${objLabel(o)} démoli.`, "info");
  }
  if (o.kind === "bed") for (const p of s.pawns) if (p.bedId === id) p.bedId = null;
  removeObj(s, id);
  s.events.push("demolish");
}

// ---------- helpers de simulation ----------

function nearestStockpileTile(s: GameState, x: number, y: number): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null, bd = 1e9;
  for (const k of s.stockpile) {
    const [px, py] = k.split(",").map(Number);
    const d = (px - x) * (px - x) + (py - y) * (py - y);
    if (d < bd) { bd = d; best = { x: px, y: py }; }
  }
  return best;
}

function goto(s: GameState, p: Pawn, tx: number, ty: number) {
  const sx = Math.floor(p.x), sy = Math.floor(p.y);
  if (sx === tx && sy === ty) { p.path = []; return true; }
  p.path = findPath(s, sx, sy, tx, ty, p.team);
  return p.path !== null;
}

function workSpot(s: GameState, p: Pawn, o: GObj): { x: number; y: number } | null {
  if (!blockValue(o)) return { x: o.x, y: o.y };
  return adjacentFree(s, o.x, o.y, p.team);
}

function killPawn(s: GameState, p: Pawn) {
  const i = s.pawns.indexOf(p);
  if (i >= 0) s.pawns.splice(i, 1);
  for (const [oid, pid] of s.reserved) if (pid === p.id) s.reserved.delete(oid);
  s.events.push("death");
  if (p.team === "raider") {
    s.kills++;
    s.euphoria = Math.min(0.25, s.euphoria + 0.05);
    const loot = 3 + Math.floor(rand() * 6);
    spawnItem(s, Math.floor(p.x), Math.floor(p.y), "steel", loot);
    addLog(s, `${p.name} est abattu. Il laisse ${loot} acier.`, "good");
  } else {
    s.deathGloom = Math.min(0.35, s.deathGloom + 0.14);
    addLog(s, `${p.name} est mort. La colonie porte le deuil.`, "bad");
    for (const q of s.pawns) if (q.team === "colony" && q.id !== p.id) q.needs.joy = Math.max(0, q.needs.joy - 0.15);
  }
}

function damagePawn(s: GameState, p: Pawn, dmg: number, from?: Pawn) {
  p.hp -= dmg;
  if (p.hp <= 0) {
    killPawn(s, p);
    if (from && from.team === "colony" && p.team === "raider") gainXp(s, from, "combat", 30);
  }
}

function raiders(s: GameState) { return s.pawns.filter((p) => p.team === "raider"); }
function colonists(s: GameState) { return s.pawns.filter((p) => p.team === "colony"); }

function spawnRaid(s: GameState) {
  const day = dayOf(s);
  const diffMult = [0.7, 1, 1.4][s.difficulty] ?? 1;
  let size = Math.round((1.6 + day * 0.5) * diffMult);
  if (s.storyteller === 1) size = rand() < 0.25 ? size * 2 : size; // Randal frappe fort parfois
  if (s.storyteller === 2) size = Math.min(size, 5 + Math.floor(day / 6));
  size = Math.max(2, Math.min(16, size));
  let placed = 0, guard = 0;
  while (placed < size && guard++ < 500) {
    const side = Math.floor(rand() * 4);
    const x = side === 0 ? 0 : side === 1 ? MAP_W - 1 : Math.floor(rand() * MAP_W);
    const y = side === 2 ? 0 : side === 3 ? MAP_H - 1 : Math.floor(rand() * MAP_H);
    if (tileBlocked(s, x, y, "raider")) continue;
    s.pawns.push(makePawn(s, "raider", x, y));
    placed++;
  }
  s.raidActive = true;
  s.events.push("alarm");
  addLog(s, `RAID — ${placed} assaillants approchent des ${["nord", "sud", "ouest", "est"][Math.floor(rand() * 4)]}.`, "raid");
}

// ---------- mise à jour des colons ----------

function findJob(s: GameState, p: Pawn) {
  p.job = null; p.path = null; p.workT = 0;
  const px = p.x, py = p.y;

  // 1 — sommeil
  if (p.needs.energy < 0.22 || (isNight(s) && p.needs.energy < 0.62)) {
    let bed = p.bedId != null ? s.objects.get(p.bedId) : undefined;
    if (bed && (bed.bp || bed.kind !== "bed")) { p.bedId = null; bed = undefined; }
    if (!bed) {
      let bd = 1e9;
      for (const o of s.objects.values()) {
        if (o.kind !== "bed" || o.bp) continue;
        if (s.pawns.some((q) => q.id !== p.id && q.bedId === o.id)) continue;
        const d = (o.x - px) ** 2 + (o.y - py) ** 2;
        if (d < bd) { bd = d; bed = o; }
      }
      if (bed) p.bedId = bed.id;
    }
    if (bed && goto(s, p, bed.x, bed.y)) {
      p.job = { type: "sleep", bedId: bed.id }; p.stateLabel = "Va dormir"; return;
    }
    if (p.needs.energy < 0.3) {
      p.job = { type: "sleep", bedId: null }; p.path = null; p.stateLabel = "Dort à la belle étoile"; return;
    }
  }

  // 2 — manger
  if (p.needs.food < 0.35 && s.resources.food > 0) {
    const spot = nearestStockpileTile(s, Math.floor(px), Math.floor(py));
    p.job = { type: "eat" };
    p.stateLabel = "Va manger";
    if (spot) goto(s, p, spot.x, spot.y); else p.path = [];
    return;
  }

  // 3 — transporter
  if (p.works.haul) {
    let best: GObj | null = null, bd = 1e9;
    for (const o of s.objects.values()) {
      if (o.kind !== "item") continue;
      if (s.reserved.has(o.id) && s.reserved.get(o.id) !== p.id) continue;
      const d = (o.x - px) ** 2 + (o.y - py) ** 2;
      if (d < bd) { bd = d; best = o; }
    }
    if (best) {
      s.reserved.set(best.id, p.id);
      if (goto(s, p, best.x, best.y)) { p.job = { type: "haul", objId: best.id }; p.stateLabel = "Va chercher des ressources"; return; }
      s.reserved.delete(best.id);
    }
  }

  // 4 — travaux (priorité : récolte > semer/construire > miner > bois > cueillette)
  type Cand = { o: GObj; d: number; prio: number };
  let bestW: Cand | null = null;
  for (const o of s.objects.values()) {
    if (p.needs.food < 0.25 && o.kind !== "bush") continue; // affamé : priorité absolue à la nourriture
    if (o.bp) {
      if (!p.works.build) continue;
    } else if (o.kind === "plot") {
      if (!p.works.farm) continue;
      if (o.plotState === 1) continue; // pousse : rien à faire
    } else if (o.kind === "tree") { if (!p.works.wood) continue; }
    else if (o.kind === "rock" || o.kind === "steel") { if (!p.works.mine) continue; }
    else if (o.kind === "bush" || o.kind === "flower") {
      if (!p.works.forage || !o.hasBerries) continue;
      if (o.kind === "bush" && p.needs.food < 0.35) continue; // affamé : mangera directement (étape dédiée)
    } else continue;
    if (s.reserved.has(o.id) && s.reserved.get(o.id) !== p.id) continue;
    let prio = 0;
    if (o.bp) prio = 5;
    else if (o.kind === "plot") prio = o.plotState === 2 ? 9 : 6;
    else if (o.kind === "rock" || o.kind === "steel") prio = 4;
    else if (o.kind === "tree") prio = 3;
    else prio = 2;
    const spot = workSpot(s, p, o);
    if (!spot) continue;
    const d = (o.x - px) ** 2 + (o.y - py) ** 2;
    if (!bestW || prio > bestW.prio || (prio === bestW.prio && d < bestW.d)) bestW = { o, d, prio };
  }
  if (bestW) {
    const spot = workSpot(s, p, bestW.o);
    if (spot && goto(s, p, spot.x, spot.y)) {
      s.reserved.set(bestW.o.id, p.id);
      p.job = { type: "work", objId: bestW.o.id };
      p.stateLabel = workVerb(bestW.o);
      return;
    }
  }

  // 5 — manger des baies sur pied si affamé et rien d'autre
  if (p.needs.food < 0.35 && p.works.forage) {
    let best: GObj | null = null, bd = 1e9;
    for (const o of s.objects.values()) {
      if ((o.kind !== "bush" && o.kind !== "flower") || !o.hasBerries) continue;
      const d = (o.x - px) ** 2 + (o.y - py) ** 2;
      if (d < bd) { bd = d; best = o; }
    }
    if (best && goto(s, p, best.x, best.y)) {
      p.job = { type: "work", objId: best.id };
      s.reserved.set(best.id, p.id);
      p.stateLabel = "Cherche à manger";
      return;
    }
  }

  // 6 — soins
  if (p.works.heal && s.resources.herbs > 0) {
    const patient = s.pawns.find((q) => q.team === "colony" && q.id !== p.id && q.hp < q.maxHp - 12 && q.job?.type === "sleep");
    if (patient) {
      const spot = adjacentFree(s, Math.floor(patient.x), Math.floor(patient.y), p.team);
      if (spot && goto(s, p, spot.x, spot.y)) {
        p.job = { type: "heal", targetId: patient.id };
        p.stateLabel = `Soigne ${patient.name}`;
        return;
      }
    }
  }

  // 7 — humeur basse : refuse de travailler un moment
  if (p.mood < 0.3 && p.refuseT <= 0) {
    p.refuseT = 90;
    addLog(s, `${p.name} craque et refuse de travailler.`, "bad");
  }

  // 8 — flâner
  if (p.needs.joy < 0.6 || p.refuseT > 0) {
    let tx = Math.floor(px), ty = Math.floor(py);
    let fire: GObj | null = null, fd = 1e9;
    for (const o of s.objects.values()) if (o.kind === "campfire" && !o.bp) { const d = (o.x - px) ** 2 + (o.y - py) ** 2; if (d < fd) { fd = d; fire = o; } }
    if (fire && fd < 144) { const sp = adjacentFree(s, fire.x, fire.y, p.team); if (sp) { tx = sp.x; ty = sp.y; } }
    else { tx = Math.max(0, Math.min(MAP_W - 1, Math.floor(px + (rand() - 0.5) * 10))); ty = Math.max(0, Math.min(MAP_H - 1, Math.floor(py + (rand() - 0.5) * 10))); }
    const spot = tileBlocked(s, tx, ty, p.team) ? nearestFreeNear(s, tx, ty, p.team, 3) : { x: tx, y: ty };
    if (spot && goto(s, p, spot.x, spot.y)) { p.job = { type: "wander", tx: spot.x, ty: spot.y }; p.stateLabel = fire ? "Se réchauffe au feu" : "Flâne"; return; }
  }
  p.stateLabel = "Inactif";
}

function workVerb(o: GObj): string {
  if (o.bp) return "Construit";
  switch (o.kind) {
    case "tree": return "Coupe du bois";
    case "rock": return "Mine la roche";
    case "steel": return "Récupère l'acier";
    case "bush": return "Cueille des baies";
    case "flower": return "Cueille des herbes";
    case "plot": return o.plotState === 2 ? "Récolte" : "Sème";
    default: return "Travaille";
  }
}

const WORK_SKILL: Partial<Record<ObjKind, SkillKey>> = {
  tree: "agriculture", rock: "minage", steel: "minage", bush: "agriculture", flower: "soins", plot: "agriculture",
};

const WORK_MAX: Partial<Record<ObjKind, number>> = {
  tree: 4.2, rock: 5.5, steel: 4.5, bush: 2.6, flower: 2.2, plot: 2.4,
};

function updateColonist(s: GameState, p: Pawn, dtSim: number, simMin: number) {
  // besoins
  p.needs.food = Math.max(0, p.needs.food - simMin / (1440 * 0.92));
  p.needs.joy = Math.max(0, p.needs.joy - simMin / (1440 * 1.25));
  if (p.job?.type === "sleep") p.needs.energy = Math.min(1, p.needs.energy + simMin / (1440 * 0.3));
  else p.needs.energy = Math.max(0, p.needs.energy - simMin / (1440 * 0.78));
  if (p.needs.food <= 0) p.hp -= simMin * 0.03;
  p.refuseT -= dtSim;
  p.attackCd -= dtSim;
  p.sndT -= dtSim;

  // moral
  p.mood = Math.max(0, Math.min(1,
    0.52
    + (p.needs.food - 0.5) * 0.42
    + (p.needs.energy - 0.5) * 0.34
    + (p.needs.joy - 0.5) * 0.3
    - s.deathGloom + s.euphoria
    + (p.job?.type === "sleep" && p.bedId == null ? -0.07 : 0)
  ));

  if (p.hp <= 0) { killPawn(s, p); return; }

  // interruption : combat (on finit d'abord de transporter sa cargaison)
  if (p.works.fight && !p.carry && p.job?.type !== "fight" && p.job?.type !== "sleep") {
    let enemy: Pawn | null = null, bd = 144;
    for (const q of s.pawns) if (q.team === "raider") { const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (d < bd) { bd = d; enemy = q; } }
    if (enemy) { p.job = { type: "fight", targetId: enemy.id }; p.path = null; p.workT = 0; }
  }
  // interruption : épuisement
  if (p.needs.energy < 0.12 && p.job?.type !== "sleep" && !p.carry) { p.job = null; }
  // interruption : faim critique
  if (p.needs.food < 0.18 && !p.carry && p.job && p.job.type !== "eat" && p.job.type !== "sleep") p.job = null;

  // validité du travail en cours
  if (p.job && (p.job.type === "work" || p.job.type === "haul")) {
    const jobId = p.job.objId;
    const o = s.objects.get(jobId);
    if (!o) { s.reserved.delete(jobId); p.job = null; }
    else if (p.job.type === "work" && o.kind === "plot" && o.plotState === 1) p.job = null;
  }
  if (p.job?.type === "fight") {
    const t = s.pawns.find((q) => q.id === (p.job as { targetId: number }).targetId);
    if (!t) p.job = null;
  }
  if (p.job?.type === "heal") {
    const t = s.pawns.find((q) => q.id === (p.job as { targetId: number }).targetId);
    if (!t || t.hp >= t.maxHp - 5) p.job = null;
  }

  p.repT -= dtSim;
  if (!p.job && p.repT <= 0) { p.repT = 0.35 + rand() * 0.3; findJob(s, p); }

  // exécution
  const moving = moveAlong(p, dtSim, 3.2);
  if (moving) return;

  const job = p.job;
  if (!job) { p.stateLabel = "Inactif"; return; }

  switch (job.type) {
    case "sleep": {
      p.stateLabel = job.bedId != null ? "Dort" : "Dort à la belle étoile";
      if (p.needs.energy >= 0.99 || (p.needs.energy > 0.55 && !isNight(s) && s.raidActive)) {
        p.job = null; p.stateLabel = "Se réveille";
      }
      break;
    }
    case "eat": {
      if (s.resources.food > 0) {
        s.resources.food--;
        p.needs.food = Math.min(1, p.needs.food + 0.5);
        p.needs.joy = Math.min(1, p.needs.joy + 0.05);
        s.events.push("eat");
      }
      p.job = null;
      break;
    }
    case "wander": {
      p.needs.joy = Math.min(1, p.needs.joy + 0.12);
      p.job = null;
      break;
    }
    case "fight": {
      const t = s.pawns.find((q) => q.id === job.targetId);
      if (!t) { p.job = null; break; }
      const d = dist(p.x, p.y, t.x, t.y);
      if (d > 1.5) {
        if (!p.path || p.path.length === 0 || p.retargetT <= 0) {
          p.retargetT = 0.5;
          goto(s, p, Math.floor(t.x), Math.floor(t.y)) ;
        }
        p.retargetT -= dtSim;
        p.stateLabel = "Court au combat";
      } else if (p.attackCd <= 0) {
        p.attackCd = 1.0;
        const dmg = 4 + skillLevel(p.xp.combat) * 0.7 + rand() * 4;
        damagePawn(s, t, dmg, p);
        s.events.push("hit");
        gainXp(s, p, "combat", 8);
        p.stateLabel = `Combat ${t.name}`;
      }
      break;
    }
    case "haul": {
      const o = s.objects.get(job.objId);
      if (!o) { p.job = null; break; }
      if (!p.carry) {
        p.carry = { res: o.res as Res, amount: o.amount ?? 1 };
        removeObj(s, o.id);
        const spot = nearestStockpileTile(s, Math.floor(p.x), Math.floor(p.y));
        if (!spot) {
          s.resources[p.carry.res] += p.carry.amount;
          p.carry = null; p.job = null;
          addLog(s, "Pas de zone de stockage : les ressources rejoignent la réserve.", "info");
        } else if (!goto(s, p, spot.x, spot.y)) {
          s.resources[p.carry.res] += p.carry.amount;
          p.carry = null; p.job = null;
        }
        p.stateLabel = "Transporte";
      } else {
        s.resources[p.carry.res] += p.carry.amount;
        p.carry = null; p.job = null;
      }
      break;
    }
    case "heal": {
      const t = s.pawns.find((q) => q.id === job.targetId);
      if (!t) { p.job = null; break; }
      p.workT += dtSim;
      p.stateLabel = `Soigne ${t.name}`;
      if (p.workT >= 4) {
        s.resources.herbs = Math.max(0, s.resources.herbs - 1);
        t.hp = Math.min(t.maxHp, t.hp + 38);
        s.events.push("heal");
        gainXp(s, p, "soins", 40);
        addLog(s, `${p.name} a soigné ${t.name} avec des herbes.`, "good");
        p.job = null; p.workT = 0;
      }
      break;
    }
    case "work": {
      const o = s.objects.get(job.objId);
      if (!o) { p.job = null; break; }
      const sk = WORK_SKILL[o.bp ? o.bp.of : o.kind] ?? "construction";
      const mult = 1 + skillLevel(p.xp[sk]) * 0.09;
      p.workT += dtSim * mult;
      if (p.sndT <= 0) {
        p.sndT = 0.7;
        s.events.push(o.bp ? "build" : o.kind === "rock" || o.kind === "steel" ? "mine" : o.kind === "tree" ? "chop" : "harvest");
      }
      p.stateLabel = workVerb(o);
      if (o.bp) {
        o.bp.progress = Math.min(o.bp.total, o.bp.progress + dtSim * mult);
        if (o.bp.progress >= o.bp.total) {
          finishWork(s, p, o);
          p.job = null; p.workT = 0;
          s.reserved.delete(o.id);
        }
      } else if (p.workT >= (WORK_MAX[o.kind] ?? 3)) {
        finishWork(s, p, o);
        p.job = null; p.workT = 0;
        s.reserved.delete(o.id);
      }
      break;
    }
  }
}

function finishWork(s: GameState, p: Pawn, o: GObj) {
  if (o.bp) {
    o.bp.progress = o.bp.total;
    const of = o.bp.of;
    o.kind = of; o.bp = undefined;
    o.maxWork = 0;
    if (of === "turret") { o.cd = 0.5; o.angle = 0; }
    setBlockAt(s, o.x, o.y, blockValue(o));
    s.events.push("build");
    gainXp(s, p, "construction", 35);
    return;
  }
  switch (o.kind) {
    case "tree": {
      const amt = 12 + Math.floor(rand() * 8);
      spawnItem(s, o.x, o.y, "wood", amt);
      gainXp(s, p, "agriculture", 22);
      removeObj(s, o.id);
      break;
    }
    case "rock": {
      spawnItem(s, o.x, o.y, "stone", 16 + Math.floor(rand() * 8));
      gainXp(s, p, "minage", 26);
      removeObj(s, o.id);
      break;
    }
    case "steel": {
      spawnItem(s, o.x, o.y, "steel", 8 + Math.floor(rand() * 6));
      gainXp(s, p, "minage", 30);
      removeObj(s, o.id);
      break;
    }
    case "bush": {
      o.hasBerries = false;
      o.regrow = 1440 * (1.6 + rand());
      if (p.needs.food < 0.4) {
        p.needs.food = Math.min(1, p.needs.food + 0.4);
        s.events.push("eat");
      } else {
        spawnItem(s, o.x, o.y, "food", 6 + Math.floor(rand() * 5));
        gainXp(s, p, "agriculture", 16);
      }
      break;
    }
    case "flower": {
      o.hasBerries = false;
      o.regrow = 1440 * (3 + rand() * 2);
      spawnItem(s, o.x, o.y, "herbs", 3 + Math.floor(rand() * 3));
      gainXp(s, p, "soins", 18);
      break;
    }
    case "plot": {
      if (o.plotState === 2) {
        const amt = 10 + skillLevel(p.xp.agriculture) + Math.floor(rand() * 4);
        spawnItem(s, o.x, o.y, "food", amt);
        gainXp(s, p, "agriculture", 24);
        o.plotState = 0; o.growth = 0;
        s.events.push("harvest");
      } else {
        o.plotState = 1; o.growth = 0;
        gainXp(s, p, "agriculture", 12);
      }
      break;
    }
  }
}

// ---------- mise à jour des assaillants ----------

function updateRaider(s: GameState, p: Pawn, dtSim: number) {
  p.attackCd -= dtSim;
  p.retargetT -= dtSim;

  if (p.retargetT <= 0) {
    p.retargetT = 0.6;
    p.targetId = null; p.targetObj = null;
    let bd = 1e9;
    for (const q of s.pawns) {
      if (q.team !== "colony") continue;
      const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
      if (d < bd) { bd = d; p.targetId = q.id; }
    }
    if (p.targetId == null) {
      bd = 1e9;
      for (const o of s.objects.values()) {
        if (o.bp || o.kind === "item" || o.kind === "floor" || o.kind === "plot") continue;
        const d = (o.x - p.x) ** 2 + (o.y - p.y) ** 2;
        if (d < bd) { bd = d; p.targetObj = o.id; }
      }
    }
  }

  const target = p.targetId != null ? s.pawns.find((q) => q.id === p.targetId) : undefined;
  if (target) {
    const d = dist(p.x, p.y, target.x, target.y);
    p.stateLabel = "À l'assaut";
    if (d <= 1.45) {
      if (p.attackCd <= 0) {
        p.attackCd = 1.1;
        damagePawn(s, target, 5 + dayOf(s) * 0.25 + rand() * 4);
        s.events.push("hit");
      }
      return;
    }
    if (!p.path || p.path.length === 0) {
      const spot = adjacentFree(s, Math.floor(target.x), Math.floor(target.y), "raider") ?? { x: Math.floor(target.x), y: Math.floor(target.y) };
      if (!goto(s, p, spot.x, spot.y)) attackBlockingNear(s, p);
    }
    moveAlong(p, dtSim, 3.0);
    return;
  }

  const obj = p.targetObj != null ? s.objects.get(p.targetObj) : undefined;
  if (obj) {
    p.stateLabel = "Pille";
    const d = dist(p.x, p.y, obj.x + 0.5, obj.y + 0.5);
    if (d <= 1.6) {
      if (p.attackCd <= 0) {
        p.attackCd = 1.1;
        obj.hp -= 8 + rand() * 5;
        s.events.push("hit");
        if (obj.hp <= 0) { addLog(s, `Les assaillants détruisent : ${objLabel(obj).toLowerCase()}.`, "bad"); removeObj(s, obj.id); p.targetObj = null; }
      }
      return;
    }
    if (!p.path || p.path.length === 0) {
      const spot = adjacentFree(s, obj.x, obj.y, "raider");
      if (spot && !goto(s, p, spot.x, spot.y)) attackBlockingNear(s, p);
    }
    moveAlong(p, dtSim, 3.0);
    return;
  }
  // erre
  if (!p.path || p.path.length === 0) {
    const sp = nearestFreeNear(s, Math.max(0, Math.min(MAP_W - 1, s.spawn.x + Math.floor((rand() - 0.5) * 8))), Math.max(0, Math.min(MAP_H - 1, s.spawn.y + Math.floor((rand() - 0.5) * 8))), "raider", 4);
    if (sp) goto(s, p, sp.x, sp.y);
  }
  moveAlong(p, dtSim, 2.6);
}

function attackBlockingNear(s: GameState, p: Pawn) {
  let best: GObj | null = null, bd = 100;
  for (const o of s.objects.values()) {
    if (o.bp || o.kind === "item" || o.kind === "floor" || o.kind === "plot") continue;
    if (!blockValue(o)) continue;
    const d = (o.x - p.x) ** 2 + (o.y - p.y) ** 2;
    if (d < bd) { bd = d; best = o; }
  }
  if (best) p.targetObj = best.id;
}

// ---------- déplacement ----------

function moveAlong(p: Pawn, dtSim: number, speed: number): boolean {
  if (!p.path || p.path.length === 0) return false;
  const wp = p.path[0];
  const tx = wp.x + 0.5, ty = wp.y + 0.5;
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const step = speed * dtSim;
  if (d <= step) {
    p.x = tx; p.y = ty;
    p.path.shift();
    return p.path.length > 0;
  }
  p.x += (dx / d) * step;
  p.y += (dy / d) * step;
  return true;
}

// ---------- tick principal ----------

export function tick(s: GameState, dtReal: number) {
  if (s.speed === 0 || s.gameOver) return;
  const dtSim = Math.min(0.12, dtReal) * s.speed;
  const simMin = dtSim * MINS_PER_SEC;
  s.time += simMin;

  s.deathGloom = Math.max(0, s.deathGloom - simMin * 0.00016);
  s.euphoria = Math.max(0, s.euphoria - simMin * 0.00012);

  // cultures et repousses
  const season = seasonOf(dayOf(s));
  for (const o of s.objects.values()) {
    if (o.kind === "plot" && !o.bp && o.plotState === 1) {
      o.growth = (o.growth ?? 0) + (simMin / 1440 / 2.2) * season.mult;
      if (o.growth >= 1) { o.plotState = 2; o.growth = 1; }
    }
    if ((o.kind === "bush" || o.kind === "flower") && !o.hasBerries) {
      o.regrow = (o.regrow ?? 0) - simMin;
      if (o.regrow <= 0) o.hasBerries = true;
    }
    if (o.kind === "turret" && !o.bp) {
      o.cd = (o.cd ?? 0) - dtSim;
      let target: Pawn | null = null, bd = 56.25; // 7.5²
      for (const q of s.pawns) if (q.team === "raider") {
        const d = (q.x - o.x - 0.5) ** 2 + (q.y - o.y - 0.5) ** 2;
        if (d < bd) { bd = d; target = q; }
      }
      if (target) {
        const ta = Math.atan2(target.y - o.y - 0.5, target.x - o.x - 0.5);
        o.angle = ta;
        if ((o.cd ?? 0) <= 0) {
          o.cd = 1.4;
          s.projectiles.push({ x: o.x + 0.5, y: o.y + 0.5, targetId: target.id, cd: 0 });
          s.events.push("shot");
        }
      }
    }
  }

  // pièges
  for (const p of [...s.pawns]) {
    if (p.team !== "raider") continue;
    const id = s.tileObj.get(key(Math.floor(p.x), Math.floor(p.y)));
    if (id != null) {
      const o = s.objects.get(id);
      if (o && o.kind === "trap" && !o.bp) {
        damagePawn(s, p, 48);
        s.events.push("trap");
        addLog(s, `${p.name} déclenche un piège à pointes !`, "good");
        removeObj(s, o.id);
      }
    }
  }

  // pions
  for (const p of [...s.pawns]) {
    if (!s.pawns.includes(p)) continue;
    if (p.team === "colony") updateColonist(s, p, dtSim, simMin);
    else updateRaider(s, p, dtSim);
  }

  // projectiles
  for (const pr of [...s.projectiles]) {
    const t = s.pawns.find((q) => q.id === pr.targetId);
    if (!t) { s.projectiles.splice(s.projectiles.indexOf(pr), 1); continue; }
    const dx = t.x - pr.x, dy = t.y - pr.y;
    const d = Math.hypot(dx, dy);
    const step = 16 * dtSim;
    if (d <= step + 0.25) {
      damagePawn(s, t, 8 + rand() * 4);
      s.events.push("hit");
      s.projectiles.splice(s.projectiles.indexOf(pr), 1);
    } else {
      pr.x += (dx / d) * step;
      pr.y += (dy / d) * step;
    }
  }

  // raid
  if (!s.raidActive && s.time >= s.nextRaidAt && dayOf(s) >= 2) spawnRaid(s);
  if (s.raidActive && raiders(s).length === 0) {
    s.raidActive = false;
    s.euphoria = Math.min(0.25, s.euphoria + 0.12);
    addLog(s, "Le raid est repoussé. La colonie panse ses plaies.", "good");
    scheduleNextRaid(s);
  }

  // vagabonds
  if (s.time >= s.nextJoinAt) {
    s.nextJoinAt = s.time + days(s.storyteller === 2 ? 3.5 + rand() * 2.5 : 6.5 + rand() * 4);
    if (colonists(s).length < 10) {
      let spot: { x: number; y: number } | null = null;
      for (let i = 0; i < 60 && !spot; i++) {
        const side = Math.floor(rand() * 4);
        const x = side === 0 ? 0 : side === 1 ? MAP_W - 1 : Math.floor(rand() * MAP_W);
        const y = side === 2 ? 0 : side === 3 ? MAP_H - 1 : Math.floor(rand() * MAP_H);
        if (!tileBlocked(s, x, y, "colony")) spot = { x, y };
      }
      if (spot) {
        const np = makePawn(s, "colony", spot.x, spot.y);
        s.pawns.push(np);
        s.events.push("join");
        addLog(s, `${np.name}, vagabond·e, rejoint la colonie !`, "good");
      }
    }
  }

  // richesse
  s.wealthT -= dtReal;
  if (s.wealthT <= 0) { s.wealthT = 1; s.wealth = wealthOf(s); }

  // fin de partie
  if (colonists(s).length === 0 && !s.gameOver) {
    s.gameOver = { day: dayOf(s), wealth: s.wealth, kills: s.kills };
    s.speed = 0;
    addLog(s, "Tous les colons ont péri. L'histoire s'achève.", "bad");
  }
}

export function wealthOf(s: GameState): number {
  let w = 0;
  for (const r in s.resources) w += s.resources[r as Res] * RES_INFO[r as Res].value;
  for (const o of s.objects.values()) {
    if (o.bp) continue;
    const cost = BUILD_DEFS[o.kind as BuildKind]?.cost;
    if (cost) for (const r in cost) w += (cost[r as Res] ?? 0) * RES_INFO[r as Res].value * 0.8;
  }
  w += colonists(s).length * 150;
  return Math.round(w);
}

export function getPawn(s: GameState, id: number): Pawn | null {
  return s.pawns.find((p) => p.id === id) ?? null;
}

export function randomColonyName(): string {
  return COLONY_NAMES[Math.floor(Math.random() * COLONY_NAMES.length)];
}
