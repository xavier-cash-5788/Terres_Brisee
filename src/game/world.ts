import { MAP_H, MAP_W, T } from "./types";
import type { GameState, GObj } from "./types";

export const idx = (x: number, y: number) => y * MAP_W + x;
export const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function blob(terrain: Uint8Array, rng: () => number, cx: number, cy: number, r: number, t: number) {
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) {
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      if (!inMap(x, y)) continue;
      const d = dist(x, y, cx, cy) + rng() * 1.4;
      if (d < r) terrain[idx(x, y)] = t;
    }
  }
}

export function genTerrain(seed: number): { terrain: Uint8Array; noise: Float32Array; spawn: { x: number; y: number } } {
  const rng = mulberry32(seed);
  const terrain = new Uint8Array(MAP_W * MAP_H).fill(T.GRASS);
  const noise = new Float32Array(MAP_W * MAP_H);
  for (let i = 0; i < noise.length; i++) noise[i] = rng();

  // taches de terre et de sable
  for (let i = 0; i < 26; i++) {
    blob(terrain, rng, rng() * MAP_W, rng() * MAP_H, 2 + rng() * 5, rng() < 0.62 ? T.DIRT : T.SAND);
  }
  // étangs
  const ponds = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < ponds; i++) {
    const cx = 6 + rng() * (MAP_W - 12), cy = 6 + rng() * (MAP_H - 12);
    const r = 2.4 + rng() * 3;
    blob(terrain, rng, cx, cy, r + 1.1, T.SAND);
    blob(terrain, rng, cx, cy, r, T.WATER);
  }
  // affleurements rocheux (plutôt en périphérie)
  for (let i = 0; i < 3; i++) {
    const edge = rng();
    const cx = edge < 0.5 ? (rng() < 0.5 ? 3 + rng() * 8 : MAP_W - 11 + rng() * 8) : 4 + rng() * (MAP_W - 8);
    const cy = edge < 0.5 ? 4 + rng() * (MAP_H - 8) : (rng() < 0.5 ? 3 + rng() * 8 : MAP_H - 11 + rng() * 8);
    const r = 2 + rng() * 2.6;
    blob(terrain, rng, cx, cy, r, T.ROCK);
  }

  // point d'apparition : zone herbeuse dégagée près du centre
  let spawn = { x: MAP_W >> 1, y: MAP_H >> 1 };
  for (let tries = 0; tries < 60; tries++) {
    const cx = Math.floor(MAP_W / 2 + (rng() - 0.5) * 16);
    const cy = Math.floor(MAP_H / 2 + (rng() - 0.5) * 12);
    let ok = true;
    for (let y = cy - 3; y <= cy + 3 && ok; y++)
      for (let x = cx - 3; x <= cx + 3 && ok; x++)
        if (!inMap(x, y) || terrain[idx(x, y)] !== T.GRASS) ok = false;
    if (ok) { spawn = { x: cx, y: cy }; break; }
  }
  for (let y = spawn.y - 3; y <= spawn.y + 3; y++)
    for (let x = spawn.x - 3; x <= spawn.x + 3; x++)
      if (inMap(x, y)) terrain[idx(x, y)] = T.GRASS;

  return { terrain, noise, spawn };
}

export const terrainWalkable = (t: number) => t === T.GRASS || t === T.DIRT || t === T.SAND;

const BLOCKING: Record<string, number> = {
  tree: 1, rock: 1, steel: 1, wall: 1, campfire: 1, turret: 1, door: 2,
};

export function blockValue(o: GObj): number {
  if (o.bp) return 0; // un chantier reste franchissable
  return BLOCKING[o.kind] ?? 0;
}

export function setBlockAt(state: GameState, x: number, y: number, v: number) {
  if (inMap(x, y)) state.block[idx(x, y)] = v;
}

export function rebuildBlock(state: GameState) {
  state.block.fill(0);
  for (const o of state.objects.values()) setBlockAt(state, o.x, o.y, blockValue(o));
}

export function tileBlocked(state: GameState, x: number, y: number, team: "colony" | "raider"): boolean {
  if (!inMap(x, y)) return true;
  const t = state.terrain[idx(x, y)];
  if (t === T.WATER || t === T.ROCK) return true;
  const b = state.block[idx(x, y)];
  if (b === 1) return true;
  if (b === 2 && team === "raider") return true;
  return false;
}

const DIRS = [ [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1] ];

/** Case libre adjacente (8 directions, orthogonales d'abord) pour atteindre un objet en (tx,ty). */
export function adjacentFree(state: GameState, tx: number, ty: number, team: "colony" | "raider"): { x: number; y: number } | null {
  for (const [dx, dy] of DIRS) {
    const x = tx + dx, y = ty + dy;
    if (!tileBlocked(state, x, y, team)) return { x, y };
  }
  return null;
}

/** BFS. Retourne le chemin (cases, départ exclu) ou null. */
export function findPath(
  state: GameState, sx: number, sy: number, tx: number, ty: number, team: "colony" | "raider"
): { x: number; y: number }[] | null {
  if (!inMap(tx, ty)) return null;
  if (sx === tx && sy === ty) return [];
  const total = MAP_W * MAP_H;
  const prev = new Int32Array(total).fill(-2);
  const queue = new Int32Array(total);
  let qh = 0, qt = 0;
  const start = idx(sx, sy);
  prev[start] = -1;
  queue[qt++] = start;
  const goal = idx(tx, ty);
  let found = false;
  while (qh < qt) {
    const cur = queue[qh++];
    if (cur === goal) { found = true; break; }
    const cx = cur % MAP_W, cy = (cur / MAP_W) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = cx + DIRS[d][0], ny = cy + DIRS[d][1];
      if (!inMap(nx, ny)) continue;
      const ni = idx(nx, ny);
      if (prev[ni] !== -2) continue;
      if (ni !== goal && tileBlocked(state, nx, ny, team)) continue;
      if (ni === goal && tileBlocked(state, nx, ny, team)) continue;
      prev[ni] = cur;
      queue[qt++] = ni;
      if (qt >= total) break;
    }
  }
  if (!found) return null;
  const path: { x: number; y: number }[] = [];
  let cur = goal;
  while (cur !== start && cur >= 0) {
    path.push({ x: cur % MAP_W, y: (cur / MAP_W) | 0 });
    cur = prev[cur];
  }
  path.reverse();
  return path;
}

export function nearestFreeNear(state: GameState, x: number, y: number, team: "colony" | "raider", radius = 3): { x: number; y: number } | null {
  for (let r = 0; r <= radius; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = x + dx, ny = y + dy;
        if (!tileBlocked(state, nx, ny, team)) return { x: nx, y: ny };
      }
    }
  }
  return null;
}
