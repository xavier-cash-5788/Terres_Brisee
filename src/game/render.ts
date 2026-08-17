import { MAP_H, MAP_W, T, TILE } from "./types";
import type { GameState, GObj, Pawn } from "./types";
import { idx } from "./world";

export interface Cam { x: number; y: number; z: number }

export interface UiDraw {
  build: string | null;
  buildOk: boolean;
  hoverTile: { x: number; y: number } | null;
  selId: number | null;
  selKind: "pawn" | "obj" | null;
  labelIds: Set<number>;
}

export function screenToTile(cam: Cam, sx: number, sy: number, w: number, h: number) {
  const wx = cam.x + (sx - w / 2) / cam.z;
  const wy = cam.y + (sy - h / 2) / cam.z;
  return { x: Math.floor(wx / TILE), y: Math.floor(wy / TILE) };
}

export function clampCam(cam: Cam, w: number, h: number) {
  const mw = MAP_W * TILE, mh = MAP_H * TILE;
  const mx = Math.max(0, (mw - w / cam.z) / 2 + 140);
  const my = Math.max(0, (mh - h / cam.z) / 2 + 140);
  cam.x = Math.min(mw / 2 + mx, Math.max(mw / 2 - mx, cam.x));
  cam.y = Math.min(mh / 2 + my, Math.max(mh / 2 - my, cam.y));
}

// ---------- caches ----------

let terrainCache: { seed: number; canvas: HTMLCanvasElement } | null = null;
let miniCache: { seed: number; canvas: HTMLCanvasElement } | null = null;
let darkCanvas: HTMLCanvasElement | null = null;

function hash2(x: number, y: number, seed: number) {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695040888963407) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function buildTerrain(s: GameState): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = MAP_W * TILE; c.height = MAP_H * TILE;
  const g = c.getContext("2d")!;
  const grass = ["#4c6b3d", "#527444", "#486539", "#557a46"];
  const dirt = ["#75593a", "#7d6040", "#6e5336"];
  const sand = ["#ad935e", "#b39a63", "#a78d58"];
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const t = s.terrain[idx(x, y)];
      const n = s.noise[idx(x, y)];
      const px = x * TILE, py = y * TILE;
      let base = grass[Math.floor(n * grass.length) % grass.length];
      if (t === T.DIRT) base = dirt[Math.floor(n * 9) % dirt.length];
      else if (t === T.SAND) base = sand[Math.floor(n * 9) % sand.length];
      else if (t === T.WATER) base = n > 0.55 ? "#2d5c7b" : "#295472";
      else if (t === T.ROCK) base = n > 0.5 ? "#55565c" : "#4c4d53";
      g.fillStyle = base;
      g.fillRect(px, py, TILE, TILE);
      // détails
      const h1 = hash2(x, y, s.seed);
      if (t === T.GRASS && h1 < 0.3) {
        g.fillStyle = "rgba(30,45,25,0.35)";
        g.fillRect(px + 6 + h1 * 16, py + 8 + ((h1 * 37) % 1) * 14, 2, 4);
        g.fillRect(px + 18 - h1 * 10, py + 20 - h1 * 8, 2, 3);
      }
      if (t === T.ROCK) {
        g.strokeStyle = "rgba(20,20,24,0.5)";
        g.beginPath();
        g.moveTo(px + 4 + h1 * 8, py + 6);
        g.lineTo(px + 14 + h1 * 6, py + 16 + h1 * 8);
        g.lineTo(px + 26, py + 22);
        g.stroke();
        g.fillStyle = "rgba(255,255,255,0.06)";
        g.fillRect(px, py, TILE, 5);
      }
      if (t === T.WATER) {
        g.fillStyle = "rgba(180,220,240,0.08)";
        g.fillRect(px + 4 + h1 * 12, py + 10 + h1 * 10, 10, 2);
      }
      if (t === T.DIRT && h1 > 0.7) {
        g.fillStyle = "rgba(40,28,16,0.4)";
        g.fillRect(px + h1 * 20, py + ((h1 * 53) % 1) * 24, 3, 2);
      }
    }
  }
  // grille discrète
  g.strokeStyle = "rgba(0,0,0,0.10)";
  g.lineWidth = 1;
  g.beginPath();
  for (let x = 0; x <= MAP_W; x++) { g.moveTo(x * TILE + 0.5, 0); g.lineTo(x * TILE + 0.5, MAP_H * TILE); }
  for (let y = 0; y <= MAP_H; y++) { g.moveTo(0, y * TILE + 0.5); g.lineTo(MAP_W * TILE, y * TILE + 0.5); }
  g.stroke();
  // liseré de carte
  g.strokeStyle = "rgba(0,0,0,0.55)";
  g.lineWidth = 6;
  g.strokeRect(3, 3, MAP_W * TILE - 6, MAP_H * TILE - 6);
  return c;
}

function getTerrain(s: GameState): HTMLCanvasElement {
  if (!terrainCache || terrainCache.seed !== s.seed) terrainCache = { seed: s.seed, canvas: buildTerrain(s) };
  return terrainCache.canvas;
}

// ---------- objets ----------

function shadow(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  g.fillStyle = "rgba(0,0,0,0.28)";
  g.beginPath();
  g.ellipse(cx, cy, r, r * 0.45, 0, 0, Math.PI * 2);
  g.fill();
}

function drawObj(g: CanvasRenderingContext2D, s: GameState, o: GObj, t: number) {
  const px = o.x * TILE, py = o.y * TILE;
  const cx = px + TILE / 2, cy = py + TILE / 2;
  const idf = o.id % 7;

  if (o.bp) {
    g.fillStyle = "rgba(224,159,62,0.10)";
    g.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    g.strokeStyle = "rgba(224,159,62,0.85)";
    g.setLineDash([4, 3]);
    g.lineWidth = 1.4;
    g.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    g.setLineDash([]);
    const pr = o.bp.progress / o.bp.total;
    g.fillStyle = "rgba(0,0,0,0.5)";
    g.fillRect(px + 5, py + TILE - 9, TILE - 10, 4);
    g.fillStyle = "#e09f3e";
    g.fillRect(px + 5, py + TILE - 9, (TILE - 10) * Math.min(1, pr), 4);
    return;
  }

  switch (o.kind) {
    case "item": {
      const col = o.res === "wood" ? "#c98d4e" : o.res === "stone" ? "#a8adb3" : o.res === "food" ? "#e3b64f" : o.res === "steel" ? "#8fb3c9" : "#9ab465";
      shadow(g, cx, cy + 6, 7);
      g.fillStyle = col;
      g.strokeStyle = "rgba(0,0,0,0.4)";
      g.beginPath();
      g.roundRect(cx - 6, cy - 5, 12, 11, 3);
      g.fill(); g.stroke();
      g.fillStyle = "rgba(0,0,0,0.25)";
      g.fillRect(cx - 6, cy - 1, 12, 2);
      break;
    }
    case "tree": {
      shadow(g, cx, py + 27, 11);
      g.fillStyle = "#6b4a2c";
      g.fillRect(cx - 2.5, py + 16, 5, 11);
      const sway = Math.sin(t * 1.2 + o.id) * 1.2;
      g.fillStyle = "#33552b";
      g.beginPath(); g.arc(cx - 4 + sway, cy - 4, 10, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#3f6b33";
      g.beginPath(); g.arc(cx + 4 + sway, cy - 7, 9, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#4c7d3c";
      g.beginPath(); g.arc(cx + sway, cy - 11, 7, 0, Math.PI * 2); g.fill();
      break;
    }
    case "rock": {
      shadow(g, cx, py + 25, 12);
      g.fillStyle = "#8d9298";
      g.strokeStyle = "#5b5f66";
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(px + 5 + idf, py + 24);
      g.lineTo(px + 4, py + 12 + idf);
      g.lineTo(px + 12 + idf, py + 5);
      g.lineTo(px + 25, py + 9 - (idf % 3));
      g.lineTo(px + 28, py + 21);
      g.lineTo(px + 18, py + 27);
      g.closePath();
      g.fill(); g.stroke();
      g.fillStyle = "rgba(255,255,255,0.16)";
      g.beginPath();
      g.moveTo(px + 12 + idf, py + 5);
      g.lineTo(px + 25, py + 9 - (idf % 3));
      g.lineTo(px + 18, py + 14);
      g.closePath(); g.fill();
      break;
    }
    case "steel": {
      shadow(g, cx, py + 25, 10);
      g.fillStyle = "#5f6a72";
      g.strokeStyle = "#3c444b";
      g.lineWidth = 1.5;
      g.beginPath();
      g.roundRect(px + 5, py + 8 + (idf % 3), 22, 15, 3);
      g.fill(); g.stroke();
      g.strokeStyle = "#8fb3c9";
      g.beginPath();
      g.moveTo(px + 8, py + 20); g.lineTo(px + 20, py + 10);
      g.moveTo(px + 12, py + 22); g.lineTo(px + 24, py + 12);
      g.stroke();
      break;
    }
    case "bush": {
      shadow(g, cx, py + 25, 9);
      g.fillStyle = "#3d5c34";
      g.beginPath(); g.arc(cx, cy + 3, 9, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#47673b";
      g.beginPath(); g.arc(cx - 3, cy, 7, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(cx + 4, cy + 2, 6, 0, Math.PI * 2); g.fill();
      if (o.hasBerries) {
        g.fillStyle = "#c94f42";
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + idf;
          g.beginPath(); g.arc(cx + Math.cos(a) * 5, cy + 2 + Math.sin(a) * 4, 1.8, 0, Math.PI * 2); g.fill();
        }
      }
      break;
    }
    case "flower": {
      g.strokeStyle = "#4c6b3d";
      g.lineWidth = 1.2;
      for (let i = 0; i < 5; i++) {
        const fx = px + 7 + ((i * 5 + idf * 3) % 19), fy = py + 10 + ((i * 7 + idf) % 14);
        g.beginPath(); g.moveTo(fx, fy + 8); g.lineTo(fx, fy + 3); g.stroke();
        g.fillStyle = o.hasBerries ? "#e8c84e" : "#7d7455";
        g.beginPath(); g.arc(fx, fy + 2, 2.2, 0, Math.PI * 2); g.fill();
      }
      break;
    }
    case "wall": {
      g.fillStyle = "#7e8288";
      g.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
      g.fillStyle = "#8f949b";
      g.fillRect(px + 1, py + 1, TILE - 2, 6);
      g.strokeStyle = "rgba(30,32,36,0.55)";
      g.lineWidth = 1;
      g.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
      g.beginPath();
      g.moveTo(px + 1, py + 16); g.lineTo(px + TILE - 1, py + 16);
      g.moveTo(px + 16, py + 1); g.lineTo(px + 16, py + 16);
      g.moveTo(px + 8, py + 16); g.lineTo(px + 8, py + TILE - 1);
      g.moveTo(px + 24, py + 16); g.lineTo(px + 24, py + TILE - 1);
      g.stroke();
      if (o.hp < o.maxHp) {
        g.strokeStyle = "rgba(20,20,22,0.8)";
        g.beginPath();
        g.moveTo(px + 8, py + 6); g.lineTo(px + 15, py + 14); g.lineTo(px + 11, py + 24);
        g.stroke();
      }
      break;
    }
    case "door": {
      g.fillStyle = "#6b4a2c";
      g.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      g.strokeStyle = "#4a321d";
      g.lineWidth = 1.5;
      g.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
      g.beginPath();
      g.moveTo(px + 12, py + 3); g.lineTo(px + 12, py + TILE - 3);
      g.moveTo(px + 21, py + 3); g.lineTo(px + 21, py + TILE - 3);
      g.stroke();
      g.fillStyle = "#e0b060";
      g.beginPath(); g.arc(px + 25, cy, 1.8, 0, Math.PI * 2); g.fill();
      if (o.hp < o.maxHp) {
        g.strokeStyle = "rgba(20,12,6,0.8)";
        g.beginPath(); g.moveTo(px + 6, py + 8); g.lineTo(px + 16, py + 20); g.stroke();
      }
      break;
    }
    case "floor": {
      g.fillStyle = "#8a6a44";
      g.fillRect(px, py, TILE, TILE);
      g.strokeStyle = "rgba(50,34,18,0.5)";
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 1; i < 4; i++) { g.moveTo(px, py + i * 8); g.lineTo(px + TILE, py + i * 8); }
      g.moveTo(px + 10 + idf * 2, py); g.lineTo(px + 10 + idf * 2, py + 8);
      g.moveTo(px + 22 - idf, py + 16); g.lineTo(px + 22 - idf, py + 24);
      g.stroke();
      break;
    }
    case "bed": {
      g.fillStyle = "#5f4227";
      g.fillRect(px + 4, py + 3, TILE - 8, TILE - 6);
      g.fillStyle = "#c4b183";
      g.fillRect(px + 6, py + 5, TILE - 12, TILE - 10);
      g.fillStyle = "#7a9849";
      g.fillRect(px + 6, py + 14, TILE - 12, TILE - 19);
      g.fillStyle = "#ece2c4";
      g.fillRect(px + 7, py + 6, TILE - 14, 6);
      break;
    }
    case "campfire": {
      shadow(g, cx, cy + 8, 10);
      g.fillStyle = "#6f747b";
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        g.beginPath(); g.arc(cx + Math.cos(a) * 9, cy + 4 + Math.sin(a) * 6, 2.4, 0, Math.PI * 2); g.fill();
      }
      g.strokeStyle = "#5c4226";
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(cx - 7, cy + 6); g.lineTo(cx + 7, cy + 1); g.moveTo(cx - 6, cy + 1); g.lineTo(cx + 6, cy + 6); g.stroke();
      const f = Math.sin(t * 9 + o.id) * 0.5 + 0.5;
      const f2 = Math.cos(t * 13 + o.id) * 0.5 + 0.5;
      const grd = g.createRadialGradient(cx, cy, 2, cx, cy, TILE * 2.4);
      grd.addColorStop(0, "rgba(255,170,70,0.28)");
      grd.addColorStop(1, "rgba(255,170,70,0)");
      g.fillStyle = grd;
      g.beginPath(); g.arc(cx, cy, TILE * 2.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#e05a2a";
      g.beginPath(); g.ellipse(cx, cy - 2, 5 + f * 1.5, 8 + f2 * 2, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ff9d3e";
      g.beginPath(); g.ellipse(cx, cy - 3, 3.4 + f2, 6 + f * 1.6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ffd27a";
      g.beginPath(); g.ellipse(cx, cy - 4, 1.8, 3.4 + f2 * 1.4, 0, 0, Math.PI * 2); g.fill();
      break;
    }
    case "torch": {
      g.strokeStyle = "#6b4a2c";
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(cx, cy + 9); g.lineTo(cx, cy - 3); g.stroke();
      const f = Math.sin(t * 11 + o.id) * 0.5 + 0.5;
      g.fillStyle = "#ff9d3e";
      g.beginPath(); g.ellipse(cx, cy - 6, 2.6 + f, 4.4 + f * 1.4, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ffd27a";
      g.beginPath(); g.ellipse(cx, cy - 7, 1.3, 2.4, 0, 0, Math.PI * 2); g.fill();
      break;
    }
    case "plot": {
      g.fillStyle = "#4a3520";
      g.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
      g.strokeStyle = "rgba(30,20,10,0.8)";
      g.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        g.beginPath(); g.moveTo(px + 2, py + i * 8); g.lineTo(px + TILE - 2, py + i * 8); g.stroke();
      }
      if (o.plotState === 1) {
        const gr = o.growth ?? 0;
        g.strokeStyle = "#5c7437";
        g.lineWidth = 1.6;
        const n = 3 + Math.floor(gr * 6);
        for (let i = 0; i < n; i++) {
          const fx = px + 5 + ((i * 9 + idf * 4) % 22), fy = py + 7 + ((i * 13) % 20);
          const hgt = 3 + gr * 7;
          g.beginPath(); g.moveTo(fx, fy + 2); g.lineTo(fx, fy + 2 - hgt); g.stroke();
          if (gr > 0.4) {
            g.fillStyle = "#7a9849";
            g.beginPath(); g.arc(fx, fy + 2 - hgt, 1.6, 0, Math.PI * 2); g.fill();
          }
        }
      } else if (o.plotState === 2) {
        for (let i = 0; i < 7; i++) {
          const fx = px + 5 + ((i * 9 + idf * 4) % 22), fy = py + 8 + ((i * 13) % 18);
          g.strokeStyle = "#8a9a4a";
          g.lineWidth = 1.6;
          g.beginPath(); g.moveTo(fx, fy + 4); g.lineTo(fx, fy - 4); g.stroke();
          g.fillStyle = "#d8b23e";
          g.beginPath(); g.arc(fx, fy - 5, 2.4, 0, Math.PI * 2); g.fill();
          g.fillStyle = "#b58a2a";
          g.beginPath(); g.arc(fx + 1, fy - 6, 1, 0, Math.PI * 2); g.fill();
        }
      }
      break;
    }
    case "trap": {
      g.fillStyle = "#3a332a";
      g.fillRect(px + 4, py + 4, TILE - 8, TILE - 8);
      g.fillStyle = "#9aa0a6";
      for (let i = 0; i < 3; i++) {
        const bx = px + 9 + i * 7;
        g.beginPath();
        g.moveTo(bx - 2.5, py + 22); g.lineTo(bx, py + 9); g.lineTo(bx + 2.5, py + 22);
        g.closePath(); g.fill();
      }
      break;
    }
    case "turret": {
      shadow(g, cx, cy + 8, 11);
      g.fillStyle = "#33373d";
      g.beginPath(); g.arc(cx, cy + 2, 11, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#4a5058";
      g.beginPath(); g.arc(cx, cy + 1, 8, 0, Math.PI * 2); g.fill();
      const a = o.angle ?? 0;
      g.save();
      g.translate(cx, cy + 1);
      g.rotate(a);
      g.fillStyle = "#5f666e";
      g.fillRect(0, -2.4, 15, 4.8);
      g.fillStyle = "#2a2d32";
      g.fillRect(12, -3, 4, 6);
      g.restore();
      g.fillStyle = (Math.floor(t * 2) % 2 === 0) ? "#cf4f3f" : "#7c2b22";
      g.beginPath(); g.arc(cx, cy - 2, 1.8, 0, Math.PI * 2); g.fill();
      if (o.hp < o.maxHp) {
        g.strokeStyle = "rgba(15,15,18,0.8)";
        g.beginPath(); g.moveTo(cx - 6, cy - 4); g.lineTo(cx + 2, cy + 5); g.stroke();
      }
      break;
    }
  }
}

// ---------- pions ----------

function drawPawn(g: CanvasRenderingContext2D, p: Pawn, t: number, selected: boolean, labelled: boolean) {
  const px = p.x * TILE, py = p.y * TILE;
  const sleeping = p.job?.type === "sleep";
  shadow(g, px, py + 8, 8);
  if (selected) {
    const r = 13 + Math.sin(t * 5) * 1.6;
    g.strokeStyle = p.team === "colony" ? "rgba(246,240,220,0.95)" : "rgba(224,112,95,0.95)";
    g.lineWidth = 2;
    g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.stroke();
  }
  // corps
  g.fillStyle = p.color;
  g.strokeStyle = "rgba(0,0,0,0.45)";
  g.lineWidth = 1.4;
  g.beginPath();
  g.ellipse(px, py + (sleeping ? 3 : 0), sleeping ? 9 : 6.5, sleeping ? 5 : 7.5, 0, 0, Math.PI * 2);
  g.fill(); g.stroke();
  // tête
  g.fillStyle = p.skin;
  g.beginPath();
  g.arc(px + (sleeping ? 7 : 0), py - (sleeping ? 0 : 7), 4.6, 0, Math.PI * 2);
  g.fill(); g.stroke();
  if (p.team === "raider") {
    g.strokeStyle = "#a03028";
    g.lineWidth = 2;
    g.beginPath(); g.arc(px, py - 7, 4.6, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
  }
  if (sleeping) {
    const z = (t * 0.8) % 1;
    g.fillStyle = `rgba(236,226,196,${0.8 - z * 0.7})`;
    g.font = "700 9px 'IBM Plex Mono', monospace";
    g.fillText("z", px + 10 + z * 4, py - 8 - z * 8);
    g.fillText("Z", px + 14 + z * 6, py - 12 - z * 10);
  }
  if (p.carry) {
    const col = p.carry.res === "wood" ? "#c98d4e" : p.carry.res === "stone" ? "#a8adb3" : p.carry.res === "food" ? "#e3b64f" : p.carry.res === "steel" ? "#8fb3c9" : "#9ab465";
    g.fillStyle = col;
    g.fillRect(px - 4, py - 17, 8, 6);
    g.strokeStyle = "rgba(0,0,0,0.4)";
    g.strokeRect(px - 4, py - 17, 8, 6);
  }
  if (p.hp < p.maxHp) {
    const w = 20, frac = Math.max(0, p.hp / p.maxHp);
    g.fillStyle = "rgba(0,0,0,0.6)";
    g.fillRect(px - w / 2, py - 16, w, 3.4);
    g.fillStyle = frac > 0.5 ? "#7a9849" : frac > 0.25 ? "#e09f3e" : "#cf4f3f";
    g.fillRect(px - w / 2, py - 16, w * frac, 3.4);
  }
  if (labelled) {
    const label = `${p.name} — ${p.stateLabel}`;
    g.font = "600 10px 'IBM Plex Mono', monospace";
    const tw = g.measureText(label).width;
    g.fillStyle = "rgba(16,13,8,0.85)";
    g.beginPath();
    g.roundRect(px - tw / 2 - 5, py - 34, tw + 10, 14, 4);
    g.fill();
    g.fillStyle = p.team === "colony" ? "#ece2c4" : "#e0705f";
    g.fillText(label, px - tw / 2, py - 24);
  }
}

// ---------- scène ----------

function nightAlpha(time: number): number {
  const h = (time % 1440) / 60;
  if (h >= 7 && h <= 18) return 0;
  if (h > 18 && h < 21) return ((h - 18) / 3) * 0.8;
  if (h >= 21 || h < 4) return 0.8;
  return ((7 - h) / 3) * 0.8;
}

export function renderGame(
  ctx: CanvasRenderingContext2D, s: GameState, cam: Cam, w: number, h: number, ui: UiDraw, t: number
) {
  ctx.fillStyle = "#14110b";
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(cam.z, cam.z);
  ctx.translate(-cam.x, -cam.y);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(getTerrain(s), 0, 0);

  // zone de stockage
  if (s.stockpile.size > 0) {
    ctx.fillStyle = "rgba(224,159,62,0.13)";
    for (const k of s.stockpile) {
      const [x, y] = k.split(",").map(Number);
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
    }
    ctx.strokeStyle = "rgba(224,159,62,0.5)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const k of s.stockpile) {
      const [x, y] = k.split(",").map(Number);
      if (!s.stockpile.has(`${x},${y - 1}`)) { ctx.moveTo(x * TILE, y * TILE); ctx.lineTo(x * TILE + TILE, y * TILE); }
      if (!s.stockpile.has(`${x},${y + 1}`)) { ctx.moveTo(x * TILE, y * TILE + TILE); ctx.lineTo(x * TILE + TILE, y * TILE + TILE); }
      if (!s.stockpile.has(`${x - 1},${y}`)) { ctx.moveTo(x * TILE, y * TILE); ctx.lineTo(x * TILE, y * TILE + TILE); }
      if (!s.stockpile.has(`${x + 1},${y}`)) { ctx.moveTo(x * TILE + TILE, y * TILE); ctx.lineTo(x * TILE + TILE, y * TILE + TILE); }
    }
    ctx.stroke();
  }

  // objets triés par profondeur
  const x0 = Math.floor((cam.x - w / 2 / cam.z) / TILE) - 2;
  const x1 = Math.ceil((cam.x + w / 2 / cam.z) / TILE) + 2;
  const y0 = Math.floor((cam.y - h / 2 / cam.z) / TILE) - 2;
  const y1 = Math.ceil((cam.y + h / 2 / cam.z) / TILE) + 2;
  const objs: GObj[] = [];
  for (const o of s.objects.values()) {
    if (o.x >= x0 && o.x <= x1 && o.y >= y0 && o.y <= y1) objs.push(o);
  }
  const flat = new Set(["floor", "plot", "trap", "item", "flower"]);
  objs.sort((a, b) => (a.y + (flat.has(a.kind) ? -0.6 : 0)) - (b.y + (flat.has(b.kind) ? -0.6 : 0)));
  for (const o of objs) drawObj(ctx, s, o, t);

  // pions
  const pawns = [...s.pawns].sort((a, b) => a.y - b.y);
  for (const p of pawns) {
    if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
    const selected = ui.selKind === "pawn" && ui.selId === p.id;
    drawPawn(ctx, p, t, selected, selected || ui.labelIds.has(p.id));
  }

  // projectiles
  for (const pr of s.projectiles) {
    ctx.fillStyle = "#ffd27a";
    ctx.beginPath(); ctx.arc(pr.x * TILE, pr.y * TILE, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,210,122,0.4)";
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(pr.x * TILE - 5, pr.y * TILE); ctx.lineTo(pr.x * TILE + 5, pr.y * TILE); ctx.stroke();
  }

  // sélection d'objet
  if (ui.selKind === "obj" && ui.selId != null) {
    const o = s.objects.get(ui.selId);
    if (o) {
      ctx.strokeStyle = "rgba(246,240,220,0.9)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(o.x * TILE + 1.5, o.y * TILE + 1.5, TILE - 3, TILE - 3);
      ctx.setLineDash([]);
    }
  }

  // fantôme de construction
  if (ui.build && ui.hoverTile) {
    const { x, y } = ui.hoverTile;
    if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) {
      ctx.fillStyle = ui.buildOk ? "rgba(154,180,101,0.35)" : "rgba(207,79,63,0.35)";
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      ctx.strokeStyle = ui.buildOk ? "#9ab465" : "#cf4f3f";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
    }
  }

  ctx.restore();

  // obscurité nocturne + lumières
  const na = nightAlpha(s.time);
  if (na > 0.02) {
    if (!darkCanvas) darkCanvas = document.createElement("canvas");
    if (darkCanvas.width !== Math.floor(w) || darkCanvas.height !== Math.floor(h)) {
      darkCanvas.width = Math.floor(w); darkCanvas.height = Math.floor(h);
    }
    const dg = darkCanvas.getContext("2d")!;
    dg.setTransform(1, 0, 0, 1, 0, 0);
    dg.clearRect(0, 0, w, h);
    dg.fillStyle = `rgba(7,9,22,${na})`;
    dg.fillRect(0, 0, w, h);
    dg.globalCompositeOperation = "destination-out";
    const toScreen = (wx: number, wy: number) => ({ sx: (wx - cam.x) * cam.z + w / 2, sy: (wy - cam.y) * cam.z + h / 2 });
    for (const o of s.objects.values()) {
      if (o.bp) continue;
      let r = 0, strength = 0;
      if (o.kind === "campfire") { r = (6.2 + Math.sin(t * 6 + o.id) * 0.4) * TILE; strength = 0.95; }
      else if (o.kind === "torch") { r = (3.4 + Math.sin(t * 8 + o.id) * 0.2) * TILE; strength = 0.85; }
      else continue;
      const { sx, sy } = toScreen((o.x + 0.5) * TILE, (o.y + 0.5) * TILE);
      const rr = r * cam.z;
      if (sx < -rr || sy < -rr || sx > w + rr || sy > h + rr) continue;
      const grd = dg.createRadialGradient(sx, sy, rr * 0.1, sx, sy, rr);
      grd.addColorStop(0, `rgba(0,0,0,${strength})`);
      grd.addColorStop(1, "rgba(0,0,0,0)");
      dg.fillStyle = grd;
      dg.beginPath(); dg.arc(sx, sy, rr, 0, Math.PI * 2); dg.fill();
    }
    dg.globalCompositeOperation = "source-over";
    ctx.drawImage(darkCanvas, 0, 0, w, h);
  }

  // vignette
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,0.42)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}

// ---------- minimap ----------

function getMini(s: GameState): HTMLCanvasElement {
  if (!miniCache || miniCache.seed !== s.seed) {
    const c = document.createElement("canvas");
    c.width = MAP_W; c.height = MAP_H;
    const g = c.getContext("2d")!;
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const t = s.terrain[idx(x, y)];
        g.fillStyle = t === T.GRASS ? "#3c5732" : t === T.DIRT ? "#6a5236" : t === T.SAND ? "#9c8553" : t === T.WATER ? "#27495f" : "#4a4b50";
        g.fillRect(x, y, 1, 1);
      }
    }
    miniCache = { seed: s.seed, canvas: c };
  }
  return miniCache.canvas;
}

export function renderMinimap(
  ctx: CanvasRenderingContext2D, s: GameState, cam: Cam, w: number, h: number, viewW: number, viewH: number
) {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#14110b";
  ctx.fillRect(0, 0, w, h);
  const sc = Math.min(w / MAP_W, h / MAP_H);
  const ox = (w - MAP_W * sc) / 2, oy = (h - MAP_H * sc) / 2;
  ctx.drawImage(getMini(s), ox, oy, MAP_W * sc, MAP_H * sc);
  for (const o of s.objects.values()) {
    if (o.bp || o.kind === "item" || o.kind === "floor") continue;
    if (["wall", "door", "bed", "campfire", "turret", "torch"].includes(o.kind)) {
      ctx.fillStyle = o.kind === "turret" ? "#8fb3c9" : "#e09f3e";
      ctx.fillRect(ox + o.x * sc, oy + o.y * sc, Math.max(1.4, sc), Math.max(1.4, sc));
    }
  }
  for (const p of s.pawns) {
    ctx.fillStyle = p.team === "colony" ? "#f6f0dc" : "#e05a4e";
    ctx.beginPath();
    ctx.arc(ox + p.x * sc, oy + p.y * sc, p.team === "raider" ? 2.2 : 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  const vw = (viewW / cam.z / TILE) * sc, vh = (viewH / cam.z / TILE) * sc;
  const vx = ox + (cam.x / TILE) * sc - vw / 2, vy = oy + (cam.y / TILE) * sc - vh / 2;
  ctx.strokeStyle = "rgba(246,240,220,0.85)";
  ctx.lineWidth = 1;
  ctx.strokeRect(vx, vy, vw, vh);
}
