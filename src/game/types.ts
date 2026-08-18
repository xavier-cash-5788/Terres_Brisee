export const MAP_W = 512;
export const MAP_H = 512;
export const TILE = 32;

/** minutes simulées par seconde réelle (×1). 1 journée = 2 h réelles (1440 min / 7200 s). */
export const MINS_PER_SEC = 0.2;
export const SPEEDS = [0, 1, 2, 3, 4, 5, 6];

/** 1 saison = 12 jours, 1 année (calendrier & âge adulte) = 48 jours. */
export const YEAR_DAYS = 48;
export const SEASON_DAYS = 12;
/** Les enfants grandissent 16× plus vite (adulte à 16 ans ≈ 48 jours). */
export const CHILD_AGE_MULT = 16;
export const ADULT_AGE = 16;
export const PREGNANCY_DAYS = 12;
export const POP_CAP = 16;

/** Rayon d'influence d'un totem de camp (cases). */
export const CAMP_RADIUS = 10;
/** Durée de vie des traces au sol, en jours simulés. */
export const TRAIL_COLONY_LIFE = 4;
export const TRAIL_ANIMAL_LIFE = 2.5;

/* ===================== CAMPS / MIRADORS / STOCK ===================== */
/** Rayon du cercle de camp d'un totem selon son niveau (1-3). */
export const TOTEM_RADIUS = [10, 14, 18];
/** Rayon de vision (brouillard + territoire de chasse) d'un mirador selon son niveau. */
export const TOWER_VISION = [16, 24, 32];
/** Vision d'un colon (brouillard). */
export const PAWN_VISION = 6;
/** Coût pour passer au niveau 2 puis 3 (index 0 inutilisé). */
export const UPGRADE_COSTS: Record<"totem" | "watchtower", Partial<Record<Res, number>>[]> = {
  totem: [{}, { rock: 12, wood: 12 }, { rock: 24, steel: 8, wood: 12 }],
  watchtower: [{}, { wood: 10 }, { wood: 14, steel: 5 }],
};
/** Niveaux de stockage global : capacité + coût pour atteindre ce niveau. */
export const STORAGE_LEVELS: { cap: number; cost: Partial<Record<Res, number>> }[] = [
  { cap: 400, cost: {} },
  { cap: 900, cost: { wood: 30, rock: 15 } },
  { cap: 1600, cost: { wood: 40, rock: 30, steel: 10 } },
];

export const SEASONS = ["Printemps", "Été", "Automne", "Hiver"];

export const T = { GRASS: 0, DIRT: 1, SAND: 2, WATER: 3, ROCK: 4 } as const;
export const TERRAIN_NAMES = ["Herbe", "Terre", "Sable", "Eau", "Roche"];

/* ===================== RESSOURCES ===================== */
export type OreKind = "copper" | "iron" | "silver" | "gold" | "crystal";
export type StoneKind = "granite" | "limestone" | "marble" | "basalt" | "sandstone";
export type ToolKind = "axe" | "pick" | "hammer" | "hoe" | "chisel";

export type Res =
  | "wood" | "food" | "rock" | "steel" | "sapling"
  | OreKind | StoneKind;

export const CORE_RES: Res[] = ["wood", "food", "rock", "steel", "sapling"];
export const ORE_ORDER: OreKind[] = ["copper", "iron", "silver", "gold", "crystal"];
export const STONE_ORDER: StoneKind[] = ["granite", "limestone", "marble", "basalt", "sandstone"];
export const TOOL_ORDER: ToolKind[] = ["axe", "pick", "hammer", "hoe", "chisel"];
export const RES_ORDER: Res[] = [...CORE_RES, ...ORE_ORDER, ...STONE_ORDER];

export const RES_INFO: Record<Res, { label: string; color: string; desc: string }> = {
  wood: { label: "Bois", color: "#b98542", desc: "Bois" },
  food: { label: "Repas", color: "#d98f4e", desc: "Repas" },
  rock: { label: "Pierre", color: "#9aa0a8", desc: "Pierre" },
  steel: { label: "Acier", color: "#aebfd0", desc: "Acier" },
  sapling: { label: "Pousse", color: "#8fb565", desc: "Pousse d'arbre à replanter" },
  copper: { label: "Cuivre", color: "#d98a4e", desc: "Minerai — hache" },
  iron: { label: "Fer", color: "#8fa3b8", desc: "Minerai — pioche" },
  silver: { label: "Argent", color: "#d9dde3", desc: "Minerai — marteau" },
  gold: { label: "Or", color: "#e8c34e", desc: "Minerai — houe" },
  crystal: { label: "Cristal", color: "#7fd9c9", desc: "Minerai — burin" },
  granite: { label: "Granit", color: "#9aa0a8", desc: "Roche — hache" },
  limestone: { label: "Calcaire", color: "#d9cfae", desc: "Roche — houe" },
  marble: { label: "Marbre", color: "#e8e6e0", desc: "Roche — marteau" },
  basalt: { label: "Basalte", color: "#55595f", desc: "Roche — pioche" },
  sandstone: { label: "Grès", color: "#d9975b", desc: "Roche — burin" },
};

/* Régions : chaque zone de la carte est riche d'une roche et d'un minerai. */
export const REGION_NAMES = ["Nord-Ouest", "Nord-Est", "Sud-Ouest", "Sud-Est", "Centre"];
export const STONE_OF_REGION: StoneKind[] = ["granite", "limestone", "marble", "basalt", "sandstone"];
export const ORE_OF_REGION: OreKind[] = ["copper", "iron", "silver", "gold", "crystal"];

/* ===================== OUTILS ===================== */
export interface ToolDef {
  id: ToolKind; label: string; ore: OreKind; stone: StoneKind; wood: number;
  work: "chop" | "mine" | "build" | "grow" | "all"; mult: number; desc: string;
}
export const TOOLS: Record<ToolKind, ToolDef> = {
  axe: { id: "axe", label: "Hache de cuivre", ore: "copper", stone: "granite", wood: 5, work: "chop", mult: 1.6, desc: "Bûcheron +60 %" },
  pick: { id: "pick", label: "Pioche de fer", ore: "iron", stone: "basalt", wood: 5, work: "mine", mult: 1.6, desc: "Minage +60 %" },
  hammer: { id: "hammer", label: "Marteau d'argent", ore: "silver", stone: "marble", wood: 5, work: "build", mult: 1.6, desc: "Construction +60 %" },
  hoe: { id: "hoe", label: "Houe d'or", ore: "gold", stone: "limestone", wood: 5, work: "grow", mult: 1.6, desc: "Agriculture +60 %" },
  chisel: { id: "chisel", label: "Burin de cristal", ore: "crystal", stone: "sandstone", wood: 5, work: "all", mult: 1.35, desc: "Tout travail +35 %" },
};

export type ObjKind =
  | "tree" | "rock" | "steel" | "bush" | "flower"
  | "mine" | "vein" | "sapling"
  | "wall" | "stoneWall" | "steelWall" | "door" | "steelDoor"
  | "campfire" | "kitchen" | "turret" | "trap" | "trapIED"
  | "item" | "plot" | "greenhouse" | "zone" | "floorWood" | "stoneFloor"
  | "bed" | "bedroll" | "bigBed" | "hospital" | "grave" | "corpse"
  | "chair" | "recTable" | "well" | "workbench" | "forge"
  | "school" | "windmill" | "monument" | "lighthouse" | "torch" | "lamp"
  | "totem" | "watchtower";

export type ResLike = Res | "flower";

export interface GObj {
  id: number; kind: ObjKind; x: number; y: number; hp: number; maxHp: number;
  level?: number;
  amount?: number; res?: ResLike;
  bp?: { def: string; work: number; workMax: number };
  plotState?: 0 | 1 | 2; growth?: number; seedDay?: number;
  cooldown?: number; angle?: number; hasBerries?: boolean;
  occupied?: string; sleepers?: number[];
  timer?: number; corpseName?: string; corpseTeam?: string;
  stone?: StoneKind; vein?: OreKind;
}

export type SkillKey = "construction" | "agriculture" | "minage" | "cuisine" | "soins" | "combat";
export const SKILL_ORDER: SkillKey[] = ["construction", "agriculture", "minage", "cuisine", "soins", "combat"];

export type WorkKey = "haul" | "chop" | "mine" | "build" | "grow" | "forage" | "care" | "fight";
export const WORK_ORDER: WorkKey[] = ["haul", "chop", "mine", "build", "grow", "forage", "care", "fight"];
export const WORK_INFO: Record<WorkKey, { label: string; color: string }> = {
  haul: { label: "Transport", color: "#c9b37e" },
  chop: { label: "Bûcheron", color: "#8fb565" },
  mine: { label: "Minage", color: "#a8adb5" },
  build: { label: "Construction", color: "#d9973b" },
  grow: { label: "Agriculture", color: "#a3c162" },
  forage: { label: "Cueillette", color: "#c4a24e" },
  care: { label: "Soins", color: "#d97b6c" },
  fight: { label: "Chasse", color: "#d95d4a" },
};

/* ===================== FAUNE ===================== */
export type AnimalSpecies = "lievre" | "cerf" | "sanglier" | "loup" | "ours";
export const ANIMAL_ORDER: AnimalSpecies[] = ["lievre", "cerf", "sanglier", "loup", "ours"];
export interface AnimalDef {
  id: AnimalSpecies; label: string; hp: number; meat: number;
  speed: number; size: number; body: string; belly: string; weight: number;
}
export const ANIMAL_DEFS: Record<AnimalSpecies, AnimalDef> = {
  lievre: { id: "lievre", label: "Lièvre", hp: 10, meat: 6, speed: 4.6, size: 0.5, body: "#c9b8a0", belly: "#e8dcc8", weight: 30 },
  cerf: { id: "cerf", label: "Cerf", hp: 45, meat: 30, speed: 3.6, size: 0.85, body: "#a5713f", belly: "#d9b98a", weight: 30 },
  sanglier: { id: "sanglier", label: "Sanglier", hp: 60, meat: 35, speed: 3.2, size: 0.8, body: "#5f4a3a", belly: "#8a6f55", weight: 20 },
  loup: { id: "loup", label: "Loup", hp: 35, meat: 14, speed: 4.2, size: 0.75, body: "#7d838c", belly: "#b8bec6", weight: 12 },
  ours: { id: "ours", label: "Ours", hp: 110, meat: 60, speed: 2.8, size: 1.05, body: "#6b4a30", belly: "#8a6a4a", weight: 8 },
};

/* ===================== ADN / TRAITS ===================== */
export interface TraitMods {
  speed?: number; hp?: number; xpMult?: number; mood?: number; dmg?: number;
  nightOwl?: boolean; workSpeed?: number; fertility?: boolean; memoryScale?: number; charm?: boolean;
}
export interface TraitDef { id: string; label: string; desc: string; mods: TraitMods; opposite?: string }
export const TRAITS: Record<string, TraitDef> = {
  robuste: { id: "robuste", label: "Robuste", desc: "+30 PV, +2 dégâts", mods: { hp: 30, dmg: 2 }, opposite: "fragile" },
  fragile: { id: "fragile", label: "Fragile", desc: "−20 PV", mods: { hp: -20 }, opposite: "robuste" },
  rapide: { id: "rapide", label: "Rapide", desc: "+0,5 vitesse", mods: { speed: 0.5 }, opposite: "lent" },
  lent: { id: "lent", label: "Lent", desc: "−0,4 vitesse", mods: { speed: -0.4 }, opposite: "rapide" },
  vif: { id: "vif", label: "Esprit vif", desc: "+40 % d'expérience", mods: { xpMult: 1.4 }, opposite: "tardif" },
  tardif: { id: "tardif", label: "Tardif", desc: "−30 % d'expérience", mods: { xpMult: 0.7 }, opposite: "vif" },
  optimiste: { id: "optimiste", label: "Optimiste", desc: "+8 moral", mods: { mood: 8 }, opposite: "pessimiste" },
  pessimiste: { id: "pessimiste", label: "Pessimiste", desc: "−8 moral", mods: { mood: -8 }, opposite: "optimiste" },
  nerveux: { id: "nerveux", label: "Nerveux", desc: "Souvenirs ×1,4", mods: { memoryScale: 1.4 }, opposite: "paisible" },
  paisible: { id: "paisible", label: "Paisible", desc: "Souvenirs ×0,7", mods: { memoryScale: 0.7 }, opposite: "nerveux" },
  travailleur: { id: "travailleur", label: "Travailleur", desc: "+20 % vitesse de travail", mods: { workSpeed: 1.2 }, opposite: "paresseux" },
  paresseux: { id: "paresseux", label: "Paresseux", desc: "−20 % vitesse de travail", mods: { workSpeed: 0.8 }, opposite: "travailleur" },
  noctambule: { id: "noctambule", label: "Noctambule", desc: "Se fatigue deux fois moins la nuit", mods: { nightOwl: true } },
  fertile: { id: "fertile", label: "Fertile", desc: "Grossesses deux fois plus probables", mods: { fertility: true } },
  bagarreur: { id: "bagarreur", label: "Bagarreur", desc: "+4 dégâts au combat", mods: { dmg: 4 } },
  charmant: { id: "charmant", label: "Charmant", desc: "Trouve l'amour plus vite", mods: { charm: true } },
};
export const TRAIT_IDS = Object.keys(TRAITS);

/* ===================== MÉMOIRE & PERSONNALITÉ ===================== */
export interface Memory { text: string; mood: number; age: number; dur: number }
export type Temperament = "calme" | "fougueux" | "mélancolique" | "enjoué";
export const TEMPERAMENTS: Record<Temperament, string> = {
  calme: "Calme — encaisse bien les drames",
  fougueux: "Fougueux — réagit fort, bon combattant",
  mélancolique: "Mélancolique — moral fragile",
  enjoué: "Enjoué — remonte vite le moral",
};

export type Job =
  | { type: "work"; objId: number }
  | { type: "haul"; objId: number }
  | { type: "eat" }
  | { type: "sleep"; bedId: number | null }
  | { type: "fight"; targetId: number }
  | { type: "track" }
  | { type: "explore" }
  | { type: "wander" }
  | { type: "recreation"; seatId: number | null }
  | { type: "bury"; corpseId: number; graveId: number }
  | { type: "tend"; pawnId: number };

export interface Pawn {
  id: number; name: string; sex: "M" | "F";
  x: number; y: number; fx: number; fy: number; px: number; py: number;
  team: "colony" | "animal";
  species?: AnimalSpecies;
  hp: number; maxHp: number;
  needs: { energy: number; food: number; recreation: number };
  mood: number;
  personality: { baseMood: number; temperament: Temperament };
  traits: string[];
  memories: Memory[];
  age: number; birthday: number;
  partnerId: number | null; pregnant: number | null; parentIds: number[];
  skills: Record<SkillKey, { xp: number; level: number }>;
  inherited: boolean;
  works: Record<WorkKey, boolean>;
  job: Job | null; path: { x: number; y: number }[] | null; pi: number;
  targetObj?: number | null; targetPawn?: number | null;
  carrying?: { kind: "res" | "corpse"; res?: Res; amount?: number; corpseId?: number };
  carry: { res: ResLike; amount: number } | null;
  workT: number; atkCd: number; repT: number; repick: number;
  stateLabel: string; seed: number; walk: number;
  dead?: boolean;
}

/* ===================== CONSTRUCTIONS ===================== */
export type TechId = "innate" | "pierre" | "forge" | "meca" | "erudition" | "or";
export type BuildCat = "structures" | "defense" | "vie" | "production" | "merveilles";

export interface BuildDef {
  id: ObjKind; name: string; short: string; cat: BuildCat; tech: TechId;
  cost: Partial<Record<Res, number>>; hp: number; desc: string;
  block?: 0 | 1 | 2; light?: number; paint?: boolean;
}

export const BUILD_DEFS: Record<string, BuildDef> = {
  zone: { id: "zone", name: "Zone de stockage", short: "Stock", cat: "structures", tech: "innate", cost: {}, hp: 1, desc: "Les colons y entreposent les ressources. À tracer près du camp !", block: 0, paint: true },
  totem: { id: "totem", name: "Totem de camp", short: "Totem", cat: "structures", tech: "innate", cost: { wood: 6, rock: 2 }, hp: 90, desc: "Fonde un camp : vos colons vivent et travaillent dans son cercle (rayon 10) et n'ont PAS le droit d'en sortir. Améliorez-le (niv. 3 max) pour agrandir le territoire.", block: 1 },
  watchtower: { id: "watchtower", name: "Mirador", short: "Mirador", cat: "structures", tech: "innate", cost: { wood: 8 }, hp: 100, desc: "Tour de guet : révèle le brouillard (vision 16) et étend le territoire de chasse. Placez-le en lisière du camp pour repousser les frontières. Améliorable niv. 3 max.", block: 1, light: 6 },
  floorWood: { id: "floorWood", name: "Plancher", short: "Plancher", cat: "structures", tech: "innate", cost: { wood: 1 }, hp: 40, desc: "+15 % vitesse de déplacement sur la case.", block: 0, paint: true },
  wall: { id: "wall", name: "Mur de bois", short: "Mur bois", cat: "structures", tech: "innate", cost: { wood: 4 }, hp: 80, desc: "Bloque les assaillants.", block: 1, paint: true },
  stoneWall: { id: "stoneWall", name: "Mur de pierre", short: "Mur pierre", cat: "structures", tech: "pierre", cost: { wood: 1, rock: 4 }, hp: 200, desc: "Solide rempart de pierre.", block: 1, paint: true },
  steelWall: { id: "steelWall", name: "Mur d'acier", short: "Mur acier", cat: "structures", tech: "forge", cost: { steel: 5 }, hp: 360, desc: "Quasi indestructible.", block: 1, paint: true },
  door: { id: "door", name: "Porte", short: "Porte", cat: "structures", tech: "innate", cost: { wood: 3 }, hp: 60, desc: "Vos colons passent, les raiders frappent.", block: 2, paint: true },
  steelDoor: { id: "steelDoor", name: "Porte blindée", short: "P. blindée", cat: "structures", tech: "forge", cost: { steel: 4 }, hp: 260, desc: "Porte renforcée d'acier.", block: 2, paint: true },

  trap: { id: "trap", name: "Piège à pointes", short: "Piège", cat: "defense", tech: "innate", cost: { wood: 2 }, hp: 20, desc: "30 dégâts au premier qui marche dessus.", block: 0, paint: true },
  trapIED: { id: "trapIED", name: "Piège explosif", short: "Explosif", cat: "defense", tech: "meca", cost: { steel: 2, wood: 1 }, hp: 20, desc: "75 dégâts. Une détonation qui calme.", block: 0, paint: true },
  turret: { id: "turret", name: "Tourelle", short: "Tourelle", cat: "defense", tech: "meca", cost: { steel: 4 }, hp: 120, desc: "Tire seule sur les assaillants à 8 cases.", block: 1 },

  bedroll: { id: "bedroll", name: "Sac de couchage", short: "Sac", cat: "vie", tech: "innate", cost: { wood: 2 }, hp: 30, desc: "Sommeil rustique.", block: 0 },
  bed: { id: "bed", name: "Lit", short: "Lit", cat: "vie", tech: "innate", cost: { wood: 6 }, hp: 50, desc: "Un vrai sommeil réparateur.", block: 0 },
  bigBed: { id: "bigBed", name: "Grand lit", short: "Grand lit", cat: "vie", tech: "meca", cost: { wood: 12 }, hp: 70, desc: "Deux places. Pour les couples.", block: 0 },
  hospital: { id: "hospital", name: "Lit médicalisé", short: "Hôpital", cat: "vie", tech: "erudition", cost: { wood: 6, steel: 3 }, hp: 60, desc: "Guérison ×2 et soins actifs des blessés.", block: 0 },
  grave: { id: "grave", name: "Tombe", short: "Tombe", cat: "vie", tech: "innate", cost: { rock: 2 }, hp: 40, desc: "Enterrer les morts apaise les vivants.", block: 0, paint: true },
  campfire: { id: "campfire", name: "Feu de camp", short: "Feu", cat: "vie", tech: "innate", cost: { rock: 5 }, hp: 40, desc: "Cuisine les repas, réchauffe les cœurs.", block: 1, light: 5 },
  torch: { id: "torch", name: "Torche", short: "Torche", cat: "vie", tech: "innate", cost: { wood: 1 }, hp: 15, desc: "Éclaire la nuit.", block: 0, light: 3.5, paint: true },
  lamp: { id: "lamp", name: "Lampe à huile", short: "Lampe", cat: "vie", tech: "forge", cost: { wood: 2, steel: 1 }, hp: 25, desc: "Lumière chaude et large.", block: 0, light: 7, paint: true },
  chair: { id: "chair", name: "Chaise", short: "Chaise", cat: "vie", tech: "innate", cost: { wood: 2 }, hp: 30, desc: "Pour se détendre le soir.", block: 0 },
  recTable: { id: "recTable", name: "Table de jeu", short: "Jeux", cat: "vie", tech: "erudition", cost: { wood: 8 }, hp: 45, desc: "Détente puissante autour d'une partie.", block: 0 },

  plot: { id: "plot", name: "Parcelle agricole", short: "Parcelle", cat: "production", tech: "innate", cost: { wood: 1 }, hp: 10, desc: "Semez au printemps, récoltez à l'automne (4 repas).", block: 0, paint: true },
  greenhouse: { id: "greenhouse", name: "Serre", short: "Serre", cat: "production", tech: "erudition", cost: { wood: 6, steel: 2 }, hp: 60, desc: "Cultive par tous les temps, 50 % plus vite.", block: 1 },
  kitchen: { id: "kitchen", name: "Cuisine", short: "Cuisine", cat: "production", tech: "meca", cost: { wood: 6, rock: 6 }, hp: 70, desc: "Cuisine deux fois plus vite qu'un feu de camp.", block: 1, light: 6 },
  well: { id: "well", name: "Puits", short: "Puits", cat: "production", tech: "pierre", cost: { rock: 6 }, hp: 80, desc: "+8 % vitesse agricole (max +24 %).", block: 1 },
  workbench: { id: "workbench", name: "Atelier", short: "Atelier", cat: "production", tech: "forge", cost: { wood: 8 }, hp: 70, desc: "+8 % vitesse de construction (max +24 %).", block: 1 },
  forge: { id: "forge", name: "Forge", short: "Forge", cat: "production", tech: "forge", cost: { rock: 8, steel: 2 }, hp: 90, desc: "+8 % minage et débloque la fabrication d'outils.", block: 1, light: 3 },
  mine: { id: "mine", name: "Mine", short: "Mine", cat: "production", tech: "pierre", cost: { wood: 6, rock: 4 }, hp: 120, desc: "Les mineurs en tirent pierre, roche régionale et parfois du minerai.", block: 1 },
  sapling: { id: "sapling", name: "Planter un arbre", short: "Arbre", cat: "production", tech: "innate", cost: { sapling: 1 }, hp: 5, desc: "Replantez une pousse pour reboiser (croît en 3 étapes).", block: 0, paint: true },
  school: { id: "school", name: "École", short: "École", cat: "production", tech: "erudition", cost: { wood: 10 }, hp: 70, desc: "Les enfants apprennent vite ; recherche ×2.", block: 1 },
  windmill: { id: "windmill", name: "Éolienne", short: "Éolienne", cat: "production", tech: "or", cost: { wood: 8, steel: 4 }, hp: 100, desc: "+6 % vitesse de travail globale (max +18 %).", block: 1 },

  monument: { id: "monument", name: "Monolithe", short: "Monolithe", cat: "merveilles", tech: "or", cost: { rock: 12 }, hp: 200, desc: "+4 moral pour toute la colonie.", block: 1 },
  lighthouse: { id: "lighthouse", name: "Phare", short: "Phare", cat: "merveilles", tech: "or", cost: { rock: 8, steel: 2 }, hp: 150, desc: "Attire davantage de vagabonds.", block: 1, light: 10 },
};

export const BUILD_ORDER = Object.keys(BUILD_DEFS);
export const CAT_LABELS: Record<BuildCat, string> = {
  structures: "Structures", defense: "Défense", vie: "Vie & confort",
  production: "Production", merveilles: "Merveilles",
};

/* ===================== TECHNOLOGIES ===================== */
export interface TechDef { id: TechId; name: string; cost: number; req: TechId | null; desc: string; unlocks: string[] }
export const TECHS: TechDef[] = [
  { id: "pierre", name: "Taille de pierre", cost: 30, req: null, desc: "La pierre taillée élève des murs qui défient le temps.", unlocks: ["stoneWall", "well", "mine"] },
  { id: "forge", name: "Forge", cost: 70, req: "pierre", desc: "Le métal rougi transforme la colonie en place forte.", unlocks: ["forge", "workbench", "steelWall", "steelDoor", "lamp"] },
  { id: "meca", name: "Mécanique", cost: 110, req: "forge", desc: "Rouages et poudre : la défense devient une science.", unlocks: ["turret", "trapIED", "kitchen", "bigBed"] },
  { id: "erudition", name: "Érudition", cost: 150, req: "meca", desc: "Savoir soigner, cultiver et instruire change tout.", unlocks: ["school", "hospital", "greenhouse", "recTable"] },
  { id: "or", name: "Âge d'or", cost: 200, req: "erudition", desc: "La colonie entre dans la légende des Terres Brisées.", unlocks: ["windmill", "monument", "lighthouse"] },
];

/* ===================== HISTOIRES (aucun ennemi — la faune et les saisons écrivent le récit) ===================== */
export interface Storyteller {
  name: string; title: string; img: string; desc: string; accent: string;
  /** Densité de faune sur la carte (chasse). */
  animalMult: number;
  /** Rythme d'arrivée des vagabonds. */
  wanderEvery: [number, number];
}
export const STORYTELLERS: Storyteller[] = [
  {
    name: "Cassandre", title: "La Chroniqueuse",
    img: "https://image.qwenlm.ai/generated-images/b21df901-2eae-4e24-86ef-4ee3d679b80b/_result.png",
    desc: "Elle conte une colonie prospère : la faune abonde et les vagabonds se font désirer. La chasse est riche.",
    accent: "#e09f3e", animalMult: 1.3, wanderEvery: [5, 8],
  },
  {
    name: "Randal", title: "Le Chaos",
    img: "https://image.qwenlm.ai/generated-images/42b6ed24-1314-481c-96ef-ba5acf2d35be/_result.png",
    desc: "Imprévisible. Des saisons capricieuses, une faune tantôt rare tantôt envahissante. Pour les amateurs de sensations.",
    accent: "#cf4f3f", animalMult: 1, wanderEvery: [6, 10],
  },
  {
    name: "Phébie", title: "La Paisible",
    img: "https://image.qwenlm.ai/generated-images/678adea7-d3c6-4b4c-a588-a9e8a3c82646/_result.png",
    desc: "Des récits doux : une nature clémente, peu de bêtes sauvages, davantage de vagabonds qui frappent à votre porte.",
    accent: "#9ab465", animalMult: 0.7, wanderEvery: [3, 5],
  },
];

export const DIFFICULTIES = [
  { label: "Douce", mult: 0.7, desc: "Des besoins lents, la terre est généreuse" },
  { label: "Âpre", mult: 1, desc: "L'expérience prévue" },
  { label: "Brutale", mult: 1.4, desc: "La faim et la fatigue frappent vite" },
];

export const COLONIST_NAMES = [
  "Lina", "Marc", "Sofia", "Eli", "Nadia", "Bruno", "Maëlle", "Victor",
  "Anaïs", "Théo", "Camille", "Idris", "Jeanne", "Ruben", "Salomé", "Karl",
  "Prune", "Octave", "Yseult", "Gaspard", "Colombe", "Milan", "Eden", "Bastien",
];
export const RAIDER_NAMES = ["Vautour", "Mâchoire", "Cendre", "Balafré", "Givre", "Serpent", "Fiel", "Ruine", "Osselet", "Griffe"];
export const COLONY_NAMES = ["Terres Brisées", "Havre Gris", "Bastion d'Ambre", "Claire-Vallée", "Fort Racine", "L'Échappée"];

export interface FxState {
  agri: number; cons: number; mine: number; allWork: number; mood: number;
  wander: number; heal: number; research: number; cook: number; school: boolean;
  forge: boolean;
}

export interface GameState {
  seed: number; rng: () => number;
  storyteller: number; diffMult: number; colonyName: string;
  timeMin: number; day: number; hour: number; season: number; year: number;
  terrain: Uint8Array; noise: Float32Array; block: Uint8Array;
  pawns: Pawn[];
  objects: Map<number, GObj>;
  tileObj: Map<string, number>;
  nextId: number;
  stockpile: Set<string>;
  /** Traces au sol (colons & animaux), s'estompent avec le temps. */
  trails: Map<string, { x: number; y: number; team: "colony" | "animal"; age: number }>;
  regrowT: number;
  /** Brouillard de guerre : 1 = case déjà explorée. */
  seen: Uint8Array;
  seenVersion: number;
  /** Niveau global du stockage (1-3). */
  storageLevel: number;
  reserved: Map<number, number>;
  resources: Record<Res, number>;
  tools: Record<ToolKind, number>;
  research: { points: number; current: TechId | null; done: TechId[] };
  fx: FxState;
  particles: { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number }[];
  shake: number; flash: number;
  nextWanderDay: number; coupleT: number; researchT: number;
  /** Chrono (min simulées) de réapparition de la faune. */
  animalT: number;
  /** Chrono (min simulées) d'alerte famine. */
  warnT: number;
  logs: { t: string; day: number; msg: string; kind: "good" | "bad" | "info" }[];
  kills: number; wealth: number;
  spawn: { x: number; y: number };
  gameOver: null | { day: number; wealth: number; kills: number; people: number };
}
