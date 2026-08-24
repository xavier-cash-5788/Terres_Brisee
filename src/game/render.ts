/* ============================================================
   TERRES BRISÉES — rendu canvas
   ============================================================ */
import {
  ANIMAL_DEFS, BUILD_DEFS, MAP_H, MAP_W, RES_INFO, T, TILE, TOTEM_RADIUS, TOWER_VISION,
  TRAIL_ANIMAL_LIFE, TRAIL_COLONY_LIFE,
} from "./types";
import type { GameState, GObj, Pawn, Res } from "./types";
import { consumeTerrainDirty, idx } from "./world";

export interface View { camX: number; camY: number; zoom: number; w: number; h: number; time: number }
export interface RenderUI {
  hover: { x: number; y: number } | null;
  build: string | null;
  demolish: boolean;
  selectedId: number | null;
  selTile: { x: number; y: number } | null;
}

/* ---------------- caches ---------------- */
let terrainCanvas: HTMLCanvasElement | null = null;
let terrainForSeed = -1;
let objCanvas: HTMLCanvasElement | null = null;
let objSig = "";
let fogCanvas: HTMLCanvasElement | null = null;
let fogVersion = -1;
let lightCanvas: HTMLCanvasElement | null = null;
let mmCanvas: HTMLCanvasElement | null = null;
let mmSig = "";

const hash2 = (n: number, salt: number) => {
  const v = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function ensureTerrain(s: GameState) {
  if (terrainCanvas && terrainForSeed === s.seed && !consumeTerrainDirty()) return;
  if (!terrainCanvas) { terrainCanvas = document.createElement("canvas"); terrainCanvas.width = MAP_W; terrainCanvas.height = MAP_H; }
  const ctx = terrainCanvas.getContext("2d")!;
  const img = ctx.createImageData(MAP_W, MAP_H);
  const d = img.data;
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const i = idx(x, y);
      const t = s.terrain[i];
      const n = s.noise[i];
      let r = 0, g = 0, b = 0;
      if (t === T.GRASS) { r = 88 + n * 18; g = 118 + n * 22; b = 68 + n * 14; }
      else if (t === T.DIRT) { r = 122 + n * 16; g = 94 + n * 12; b = 62 + n * 10; }
      else if (t === T.SAND) { r = 196 + n * 14; g = 176 + n * 12; b = 128 + n * 10; }
      else if (t === T.WATER) { r = 46 + n * 10; g = 84 + n * 14; b = 108 + n * 16; }
      else { r = 96 + n * 14; g = 100 + n * 14; b = 106 + n * 14; }
      const p = i * 4;
      d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  terrainForSeed = s.seed;
}

const OBJ_PIXEL: Record<string, string> = {
  tree: "#3f6b34", rock: "#8d929a", steel: "#aebfd0", bush: "#5c7a3e", flower: "#c98fc9",
  mine: "#4a3b28", vein: "#d9885b", sapling: "#8fb565",
  wall: "#6b4a2c", stoneWall: "#8d929a", steelWall: "#aebfd0", door: "#8a5c3c", steelDoor: "#7d8794",
  campfire: "#e08a3e", kitchen: "#c97b3e", turret: "#aebfd0", trap: "#8a6a3e", trapIED: "#c9705b",
  watchtower: "#7fd9c9", plot: "#7a5c34", greenhouse: "#7fc9a8", zone: "#8a7a3e",
  floorWood: "#7a5c3a", stoneFloor: "#8f939b", bed: "#8a5c3c", bedroll: "#6e5c44", bigBed: "#8a5c3c",
  hospital: "#c9c0b0", grave: "#777c82", corpse: "#6e4a4a", chair: "#6b4a2c", recTable: "#6b4a2c",
  well: "#7d8794", workbench: "#8a6a3e", forge: "#5a4a3e", school: "#a08a5a", windmill: "#b0a890",
  monument: "#8d929a", lighthouse: "#d8dde4", torch: "#e8c05b", lamp: "#e8c05b", totem: "#e8c05b",
};

function ensureObjects(s: GameState) {
  const sig = `${s.tileObj.size}|${s.nextId}|${s.stockpile.size}`;
  if (objCanvas && objSig === sig) return;
  if (!objCanvas) { objCanvas = document.createElement("canvas"); objCanvas.width = MAP_W; objCanvas.height = MAP_H; }
  const ctx = objCanvas.getContext("2d")!;
  ctx.clearRect(0, 0, MAP_W, MAP_H);
  for (const key of s.stockpile) {
    const [x, y] = key.split(",").map(Number);
    ctx.fillStyle = "rgba(217,151,59,0.35)";
    ctx.fillRect(x, y, 1, 1);
  }
  for (const o of s.objects.values()) {
    if (o.kind === "item") ctx.fillStyle = o.res ? RES_INFO[o.res as Res]?.color ?? "#d9c08a" : "#d9c08a";
    else if (o.kind === "vein") ctx.fillStyle = o.vein ? RES_INFO[o.vein].color : "#aab8c8";
    else if (o.kind === "plot" || o.kind === "greenhouse") {
      ctx.fillStyle = o.plotState === 2 ? "#d9a05b" : o.plotState === 1 ? "#6a8a4a" : "#7a5c34";
    } else ctx.fillStyle = OBJ_PIXEL[o.kind] ?? "#9a8a6a";
    ctx.fillRect(o.x, o.y, 1, 1);
  }
  objSig = sig;
}

function ensureFog(s: GameState) {
  if (fogCanvas && fogVersion === s.seenVersion) return;
  if (!fogCanvas) { fogCanvas = document.createElement("canvas"); fogCanvas.width = MAP_W; fogCanvas.height = MAP_H; }
  const ctx = fogCanvas.getContext("2d")!;
  const img = ctx.createImageData(MAP_W, MAP_H);
  const d = img.data;
  for (let i = 0; i < s.seen.length; i++) {
    const p = i * 4;
    if (s.seen[i]) { d[p + 3] = 0; }
    else { d[p] = 9; d[p + 1] = 10; d[p + 2] = 13; d[p + 3] = 252; }
  }
  ctx.putImageData(img, 0, 0);
  fogVersion = s.seenVersion;
}

/* ---------------- sprites détaillés ---------------- */
function drawBpBar(ctx: CanvasRenderingContext2D, o: GObj) {
  if (!o.bp) return;
  const pct = Math.min(1, o.bp.work / o.bp.workMax);
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(o.x + 0.12, o.y + 0.05, 0.76, 0.1);
  ctx.fillStyle = "#e09f3e";
  ctx.fillRect(o.x + 0.12, o.y + 0.05, 0.76 * pct, 0.1);
  ctx.strokeStyle = "rgba(224,159,62,0.5)";
  ctx.lineWidth = 0.03;
  ctx.setLineDash([0.12, 0.12]);
  ctx.strokeRect(o.x + 0.06, o.y + 0.06, 0.88, 0.88);
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
}

function drawObj(ctx: CanvasRenderingContext2D, o: GObj, time: number, s: GameState) {
  const x = o.x, y = o.y;
  const bp = !!o.bp;
  if (bp) {
    ctx.fillStyle = "rgba(217,151,59,0.16)";
    ctx.fillRect(x + 0.05, y + 0.05, 0.9, 0.9);
    drawBpBar(ctx, o);
    return;
  }
  switch (o.kind) {
    case "tree": {
      const n = hash2(o.id, 1);
      const sway = Math.sin(time * 1.4 + o.id) * 0.02;
      ctx.fillStyle = "#5c4430";
      ctx.fillRect(x + 0.44, y + 0.55, 0.12, 0.4);
      ctx.fillStyle = n < 0.5 ? "#4a7a3a" : "#3f6b34";
      ctx.beginPath(); ctx.arc(x + 0.5 + sway, y + 0.36, 0.3, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(160,200,120,0.5)";
      ctx.beginPath(); ctx.arc(x + 0.4 + sway, y + 0.28, 0.14, 0, 7); ctx.fill();
      break;
    }
    case "sapling": {
      const g = o.growth ?? 0;
      const h = 0.2 + g * 0.4;
      ctx.fillStyle = "#6b4a2c";
      ctx.fillRect(x + 0.47, y + 0.85 - h, 0.06, h);
      ctx.fillStyle = "#8fb565";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.85 - h, 0.09 + g * 0.16, 0, 7); ctx.fill();
      break;
    }
    case "rock": {
      ctx.fillStyle = o.stone ? RES_INFO[o.stone].color : "#9aa0a8";
      ctx.beginPath();
      ctx.moveTo(x + 0.12, y + 0.85); ctx.lineTo(x + 0.22, y + 0.3); ctx.lineTo(x + 0.55, y + 0.15);
      ctx.lineTo(x + 0.88, y + 0.45); ctx.lineTo(x + 0.85, y + 0.85);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      ctx.beginPath(); ctx.moveTo(x + 0.25, y + 0.32); ctx.lineTo(x + 0.55, y + 0.18); ctx.lineTo(x + 0.5, y + 0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fillRect(x + 0.12, y + 0.82, 0.73, 0.05);
      break;
    }
    case "steel": {
      ctx.fillStyle = "#8d99a8";
      ctx.fillRect(x + 0.15, y + 0.45, 0.7, 0.35);
      ctx.fillStyle = "#aebfd0";
      ctx.fillRect(x + 0.15, y + 0.45, 0.7, 0.1);
      ctx.fillStyle = "#6e7a88";
      ctx.fillRect(x + 0.25, y + 0.28, 0.3, 0.17);
      break;
    }
    case "vein": {
      const c = o.vein ? RES_INFO[o.vein].color : "#aab8c8";
      ctx.fillStyle = "#5a5f66";
      ctx.beginPath(); ctx.moveTo(x + 0.1, y + 0.85); ctx.lineTo(x + 0.3, y + 0.25); ctx.lineTo(x + 0.75, y + 0.2); ctx.lineTo(x + 0.9, y + 0.85); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c;
      const tw = 0.6 + Math.sin(time * 3 + o.id) * 0.2;
      ctx.globalAlpha = tw;
      ctx.fillRect(x + 0.35, y + 0.4, 0.1, 0.1); ctx.fillRect(x + 0.55, y + 0.55, 0.09, 0.09); ctx.fillRect(x + 0.45, y + 0.68, 0.08, 0.08);
      ctx.globalAlpha = 1;
      break;
    }
    case "mine": {
      ctx.fillStyle = "#4a3b28";
      ctx.fillRect(x + 0.08, y + 0.2, 0.84, 0.66);
      ctx.fillStyle = "#1d1712";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.86, 0.26, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#6b543a";
      ctx.fillRect(x + 0.08, y + 0.2, 0.84, 0.08);
      ctx.fillRect(x + 0.24, y + 0.42, 0.06, 0.44); ctx.fillRect(x + 0.7, y + 0.42, 0.06, 0.44);
      break;
    }
    case "bush": {
      ctx.fillStyle = "#4a6a36";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.62, 0.3, 0, 7); ctx.fill();
      ctx.fillStyle = "#5c7a3e";
      ctx.beginPath(); ctx.arc(x + 0.36, y + 0.52, 0.18, 0, 7); ctx.arc(x + 0.64, y + 0.55, 0.16, 0, 7); ctx.fill();
      if (o.hasBerries) {
        ctx.fillStyle = "#c94f6e";
        ctx.fillRect(x + 0.3, y + 0.5, 0.07, 0.07); ctx.fillRect(x + 0.58, y + 0.44, 0.07, 0.07); ctx.fillRect(x + 0.5, y + 0.66, 0.07, 0.07);
      }
      break;
    }
    case "flower": {
      ctx.fillStyle = "#4a6a36";
      ctx.fillRect(x + 0.47, y + 0.5, 0.06, 0.35);
      if (o.hasBerries) {
        ctx.fillStyle = "#c98fc9";
        ctx.beginPath(); ctx.arc(x + 0.5, y + 0.42, 0.12, 0, 7); ctx.fill();
        ctx.fillStyle = "#e8c05b";
        ctx.fillRect(x + 0.46, y + 0.38, 0.08, 0.08);
      }
      break;
    }
    case "item": {
      const r = o.res as Res | undefined;
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.78, 0.26, 0.08, 0, 0, 7); ctx.fill();
      ctx.fillStyle = r ? RES_INFO[r].color : "#d9c08a";
      ctx.fillRect(x + 0.3, y + 0.42, 0.4, 0.32);
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      ctx.fillRect(x + 0.3, y + 0.42, 0.4, 0.08);
      break;
    }
    case "plot":
    case "greenhouse": {
      if (o.kind === "greenhouse") {
        ctx.fillStyle = "rgba(160,220,190,0.25)";
        ctx.fillRect(x + 0.04, y + 0.1, 0.92, 0.8);
        ctx.strokeStyle = "#7a6a50";
        ctx.lineWidth = 0.05;
        ctx.strokeRect(x + 0.04, y + 0.1, 0.92, 0.8);
        ctx.lineWidth = 1;
      } else {
        ctx.fillStyle = "#5c4430";
        ctx.fillRect(x + 0.05, y + 0.05, 0.9, 0.9);
        ctx.fillStyle = "rgba(0,0,0,0.2)";
        for (let i = 0; i < 3; i++) ctx.fillRect(x + 0.05, y + 0.2 + i * 0.26, 0.9, 0.06);
      }
      const g = o.growth ?? 0;
      if (o.plotState === 1 || o.plotState === 2) {
        ctx.fillStyle = o.plotState === 2 ? "#d9a05b" : "#6a8a4a";
        const h = o.plotState === 2 ? 0.3 : 0.1 + g * 0.2;
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 3; j++) {
            ctx.fillRect(x + 0.14 + i * 0.28, y + 0.75 - h - j * 0.02, 0.1, h);
          }
        }
        if (o.plotState === 2) {
          ctx.fillStyle = "#e8c05b";
          ctx.fillRect(x + 0.4, y + 0.3, 0.2, 0.12);
        }
      }
      break;
    }
    case "zone": {
      ctx.strokeStyle = "rgba(224,159,62,0.6)";
      ctx.lineWidth = 0.05;
      ctx.strokeRect(x + 0.04, y + 0.04, 0.92, 0.92);
      ctx.lineWidth = 1;
      ctx.fillStyle = "rgba(224,159,62,0.12)";
      ctx.fillRect(x, y, 1, 1);
      break;
    }
    case "floorWood": {
      ctx.fillStyle = "#7a5c3a";
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.fillRect(x, y + 0.3, 1, 0.04); ctx.fillRect(x, y + 0.66, 1, 0.04);
      ctx.fillRect(x + 0.5, y, 0.04, 0.3); ctx.fillRect(x + 0.2, y + 0.34, 0.04, 0.32); ctx.fillRect(x + 0.74, y + 0.7, 0.04, 0.3);
      break;
    }
    case "stoneFloor": {
      ctx.fillStyle = "#8f939b";
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.fillRect(x + 0.48, y, 0.04, 1); ctx.fillRect(x, y + 0.48, 1, 0.04);
      break;
    }
    case "chemin": {
      ctx.fillStyle = bp ? "rgba(217,151,59,0.3)" : "#a5854f";
      ctx.fillRect(x + 0.05, y + 0.05, 0.9, 0.9);
      if (!bp) {
        ctx.fillStyle = "rgba(0,0,0,0.14)";
        ctx.fillRect(x + 0.2, y + 0.32, 0.12, 0.07);
        ctx.fillRect(x + 0.62, y + 0.62, 0.14, 0.07);
        ctx.fillStyle = "rgba(255,255,255,0.12)";
        ctx.fillRect(x + 0.38, y + 0.14, 0.22, 0.06);
      }
      break;
    }
    case "route": {
      ctx.fillStyle = bp ? "rgba(217,151,59,0.3)" : "#83878f";
      ctx.fillRect(x, y, 1, 1);
      if (!bp) {
        ctx.fillStyle = "rgba(255,255,255,0.16)";
        ctx.fillRect(x, y + 0.46, 1, 0.08);
        ctx.fillStyle = "rgba(0,0,0,0.2)";
        ctx.fillRect(x, y, 1, 0.05);
        ctx.fillRect(x, y + 0.95, 1, 0.05);
      }
      break;
    }
    case "rail": {
      ctx.fillStyle = bp ? "rgba(217,151,59,0.3)" : "#6e6252";
      ctx.fillRect(x, y + 0.08, 1, 0.84);
      if (!bp) {
        ctx.fillStyle = "#4a4038";
        for (let i = 0; i < 4; i++) ctx.fillRect(x + 0.07 + i * 0.26, y + 0.14, 0.1, 0.72);
        ctx.fillStyle = "#c8ccd2";
        ctx.fillRect(x, y + 0.3, 1, 0.06);
        ctx.fillRect(x, y + 0.64, 1, 0.06);
      }
      break;
    }
    case "gare": {
      ctx.fillStyle = bp ? "rgba(217,151,59,0.35)" : "#8a6a42";
      ctx.fillRect(x + 0.04, y + 0.5, 0.92, 0.42);
      if (!bp) {
        ctx.fillStyle = "rgba(0,0,0,0.2)";
        ctx.fillRect(x + 0.04, y + 0.5, 0.92, 0.06);
        ctx.fillStyle = "#5c4630";
        ctx.fillRect(x + 0.16, y + 0.18, 0.1, 0.38);
        ctx.fillRect(x + 0.74, y + 0.18, 0.1, 0.38);
        ctx.fillStyle = "#b4543c";
        ctx.beginPath();
        ctx.moveTo(x + 0.03, y + 0.22); ctx.lineTo(x + 0.5, y + 0.03); ctx.lineTo(x + 0.97, y + 0.22);
        ctx.lineTo(x + 0.97, y + 0.32); ctx.lineTo(x + 0.03, y + 0.32);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#e8c05b";
        ctx.fillRect(x + 0.42, y + 0.36, 0.16, 0.11);
      }
      break;
    }
    case "wall": case "stoneWall": case "steelWall": {
      const c = o.kind === "wall" ? "#6b4a2c" : o.kind === "stoneWall" ? "#8d929a" : "#7d8794";
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(x, y, 1, 0.14);
      ctx.fillStyle = "rgba(0,0,0,0.24)";
      ctx.fillRect(x, y + 0.86, 1, 0.14);
      if (o.kind === "stoneWall") {
        ctx.fillStyle = "rgba(0,0,0,0.15)";
        ctx.fillRect(x, y + 0.46, 1, 0.05);
        ctx.fillRect(x + 0.4, y, 0.05, 0.46); ctx.fillRect(x + 0.7, y + 0.51, 0.05, 0.49);
      }
      if (o.kind === "steelWall") {
        ctx.fillStyle = "rgba(255,255,255,0.1)";
        ctx.fillRect(x + 0.12, y + 0.12, 0.76, 0.05);
      }
      // dégâts
      if (o.hp < o.maxHp) {
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        const dmg = 1 - o.hp / o.maxHp;
        ctx.fillRect(x + 0.2, y + 0.3, 0.14 * dmg + 0.04, 0.06);
        ctx.fillRect(x + 0.6, y + 0.6, 0.18 * dmg + 0.04, 0.06);
      }
      break;
    }
    case "door": case "steelDoor": {
      ctx.fillStyle = o.kind === "door" ? "#8a5c3c" : "#7d8794";
      ctx.fillRect(x + 0.08, y + 0.1, 0.84, 0.8);
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(x + 0.08, y + 0.1, 0.84, 0.08);
      ctx.fillStyle = "#e8c05b";
      ctx.fillRect(x + 0.68, y + 0.48, 0.09, 0.09);
      break;
    }
    case "campfire": {
      ctx.fillStyle = "#5c4430";
      ctx.fillRect(x + 0.2, y + 0.72, 0.6, 0.1);
      ctx.fillRect(x + 0.28, y + 0.66, 0.44, 0.08);
      const f = Math.sin(time * 11 + o.id) * 0.5 + 0.5;
      ctx.fillStyle = "#e08a3e";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.6, 0.16 + f * 0.05, 0, 7); ctx.fill();
      ctx.fillStyle = "#f0b25b";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.56, 0.1 + f * 0.05, 0, 7); ctx.fill();
      ctx.fillStyle = "#e8d06b";
      ctx.fillRect(x + 0.46, y + 0.44 - f * 0.08, 0.08, 0.12);
      break;
    }
    case "kitchen": {
      ctx.fillStyle = "#6b543a";
      ctx.fillRect(x + 0.08, y + 0.35, 0.84, 0.55);
      ctx.fillStyle = "#8d929a";
      ctx.fillRect(x + 0.08, y + 0.35, 0.84, 0.1);
      ctx.fillStyle = "#1d1712";
      ctx.fillRect(x + 0.3, y + 0.55, 0.4, 0.3);
      const f = Math.sin(time * 9 + o.id) * 0.5 + 0.5;
      ctx.fillStyle = "#e08a3e";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.66, 0.1 + f * 0.05, 0, 7); ctx.fill();
      break;
    }
    case "torch": {
      ctx.fillStyle = "#5c4430";
      ctx.fillRect(x + 0.46, y + 0.35, 0.08, 0.55);
      const f = Math.sin(time * 13 + o.id) * 0.5 + 0.5;
      ctx.fillStyle = "#f0b25b";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.3, 0.09 + f * 0.04, 0, 7); ctx.fill();
      ctx.fillStyle = "#e8d06b";
      ctx.fillRect(x + 0.46, y + 0.2 - f * 0.05, 0.07, 0.1);
      break;
    }
    case "lamp": {
      ctx.fillStyle = "#4a4f57";
      ctx.fillRect(x + 0.46, y + 0.4, 0.08, 0.5);
      ctx.fillStyle = "#e8c05b";
      ctx.fillRect(x + 0.36, y + 0.2, 0.28, 0.24);
      ctx.fillStyle = "rgba(255,240,190,0.9)";
      ctx.fillRect(x + 0.41, y + 0.25, 0.18, 0.14);
      break;
    }
    case "bed": case "bigBed": {
      const w = o.kind === "bigBed" ? 0.92 : 0.7;
      ctx.fillStyle = "#6b4a2c";
      ctx.fillRect(x + (1 - w) / 2, y + 0.2, w, 0.7);
      ctx.fillStyle = "#8a6a5a";
      ctx.fillRect(x + (1 - w) / 2, y + 0.4, w, 0.5);
      ctx.fillStyle = "#d8d0c0";
      ctx.fillRect(x + (1 - w) / 2 + 0.06, y + 0.24, w - 0.12, 0.16);
      break;
    }
    case "bedroll": {
      ctx.fillStyle = "#6e5c44";
      ctx.fillRect(x + 0.2, y + 0.3, 0.6, 0.55);
      ctx.fillStyle = "#8a7a5e";
      ctx.fillRect(x + 0.24, y + 0.34, 0.52, 0.14);
      break;
    }
    case "hospital": {
      ctx.fillStyle = "#c9c0b0";
      ctx.fillRect(x + 0.06, y + 0.2, 0.88, 0.7);
      ctx.fillStyle = "#c94f42";
      ctx.fillRect(x + 0.44, y + 0.3, 0.12, 0.4);
      ctx.fillRect(x + 0.3, y + 0.44, 0.4, 0.12);
      break;
    }
    case "grave": {
      ctx.fillStyle = "#5c5148";
      ctx.fillRect(x + 0.15, y + 0.3, 0.7, 0.55);
      ctx.fillStyle = "#777c82";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.32, 0.24, Math.PI, 0); ctx.fill();
      ctx.fillRect(x + 0.26, y + 0.32, 0.48, 0.3);
      if (o.occupied) {
        ctx.fillStyle = "#8fb565";
        ctx.fillRect(x + 0.4, y + 0.85, 0.06, 0.1);
        ctx.fillRect(x + 0.55, y + 0.87, 0.05, 0.08);
      }
      break;
    }
    case "corpse": {
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.65, 0.34, 0.14, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#6e4a4a";
      ctx.fillRect(x + 0.24, y + 0.48, 0.52, 0.24);
      ctx.fillStyle = "#8a5c4c";
      ctx.beginPath(); ctx.arc(x + 0.76, y + 0.56, 0.1, 0, 7); ctx.fill();
      break;
    }
    case "chair": {
      ctx.fillStyle = "#6b4a2c";
      ctx.fillRect(x + 0.3, y + 0.25, 0.4, 0.12);
      ctx.fillRect(x + 0.3, y + 0.37, 0.4, 0.28);
      ctx.fillRect(x + 0.32, y + 0.65, 0.07, 0.22); ctx.fillRect(x + 0.61, y + 0.65, 0.07, 0.22);
      break;
    }
    case "recTable": {
      ctx.fillStyle = "#6b4a2c";
      ctx.fillRect(x + 0.12, y + 0.35, 0.76, 0.4);
      ctx.fillStyle = "#4a7a3a";
      ctx.fillRect(x + 0.16, y + 0.39, 0.68, 0.32);
      ctx.fillStyle = "#e8e2d0";
      ctx.fillRect(x + 0.4, y + 0.5, 0.07, 0.07); ctx.fillRect(x + 0.53, y + 0.46, 0.07, 0.07);
      break;
    }
    case "well": {
      ctx.fillStyle = "#7d8794";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.55, 0.32, 0, 7); ctx.fill();
      ctx.fillStyle = "#33536b";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.55, 0.2, 0, 7); ctx.fill();
      ctx.fillStyle = "#5c4430";
      ctx.fillRect(x + 0.2, y + 0.14, 0.08, 0.3); ctx.fillRect(x + 0.72, y + 0.14, 0.08, 0.3);
      ctx.fillRect(x + 0.2, y + 0.12, 0.6, 0.07);
      break;
    }
    case "workbench": {
      ctx.fillStyle = "#8a6a3e";
      ctx.fillRect(x + 0.1, y + 0.35, 0.8, 0.45);
      ctx.fillStyle = "#a8845a";
      ctx.fillRect(x + 0.1, y + 0.35, 0.8, 0.1);
      ctx.fillStyle = "#5c4430";
      ctx.fillRect(x + 0.16, y + 0.8, 0.08, 0.12); ctx.fillRect(x + 0.76, y + 0.8, 0.08, 0.12);
      ctx.fillStyle = "#8d929a";
      ctx.fillRect(x + 0.3, y + 0.24, 0.3, 0.08);
      break;
    }
    case "forge": {
      ctx.fillStyle = "#5a4a3e";
      ctx.fillRect(x + 0.1, y + 0.3, 0.8, 0.6);
      ctx.fillStyle = "#1d1712";
      ctx.fillRect(x + 0.28, y + 0.5, 0.44, 0.34);
      const f = Math.sin(time * 8 + o.id) * 0.5 + 0.5;
      ctx.fillStyle = "#e08a3e";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.68, 0.12 + f * 0.05, 0, 7); ctx.fill();
      ctx.fillStyle = "#8d929a";
      ctx.fillRect(x + 0.14, y + 0.18, 0.16, 0.14);
      break;
    }
    case "school": {
      ctx.fillStyle = "#a08a5a";
      ctx.fillRect(x + 0.1, y + 0.25, 0.8, 0.65);
      ctx.fillStyle = "#4a3b28";
      ctx.fillRect(x + 0.18, y + 0.35, 0.64, 0.3);
      ctx.fillStyle = "#d8d0c0";
      ctx.fillRect(x + 0.22, y + 0.4, 0.2, 0.06); ctx.fillRect(x + 0.22, y + 0.5, 0.3, 0.06);
      break;
    }
    case "windmill": {
      ctx.fillStyle = "#b0a890";
      ctx.beginPath();
      ctx.moveTo(x + 0.35, y + 0.9); ctx.lineTo(x + 0.44, y + 0.25); ctx.lineTo(x + 0.56, y + 0.25); ctx.lineTo(x + 0.65, y + 0.9);
      ctx.closePath(); ctx.fill();
      ctx.save();
      ctx.translate(x + 0.5, y + 0.25);
      ctx.rotate(time * 1.2);
      ctx.fillStyle = "#d8d0c0";
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillRect(-0.03, 0, 0.06, 0.3);
      }
      ctx.restore();
      ctx.fillStyle = "#5c4430";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.25, 0.05, 0, 7); ctx.fill();
      break;
    }
    case "monument": {
      ctx.fillStyle = "#8d929a";
      ctx.beginPath();
      ctx.moveTo(x + 0.32, y + 0.9); ctx.lineTo(x + 0.4, y + 0.08); ctx.lineTo(x + 0.6, y + 0.08); ctx.lineTo(x + 0.68, y + 0.9);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.2)";
      ctx.fillRect(x + 0.4, y + 0.08, 0.06, 0.8);
      const gl = 0.3 + Math.sin(time * 2 + o.id) * 0.15;
      ctx.fillStyle = `rgba(232,192,91,${gl.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.2, 0.08, 0, 7); ctx.fill();
      break;
    }
    case "lighthouse": {
      ctx.fillStyle = "#d8dde4";
      ctx.fillRect(x + 0.36, y + 0.2, 0.28, 0.7);
      ctx.fillStyle = "#c94f42";
      ctx.fillRect(x + 0.36, y + 0.35, 0.28, 0.14); ctx.fillRect(x + 0.36, y + 0.63, 0.28, 0.14);
      ctx.fillStyle = "#4a4f57";
      ctx.fillRect(x + 0.32, y + 0.1, 0.36, 0.12);
      const beam = (time * 0.8 + o.id) % (Math.PI * 2);
      ctx.save();
      ctx.translate(x + 0.5, y + 0.16);
      ctx.rotate(beam);
      ctx.fillStyle = "rgba(240,230,170,0.35)";
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(2.4, -0.3); ctx.lineTo(2.4, 0.3); ctx.closePath(); ctx.fill();
      ctx.restore();
      break;
    }
    case "trap": {
      ctx.fillStyle = "#5c4430";
      ctx.fillRect(x + 0.2, y + 0.45, 0.6, 0.3);
      ctx.fillStyle = "#8d929a";
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(x + 0.26 + i * 0.15, y + 0.45); ctx.lineTo(x + 0.3 + i * 0.15, y + 0.3); ctx.lineTo(x + 0.34 + i * 0.15, y + 0.45);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case "trapIED": {
      ctx.fillStyle = "#5c4430";
      ctx.fillRect(x + 0.25, y + 0.45, 0.5, 0.3);
      ctx.fillStyle = "#c9705b";
      ctx.fillRect(x + 0.42, y + 0.32, 0.16, 0.16);
      const bl = Math.sin(time * 5 + o.id) > 0;
      ctx.fillStyle = bl ? "#ff6b50" : "#7a2e24";
      ctx.fillRect(x + 0.47, y + 0.37, 0.06, 0.06);
      break;
    }
    case "turret": {
      ctx.fillStyle = "#5c6068";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.6, 0.26, 0, 7); ctx.fill();
      ctx.save();
      ctx.translate(x + 0.5, y + 0.6);
      ctx.rotate(o.angle ?? 0);
      ctx.fillStyle = "#8d929a";
      ctx.fillRect(0, -0.05, 0.42, 0.1);
      ctx.restore();
      ctx.fillStyle = "#aebfd0";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.6, 0.12, 0, 7); ctx.fill();
      break;
    }
    case "totem": {
      const glow = 0.5 + Math.sin(time * 2.2) * 0.2;
      ctx.fillStyle = `rgba(232,192,91,${(glow * 0.25).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.4, 0.42, 0, 7); ctx.fill();
      ctx.fillStyle = "#6b4a2c";
      ctx.fillRect(x + 0.41, y + 0.1, 0.18, 0.8);
      ctx.fillStyle = "#e8c05b";
      ctx.beginPath();
      ctx.moveTo(x + 0.5, y + 0.06); ctx.lineTo(x + 0.64, y + 0.2);
      ctx.lineTo(x + 0.5, y + 0.34); ctx.lineTo(x + 0.36, y + 0.2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#c94f42"; ctx.fillRect(x + 0.43, y + 0.42, 0.14, 0.1);
      ctx.fillStyle = "#8fb565"; ctx.fillRect(x + 0.43, y + 0.58, 0.14, 0.1);
      ctx.fillStyle = "#4a6b96"; ctx.fillRect(x + 0.43, y + 0.74, 0.14, 0.09);
      // pastilles de niveau
      const lv = o.level ?? 1;
      for (let i = 0; i < lv; i++) {
        ctx.fillStyle = "#e8c05b";
        ctx.fillRect(x + 0.3 + i * 0.15, y + 0.92, 0.09, 0.06);
      }
      break;
    }
    case "watchtower": {
      ctx.fillStyle = "#5c4430";
      ctx.fillRect(x + 0.2, y + 0.8, 0.1, 0.15); ctx.fillRect(x + 0.7, y + 0.8, 0.1, 0.15);
      ctx.fillRect(x + 0.3, y + 0.25, 0.08, 0.6); ctx.fillRect(x + 0.62, y + 0.25, 0.08, 0.6);
      ctx.fillStyle = "#6b4a2c";
      ctx.fillRect(x + 0.16, y + 0.2, 0.68, 0.16);
      ctx.fillStyle = "#8a6a4a";
      ctx.fillRect(x + 0.2, y + 0.1, 0.6, 0.12);
      const fl = Math.sin(time * 6 + o.id) * 0.03;
      ctx.fillStyle = "#7fd9c9";
      ctx.beginPath();
      ctx.moveTo(x + 0.5, y + 0.02); ctx.lineTo(x + 0.72 + fl, y + 0.08); ctx.lineTo(x + 0.5, y + 0.14);
      ctx.closePath(); ctx.fill();
      const lv = o.level ?? 1;
      for (let i = 0; i < lv; i++) {
        ctx.fillStyle = "#7fd9c9";
        ctx.fillRect(x + 0.3 + i * 0.15, y + 0.92, 0.09, 0.06);
      }
      break;
    }
    default: break;
  }
}

/* ---------------- animaux ---------------- */
function drawAnimal(ctx: CanvasRenderingContext2D, p: Pawn, time: number, selected: boolean) {
  if (!p.species) return;
  const def = ANIMAL_DEFS[p.species];
  const x = p.fx, y = p.fy, sz = def.size;
  const dir = p.px <= p.fx ? 1 : -1;
  const step = p.path ? Math.sin(p.walk * 10) : 0;
  const cy = y + 0.52;

  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.82, 0.32 * sz, 0.09 * sz, 0, 0, 7); ctx.fill();

  ctx.fillStyle = def.body;
  const lw = 0.07 * sz;
  ctx.fillRect(x + 0.5 - 0.24 * sz + step * 0.05, cy + 0.02, lw, 0.22 * sz);
  ctx.fillRect(x + 0.5 + 0.17 * sz - step * 0.05, cy + 0.02, lw, 0.22 * sz);
  ctx.fillRect(x + 0.5 - 0.1 * sz - step * 0.05, cy + 0.02, lw, 0.19 * sz);
  ctx.fillRect(x + 0.5 + 0.04 * sz + step * 0.05, cy + 0.02, lw, 0.19 * sz);

  ctx.beginPath(); ctx.ellipse(x + 0.5, cy - 0.06, 0.34 * sz, 0.19 * sz, 0, 0, 7); ctx.fill();
  ctx.fillStyle = def.belly;
  ctx.beginPath(); ctx.ellipse(x + 0.5, cy - 0.01, 0.25 * sz, 0.1 * sz, 0, 0, 7); ctx.fill();

  ctx.fillStyle = def.body;
  ctx.beginPath(); ctx.arc(x + 0.5 - dir * 0.36 * sz, cy - 0.12, 0.07 * sz, 0, 7); ctx.fill();

  const hx = x + 0.5 + dir * 0.36 * sz;
  const hy = cy - 0.18 - (p.species === "cerf" ? 0.1 : 0);
  ctx.beginPath(); ctx.arc(hx, hy, 0.13 * sz, 0, 7); ctx.fill();

  if (p.species === "lievre") {
    ctx.fillRect(hx - 0.05 * sz, hy - 0.26 * sz, 0.035 * sz, 0.16 * sz);
    ctx.fillRect(hx + 0.015 * sz, hy - 0.26 * sz, 0.035 * sz, 0.16 * sz);
  }
  if (p.species === "cerf") {
    ctx.strokeStyle = def.body;
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    ctx.moveTo(hx - 0.02 * sz, hy - 0.1 * sz); ctx.lineTo(hx + 0.05 * sz, hy - 0.32 * sz);
    ctx.moveTo(hx + 0.01 * sz, hy - 0.22 * sz); ctx.lineTo(hx + 0.11 * sz, hy - 0.27 * sz);
    ctx.moveTo(hx + 0.03 * sz, hy - 0.28 * sz); ctx.lineTo(hx - 0.03 * sz, hy - 0.36 * sz);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  if (p.species === "loup" || p.species === "ours") {
    ctx.beginPath(); ctx.arc(hx - 0.08 * sz, hy - 0.11 * sz, 0.045 * sz, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(hx + 0.08 * sz, hy - 0.11 * sz, 0.045 * sz, 0, 7); ctx.fill();
  }
  if (p.species === "sanglier") {
    ctx.fillStyle = "#e8e2d0";
    ctx.fillRect(hx + dir * 0.1 * sz, hy + 0.02 * sz, 0.05 * sz, 0.03 * sz);
  }

  ctx.fillStyle = "#1d1a16";
  ctx.fillRect(hx + dir * 0.05 * sz, hy - 0.035 * sz, 0.03 * sz, 0.03 * sz);

  if (p.hp < p.maxHp) {
    const w = 0.8 * sz;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(x + 0.5 - w / 2, cy - 0.5 * sz, w, 0.07);
    ctx.fillStyle = p.hp / p.maxHp > 0.5 ? "#8fb565" : "#e0b23e";
    ctx.fillRect(x + 0.5 - w / 2, cy - 0.5 * sz, w * Math.max(0, p.hp / p.maxHp), 0.07);
  }
  if (selected) {
    ctx.strokeStyle = "#e8c05b";
    ctx.lineWidth = 0.06;
    ctx.beginPath(); ctx.arc(x + 0.5, y + 0.55, 0.45 * sz + 0.1, 0, 7); ctx.stroke();
    ctx.lineWidth = 1;
  }
  void time;
}

/* ---------------- colons ---------------- */
const SKINS = ["#e8b98a", "#d9a06b", "#c68863", "#a9714b", "#8d5a3b", "#f0c9a0"];
const SHIRTS = ["#b4543c", "#3f7d5c", "#4a6b96", "#b08a3e", "#7c4f77", "#5c8a8a", "#8a5c3c", "#a06a2e", "#617245", "#994f43"];
const HAIRS = ["#3a2a1e", "#5c3d24", "#8a6a3e", "#222", "#b8b0a0", "#7a3b24", "#d8c070"];
const hash3 = (n: number, salt: number) => {
  const v = Math.sin(n * 91.7 + salt * 47.3) * 24634.63;
  return v - Math.floor(v);
};

function drawPawn(ctx: CanvasRenderingContext2D, p: Pawn, time: number, selected: boolean) {
  if (p.team === "animal") { drawAnimal(ctx, p, time, selected); return; }
  const x = p.fx, y = p.fy;
  const child = p.age < 16;
  const sc = child ? 0.55 + 0.45 * Math.min(1, p.age / 16) : 1;
  const bob = p.path ? Math.sin(p.walk * 9) * 0.04 * sc : 0;
  const cy = y + 0.5 + bob;
  const skin = SKINS[p.seed % SKINS.length];
  const shirt = SHIRTS[(p.seed >> 3) % SHIRTS.length];
  const hair = HAIRS[(p.seed >> 6) % HAIRS.length];

  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.86, 0.22 * sc, 0.07 * sc, 0, 0, 7); ctx.fill();

  const legSwing = p.path ? Math.sin(p.walk * 9) * 0.07 * sc : 0;
  ctx.fillStyle = "#3a3630";
  ctx.fillRect(x + 0.4 - legSwing, cy + 0.1 * sc, 0.08 * sc, 0.26 * sc);
  ctx.fillRect(x + 0.52 + legSwing, cy + 0.1 * sc, 0.08 * sc, 0.26 * sc);

  ctx.fillStyle = shirt;
  ctx.fillRect(x + 0.5 - 0.16 * sc, cy - 0.18 * sc, 0.32 * sc, 0.32 * sc);
  if (p.pregnant !== null) {
    ctx.fillStyle = shirt;
    ctx.beginPath(); ctx.arc(x + 0.5, cy + 0.02 * sc, 0.17 * sc, 0, 7); ctx.fill();
  }
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(x + 0.5, cy - 0.3 * sc, 0.13 * sc, 0, 7); ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath(); ctx.arc(x + 0.5, cy - 0.34 * sc, 0.12 * sc, Math.PI, 0); ctx.fill();
  if (p.sex === "F") ctx.fillRect(x + 0.5 - 0.13 * sc, cy - 0.34 * sc, 0.05 * sc, 0.16 * sc);

  if (p.carry && p.carry.res) {
    ctx.fillStyle = p.carry.res === "flower" ? "#c98fc9" : RES_INFO[p.carry.res as Res]?.color ?? "#d9c08a";
    ctx.fillRect(x + 0.36, cy - 0.52 * sc, 0.28 * sc, 0.2 * sc);
  }

  if (p.hp < p.maxHp) {
    const w = 0.7 * sc;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(x + 0.5 - w / 2, cy - 0.62 * sc, w, 0.08);
    ctx.fillStyle = p.hp / p.maxHp > 0.5 ? "#8fb565" : "#e0b23e";
    ctx.fillRect(x + 0.5 - w / 2, cy - 0.62 * sc, w * Math.max(0, p.hp / p.maxHp), 0.08);
  }
  if (selected) {
    ctx.strokeStyle = "#e8c05b";
    ctx.lineWidth = 0.06;
    ctx.beginPath(); ctx.arc(x + 0.5, y + 0.55, 0.5 * sc, 0, 7); ctx.stroke();
    ctx.lineWidth = 1;
  }
}

/* ---------------- rendu principal ---------------- */
export function renderGame(ctx: CanvasRenderingContext2D, s: GameState, view: View, ui: RenderUI) {
  const { camX, camY, zoom, w, h, time } = view;
  ensureTerrain(s);
  ensureObjects(s);

  const shx = s.shake > 0 ? (Math.random() - 0.5) * s.shake * 14 : 0;
  const shy = s.shake > 0 ? (Math.random() - 0.5) * s.shake * 14 : 0;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#0a0b0e";
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(shx, shy);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  const x0 = Math.max(0, Math.floor(camX) - 1), y0 = Math.max(0, Math.floor(camY) - 1);
  const x1 = Math.min(MAP_W - 1, Math.ceil(camX + w / zoom) + 1);
  const y1 = Math.min(MAP_H - 1, Math.ceil(camY + h / zoom) + 1);

  ctx.drawImage(terrainCanvas!, 0, 0);
  ctx.drawImage(objCanvas!, 0, 0);

  // traces au sol
  for (const t of s.trails.values()) {
    if (t.x < x0 || t.x > x1 || t.y < y0 || t.y > y1) continue;
    if (!s.seen[idx(t.x, t.y)]) continue;
    const life = t.team === "animal" ? TRAIL_ANIMAL_LIFE : TRAIL_COLONY_LIFE;
    const a = 0.42 * (1 - t.age / life);
    if (a <= 0.02) continue;
    ctx.fillStyle = t.team === "animal" ? `rgba(165,83,63,${a.toFixed(3)})` : `rgba(96,68,40,${a.toFixed(3)})`;
    ctx.fillRect(t.x + 0.33, t.y + 0.42, 0.14, 0.1);
    ctx.fillRect(t.x + 0.53, t.y + 0.56, 0.14, 0.1);
  }

  // cercles de territoire
  for (const o of s.objects.values()) {
    if (o.bp) continue;
    if (o.kind === "totem") {
      const r = TOTEM_RADIUS[Math.min(2, Math.max(0, (o.level ?? 1) - 1))];
      if (o.x < x0 - r || o.x > x1 + r || o.y < y0 - r || o.y > y1 + r) continue;
      ctx.strokeStyle = "rgba(232,192,91,0.34)";
      ctx.lineWidth = 0.07;
      ctx.beginPath(); ctx.arc(o.x + 0.5, o.y + 0.5, r, 0, 7); ctx.stroke();
      ctx.fillStyle = "rgba(232,192,91,0.045)";
      ctx.beginPath(); ctx.arc(o.x + 0.5, o.y + 0.5, r, 0, 7); ctx.fill();
      ctx.lineWidth = 1;
    } else if (o.kind === "watchtower") {
      const r = TOWER_VISION[Math.min(2, Math.max(0, (o.level ?? 1) - 1))];
      if (o.x < x0 - r || o.x > x1 + r || o.y < y0 - r || o.y > y1 + r) continue;
      ctx.strokeStyle = "rgba(127,217,201,0.22)";
      ctx.lineWidth = 0.05;
      ctx.setLineDash([0.4, 0.4]);
      ctx.beginPath(); ctx.arc(o.x + 0.5, o.y + 0.5, r, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 1;
    }
  }

  // objets détaillés (zoom suffisant)
  if (zoom >= 15) {
    for (const o of s.objects.values()) {
      if (o.x < x0 || o.x > x1 || o.y < y0 || o.y > y1) continue;
      drawObj(ctx, o, time, s);
    }
  }

  // pions
  const sorted = [...s.pawns].sort((a, b) => a.fy - b.fy);
  for (const p of sorted) {
    if (p.fx < x0 - 1 || p.fx > x1 + 1 || p.fy < y0 - 1 || p.fy > y1 + 1) continue;
    if (p.team === "animal" && !s.seen[idx(Math.max(0, Math.min(MAP_W - 1, Math.round(p.fx))), Math.max(0, Math.min(MAP_H - 1, Math.round(p.fy))))]) continue;
    drawPawn(ctx, p, time, ui.selectedId === p.id);
  }

  // trains
  for (const tr of s.trains) {
    if (tr.fx < x0 - 2 || tr.fx > x1 + 2 || tr.fy < y0 - 2 || tr.fy > y1 + 2) continue;
    const n = tr.path && tr.pi < tr.path.length ? tr.path[tr.pi] : null;
    const dirX = n ? (n.x - tr.fx >= 0 ? 1 : -1) : 1;
    const bob = tr.state === "travel" ? Math.sin(tr.walk * 3) * 0.015 : 0;
    // wagon de marchandises
    const wx = tr.fx + 0.5 - dirX * 0.95;
    ctx.fillStyle = "#6e5138";
    ctx.fillRect(wx - 0.3, tr.fy + 0.3 + bob, 0.6, 0.34);
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(wx - 0.3, tr.fy + 0.3 + bob, 0.6, 0.06);
    if (tr.cargo.length > 0) {
      ctx.fillStyle = "#b98542";
      ctx.fillRect(wx - 0.24, tr.fy + 0.2 + bob, 0.48, 0.12);
    }
    // locomotive
    ctx.fillStyle = "#7c3226";
    ctx.fillRect(tr.fx + 0.14, tr.fy + 0.26 + bob, 0.72, 0.42);
    ctx.fillStyle = "#5c241b";
    ctx.fillRect(dirX > 0 ? tr.fx + 0.68 : tr.fx + 0.14, tr.fy + 0.26 + bob, 0.18, 0.42);
    ctx.fillStyle = "#2c2c30";
    ctx.fillRect(tr.fx + 0.32, tr.fy + 0.1 + bob, 0.14, 0.18);
    ctx.fillStyle = "#e8c05b";
    ctx.fillRect(dirX > 0 ? tr.fx + 0.56 : tr.fx + 0.3, tr.fy + 0.34 + bob, 0.14, 0.12);
    ctx.fillStyle = "#1c1a18";
    for (const rx of [0.26, 0.5, 0.74]) {
      ctx.beginPath(); ctx.arc(tr.fx + rx, tr.fy + 0.72, 0.09, 0, 7); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(wx - 0.16, tr.fy + 0.72, 0.08, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(wx + 0.16, tr.fy + 0.72, 0.08, 0, 7); ctx.fill();
  }

  // particules
  for (const pt of s.particles) {
    const a = 1 - pt.life / pt.maxLife;
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / zoom / 2, pt.y - pt.size / zoom / 2, pt.size / zoom, pt.size / zoom);
  }
  ctx.globalAlpha = 1;

  // surbrillance survol / construction / démolition
  if (ui.hover) {
    const { x, y } = ui.hover;
    if (ui.build) {
      const def = BUILD_DEFS[ui.build];
      const occupied = s.tileObj.has(`${x},${y}`) || !terrainWalkableIdx(s, x, y);
      const fogged = !s.seen[idx(x, y)];
      const bad = occupied || fogged;
      ctx.fillStyle = bad ? "rgba(217,93,74,0.4)" : "rgba(143,181,101,0.4)";
      ctx.fillRect(x, y, 1, 1);
      ctx.strokeStyle = bad ? "#d95d4a" : "#8fb565";
      ctx.lineWidth = 0.06;
      ctx.strokeRect(x + 0.03, y + 0.03, 0.94, 0.94);
      ctx.lineWidth = 1;
      // aperçu du cercle pour totem / mirador
      if (!bad && (ui.build === "totem" || ui.build === "watchtower")) {
        const r = ui.build === "totem" ? TOTEM_RADIUS[0] : TOWER_VISION[0];
        ctx.strokeStyle = ui.build === "totem" ? "rgba(232,192,91,0.5)" : "rgba(127,217,201,0.5)";
        ctx.lineWidth = 0.05;
        ctx.beginPath(); ctx.arc(x + 0.5, y + 0.5, r, 0, 7); ctx.stroke();
        ctx.lineWidth = 1;
      }
      void def;
    } else if (ui.demolish) {
      ctx.fillStyle = "rgba(217,93,74,0.35)";
      ctx.fillRect(x, y, 1, 1);
      ctx.strokeStyle = "#d95d4a";
      ctx.lineWidth = 0.06;
      ctx.strokeRect(x + 0.03, y + 0.03, 0.94, 0.94);
      ctx.lineWidth = 1;
    } else {
      ctx.strokeStyle = "rgba(232,226,208,0.5)";
      ctx.lineWidth = 0.05;
      ctx.strokeRect(x + 0.02, y + 0.02, 0.96, 0.96);
      ctx.lineWidth = 1;
    }
  }
  if (ui.selTile) {
    ctx.strokeStyle = "#e8c05b";
    ctx.lineWidth = 0.08;
    ctx.strokeRect(ui.selTile.x + 0.02, ui.selTile.y + 0.02, 0.96, 0.96);
    ctx.lineWidth = 1;
  }

  // brouillard de guerre
  ensureFog(s);
  ctx.drawImage(fogCanvas!, 0, 0);

  ctx.restore();

  // ---------- éclairage jour/nuit ----------
  const hr = s.hour;
  let dark = 0;
  // cycle jour/nuit : nuit de 22 h à 02 h, crépuscule 20 h–22 h, aube 02 h–04 h
  if (hr >= 20 && hr < 22) dark = (hr - 20) / 2;
  else if (hr >= 22 || hr < 2) dark = 1;
  else if (hr >= 2 && hr < 4) dark = 1 - (hr - 2) / 2;
  else dark = 0;
  dark *= 0.62;
  if (dark > 0.01) {
    if (!lightCanvas) lightCanvas = document.createElement("canvas");
    if (lightCanvas.width !== w || lightCanvas.height !== h) { lightCanvas.width = w; lightCanvas.height = h; }
    const lctx = lightCanvas.getContext("2d")!;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, w, h);
    lctx.fillStyle = `rgba(9,12,30,${dark})`;
    lctx.fillRect(0, 0, w, h);
    lctx.globalCompositeOperation = "destination-out";
    const toScreen = (wx: number, wy: number) => [(wx - camX) * zoom + shx, (wy - camY) * zoom + shy];
    for (const o of s.objects.values()) {
      const def = BUILD_DEFS[o.kind];
      const light = def?.light ?? (o.kind === "campfire" ? 5 : o.kind === "kitchen" ? 6 : 0);
      if (!light || o.bp) continue;
      if (o.x < x0 - 12 || o.x > x1 + 12 || o.y < y0 - 12 || o.y > y1 + 12) continue;
      const flick = o.kind === "campfire" || o.kind === "kitchen" || o.kind === "torch" || o.kind === "forge"
        ? 0.9 + Math.sin(time * 9 + o.id) * 0.1 : 1;
      const [sx, sy] = toScreen(o.x + 0.5, o.y + 0.5);
      const r = light * zoom * flick * 1.35;
      const g = lctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, "rgba(255,255,255,0.95)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      lctx.fillStyle = g;
      lctx.beginPath(); lctx.arc(sx, sy, r, 0, 7); lctx.fill();
    }
    lctx.globalCompositeOperation = "source-over";
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(lightCanvas, 0, 0);
  }

  // flash d'événement
  if (s.flash > 0) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = `rgba(240,178,91,${(s.flash * 0.3).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }
  void TILE;
}

function terrainWalkableIdx(s: GameState, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return false;
  const t = s.terrain[idx(x, y)];
  return t === T.GRASS || t === T.DIRT || t === T.SAND;
}

/* ---------------- minimap ---------------- */
export function renderMinimap(mm: HTMLCanvasElement, s: GameState, view: View) {
  ensureTerrain(s);
  ensureObjects(s);
  ensureFog(s);
  const mctx = mm.getContext("2d")!;
  const sig = `${s.tileObj.size}|${s.nextId}|${s.stockpile.size}|${s.seenVersion}`;
  const S = mm.width;
  const k = S / MAP_W;
  if (!mmCanvas || mmSig !== sig) {
    if (!mmCanvas) { mmCanvas = document.createElement("canvas"); mmCanvas.width = S; mmCanvas.height = S; }
    const c = mmCanvas.getContext("2d")!;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, S, S);
    c.drawImage(terrainCanvas!, 0, 0, S, S);
    c.drawImage(objCanvas!, 0, 0, S, S);
    c.drawImage(fogCanvas!, 0, 0, S, S);
    mmSig = sig;
  }
  mctx.imageSmoothingEnabled = false;
  mctx.clearRect(0, 0, S, S);
  mctx.drawImage(mmCanvas, 0, 0);
  // cercles de camp
  for (const o of s.objects.values()) {
    if (o.bp) continue;
    if (o.kind === "totem") {
      mctx.strokeStyle = "rgba(232,192,91,0.6)";
      mctx.beginPath(); mctx.arc((o.x + 0.5) * k, (o.y + 0.5) * k, TOTEM_RADIUS[Math.min(2, (o.level ?? 1) - 1)] * k, 0, 7); mctx.stroke();
    } else if (o.kind === "watchtower") {
      mctx.strokeStyle = "rgba(127,217,201,0.45)";
      mctx.beginPath(); mctx.arc((o.x + 0.5) * k, (o.y + 0.5) * k, TOWER_VISION[Math.min(2, (o.level ?? 1) - 1)] * k, 0, 7); mctx.stroke();
    }
  }
  for (const p of s.pawns) {
    if (p.team === "animal" && !s.seen[idx(Math.max(0, Math.min(MAP_W - 1, p.x)), Math.max(0, Math.min(MAP_H - 1, p.y)))]) continue;
    mctx.fillStyle = p.team === "animal" ? "#d9b98a" : p.age < 16 ? "#a8d878" : "#ffe9b0";
    mctx.fillRect(p.x * k - 1, p.y * k - 1, 2.4, 2.4);
  }
  mctx.strokeStyle = "rgba(232,226,208,0.8)";
  mctx.lineWidth = 1;
  mctx.strokeRect(view.camX * k, view.camY * k, (view.w / view.zoom) * k, (view.h / view.zoom) * k);
}
