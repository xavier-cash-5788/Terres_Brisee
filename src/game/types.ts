/* ============================================================
   TERRES BRISÉES — modèle de données complet
   ============================================================ */

export const MAP_W = 512;
export const MAP_H = 512;
export const TILE = 16;
/** minutes simulées par seconde réelle à vitesse ×1 → 1 journée = 2 minutes */
export const MINS_PER_SEC = 12;
export const YEAR_DAYS = 48;
export const SEASON_DAYS = 12;
export const ADULT_AGE = 16;
export const CHILD_AGE_MULT = 3; // les enfants grandissent 3× plus vite
export const PREGNANCY_DAYS = 12;
export const POP_CAP = 16;
export const PAWN_VISION = 5;
export const TRAIL_ANIMAL_LIFE = 2.5; // jours
export const TRAIL_COLONY_LIFE = 4;
export const START_RADIUS = 14; // clairière de départ sans totem

export const TOTEM_RADIUS = [10, 14, 18];
export const TOWER_VISION = [16, 22, 28];

export const T = { GRASS: 0, DIRT: 1, SAND: 2, WATER: 3, ROCK: 4 } as const;
export const SEASONS = ["Printemps", "Été", "Automne", "Hiver"];

/* ---------------- ressources ---------------- */
export type StoneKind = "granite" | "marbre" | "ardoise" | "gres" | "basalte";
export type OreKind = "fer" | "cuivre" | "argent" | "cristal" | "or";
export type Res = "wood" | "food" | "rock" | "steel" | "sapling" | StoneKind | OreKind;
export type ResLike = Res | "flower";

export const STONE_ORDER: StoneKind[] = ["granite", "marbre", "ardoise", "gres", "basalte"];
export const ORE_ORDER: OreKind[] = ["fer", "cuivre", "argent", "cristal", "or"];
export const RES_ORDER: Res[] = ["wood", "food", "rock", "steel", "sapling", ...STONE_ORDER, ...ORE_ORDER];

export const RES_INFO: Record<Res, { label: string; color: string }> = {
  wood: { label: "Bois", color: "#b98542" },
  food: { label: "Repas", color: "#d98f4e" },
  rock: { label: "Pierre", color: "#9aa0a8" },
  steel: { label: "Acier", color: "#aebfd0" },
  sapling: { label: "Pousse", color: "#8fb565" },
  granite: { label: "Granit", color: "#b8b3ac" },
  marbre: { label: "Marbre", color: "#e8e4dc" },
  ardoise: { label: "Ardoise", color: "#7a8494" },
  gres: { label: "Grès", color: "#d9b98a" },
  basalte: { label: "Basalte", color: "#55585e" },
  fer: { label: "Fer", color: "#c8ccd2" },
  cuivre: { label: "Cuivre", color: "#d9885b" },
  argent: { label: "Argent", color: "#d8dde4" },
  cristal: { label: "Cristal", color: "#9fd8e8" },
  or: { label: "Or", color: "#e8c05b" },
};

/** 5 régions : centre + 4 quadrants. Chaque région a sa pierre et son minerai. */
export const STONE_OF_REGION: StoneKind[] = ["granite", "marbre", "ardoise", "gres", "basalte"];
export const ORE_OF_REGION: OreKind[] = ["fer", "cuivre", "argent", "cristal", "or"];

/* ---------------- outils ---------------- */
export type ToolKind = "hache" | "pioche" | "houe" | "marteau" | "ciseau";
export interface ToolDef {
  label: string; desc: string;
  wood: number; stone: StoneKind; ore: OreKind;
  mult: number;
}
export const TOOL_ORDER: ToolKind[] = ["hache", "pioche", "houe", "marteau", "ciseau"];
export const TOOLS: Record<ToolKind, ToolDef> = {
  hache: { label: "Hache de fer", desc: "Coupe du bois 50 % plus vite", wood: 15, stone: "granite", ore: "fer", mult: 1.5 },
  pioche: { label: "Pioche de cuivre", desc: "Mine pierre, minerais et filons 50 % plus vite", wood: 15, stone: "basalte", ore: "cuivre", mult: 1.5 },
  houe: { label: "Houe agricole", desc: "Agriculture et cueillette 40 % plus rapides", wood: 12, stone: "gres", ore: "fer", mult: 1.4 },
  marteau: { label: "Marteau de forgeron", desc: "Construction 35 % plus rapide", wood: 20, stone: "granite", ore: "fer", mult: 1.35 },
  ciseau: { label: "Ciseau d'argent", desc: "Tous les travaux 25 % plus rapides", wood: 10, stone: "marbre", ore: "argent", mult: 1.25 },
};

/* ---------------- moyens de transport (forgés) ---------------- */
export type CarrierKind = "sac" | "chariot" | "camion" | "loco";
export const CARRIER_ORDER: CarrierKind[] = ["sac", "chariot", "camion", "loco"];
export interface CarrierDef {
  label: string; desc: string; cap: number;
  wood: number; stone: StoneKind; ore: OreKind; tech: TechId | "innate";
}
export const CARRIERS: Record<CarrierKind, CarrierDef> = {
  sac: { label: "Sac à dos", desc: "Transport à dos d'homme : 25 unités par voyage", cap: 25, wood: 15, stone: "gres", ore: "fer", tech: "innate" },
  chariot: { label: "Chariot", desc: "Ridelles et roues cerclées : 70 unités par voyage", cap: 70, wood: 40, stone: "granite", ore: "fer", tech: "forge" },
  camion: { label: "Camion à vapeur", desc: "160 unités par voyage, sans effort", cap: 160, wood: 10, stone: "basalte", ore: "cuivre", tech: "meca" },
  loco: { label: "Locomotive", desc: "Met un train en service entre les gares reliées par des rails (3 trains max)", cap: 0, wood: 20, stone: "basalte", ore: "fer", tech: "meca" },
};

export interface Train {
  id: number;
  fx: number; fy: number; x: number; y: number;
  path: { x: number; y: number }[] | null; pi: number;
  state: "load" | "travel" | "unload";
  stationId: number; destId: number | null;
  cargo: { res: Res; amount: number }[];
  t: number; lt: number; walk: number;
}

/* ---------------- compétences & travaux ---------------- */
export type SkillKey = "construction" | "minage" | "agriculture" | "cuisine" | "soins" | "combat";
export const SKILL_ORDER: SkillKey[] = ["construction", "minage", "agriculture", "cuisine", "soins", "combat"];

export type WorkKey = "haul" | "chop" | "mine" | "build" | "grow" | "forage" | "care" | "fight";
export const WORK_ORDER: WorkKey[] = ["haul", "chop", "mine", "build", "grow", "forage", "care", "fight"];
export const WORK_INFO: Record<WorkKey, { label: string; short: string }> = {
  haul: { label: "Transport", short: "Transp" },
  chop: { label: "Bûcheron", short: "Bois" },
  mine: { label: "Minage", short: "Mine" },
  build: { label: "Construction", short: "Bâtir" },
  grow: { label: "Agriculture", short: "Champs" },
  forage: { label: "Cueillette", short: "Cueil" },
  care: { label: "Soins", short: "Soins" },
  fight: { label: "Chasse", short: "Chasse" },
};

/* ---------------- faune ---------------- */
export type AnimalSpecies = "lievre" | "cerf" | "sanglier" | "loup" | "ours";
export interface AnimalDef {
  label: string; hp: number; speed: number; meat: number; fear: number;
  body: string; belly: string; size: number; predator: boolean;
}
export const ANIMAL_ORDER: AnimalSpecies[] = ["lievre", "cerf", "sanglier", "loup", "ours"];
export const ANIMAL_DEFS: Record<AnimalSpecies, AnimalDef> = {
  lievre: { label: "Lièvre", hp: 12, speed: 23, meat: 4, fear: 10, body: "#c9b8a0", belly: "#e4dac8", size: 0.5, predator: false },
  cerf: { label: "Cerf", hp: 40, speed: 20, meat: 18, fear: 8, body: "#a97c4f", belly: "#d8c0a0", size: 0.85, predator: false },
  sanglier: { label: "Sanglier", hp: 55, speed: 17, meat: 22, fear: 6, body: "#5c4a3a", belly: "#7a6650", size: 0.75, predator: false },
  loup: { label: "Loup", hp: 45, speed: 24, meat: 14, fear: 9, body: "#6e6e74", belly: "#9a9aa0", size: 0.7, predator: true },
  ours: { label: "Ours", hp: 95, speed: 15, meat: 35, fear: 5, body: "#4a3526", belly: "#6e5138", size: 1.05, predator: true },
};

/* ---------------- traits (ADN) ---------------- */
export type Temperament = "calme" | "fougueux" | "mélancolique" | "enjoué";
export interface TraitMods {
  hp?: number; speed?: number; xpMult?: number; memoryScale?: number;
  foodDrain?: number; dmg?: number; workSpeed?: number;
}
export interface TraitDef { id: string; label: string; desc: string; opposite?: string; mods: TraitMods }
export const TRAITS: Record<string, TraitDef> = {
  robuste: { id: "robuste", label: "Robuste", desc: "+15 PV", mods: { hp: 15 } },
  frele: { id: "frele", label: "Frêle", desc: "−10 PV", opposite: "robuste", mods: { hp: -10 } },
  rapide: { id: "rapide", label: "Rapide", desc: "+ vitesse", mods: { speed: 3 } },
  lent: { id: "lent", label: "Lent", desc: "− vitesse", opposite: "rapide", mods: { speed: -2.5 } },
  vif: { id: "vif", label: "Esprit vif", desc: "+30 % XP", mods: { xpMult: 1.3 } },
  paisible: { id: "paisible", label: "Paisible", desc: "Souvenirs adoucis", mods: { memoryScale: 0.7 } },
  nerveux: { id: "nerveux", label: "Nerveux", desc: "Souvenirs amplifiés", opposite: "paisible", mods: { memoryScale: 1.4 } },
  gourmand: { id: "gourmand", label: "Gourmand", desc: "Faim plus rapide", mods: { foodDrain: 1.3 } },
  sobre: { id: "sobre", label: "Sobre", desc: "Faim plus lente", opposite: "gourmand", mods: { foodDrain: 0.8 } },
  noctambule: { id: "noctambule", label: "Noctambule", desc: "Peu fatigué la nuit", mods: {} },
  charmant: { id: "charmant", label: "Charmant", desc: "Romance facilitée", mods: {} },
  bagarreur: { id: "bagarreur", label: "Bagarreur", desc: "+3 dégâts", mods: { dmg: 3 } },
  fertile: { id: "fertile", label: "Fertile", desc: "Naissances ×2", mods: {} },
  bosseur: { id: "bosseur", label: "Bosseur", desc: "+15 % vitesse de travail", mods: { workSpeed: 1.15 } },
  flaneur: { id: "flaneur", label: "Flâneur", desc: "−15 % vitesse de travail", opposite: "bosseur", mods: { workSpeed: 0.85 } },
  rustique: { id: "rustique", label: "Rustique", desc: "Dort partout, sans plainte", mods: {} },
};
export const TRAIT_IDS = Object.keys(TRAITS);

/* ---------------- objets & constructions ---------------- */
export type ObjKind =
  | "tree" | "rock" | "steel" | "bush" | "flower" | "mine" | "vein" | "sapling"
  | "wall" | "stoneWall" | "steelWall" | "door" | "steelDoor"
  | "campfire" | "kitchen" | "turret" | "trap" | "trapIED" | "watchtower"
  | "item" | "plot" | "greenhouse" | "zone" | "floorWood" | "stoneFloor"
  | "bed" | "bedroll" | "bigBed" | "hospital" | "grave" | "corpse"
  | "chair" | "recTable" | "well" | "workbench" | "forge"
  | "school" | "windmill" | "monument" | "lighthouse" | "torch" | "lamp" | "totem"
  | "chemin" | "route" | "rail" | "gare";

export type TechId = "pierre" | "forge" | "meca" | "savoir" | "or";
export type BuildCat = "structures" | "defense" | "vie" | "production" | "merveilles";
export const CAT_LABELS: Record<BuildCat, string> = {
  structures: "Structures", defense: "Défense", vie: "Vie du camp", production: "Production", merveilles: "Merveilles",
};
export interface BuildDef {
  id: ObjKind; name: string; short: string; cat: BuildCat; tech: TechId | "innate";
  cost: Partial<Record<Res, number>>; hp: number; desc: string;
  block: 0 | 1 | 2; paint?: boolean; light?: number;
}

export const BUILD_DEFS: Record<string, BuildDef> = {
  zone: { id: "zone", name: "Zone de stockage", short: "Stock", cat: "structures", tech: "innate", cost: {}, hp: 1, desc: "Les colons y entreposent les ressources récoltées (capacité limitée par l'entrepôt).", block: 0, paint: true },
  totem: { id: "totem", name: "Totem de camp", short: "Totem", cat: "structures", tech: "innate", cost: { wood: 6, rock: 2 }, hp: 90, desc: "Fonde un camp. Vos colons vivent et travaillent dans son cercle et n'ont pas le droit d'en sortir. Améliorable (niv. 3 max) pour agrandir le territoire.", block: 1 },
  watchtower: { id: "watchtower", name: "Mirador", short: "Mirador", cat: "structures", tech: "innate", cost: { wood: 8 }, hp: 100, desc: "Tour de guet : révèle le brouillard de guerre et étend le territoire (chasse comprise). Améliorable niv. 3 max.", block: 1, light: 6 },
  floorWood: { id: "floorWood", name: "Plancher", short: "Plancher", cat: "structures", tech: "innate", cost: { wood: 1 }, hp: 40, desc: "+15 % vitesse de déplacement sur la case.", block: 0, paint: true },
  stoneFloor: { id: "stoneFloor", name: "Dallage", short: "Dallage", cat: "structures", tech: "pierre", cost: { rock: 2 }, hp: 80, desc: "+15 % vitesse, très résistant.", block: 0, paint: true },
  chemin: { id: "chemin", name: "Chemin de terre", short: "Chemin", cat: "structures", tech: "innate", cost: { wood: 1 }, hp: 30, desc: "Sentier battu : +60 % vitesse, on s'y fatigue deux fois moins. À tracer entre le camp et les lieux de récolte !", block: 0, paint: true },
  route: { id: "route", name: "Route pavée", short: "Route", cat: "structures", tech: "pierre", cost: { rock: 2 }, hp: 120, desc: "Pavés solides : +120 % vitesse, fatigue quasi nulle.", block: 0, paint: true },
  rail: { id: "rail", name: "Voie ferrée", short: "Rail", cat: "structures", tech: "forge", cost: { steel: 1, rock: 1 }, hp: 100, desc: "+200 % vitesse à pied, fatigue négligeable. Surtout : porte vos trains entre les gares.", block: 0, paint: true },
  gare: { id: "gare", name: "Gare", short: "Gare", cat: "structures", tech: "meca", cost: { wood: 20, steel: 6, fer: 6 }, hp: 160, desc: "Terminus d'une ligne de train. Le train charge les ressources posées au sol autour de la gare et les livre à la gare suivante du réseau (posé sur ou relié par des rails).", block: 0 },
  wall: { id: "wall", name: "Mur de bois", short: "Mur bois", cat: "structures", tech: "innate", cost: { wood: 4 }, hp: 80, desc: "Clôture le camp, bloque la faune.", block: 1, paint: true },
  stoneWall: { id: "stoneWall", name: "Mur de pierre", short: "Mur pierre", cat: "structures", tech: "pierre", cost: { wood: 1, rock: 4 }, hp: 200, desc: "Solide rempart de pierre.", block: 1, paint: true },
  steelWall: { id: "steelWall", name: "Mur d'acier", short: "Mur acier", cat: "structures", tech: "forge", cost: { steel: 5 }, hp: 360, desc: "Quasi indestructible.", block: 1, paint: true },
  door: { id: "door", name: "Porte", short: "Porte", cat: "structures", tech: "innate", cost: { wood: 3 }, hp: 60, desc: "Vos colons passent, les animaux butent.", block: 2, paint: true },
  steelDoor: { id: "steelDoor", name: "Porte blindée", short: "P. blindée", cat: "structures", tech: "forge", cost: { steel: 4 }, hp: 260, desc: "Porte renforcée d'acier.", block: 2, paint: true },

  trap: { id: "trap", name: "Piège à pointes", short: "Piège", cat: "defense", tech: "innate", cost: { wood: 2 }, hp: 20, desc: "30 dégâts au premier qui marche dessus.", block: 0, paint: true },
  trapIED: { id: "trapIED", name: "Piège explosif", short: "Explosif", cat: "defense", tech: "meca", cost: { steel: 2, wood: 1 }, hp: 20, desc: "75 dégâts. Une détonation qui calme.", block: 0, paint: true },
  turret: { id: "turret", name: "Tourelle", short: "Tourelle", cat: "defense", tech: "meca", cost: { steel: 4 }, hp: 120, desc: "Tire seule sur les prédateurs (loups, ours) à 8 cases.", block: 1 },

  campfire: { id: "campfire", name: "Feu de camp", short: "Feu", cat: "vie", tech: "innate", cost: { wood: 3 }, hp: 30, desc: "Cuisine, chaleur et moral. Éclaire la nuit.", block: 1, light: 5 },
  kitchen: { id: "kitchen", name: "Cuisine", short: "Cuisine", cat: "vie", tech: "pierre", cost: { rock: 6, wood: 4 }, hp: 100, desc: "Repas raffinés, grand feu couvert.", block: 1, light: 6 },
  torch: { id: "torch", name: "Torche", short: "Torche", cat: "vie", tech: "innate", cost: { wood: 1 }, hp: 15, desc: "Éclaire les alentours.", block: 0, light: 4 },
  lamp: { id: "lamp", name: "Lanterne", short: "Lanterne", cat: "vie", tech: "forge", cost: { steel: 1, wood: 1 }, hp: 40, desc: "Lumière stable et douce.", block: 0, light: 5 },
  bed: { id: "bed", name: "Lit", short: "Lit", cat: "vie", tech: "innate", cost: { wood: 6 }, hp: 60, desc: "Sommeil réparateur.", block: 1 },
  bedroll: { id: "bedroll", name: "Sac de couchage", short: "Sac", cat: "vie", tech: "innate", cost: { wood: 2 }, hp: 30, desc: "Mieux que la belle étoile.", block: 0 },
  bigBed: { id: "bigBed", name: "Grand lit", short: "Gd lit", cat: "vie", tech: "pierre", cost: { wood: 12 }, hp: 90, desc: "Pour deux dormeurs.", block: 1 },
  hospital: { id: "hospital", name: "Infirmerie", short: "Infirmerie", cat: "vie", tech: "savoir", cost: { wood: 10, rock: 8 }, hp: 120, desc: "Les soigneurs y pansent les blessés, guérison ×2.", block: 1 },
  grave: { id: "grave", name: "Tombe", short: "Tombe", cat: "vie", tech: "innate", cost: { rock: 3 }, hp: 40, desc: "Pour enterrer les défunts avec respect.", block: 0 },
  chair: { id: "chair", name: "Chaise", short: "Chaise", cat: "vie", tech: "innate", cost: { wood: 2 }, hp: 30, desc: "Un peu de repos.", block: 1 },
  recTable: { id: "recTable", name: "Table de jeux", short: "Jeux", cat: "vie", tech: "pierre", cost: { wood: 5 }, hp: 50, desc: "Dés, cartes et rires : détente ++.", block: 1 },

  plot: { id: "plot", name: "Parcelle agricole", short: "Parcelle", cat: "production", tech: "innate", cost: { wood: 1 }, hp: 20, desc: "Semée puis récoltée automatiquement. Gèle en hiver.", block: 0, paint: true },
  greenhouse: { id: "greenhouse", name: "Serre", short: "Serre", cat: "production", tech: "meca", cost: { wood: 6, steel: 2 }, hp: 80, desc: "Pousse même en hiver, rendement supérieur.", block: 1 },
  well: { id: "well", name: "Puits", short: "Puits", cat: "production", tech: "pierre", cost: { rock: 8 }, hp: 100, desc: "+8 % agriculture (cumulable, max 24 %).", block: 1 },
  workbench: { id: "workbench", name: "Atelier", short: "Atelier", cat: "production", tech: "innate", cost: { wood: 8 }, hp: 80, desc: "+8 % construction (cumulable, max 24 %).", block: 1 },
  forge: { id: "forge", name: "Forge", short: "Forge", cat: "production", tech: "forge", cost: { rock: 10, wood: 6 }, hp: 140, desc: "Permet de forger les outils. +8 % minage.", block: 1, light: 5 },
  school: { id: "school", name: "École", short: "École", cat: "production", tech: "savoir", cost: { wood: 12, rock: 6 }, hp: 120, desc: "Les enfants apprennent vite. Recherche ×2.", block: 1 },
  windmill: { id: "windmill", name: "Éolienne", short: "Éolienne", cat: "production", tech: "meca", cost: { steel: 4, wood: 8 }, hp: 100, desc: "+6 % tous travaux (max 18 %).", block: 1 },
  mine: { id: "mine", name: "Mine", short: "Mine", cat: "production", tech: "pierre", cost: { wood: 10, rock: 4 }, hp: 150, desc: "Extrait pierre, pierre régionale et parfois du minerai, sans fin.", block: 1 },

  monument: { id: "monument", name: "Monolithe", short: "Monolithe", cat: "merveilles", tech: "or", cost: { rock: 40, or: 10 }, hp: 300, desc: "+4 moral pour tous. La fierté du camp.", block: 1 },
  lighthouse: { id: "lighthouse", name: "Phare", short: "Phare", cat: "merveilles", tech: "or", cost: { rock: 30, steel: 15, cristal: 10 }, hp: 250, desc: "Sa lueur attire davantage de vagabonds.", block: 1, light: 9 },
};

export const BUILD_ORDER: string[] = [
  "zone", "totem", "watchtower", "chemin", "route", "rail", "gare", "floorWood", "stoneFloor", "wall", "stoneWall", "steelWall", "door", "steelDoor",
  "trap", "trapIED", "turret",
  "campfire", "kitchen", "torch", "lamp", "bed", "bedroll", "bigBed", "hospital", "grave", "chair", "recTable",
  "plot", "greenhouse", "well", "workbench", "forge", "school", "windmill", "mine",
  "monument", "lighthouse",
];

/* ---------------- technologies ---------------- */
export interface TechDef { id: TechId; name: string; desc: string; cost: number; req?: TechId }
export const TECHS: TechDef[] = [
  { id: "pierre", name: "Taille de pierre", desc: "Dallage, murs de pierre, puits, mines et grand lit.", cost: 100 },
  { id: "forge", name: "Forge", desc: "Forge, murs et portes d'acier, lanternes.", cost: 250, req: "pierre" },
  { id: "meca", name: "Mécanique", desc: "Serres, éoliennes, tourelles et pièges explosifs.", cost: 500, req: "forge" },
  { id: "savoir", name: "Érudition", desc: "École et infirmerie.", cost: 350 },
  { id: "or", name: "Âge d'or", desc: "Monolithe et phare : des merveilles éternelles.", cost: 900, req: "savoir" },
];

/* ---------------- améliorations & stockage ---------------- */
export const UPGRADE_COSTS: Record<"totem" | "watchtower", Record<number, Partial<Record<Res, number>>>> = {
  totem: { 2: { wood: 60, rock: 40 }, 3: { wood: 140, rock: 100, steel: 20 } },
  watchtower: { 2: { wood: 50 }, 3: { wood: 120, steel: 25 } },
};
export interface StorageLevel { cap: number; cost?: Partial<Record<Res, number>> }
export const STORAGE_LEVELS: StorageLevel[] = [
  { cap: 300 },
  { cap: 600, cost: { wood: 100, rock: 60 } },
  { cap: 1000, cost: { wood: 200, rock: 120, steel: 30 } },
];

/* ---------------- entités ---------------- */
export interface Memory { text: string; mood: number; age: number; dur: number }

export type Job =
  | { type: "work"; objId: number }
  | { type: "haul"; objId: number }
  | { type: "eat" }
  | { type: "sleep"; bedId: number | null }
  | { type: "fight"; targetId: number }
  | { type: "track" }
  | { type: "explore" }
  | { type: "retreat" }
  | { type: "wander" }
  | { type: "recreation"; seatId: number | null }
  | { type: "bury"; corpseId: number; graveId: number }
  | { type: "tend"; pawnId: number };

export interface Pawn {
  id: number; name: string; sex: "M" | "F";
  x: number; y: number; fx: number; fy: number; px: number; py: number;
  team: "colony" | "animal"; species?: AnimalSpecies;
  hp: number; maxHp: number;
  needs: { energy: number; food: number; recreation: number };
  mood: number;
  personality: { baseMood: number; temperament: Temperament };
  traits: string[];
  memories: Memory[];
  age: number; birthday: number;
  partnerId: number | null; pregnant: number | null;
  parentIds: number[]; inherited: boolean;
  skills: Record<SkillKey, { xp: number; level: number }>;
  works: Record<WorkKey, boolean>;
  job: Job | null;
  path: { x: number; y: number }[] | null; pi: number;
  carrying?: { kind: "res" | "corpse"; res?: Res; amount?: number; corpseId?: number };
  carry: { res: ResLike; amount: number } | null;
  workT: number; atkCd: number; repT: number; repick: number;
  stateLabel: string;
  seed: number; walk: number;
  dead?: boolean;
  targetPawn?: number | null; targetObj?: number | null;
}

export interface GObj {
  id: number; kind: ObjKind; x: number; y: number; hp: number; maxHp: number;
  level?: number;
  amount?: number; res?: ResLike;
  bp?: { def: string; work: number; workMax: number };
  plotState?: 0 | 1 | 2; growth?: number;
  cooldown?: number; angle?: number; hasBerries?: boolean; timer?: number;
  occupied?: string; sleepers?: number[];
  stone?: StoneKind; vein?: OreKind;
  corpseName?: string; corpseTeam?: string;
}

export interface FxState {
  agri: number; cons: number; mine: number; allWork: number; mood: number;
  wander: number; heal: number; research: number; cook: number; school: boolean; forge: boolean;
}

export interface LogEntry { t: string; day: number; msg: string; kind: "good" | "bad" | "info" }

export interface GameState {
  seed: number; rng: () => number;
  storyteller: number; diffMult: number;
  colonyName: string;
  timeMin: number; day: number; hour: number; season: number; year: number;
  terrain: Uint8Array; noise: Float32Array; block: Uint8Array;
  pawns: Pawn[];
  objects: Map<number, GObj>;
  tileObj: Map<string, number>;
  nextId: number;
  stockpile: Set<string>;
  reserved: Map<number, number>;
  resources: Record<Res, number>;
  tools: Record<ToolKind, number>;
  carriers: Record<CarrierKind, number>;
  trains: Train[];
  research: { points: number; current: TechId | null; done: TechId[] };
  fx: FxState;
  particles: { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number }[];
  shake: number; flash: number;
  nextWanderDay: number; coupleT: number; animalT: number; warnT: number;
  trails: Map<string, { x: number; y: number; team: "colony" | "animal"; age: number }>;
  regrowT: number;
  seen: Uint8Array; seenVersion: number;
  storageLevel: number;
  logs: LogEntry[];
  kills: number; wealth: number;
  spawn: { x: number; y: number };
  gameOver: null | { day: number; wealth: number; kills: number; people: number };
}

/* ---------------- conteurs & difficulté ---------------- */
export interface StorytellerDef {
  id: string; name: string; title: string; desc: string;
  hue: string; accent: string;
  wanderEvery: [number, number];
  animalMix: [number, number, number, number, number]; // poids lièvre/cerf/sanglier/loup/ours
}
export const STORYTELLERS: StorytellerDef[] = [
  {
    id: "cassandre", name: "Cassandre", title: "la Chroniqueuse",
    desc: "Une histoire mesurée : des vagabonds réguliers, une faune abondante et docile. Pour bâtir en paix.",
    hue: "#8fb565", accent: "#c8e0a0",
    wanderEvery: [6, 10], animalMix: [5, 5, 4, 1, 1],
  },
  {
    id: "randal", name: "Randal", title: "le Chaos",
    desc: "Rien ne se passe jamais comme prévu : prédateurs nombreux, surprises à chaque saison.",
    hue: "#d95d4a", accent: "#ffb4a0",
    wanderEvery: [4, 12], animalMix: [3, 3, 4, 4, 3],
  },
  {
    id: "phebie", name: "Phébie", title: "la Paisible",
    desc: "De longues saisons tranquilles, idéales pour les familles et les grandes constructions.",
    hue: "#9fd8e8", accent: "#d8f0f8",
    wanderEvery: [8, 14], animalMix: [6, 5, 3, 1, 0],
  },
];

export interface DifficultyDef { id: string; label: string; desc: string; mult: number }
export const DIFFICULTIES: DifficultyDef[] = [
  { id: "doux", label: "Doux", desc: "Prédateurs faibles, gibier généreux", mult: 0.7 },
  { id: "normal", label: "Normal", desc: "L'équilibre des Terres Brisées", mult: 1 },
  { id: "rude", label: "Rude", desc: "Prédateurs féroces, viande rare", mult: 1.4 },
];

/* ---------------- noms ---------------- */
export const COLONIST_NAMES = [
  "Aélis", "Barnabé", "Coline", "Dorian", "Eline", "Faustine", "Gaspard", "Héloïse",
  "Iselin", "Joran", "Katell", "Loïc", "Maëlle", "Nils", "Ombeline", "Perceval",
  "Quitterie", "Rosalie", "Séraphin", "Tiphaine", "Ulysse", "Violette", "Yseult", "Zéphirin",
];
export const COLONY_NAMES = [
  "Clairvent", "Hauteroche", "Valbrune", "Terre-Fendue", "L'Étape", "Bois-Lointain",
  "La Combe", "Rivegrise", "Mont-Cendre", "Sous-le-Vent", "Pierrelée", "Champdieu",
];
