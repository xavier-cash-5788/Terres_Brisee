export const TILE = 32;
export const MAP_W = 64;
export const MAP_H = 44;
export const MINS_PER_SEC = 18; // minutes de jeu par seconde réelle à vitesse 1 (1 jour ≈ 80 s)

export const T = { GRASS: 0, DIRT: 1, SAND: 2, WATER: 3, ROCK: 4 } as const;

export type Res = "wood" | "stone" | "food" | "steel" | "herbs";
export const RES_ORDER: Res[] = ["wood", "stone", "food", "steel", "herbs"];
export const RES_INFO: Record<Res, { label: string; color: string; value: number }> = {
  wood: { label: "Bois", color: "#c98d4e", value: 1 },
  stone: { label: "Pierre", color: "#a8adb3", value: 1 },
  food: { label: "Nourriture", color: "#e3b64f", value: 2 },
  steel: { label: "Acier", color: "#8fb3c9", value: 5 },
  herbs: { label: "Herbes", color: "#9ab465", value: 3 },
};

export type ObjKind =
  | "tree" | "rock" | "steel" | "bush" | "flower"
  | "wall" | "door" | "floor" | "bed" | "campfire" | "torch"
  | "plot" | "trap" | "turret" | "item";

export type BuildKind =
  | "zone" | "wall" | "door" | "floor" | "bed"
  | "campfire" | "torch" | "plot" | "trap" | "turret";

export interface BuildDef {
  label: string;
  desc: string;
  cost: Partial<Record<Res, number>>;
  hp: number;
  block: boolean;
  paint: boolean;
  cat: "ordres" | "structures" | "mobilier" | "production" | "defense";
  work: number; // secondes de travail de construction
}

export const BUILD_DEFS: Record<BuildKind, BuildDef> = {
  zone: { label: "Zone de stockage", desc: "Les ressources récoltées y sont entreposées.", cost: {}, hp: 0, block: false, paint: true, cat: "ordres", work: 0 },
  wall: { label: "Mur", desc: "Bloque le passage. Solide rempart de pierre.", cost: { stone: 5 }, hp: 130, block: true, paint: true, cat: "structures", work: 3 },
  door: { label: "Porte", desc: "Vos colons passent, les assaillants doivent la défoncer.", cost: { wood: 6 }, hp: 90, block: true, paint: false, cat: "structures", work: 2.5 },
  floor: { label: "Plancher", desc: "Un sol propre qui remonte légèrement le moral.", cost: { wood: 2 }, hp: 40, block: false, paint: true, cat: "structures", work: 1 },
  bed: { label: "Lit", desc: "Un colon fatigué y dort et s'y soigne. Mieux que le sol.", cost: { wood: 12 }, hp: 60, block: false, paint: false, cat: "mobilier", work: 4 },
  campfire: { label: "Feu de camp", desc: "Éclaire la nuit, réchauffe les cœurs alentour.", cost: { wood: 10 }, hp: 50, block: true, paint: false, cat: "mobilier", work: 2 },
  torch: { label: "Torche", desc: "Une petite lumière pour repousser l'obscurité.", cost: { wood: 2 }, hp: 25, block: false, paint: false, cat: "mobilier", work: 0.8 },
  plot: { label: "Parcelle agricole", desc: "Semez des pommes de terre. Récoltez après ~2 jours.", cost: {}, hp: 10, block: false, paint: true, cat: "production", work: 1.2 },
  trap: { label: "Piège à pointes", desc: "Blesse grièvement le premier ennemi qui marche dessus.", cost: { wood: 8 }, hp: 40, block: false, paint: false, cat: "defense", work: 1.5 },
  turret: { label: "Tourelle", desc: "Tire automatiquement sur les assaillants à portée.", cost: { steel: 30, stone: 10 }, hp: 120, block: true, paint: false, cat: "defense", work: 6 },
};

export type WorkKey = "haul" | "wood" | "mine" | "build" | "farm" | "forage" | "heal" | "fight";
export const WORK_ORDER: WorkKey[] = ["haul", "wood", "mine", "build", "farm", "forage", "heal", "fight"];
export const WORK_INFO: Record<WorkKey, { label: string; short: string; color: string }> = {
  haul: { label: "Transport", short: "TR", color: "#c98d4e" },
  wood: { label: "Bûcheron", short: "BU", color: "#9ab465" },
  mine: { label: "Minage", short: "MI", color: "#a8adb3" },
  build: { label: "Construction", short: "CO", color: "#e09f3e" },
  farm: { label: "Agriculture", short: "AG", color: "#7a9849" },
  forage: { label: "Cueillette", short: "CU", color: "#e3b64f" },
  heal: { label: "Soins", short: "SO", color: "#cf6f9f" },
  fight: { label: "Combat", short: "CB", color: "#cf4f3f" },
};

export interface GObj {
  id: number;
  kind: ObjKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  maxWork: number;
  bp?: { of: ObjKind; progress: number; total: number; cost: Partial<Record<Res, number>> };
  plotState?: 0 | 1 | 2; // vide / semé / mûr
  growth?: number;
  hasBerries?: boolean;
  regrow?: number; // minutes avant repousse
  triggered?: boolean;
  cd?: number;
  angle?: number;
  res?: Res;
  amount?: number;
}

export type Job =
  | { type: "sleep"; bedId: number | null }
  | { type: "eat" }
  | { type: "work"; objId: number }
  | { type: "haul"; objId: number }
  | { type: "fight"; targetId: number }
  | { type: "wander"; tx: number; ty: number }
  | { type: "heal"; targetId: number };

export type SkillKey = "construction" | "agriculture" | "minage" | "combat" | "soins";
export const SKILL_ORDER: SkillKey[] = ["construction", "agriculture", "minage", "combat", "soins"];

export interface Pawn {
  id: number;
  name: string;
  team: "colony" | "raider";
  color: string;
  skin: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  needs: { energy: number; food: number; joy: number };
  mood: number;
  xp: Record<SkillKey, number>;
  works: Record<WorkKey, boolean>;
  job: Job | null;
  path: { x: number; y: number }[] | null;
  carry: { res: Res; amount: number } | null;
  attackCd: number;
  workT: number;
  repT: number;
  retargetT: number;
  refuseT: number;
  bedId: number | null;
  targetId: number | null;
  targetObj: number | null;
  sndT: number;
  stateLabel: string;
}

export interface Projectile {
  x: number; y: number;
  targetId: number;
  cd: number;
}

export interface LogEntry {
  id: number;
  day: number;
  time: string;
  text: string;
  kind: "info" | "good" | "bad" | "raid";
}

export interface GameState {
  time: number; // minutes
  speed: number; // 0..3
  storyteller: number;
  difficulty: number;
  colonyName: string;
  seed: number;
  terrain: Uint8Array;
  noise: Float32Array;
  block: Uint8Array; // 0 libre, 1 bloquant, 2 porte
  objects: Map<number, GObj>;
  tileObj: Map<string, number>;
  nextId: number;
  stockpile: Set<string>;
  pawns: Pawn[];
  projectiles: Projectile[];
  resources: Record<Res, number>;
  reserved: Map<number, number>; // objId -> pawnId
  log: LogEntry[];
  logId: number;
  events: string[]; // file de sons
  raidActive: boolean;
  nextRaidAt: number;
  nextJoinAt: number;
  kills: number;
  wealth: number;
  spawn: { x: number; y: number };
  deathGloom: number;
  euphoria: number;
  wealthT: number;
  gameOver: null | { day: number; wealth: number; kills: number };
}

export const STORYTELLERS = [
  {
    name: "Cassandre",
    title: "La Chroniqueuse",
    desc: "Elle tisse une histoire à tension croissante : les raids gagnent en ampleur à mesure que votre colonie prospère.",
    img: "https://image.qwenlm.ai/generated-images/b21df901-2eae-4e24-86ef-4ee3d679b80b/_result.png",
    accent: "#e09f3e",
  },
  {
    name: "Randal",
    title: "Le Chaos",
    desc: "Imprévisible. Des accalmies trompeuses, puis des tempêtes d'acier tombées de nulle part. Pour les amateurs de sensations.",
    img: "https://image.qwenlm.ai/generated-images/42b6ed24-1314-481c-96ef-ba5acf2d35be/_result.png",
    accent: "#cf4f3f",
  },
  {
    name: "Phébie",
    title: "La Paisible",
    desc: "Elle préfère les récits doux : des raids rares et modestes, davantage de vagabonds qui frappent à votre porte.",
    img: "https://image.qwenlm.ai/generated-images/678adea7-d3c6-4b4c-a588-a9e8a3c82646/_result.png",
    accent: "#9ab465",
  },
];

export const DIFFICULTIES = [
  { label: "Doux", desc: "Raids espacés et clairsemés", mult: 0.7, interval: 1.45 },
  { label: "Aventure", desc: "L'expérience prévue", mult: 1, interval: 1 },
  { label: "Hostile", desc: "Acier, sang et nuits courtes", mult: 1.4, interval: 0.7 },
];

export const COLONY_NAMES = [
  "Havre Brisé", "Terres d'Ambre", "Val-Cendre", "Roc-Fendu", "Baie des Loups",
  "Le Refuge", "Combe-aux-Corbeaux", "Fortune Grise", "L'Éclaircie", "Sous-le-Vent",
];

export const COLONIST_NAMES = [
  "Léa", "Marcus", "Yasmine", "Diego", "Ingrid", "Samuel", "Noor", "Viktor",
  "Awa", "Théo", "Camille", "Boris", "Maëlle", "Jonas", "Suzanne", "Elias",
  "Faustine", "Ruben", "Aline", "Gaspard",
];

export const RAIDER_NAMES = [
  "Brutus", "Krag", "Vex", "Mordred", "Hella", "Skaar", "Gnarl", "Ivar",
  "La Balafrée", "Corbeau", "Rouille", "Fenris", "Mara", "Dente",
];

export const SHIRT_COLORS = ["#7a9849", "#c98d4e", "#4e8ea8", "#b3593f", "#8a6fae", "#a8a03e", "#5f8f7a", "#c96f8a"];
export const SKIN_COLORS = ["#e8c39a", "#c9976b", "#9c6b46", "#7a4f33", "#f0d3b0", "#b57f52"];
