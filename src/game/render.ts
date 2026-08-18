import { ANIMAL_DEFS, BUILD_DEFS, MAP_H, MAP_W, RES_INFO, T, TILE, TOTEM_RADIUS, TOWER_VISION, TRAIL_ANIMAL_LIFE, TRAIL_COLONY_LIFE } from "./types";
import type { GameState, GObj, ObjKind, Pawn, Res } from "./types";
import { consumeTerrainDirty, idx } from "./world";

export interface View { camX: number; camY: number; zoom: number; w: number; h: number; time: number }
export interface RenderUI {
  hover: { x: number; y: number } | null;
  build: string | null;
  demolish: boolean;
  selectedId: number | null;
  selTile: { x: number; y: number } | null;
}

/* ---------------- brouillard de guerre ---------------- */
let fogCanvas: HTMLCanvasElement | null = null;
let fogVersion = -1, fogSeed = -1;
function ensureFog(s: GameState) {
  if (fogCanvas && fogVersion === s.seenVersion && fogSeed === s.seed) return;
  if (!fogCanvas) fogCanvas = document.createElement("canvas");
  fogCanvas.width = MAP_W; fogCanvas.height = MAP_H;
  const fctx = fogCanvas.getContext("2d")!;
  const img = fctx.createImageData(MAP_W, MAP_H);
  const d = img.data;
  for (let i = 0; i < s.seen.length; i++) {
    const o = i * 4;
    if (!s.seen[i]) {
      const n = ((i * 2654435761) >>> 0) % 16;
      d[o] = 8 + n * 0.5; d[o + 1] = 11 + n * 0.5; d[o + 2] = 17 + n * 0.6; d[o + 3] = 247;
    } else d[o + 3] = 0;
  }
  fctx.putImageData(img, 0, 0);
  fogVersion = s.seenVersion; fogSeed = s.seed;
}

/* ---------------- caches ---------------- */
let terrainCanvas: HTMLCanvasElement | null = null;
let terrainForSeed = -1;
let objCanvas: HTMLCanvasElement | null = null;
let objSig = "";
let lightCanvas: HTMLCanvasElement | null = null;
let mmCanvas: HTMLCanvasElement | null = null;
let mmSig = "";

const SKINS = ["#e8b98a", "#d9a06b", "#c68863", "#a9714b", "#8d5a3b", "#f0c9a0"];
const SHIRTS = ["#b4543c", "#3f7d5c", "#4a6b96", "#b08a3e", "#7c4f77", "#5c8a8a", "#8a5c3c", "#a06a2e", "#617245", "#994f43"];
const HAIRS = ["#3a2a1e", "#5c3d24", "#8a6a3e", "#232323", "#b8b0a0", "#7a3b24", "#d8c070"];

const TERRAIN_RGB: [number, number, number][] = [
  [96, 130, 62],   // herbe
  [128, 100, 64],  // terre
  [178, 156, 104], // sable
  [52, 88, 128],   // eau
  [104, 106, 112], // roche
];

/* ---------------- terrain (une fois par partie) ---------------- */
function ensureTerrain(s: GameState) {
  if (terrainCanvas && terrainForSeed === s.seed && !consumeTerrainDirty()) return;
  terrainCanvas = document.createElement("canvas");
  terrainCanvas.width = MAP_W; terrainCanvas.height = MAP_H;
  const tctx = terrainCanvas.getContext("2d")!;
  const img = tctx.createImageData(MAP_W, MAP_H);
  const d = img.data;
  for (let i = 0; i < MAP_W * MAP_H; i++) {
    const t = s.terrain[i];
    const [r, g, b] = TERRAIN_RGB[t] ?? TERRAIN_RGB[0];
    const n = (s.noise[i] - 0.5) * 22;
    const o = i * 4;
    d[o] = r + n; d[o + 1] = g + n; d[o + 2] = b + n * 0.8; d[o + 3] = 255;
  }
  tctx.putImageData(img, 0, 0);
  terrainForSeed = s.seed;
  objSig = "";
  mmSig = "";
}

/* ---------------- couche objets statiques ---------------- */
const ANIM_KINDS = new Set<ObjKind>([
  "tree", "campfire", "torch", "lamp", "turret", "windmill", "plot", "greenhouse",
  "lighthouse", "forge", "bush", "kitchen", "flower", "mine", "vein", "sapling",
]);

const OBJ_COLOR: Partial<Record<ObjKind, string>> = {
  rock: "#8f939b", steel: "#aab8c8", item: "#d9c08a",
  wall: "#8a6a44", stoneWall: "#7d818a", steelWall: "#5f6b7a",
  door: "#6d4f30", steelDoor: "#4c5866",
  trap: "#6d5a3c", trapIED: "#7a5a4a",
  bed: "#7a5a3c", bedroll: "#6d7a4c", bigBed: "#7a5a3c", hospital: "#c8ccd2",
  grave: "#6b665e", corpse: "#8a8578",
  chair: "#8a6a44", recTable: "#7a5f3e",
  well: "#7d818a", workbench: "#8a6a44", school: "#8a7444",
  monument: "#9aa0ab", zone: "#c9a85f", floorWood: "#9c7a4c", stoneFloor: "#8f939b",
};

function ensureObjLayer(s: GameState) {
  const sig = `${s.tileObj.size}|${s.nextId}|${s.stockpile.size}`;
  if (objCanvas && objSig === sig) return;
  if (!objCanvas) { objCanvas = document.createElement("canvas"); objCanvas.width = MAP_W; objCanvas.height = MAP_H; }
  const octx = objCanvas.getContext("2d")!;
  octx.clearRect(0, 0, MAP_W, MAP_H);
  for (const o of s.objects.values()) {
    if (ANIM_KINDS.has(o.kind)) continue;
    if (o.kind === "corpse") {
      octx.fillStyle = "rgba(120,110,100,0.9)";
      octx.fillRect(o.x, o.y, 1, 1);
      continue;
    }
    const c = OBJ_COLOR[o.kind];
    if (!c) continue;
    octx.fillStyle = o.bp ? "rgba(217,151,59,0.45)" : c;
    octx.fillRect(o.x, o.y, 1, 1);
  }
  // zone de stockage : liseré
  octx.fillStyle = "rgba(201,168,95,0.25)";
  for (const key of s.stockpile) {
    const [x, y] = key.split(",").map(Number);
    octx.fillRect(x, y, 1, 1);
  }
  objSig = sig;
  mmSig = "";
}

/* ---------------- sprites animés (par case visible) ---------------- */
function drawAnimatedObj(ctx: CanvasRenderingContext2D, o: GObj, time: number) {
  const x = o.x, y = o.y;
  switch (o.kind) {
    case "tree": {
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.82, 0.3, 0.12, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#6b4a2c";
      ctx.fillRect(x + 0.42, y + 0.45, 0.16, 0.42);
      const sway = Math.sin(time * 1.3 + o.id) * 0.03;
      ctx.fillStyle = "#4f7a3a";
      ctx.beginPath(); ctx.arc(x + 0.5 + sway, y + 0.32, 0.34, 0, 7); ctx.fill();
      ctx.fillStyle = "#5f8f45";
      ctx.beginPath(); ctx.arc(x + 0.36 + sway, y + 0.42, 0.22, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 0.64 + sway, y + 0.4, 0.2, 0, 7); ctx.fill();
      break;
    }
    case "rock": {
      // teinte selon le type de roche
      if (o.stone) {
        const c = RES_INFO[o.stone].color;
        ctx.fillStyle = "rgba(0,0,0,0.15)";
        ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.75, 0.3, 0.1, 0, 0, 7); ctx.fill();
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.moveTo(x + 0.2, y + 0.72); ctx.lineTo(x + 0.35, y + 0.4); ctx.lineTo(x + 0.6, y + 0.36); ctx.lineTo(x + 0.8, y + 0.68); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.2)";
        ctx.beginPath(); ctx.moveTo(x + 0.35, y + 0.4); ctx.lineTo(x + 0.6, y + 0.36); ctx.lineTo(x + 0.52, y + 0.5); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case "vein": {
      const c = o.vein ? RES_INFO[o.vein].color : "#aab8c8";
      ctx.fillStyle = "#5a5f66";
      ctx.beginPath(); ctx.moveTo(x + 0.18, y + 0.75); ctx.lineTo(x + 0.32, y + 0.42); ctx.lineTo(x + 0.62, y + 0.38); ctx.lineTo(x + 0.82, y + 0.7); ctx.closePath(); ctx.fill();
      const gl = 0.6 + Math.sin(time * 2.4 + o.id) * 0.25;
      ctx.fillStyle = c;
      ctx.globalAlpha = gl;
      ctx.fillRect(x + 0.38, y + 0.45, 0.1, 0.16);
      ctx.fillRect(x + 0.52, y + 0.5, 0.08, 0.12);
      ctx.fillRect(x + 0.3, y + 0.58, 0.07, 0.1);
      ctx.globalAlpha = 1;
      break;
    }
    case "mine": {
      ctx.fillStyle = "#4a3b28";
      ctx.fillRect(x + 0.08, y + 0.2, 0.84, 0.66);
      ctx.fillStyle = "#1c1712";
      ctx.beginPath(); ctx.moveTo(x + 0.2, y + 0.86); ctx.lineTo(x + 0.5, y + 0.34); ctx.lineTo(x + 0.8, y + 0.86); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#6b543a";
      ctx.fillRect(x + 0.08, y + 0.2, 0.84, 0.1);
      ctx.fillRect(x + 0.16, y + 0.3, 0.07, 0.56);
      ctx.fillRect(x + 0.77, y + 0.3, 0.07, 0.56);
      break;
    }
    case "sapling": {
      const g = o.growth ?? 0;
      ctx.fillStyle = "#6b4a2c";
      const h = 0.12 + g * 0.4;
      ctx.fillRect(x + 0.47, y + 0.8 - h, 0.06, h);
      ctx.fillStyle = "#5f8f45";
      const r = 0.08 + g * 0.2;
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.78 - h, r, 0, 7); ctx.fill();
      break;
    }
    case "bush": {
      ctx.fillStyle = o.hasBerries ? "#54803f" : "#5d6b45";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.62, 0.26, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 0.32, y + 0.7, 0.16, 0, 7); ctx.fill();
      if (o.hasBerries) {
        ctx.fillStyle = "#c94f42";
        ctx.fillRect(x + 0.42, y + 0.55, 0.06, 0.06);
        ctx.fillRect(x + 0.56, y + 0.62, 0.06, 0.06);
        ctx.fillRect(x + 0.34, y + 0.66, 0.06, 0.06);
      }
      break;
    }
    case "flower": {
      ctx.fillStyle = "#4f7a3a";
      ctx.fillRect(x + 0.47, y + 0.55, 0.06, 0.25);
      if (o.hasBerries) {
        const cols = ["#d97b6c", "#e8c05b", "#c98fc9"];
        const c = cols[o.id % 3];
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(x + 0.5, y + 0.48, 0.12, 0, 7); ctx.fill();
        ctx.fillStyle = "#e8d070";
        ctx.fillRect(x + 0.47, y + 0.45, 0.06, 0.06);
      }
      break;
    }
    case "campfire":
    case "kitchen": {
      const big = o.kind === "kitchen";
      if (big) {
        ctx.fillStyle = "#6e6259";
        ctx.fillRect(x + 0.12, y + 0.5, 0.76, 0.34);
        ctx.fillStyle = "#4c423a";
        ctx.fillRect(x + 0.2, y + 0.42, 0.6, 0.12);
      } else {
        ctx.fillStyle = "#5a4632";
        ctx.fillRect(x + 0.2, y + 0.72, 0.6, 0.1);
        ctx.fillRect(x + 0.3, y + 0.66, 0.4, 0.1);
      }
      if (!o.bp) {
        const f = Math.sin(time * 9 + o.id) * 0.5 + 0.5;
        const fy = big ? 0.42 : 0.62;
        ctx.fillStyle = "#e2582e";
        ctx.beginPath(); ctx.moveTo(x + 0.3, y + fy); ctx.quadraticCurveTo(x + 0.5, y + fy - 0.34 - f * 0.1, x + 0.7, y + fy); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#f0a03c";
        ctx.beginPath(); ctx.moveTo(x + 0.38, y + fy); ctx.quadraticCurveTo(x + 0.5, y + fy - 0.22 - f * 0.08, x + 0.62, y + fy); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#f8d878";
        ctx.fillRect(x + 0.46, y + fy - 0.1, 0.08, 0.1);
      }
      break;
    }
    case "torch": {
      ctx.fillStyle = "#5a4632";
      ctx.fillRect(x + 0.46, y + 0.4, 0.08, 0.45);
      if (!o.bp) {
        const f = Math.sin(time * 11 + o.id) * 0.5 + 0.5;
        ctx.fillStyle = "#f0a03c";
        ctx.beginPath(); ctx.arc(x + 0.5, y + 0.34 - f * 0.04, 0.12, 0, 7); ctx.fill();
        ctx.fillStyle = "#f8d878";
        ctx.fillRect(x + 0.46, y + 0.28, 0.07, 0.08);
      }
      break;
    }
    case "lamp": {
      ctx.fillStyle = "#4c5866";
      ctx.fillRect(x + 0.46, y + 0.3, 0.08, 0.55);
      ctx.fillStyle = "#3a4552";
      ctx.fillRect(x + 0.36, y + 0.24, 0.28, 0.14);
      if (!o.bp) {
        ctx.fillStyle = "#f8d878";
        ctx.fillRect(x + 0.42, y + 0.27, 0.16, 0.08);
      }
      break;
    }
    case "turret": {
      ctx.fillStyle = "#4c5866";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.55, 0.3, 0, 7); ctx.fill();
      ctx.fillStyle = "#39434e";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.5, 0.2, 0, 7); ctx.fill();
      const a = o.angle ?? 0;
      ctx.strokeStyle = "#2c343d";
      ctx.lineWidth = 0.12;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, y + 0.5);
      ctx.lineTo(x + 0.5 + Math.cos(a) * 0.42, y + 0.5 + Math.sin(a) * 0.42);
      ctx.stroke();
      ctx.lineWidth = 1;
      break;
    }
    case "windmill": {
      ctx.fillStyle = "#8a7a5c";
      ctx.beginPath();
      ctx.moveTo(x + 0.32, y + 0.9); ctx.lineTo(x + 0.44, y + 0.3);
      ctx.lineTo(x + 0.56, y + 0.3); ctx.lineTo(x + 0.68, y + 0.9);
      ctx.closePath(); ctx.fill();
      const a = o.bp ? 0 : time * 1.6;
      ctx.strokeStyle = "#c9b37e";
      ctx.lineWidth = 0.08;
      for (let i = 0; i < 4; i++) {
        const aa = a + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(x + 0.5, y + 0.28);
        ctx.lineTo(x + 0.5 + Math.cos(aa) * 0.4, y + 0.28 + Math.sin(aa) * 0.4);
        ctx.stroke();
      }
      ctx.lineWidth = 1;
      ctx.fillStyle = "#5a4a30";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.28, 0.07, 0, 7); ctx.fill();
      break;
    }
    case "lighthouse": {
      ctx.fillStyle = "#d8d2c4";
      ctx.fillRect(x + 0.34, y + 0.2, 0.32, 0.68);
      ctx.fillStyle = "#b4543c";
      ctx.fillRect(x + 0.34, y + 0.34, 0.32, 0.12);
      ctx.fillRect(x + 0.34, y + 0.58, 0.32, 0.12);
      ctx.fillStyle = "#3a4552";
      ctx.fillRect(x + 0.3, y + 0.1, 0.4, 0.12);
      if (!o.bp) {
        const f = Math.sin(time * 3 + o.id) * 0.5 + 0.5;
        ctx.fillStyle = `rgba(248,216,120,${0.5 + f * 0.5})`;
        ctx.fillRect(x + 0.4, y + 0.12, 0.2, 0.08);
      }
      break;
    }
    case "forge": {
      ctx.fillStyle = "#5c564e";
      ctx.fillRect(x + 0.15, y + 0.5, 0.7, 0.34);
      ctx.fillStyle = "#3a352e";
      ctx.fillRect(x + 0.2, y + 0.3, 0.26, 0.24);
      if (!o.bp) {
        const f = Math.sin(time * 8 + o.id) * 0.5 + 0.5;
        ctx.fillStyle = `rgba(240,140,60,${0.6 + f * 0.4})`;
        ctx.fillRect(x + 0.24, y + 0.36, 0.18, 0.14);
      }
      ctx.fillStyle = "#8f939b";
      ctx.fillRect(x + 0.56, y + 0.42, 0.22, 0.08);
      break;
    }
    case "plot":
    case "greenhouse": {
      const gh = o.kind === "greenhouse";
      if (!o.bp) {
        ctx.fillStyle = gh ? "#5a4a34" : "#6d5436";
        ctx.fillRect(x + 0.04, y + 0.04, 0.92, 0.92);
        ctx.fillStyle = "#54402a";
        for (let i = 0; i < 3; i++) ctx.fillRect(x + 0.08, y + 0.16 + i * 0.28, 0.84, 0.07);
        const st = o.plotState ?? 0;
        if (st >= 1) {
          const g = o.growth ?? 0;
          ctx.fillStyle = st === 2 ? "#e0b23e" : `rgb(${90 + g * 40},${130 + g * 60},60)`;
          const h = 0.1 + g * 0.16;
          for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) {
              const px = x + 0.16 + j * 0.28, py = y + 0.2 + i * 0.28;
              ctx.fillRect(px, py - h, 0.08, h);
              if (st === 2) { ctx.fillRect(px - 0.04, py - h, 0.16, 0.06); }
            }
          }
        }
        if (gh) {
          ctx.strokeStyle = "rgba(160,210,220,0.7)";
          ctx.strokeRect(x + 0.04, y + 0.04, 0.92, 0.92);
          ctx.beginPath(); ctx.moveTo(x + 0.04, y + 0.04); ctx.lineTo(x + 0.96, y + 0.96); ctx.stroke();
        }
      }
      break;
    }
    default: break;
  }
}

/* ---------------- bâtiments statiques détaillés ---------------- */
function drawStaticObj(ctx: CanvasRenderingContext2D, o: GObj) {
  const x = o.x, y = o.y;
  const bp = !!o.bp;
  const wallColor = o.kind === "stoneWall" ? "#7d818a" : o.kind === "steelWall" ? "#5f6b7a" : "#8a6a44";
  switch (o.kind) {
    case "wall": case "stoneWall": case "steelWall": {
      ctx.fillStyle = bp ? "rgba(217,151,59,0.35)" : wallColor;
      ctx.fillRect(x + 0.03, y + 0.03, 0.94, 0.94);
      if (!bp) {
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        ctx.fillRect(x + 0.03, y + 0.72, 0.94, 0.25);
        ctx.fillStyle = "rgba(255,255,255,0.12)";
        ctx.fillRect(x + 0.03, y + 0.03, 0.94, 0.1);
        if (o.kind !== "wall") {
          ctx.fillStyle = "rgba(0,0,0,0.25)";
          ctx.fillRect(x + 0.48, y + 0.03, 0.04, 0.94);
        }
      }
      break;
    }
    case "door": case "steelDoor": {
      const steel = o.kind === "steelDoor";
      ctx.fillStyle = bp ? "rgba(217,151,59,0.35)" : steel ? "#4c5866" : "#6d4f30";
      ctx.fillRect(x + 0.14, y + 0.1, 0.72, 0.8);
      if (!bp) {
        ctx.fillStyle = steel ? "#5f6b7a" : "#7d5c38";
        ctx.fillRect(x + 0.2, y + 0.16, 0.6, 0.68);
        ctx.fillStyle = "#e8c05b";
        ctx.fillRect(x + 0.66, y + 0.46, 0.08, 0.08);
      }
      break;
    }
    case "floorWood": {
      ctx.fillStyle = "#9c7a4c";
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = "rgba(0,0,0,0.15)";
      ctx.fillRect(x, y + 0.3, 1, 0.05);
      ctx.fillRect(x, y + 0.64, 1, 0.05);
      break;
    }
    case "stoneFloor": {
      ctx.fillStyle = "#8f939b";
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      ctx.fillRect(x + 0.48, y, 0.04, 1);
      ctx.fillRect(x, y + 0.48, 1, 0.04);
      break;
    }
    case "totem": {
      ctx.fillStyle = bp ? "rgba(217,151,59,0.35)" : "#6b4a2c";
      ctx.fillRect(x + 0.41, y + 0.1, 0.18, 0.8);
      if (!bp) {
        ctx.fillStyle = "#e8c05b";
        ctx.beginPath();
        ctx.moveTo(x + 0.5, y + 0.1); ctx.lineTo(x + 0.63, y + 0.22);
        ctx.lineTo(x + 0.5, y + 0.34); ctx.lineTo(x + 0.37, y + 0.22);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#c94f42";
        ctx.fillRect(x + 0.43, y + 0.42, 0.14, 0.1);
        ctx.fillStyle = "#8fb565";
        ctx.fillRect(x + 0.43, y + 0.58, 0.14, 0.1);
        ctx.fillStyle = "#4a6b96";
        ctx.fillRect(x + 0.43, y + 0.74, 0.14, 0.09);
      }
      break;
    }
    case "watchtower": {
      if (bp) { ctx.fillStyle = "rgba(217,151,59,0.35)"; ctx.fillRect(x + 0.2, y + 0.3, 0.6, 0.6); break; }
      // pieds
      ctx.fillStyle = "#5c4022";
      ctx.fillRect(x + 0.22, y + 0.4, 0.1, 0.55);
      ctx.fillRect(x + 0.68, y + 0.4, 0.1, 0.55);
      ctx.fillRect(x + 0.32, y + 0.55, 0.07, 0.4);
      ctx.fillRect(x + 0.61, y + 0.55, 0.07, 0.4);
      // plateforme
      ctx.fillStyle = "#7a5a34";
      ctx.fillRect(x + 0.14, y + 0.32, 0.72, 0.14);
      // cabine
      ctx.fillStyle = "#8a6a42";
      ctx.fillRect(x + 0.28, y + 0.14, 0.44, 0.2);
      ctx.fillStyle = "#2c2016";
      ctx.fillRect(x + 0.36, y + 0.18, 0.28, 0.1);
      // toit
      ctx.fillStyle = "#4a3420";
      ctx.beginPath();
      ctx.moveTo(x + 0.2, y + 0.14); ctx.lineTo(x + 0.5, y - 0.02); ctx.lineTo(x + 0.8, y + 0.14);
      ctx.closePath(); ctx.fill();
      // lanterne
      ctx.fillStyle = "#f0c95b";
      ctx.fillRect(x + 0.78, y + 0.36, 0.09, 0.1);
      // échelle
      ctx.fillStyle = "#4a3a24";
      ctx.fillRect(x + 0.46, y + 0.46, 0.03, 0.5);
      ctx.fillRect(x + 0.53, y + 0.46, 0.03, 0.5);
      break;
    }
    case "bedroll": {
      ctx.fillStyle = "#6d7a4c";
      ctx.fillRect(x + 0.18, y + 0.12, 0.64, 0.76);
      ctx.fillStyle = "#87955f";
      ctx.fillRect(x + 0.18, y + 0.12, 0.64, 0.18);
      break;
    }
    case "bed": case "bigBed": case "hospital": {
      const wide = o.kind === "bigBed";
      const hosp = o.kind === "hospital";
      ctx.fillStyle = "#5a4632";
      ctx.fillRect(x + 0.1, y + 0.08, wide ? 0.8 : 0.74, 0.84);
      ctx.fillStyle = hosp ? "#d8dde2" : "#8a6a4c";
      ctx.fillRect(x + 0.14, y + 0.12, wide ? 0.72 : 0.66, 0.76);
      ctx.fillStyle = hosp ? "#eef2f5" : "#c9b37e";
      ctx.fillRect(x + 0.14, y + 0.12, wide ? 0.72 : 0.66, 0.22);
      if (wide) {
        ctx.fillStyle = hosp ? "#eef2f5" : "#c9b37e";
        ctx.fillRect(x + 0.14, y + 0.62, 0.72, 0.2);
      }
      if (hosp) {
        ctx.fillStyle = "#c23b2e";
        ctx.fillRect(x + 0.42, y + 0.42, 0.16, 0.06);
        ctx.fillRect(x + 0.47, y + 0.37, 0.06, 0.16);
      }
      break;
    }
    case "grave": {
      ctx.fillStyle = "#6b5f4e";
      ctx.fillRect(x + 0.2, y + 0.24, 0.6, 0.6);
      ctx.fillStyle = "#8a8f96";
      ctx.fillRect(x + 0.38, y + 0.1, 0.24, 0.42);
      ctx.fillRect(x + 0.3, y + 0.2, 0.4, 0.1);
      if (o.occupied) {
        ctx.fillStyle = "#e8c05b";
        ctx.fillRect(x + 0.26, y + 0.66, 0.1, 0.1);
        ctx.fillStyle = "#d97b6c";
        ctx.fillRect(x + 0.62, y + 0.66, 0.1, 0.1);
      }
      break;
    }
    case "corpse": {
      ctx.fillStyle = "rgba(0,0,0,0.2)";
      ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.6, 0.34, 0.18, 0, 0, 7); ctx.fill();
      ctx.fillStyle = o.corpseTeam === "raider" ? "#7a4a42" : "#8a8578";
      ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.55, 0.3, 0.16, 0.3, 0, 7); ctx.fill();
      ctx.fillStyle = "#5c584e";
      ctx.beginPath(); ctx.arc(x + 0.32, y + 0.46, 0.1, 0, 7); ctx.fill();
      break;
    }
    case "chair": {
      ctx.fillStyle = "#8a6a44";
      ctx.fillRect(x + 0.3, y + 0.42, 0.4, 0.1);
      ctx.fillRect(x + 0.32, y + 0.5, 0.06, 0.28);
      ctx.fillRect(x + 0.62, y + 0.5, 0.06, 0.28);
      ctx.fillRect(x + 0.6, y + 0.16, 0.08, 0.3);
      break;
    }
    case "recTable": {
      ctx.fillStyle = "#7a5f3e";
      ctx.fillRect(x + 0.12, y + 0.3, 0.76, 0.4);
      ctx.fillStyle = "#5c4730";
      ctx.fillRect(x + 0.16, y + 0.66, 0.08, 0.2);
      ctx.fillRect(x + 0.76, y + 0.66, 0.08, 0.2);
      ctx.fillStyle = "#d8d2c4";
      ctx.fillRect(x + 0.3, y + 0.4, 0.12, 0.12);
      ctx.fillRect(x + 0.56, y + 0.44, 0.12, 0.12);
      ctx.fillStyle = "#3a352e";
      ctx.fillRect(x + 0.34, y + 0.44, 0.04, 0.04);
      break;
    }
    case "well": {
      ctx.fillStyle = "#7d818a";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.55, 0.34, 0, 7); ctx.fill();
      ctx.fillStyle = "#2c4a66";
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.55, 0.22, 0, 7); ctx.fill();
      ctx.fillStyle = "#5a4632";
      ctx.fillRect(x + 0.2, y + 0.16, 0.6, 0.08);
      break;
    }
    case "workbench": {
      ctx.fillStyle = "#8a6a44";
      ctx.fillRect(x + 0.12, y + 0.4, 0.76, 0.3);
      ctx.fillStyle = "#5c4730";
      ctx.fillRect(x + 0.16, y + 0.68, 0.08, 0.18);
      ctx.fillRect(x + 0.76, y + 0.68, 0.08, 0.18);
      ctx.fillStyle = "#aab8c8";
      ctx.fillRect(x + 0.26, y + 0.32, 0.3, 0.08);
      break;
    }
    case "school": {
      ctx.fillStyle = "#8a7444";
      ctx.fillRect(x + 0.14, y + 0.44, 0.72, 0.32);
      ctx.fillStyle = "#5c4e30";
      ctx.fillRect(x + 0.2, y + 0.74, 0.08, 0.14);
      ctx.fillRect(x + 0.72, y + 0.74, 0.08, 0.14);
      ctx.fillStyle = "#5a4632";
      ctx.fillRect(x + 0.48, y + 0.1, 0.05, 0.36);
      ctx.fillStyle = "#c23b2e";
      ctx.fillRect(x + 0.53, y + 0.1, 0.24, 0.14);
      break;
    }
    case "monument": {
      ctx.fillStyle = "#7d818a";
      ctx.fillRect(x + 0.24, y + 0.7, 0.52, 0.2);
      ctx.fillStyle = "#9aa0ab";
      ctx.beginPath();
      ctx.moveTo(x + 0.34, y + 0.72); ctx.lineTo(x + 0.44, y + 0.08);
      ctx.lineTo(x + 0.56, y + 0.08); ctx.lineTo(x + 0.66, y + 0.72);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#e0b23e";
      ctx.fillRect(x + 0.47, y + 0.3, 0.06, 0.14);
      break;
    }
    case "trap": {
      ctx.fillStyle = "#6d5a3c";
      ctx.fillRect(x + 0.2, y + 0.62, 0.6, 0.14);
      ctx.fillStyle = "#aab8c8";
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x + 0.26 + i * 0.2, y + 0.62);
        ctx.lineTo(x + 0.32 + i * 0.2, y + 0.42);
        ctx.lineTo(x + 0.38 + i * 0.2, y + 0.62);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case "trapIED": {
      ctx.fillStyle = "#5f6b7a";
      ctx.fillRect(x + 0.24, y + 0.5, 0.52, 0.26);
      ctx.fillStyle = "#c23b2e";
      ctx.fillRect(x + 0.44, y + 0.42, 0.12, 0.1);
      break;
    }
    case "zone": {
      ctx.strokeStyle = "rgba(201,168,95,0.65)";
      ctx.setLineDash([0.14, 0.1]);
      ctx.strokeRect(x + 0.05, y + 0.05, 0.9, 0.9);
      ctx.setLineDash([]);
      break;
    }
    case "item": {
      const r = o.res as Res | undefined;
      ctx.fillStyle = r ? RES_INFO[r].color : "#d9c08a";
      ctx.fillRect(x + 0.3, y + 0.42, 0.4, 0.3);
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      ctx.fillRect(x + 0.3, y + 0.42, 0.4, 0.08);
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.font = "0.3px sans-serif";
      break;
    }
    default: break;
  }
  if (bp) {
    const b = o.bp!;
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(x + 0.14, y + 0.78, 0.72, 0.12);
    ctx.fillStyle = "#e8c05b";
    ctx.fillRect(x + 0.16, y + 0.8, 0.68 * Math.min(1, b.work / b.workMax), 0.08);
  }
}

/* ---------------- pions ---------------- */
/* ---------------- animaux (quadrupèdes) ---------------- */
function drawAnimal(ctx: CanvasRenderingContext2D, p: Pawn, time: number, selected: boolean) {
  if (!p.species) return;
  const def = ANIMAL_DEFS[p.species];
  const x = p.fx, y = p.fy, sz = def.size;
  const dir = p.px <= p.fx ? 1 : -1;
  const step = p.path ? Math.sin(p.walk * 10) : 0;
  const cy = y + 0.52;

  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.82, 0.32 * sz, 0.09 * sz, 0, 0, 7); ctx.fill();

  // pattes
  ctx.fillStyle = def.body;
  const lw = 0.07 * sz;
  ctx.fillRect(x + 0.5 - 0.24 * sz + step * 0.05, cy + 0.02, lw, 0.22 * sz);
  ctx.fillRect(x + 0.5 + 0.17 * sz - step * 0.05, cy + 0.02, lw, 0.22 * sz);
  ctx.fillRect(x + 0.5 - 0.1 * sz - step * 0.05, cy + 0.02, lw, 0.19 * sz);
  ctx.fillRect(x + 0.5 + 0.04 * sz + step * 0.05, cy + 0.02, lw, 0.19 * sz);

  // corps + ventre
  ctx.beginPath(); ctx.ellipse(x + 0.5, cy - 0.06, 0.34 * sz, 0.19 * sz, 0, 0, 7); ctx.fill();
  ctx.fillStyle = def.belly;
  ctx.beginPath(); ctx.ellipse(x + 0.5, cy - 0.01, 0.25 * sz, 0.1 * sz, 0, 0, 7); ctx.fill();

  // queue
  ctx.fillStyle = def.body;
  ctx.beginPath(); ctx.arc(x + 0.5 - dir * 0.36 * sz, cy - 0.12, 0.07 * sz, 0, 7); ctx.fill();

  // tête
  const hx = x + 0.5 + dir * 0.36 * sz;
  const hy = cy - 0.18 - (p.species === "cerf" ? 0.1 : 0);
  ctx.beginPath(); ctx.arc(hx, hy, 0.13 * sz, 0, 7); ctx.fill();

  // oreilles / bois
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

  // œil
  ctx.fillStyle = "#1d1a16";
  ctx.fillRect(hx + dir * 0.05 * sz, hy - 0.035 * sz, 0.03 * sz, 0.03 * sz);

  // barre de vie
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

function drawPawn(ctx: CanvasRenderingContext2D, p: Pawn, time: number, selected: boolean) {
  if (p.team === "animal" && p.species) { drawAnimal(ctx, p, time, selected); return; }
  const x = p.fx, y = p.fy;
  const child = p.age < 16;
  const sc = child ? 0.55 + 0.45 * Math.min(1, p.age / 16) : 1;
  const bob = p.path ? Math.sin(p.walk * 9) * 0.04 * sc : 0;
  const cy = y + 0.5 + bob;

  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.86, 0.24 * sc, 0.09 * sc, 0, 0, 7); ctx.fill();

  const skin = SKINS[p.seed % SKINS.length];
  const shirt = SHIRTS[Math.floor(p.seed / 7) % SHIRTS.length];
  const hair = HAIRS[Math.floor(p.seed / 13) % HAIRS.length];

  // jambes
  ctx.fillStyle = "#4a4038";
  const step = p.path ? Math.sin(p.walk * 9) * 0.08 : 0;
  ctx.fillRect(x + 0.36 * sc + (1 - sc) * 0.5, cy + 0.16 * sc, 0.1 * sc, 0.18 * sc + step * sc);
  ctx.fillRect(x + (0.54 + (1 - sc) * 0.5) * sc + (1 - sc) * 0.24, cy + 0.16 * sc, 0.1 * sc, 0.18 * sc - step * sc);

  // corps
  ctx.fillStyle = shirt;
  const bw = 0.4 * sc, bh = (p.pregnant !== null ? 0.4 : 0.34) * sc;
  ctx.fillRect(x + 0.5 - bw / 2, cy - bh + 0.16 * sc, bw, bh);
  if (p.pregnant !== null) {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(x + 0.5, cy + 0.06 * sc, 0.13 * sc, 0, 7); ctx.fill();
    ctx.fillStyle = shirt;
  }

  // tête
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(x + 0.5, cy - 0.3 * sc, 0.17 * sc, 0, 7); ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath(); ctx.arc(x + 0.5, cy - 0.36 * sc, 0.15 * sc, Math.PI, 0); ctx.fill();
  if (p.sex === "F" && !child) {
    ctx.fillRect(x + 0.5 - 0.16 * sc, cy - 0.36 * sc, 0.06 * sc, 0.22 * sc);
    ctx.fillRect(x + 0.5 + 0.1 * sc, cy - 0.36 * sc, 0.06 * sc, 0.22 * sc);
  }

  // cargaison
  if (p.carry && p.carry.res) {
    const r = p.carry.res;
    ctx.fillStyle = r === "flower" ? "#c98fc9" : RES_INFO[r].color;
    ctx.fillRect(x + 0.36, cy - 0.52 * sc, 0.28, 0.2);
  } else if (p.carrying?.kind === "corpse") {
    ctx.fillStyle = "#8a8578";
    ctx.fillRect(x + 0.3, cy - 0.5 * sc, 0.4, 0.16);
  }

  // barre de vie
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
    ctx.beginPath(); ctx.arc(x + 0.5, y + 0.6, 0.42, 0, 7); ctx.stroke();
    ctx.lineWidth = 1;
  }
  void time;
}

/* ---------------- rendu principal ---------------- */
export function renderGame(ctx: CanvasRenderingContext2D, s: GameState, view: View, ui: RenderUI) {
  ensureTerrain(s);
  ensureObjLayer(s);
  const { camX, camY, zoom, w, h, time } = view;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#14181c";
  ctx.fillRect(0, 0, w, h);

  const shx = s.shake > 0 ? (Math.random() - 0.5) * s.shake * 14 : 0;
  const shy = s.shake > 0 ? (Math.random() - 0.5) * s.shake * 14 : 0;

  ctx.save();
  ctx.translate(shx, shy);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  const x0 = Math.max(0, Math.floor(camX) - 1), y0 = Math.max(0, Math.floor(camY) - 1);
  const x1 = Math.min(MAP_W, Math.ceil(camX + w / zoom) + 1), y1 = Math.min(MAP_H, Math.ceil(camY + h / zoom) + 1);

  // terrain
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(terrainCanvas!, 0, 0);
  ctx.drawImage(objCanvas!, 0, 0);

  // ---- traces au sol (colons & animaux) ----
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

  // ---- cercles de territoire : totems (or) & miradors (turquoise) ----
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

  // eau animée
  ctx.fillStyle = "rgba(160,200,235,0.28)";
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (s.terrain[idx(x, y)] !== T.WATER) continue;
      const ph = Math.sin(time * 1.6 + x * 0.7 + y * 1.3);
      if (ph > 0.2) ctx.fillRect(x + 0.15, y + 0.3 + ph * 0.2, 0.5, 0.06);
    }
  }

  // zone de stockage (liseré animé)
  ctx.strokeStyle = `rgba(232,192,91,${0.4 + Math.sin(time * 2.4) * 0.15})`;
  ctx.lineWidth = 0.05;
  for (const key of s.stockpile) {
    const [x, y] = key.split(",").map(Number);
    if (x < x0 || x > x1 || y < y0 || y > y1) continue;
    ctx.strokeRect(x + 0.06, y + 0.06, 0.88, 0.88);
  }
  ctx.lineWidth = 1;

  // objets statiques détaillés + animés (visibles seulement)
  for (const o of s.objects.values()) {
    if (o.x < x0 || o.x > x1 || o.y < y0 || o.y > y1) continue;
    if (ANIM_KINDS.has(o.kind)) { drawAnimatedObj(ctx, o, time); if (o.bp) drawBpBar(ctx, o); }
    else drawStaticObj(ctx, o);
  }

  // pions (triés par y)
  const sorted = [...s.pawns].sort((a, b) => a.fy - b.fy);
  for (const p of sorted) {
    if (p.fx < x0 - 1 || p.fx > x1 + 1 || p.fy < y0 - 1 || p.fy > y1 + 1) continue;
    if (p.team === "animal" && !s.seen[idx(Math.round(p.fx), Math.round(p.fy))]) continue;
    drawPawn(ctx, p, time, ui.selectedId === p.id);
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
      ctx.fillStyle = occupied ? "rgba(217,93,74,0.4)" : "rgba(143,181,101,0.4)";
      ctx.fillRect(x, y, 1, 1);
      ctx.strokeStyle = occupied ? "#d95d4a" : "#8fb565";
      ctx.lineWidth = 0.06;
      ctx.strokeRect(x + 0.03, y + 0.03, 0.94, 0.94);
      ctx.lineWidth = 1;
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

  // objet sélectionné
  if (ui.selTile) {
    ctx.strokeStyle = "#e8c05b";
    ctx.lineWidth = 0.08;
    ctx.strokeRect(ui.selTile.x + 0.02, ui.selTile.y + 0.02, 0.96, 0.96);
    ctx.lineWidth = 1;
  }

  // brouillard de guerre
  ensureFog(s);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(fogCanvas!, 0, 0);

  ctx.restore();

  // ---------- éclairage jour/nuit ----------
  const hr = s.hour;
  let dark = 0;
  if (hr >= 20) dark = Math.min(1, (hr - 20) / 2);
  else if (hr < 6) dark = 1;
  else if (hr < 8) dark = 1 - (hr - 6) / 2;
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
      const r = light * TILE * (zoom / TILE) * flick * 1.35;
      const g = lctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, "rgba(0,0,0,0.95)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      lctx.fillStyle = g;
      lctx.beginPath(); lctx.arc(sx, sy, r, 0, 7); lctx.fill();
    }
    lctx.globalCompositeOperation = "source-over";
    ctx.drawImage(lightCanvas, 0, 0);

    // teinte chaude autour des feux
    ctx.globalCompositeOperation = "overlay";
    for (const o of s.objects.values()) {
      if (o.kind !== "campfire" && o.kind !== "kitchen") continue;
      if (o.bp || o.x < x0 - 8 || o.x > x1 + 8 || o.y < y0 - 8 || o.y > y1 + 8) continue;
      const [sx, sy] = toScreen(o.x + 0.5, o.y + 0.5);
      const r = 4.5 * zoom;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, `rgba(240,160,60,${0.16 * dark * 1.6})`);
      g.addColorStop(1, "rgba(240,160,60,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  // flash d'alerte
  if (s.flash > 0) {
    ctx.fillStyle = `rgba(200,60,40,${s.flash * 0.25})`;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawBpBar(ctx: CanvasRenderingContext2D, o: GObj) {
  if (!o.bp) return;
  const b = o.bp;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(o.x + 0.14, o.y + 0.78, 0.72, 0.12);
  ctx.fillStyle = "#e8c05b";
  ctx.fillRect(o.x + 0.16, o.y + 0.8, 0.68 * Math.min(1, b.work / b.workMax), 0.08);
}

function terrainWalkableIdx(s: GameState, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return false;
  const t = s.terrain[idx(x, y)];
  return t === T.GRASS || t === T.DIRT || t === T.SAND;
}

/* ---------------- minimap ---------------- */
export function renderMinimap(mm: HTMLCanvasElement, s: GameState, view: View) {
  ensureTerrain(s);
  const mctx = mm.getContext("2d")!;
  const sig = `${s.tileObj.size}|${s.nextId}|${s.stockpile.size}|${s.seenVersion}`;
  if (!mmCanvas || mmSig !== sig) {
    if (!mmCanvas) { mmCanvas = document.createElement("canvas"); mmCanvas.width = MAP_W; mmCanvas.height = MAP_H; }
    const c = mmCanvas.getContext("2d")!;
    c.clearRect(0, 0, MAP_W, MAP_H);
    c.drawImage(terrainCanvas!, 0, 0);
    for (const o of s.objects.values()) {
      if (o.kind === "tree") { c.fillStyle = "#3d5f2e"; c.fillRect(o.x, o.y, 1, 1); }
      else if (o.kind === "wall" || o.kind === "stoneWall" || o.kind === "steelWall" || o.kind === "door" || o.kind === "steelDoor") {
        c.fillStyle = "#c9b37e"; c.fillRect(o.x, o.y, 1, 1);
      }
    }
    c.fillStyle = "rgba(232,192,91,0.5)";
    for (const key of s.stockpile) {
      const [x, y] = key.split(",").map(Number);
      c.fillRect(x, y, 1, 1);
    }
    mmSig = sig;
  }
  const S = mm.width;
  const k = S / MAP_W;
  mctx.imageSmoothingEnabled = false;
  mctx.clearRect(0, 0, S, S);
  mctx.drawImage(mmCanvas, 0, 0, S, S);
  for (const p of s.pawns) {
    if (p.team === "animal" && !s.seen[idx(p.x, p.y)]) continue;
    mctx.fillStyle = p.team === "animal" ? "#d9b98a" : p.age < 16 ? "#a8d878" : "#ffe9b0";
    mctx.fillRect(p.x * k - 1, p.y * k - 1, 2.4, 2.4);
  }
  // brouillard sur la minimap
  mctx.fillStyle = "rgba(8,10,16,0.95)";
  for (let y = 0; y < MAP_H; y += 4)
    for (let x = 0; x < MAP_W; x += 4)
      if (!s.seen[idx(x, y)]) mctx.fillRect(x * k, y * k, 4 * k + 0.5, 4 * k + 0.5);
  mctx.strokeStyle = "rgba(232,226,208,0.8)";
  mctx.lineWidth = 1;
  mctx.strokeRect(view.camX * k, view.camY * k, (view.w / view.zoom) * k, (view.h / view.zoom) * k);
}
