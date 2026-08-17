import { useEffect, useReducer, useRef, useState } from "react";
import {
  BedDouble, ChevronsRight, Cog, Crosshair, Dice5, DoorOpen, FastForward,
  Flame, Grid2x2, Grid3x3, Hammer, HeartPulse, HelpCircle, Leaf, Lightbulb, ListChecks,
  Moon, Mountain, Pause, Play, ShieldAlert, Skull, Sprout, Square,
  Swords, TreePine, Users, Volume2, VolumeX, Wheat, X,
} from "lucide-react";
import {
  BUILD_DEFS, DIFFICULTIES, MAP_H, MAP_W, RES_INFO, RES_ORDER, SKILL_ORDER, STORYTELLERS,
  TILE, WORK_INFO, WORK_ORDER,
} from "./game/types";
import type { BuildKind, GameState, Res, SkillKey, WorkKey } from "./game/types";
import {
  affordCost, canBuildAt, createGame, dayOf, demolish, fmtTime, getPawn, objLabel,
  randomColonyName, seasonOf, skillLevel, tick, tryBuild,
} from "./game/engine";
import { clampCam, renderGame, renderMinimap, screenToTile } from "./game/render";
import type { Cam } from "./game/render";
import { sfx } from "./game/audio";

type Sel = { kind: "pawn" | "obj"; id: number } | null;

const BUILD_ICONS: Record<BuildKind, typeof Hammer> = {
  zone: Grid3x3, wall: Square, door: DoorOpen, floor: Grid2x2, bed: BedDouble,
  campfire: Flame, torch: Lightbulb, plot: Sprout, trap: ShieldAlert, turret: Crosshair,
};
const RES_ICONS: Record<Res, typeof Hammer> = {
  wood: TreePine, stone: Mountain, food: Wheat, steel: Cog, herbs: Leaf,
};
const SKILL_LABELS: Record<SkillKey, string> = {
  construction: "Construction", agriculture: "Agriculture", minage: "Minage", combat: "Combat", soins: "Soins",
};
const CAT_LABELS: Record<string, string> = {
  ordres: "Ordres", structures: "Structures", mobilier: "Mobilier", production: "Production", defense: "Défense",
};

const k = (x: number, y: number) => `${x},${y}`;

export default function App() {
  const [screen, setScreen] = useState<"menu" | "game">("menu");
  const [storyteller, setStoryteller] = useState(0);
  const [difficulty, setDifficulty] = useState(1);
  const [colonyName, setColonyName] = useState(randomColonyName());
  const [gameKey, setGameKey] = useState(0);
  const gameRef = useRef<GameState | null>(null);

  const start = () => {
    sfx.init();
    sfx.play("join");
    gameRef.current = createGame(storyteller, difficulty, colonyName.trim());
    setGameKey((v) => v + 1);
    setScreen("game");
  };

  return screen === "menu" || !gameRef.current ? (
    <MenuScreen
      storyteller={storyteller} setStoryteller={setStoryteller}
      difficulty={difficulty} setDifficulty={setDifficulty}
      colonyName={colonyName} setColonyName={setColonyName}
      onStart={start}
    />
  ) : (
    <GameView key={gameKey} game={gameRef.current} onExit={() => setScreen("menu")} />
  );
}

// ============================ ÉCRAN TITRE ============================

function MenuScreen(props: {
  storyteller: number; setStoryteller: (i: number) => void;
  difficulty: number; setDifficulty: (i: number) => void;
  colonyName: string; setColonyName: (s: string) => void;
  onStart: () => void;
}) {
  const [broken, setBroken] = useState<Record<number, boolean>>({});
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-soil-950 text-soil-100">
      {/* fond en couches */}
      <div className="absolute inset-0" style={{
        backgroundImage:
          "radial-gradient(900px 500px at 12% -10%, rgba(224,159,62,0.14), transparent 60%)," +
          "radial-gradient(800px 600px at 95% 15%, rgba(92,116,55,0.16), transparent 55%)," +
          "radial-gradient(700px 700px at 50% 120%, rgba(46,94,126,0.12), transparent 60%)," +
          "linear-gradient(180deg, #17130c 0%, #14110b 55%, #0f0d08 100%)",
      }} />
      <div className="drift absolute inset-0 opacity-[0.05]" style={{
        backgroundImage: "repeating-linear-gradient(0deg, #ece2c4 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, #ece2c4 0 1px, transparent 1px 5px)",
      }} />
      {/* collines en silhouette */}
      <svg className="absolute bottom-0 left-0 w-full opacity-60" viewBox="0 0 1200 180" preserveAspectRatio="none" style={{ height: "26vh" }}>
        <path d="M0 180 L0 120 L140 70 L260 110 L420 40 L560 100 L720 55 L880 105 L1040 65 L1200 110 L1200 180 Z" fill="#1d1910" />
        <path d="M0 180 L0 150 L180 105 L330 140 L520 90 L700 135 L900 100 L1200 145 L1200 180 Z" fill="#17130c" />
      </svg>

      <div className="relative z-10 mx-auto flex h-full max-w-6xl flex-col justify-center gap-8 px-8 lg:flex-row lg:items-center lg:gap-14">
        {/* colonne branding */}
        <div className="max-w-xl fade-up">
          <p className="panel-title mb-3 !text-ember-500">Simulateur de colonie · une seule page</p>
          <h1 className="title-in font-display text-6xl font-extrabold leading-[0.95] tracking-tight text-soil-50 lg:text-7xl">
            Terres<br />
            <span className="text-ember-500">Brisées</span>
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-soil-300">
            Trois survivants, une clairière, des nuits pleines de dents. Bâtissez, semez,
            soignez vos colons — leurs humeurs, leurs peurs, leurs talents — et survivez
            aux raids que le conteur vous enverra.
          </p>
          <ul className="mt-6 space-y-2.5 text-[13px] text-soil-200">
            {[
              [Hammer, "Construisez murs, lits, tourelles et parcelles agricoles"],
              [Users, "Chaque colon a ses besoins, son moral et ses compétences"],
              [Swords, "Repoussez les raids et récupérez l'acier des vaincus"],
              [Moon, "Jours, nuits et saisons rythment la colonie"],
            ].map(([Ic, txt], i) => {
              const Icon = Ic as typeof Hammer;
              return (
                <li key={i} className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-soil-700 bg-soil-850 text-ember-400">
                    <Icon size={14} />
                  </span>
                  {txt as string}
                </li>
              );
            })}
          </ul>
        </div>

        {/* colonne configuration */}
        <div className="panel fade-up w-full max-w-2xl rounded-xl p-5 lg:p-6" style={{ animationDelay: "0.12s" }}>
          <p className="panel-title">Choisissez votre conteur</p>
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            {STORYTELLERS.map((st, i) => (
              <button
                key={st.name}
                onClick={() => { sfx.init(); sfx.play("click"); props.setStoryteller(i); }}
                className={`group relative overflow-hidden rounded-lg border text-left transition-all duration-150 ${
                  props.storyteller === i
                    ? "border-ember-500 shadow-[0_0_0_1px_#e09f3e_inset,0_0_24px_rgba(224,159,62,0.18)]"
                    : "border-soil-700 hover:border-soil-500"
                }`}
              >
                <div className="relative h-28 overflow-hidden bg-soil-800 sm:h-32">
                  {broken[i] ? (
                    <div className="flex h-full items-center justify-center font-display text-4xl font-bold" style={{ color: st.accent }}>
                      {st.name[0]}
                    </div>
                  ) : (
                    <img
                      src={st.img} alt={st.name} onError={() => setBroken((b) => ({ ...b, [i]: true }))}
                      className={`h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105 ${props.storyteller === i ? "" : "opacity-75 saturate-[0.8]"}`}
                    />
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2.5 pb-1.5 pt-6">
                    <p className="font-display text-sm font-bold text-soil-50">{st.name}</p>
                    <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: st.accent }}>{st.title}</p>
                  </div>
                </div>
                <p className="px-2.5 py-2 text-[10.5px] leading-snug text-soil-300">{st.desc}</p>
              </button>
            ))}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="panel-title">Difficulté</p>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {DIFFICULTIES.map((d, i) => (
                  <button key={d.label} onClick={() => { sfx.play("click"); props.setDifficulty(i); }}
                    className={`btn !px-1 !text-[11px] ${props.difficulty === i ? "on" : ""}`} title={d.desc}>
                    {d.label}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] italic text-soil-400">{DIFFICULTIES[props.difficulty].desc}</p>
            </div>
            <div>
              <p className="panel-title">Nom de la colonie</p>
              <div className="mt-2 flex gap-1.5">
                <input
                  value={props.colonyName}
                  onChange={(e) => props.setColonyName(e.target.value)}
                  maxLength={24}
                  className="w-full rounded-md border border-soil-700 bg-soil-900 px-3 py-1.5 font-display text-sm font-semibold text-soil-100 outline-none focus:border-ember-500"
                />
                <button className="btn !px-2.5" title="Nom aléatoire" onClick={() => { sfx.play("click"); props.setColonyName(randomColonyName()); }}>
                  <Dice5 size={16} />
                </button>
              </div>
            </div>
          </div>

          <button onClick={props.onStart} className="btn btn-acc mt-5 w-full !py-3 font-display !text-base font-bold tracking-wide">
            Fonder la colonie — 3 colons, 1 destin
          </button>
          <p className="mt-2.5 text-center text-[11px] text-soil-400">
            Glisser : caméra · Molette : zoom · Espace : pause · Tout se joue au clavier-souris.
          </p>
        </div>
      </div>
    </div>
  );
}

// ============================ VUE DE JEU ============================

function GameView({ game, onExit }: { game: GameState; onExit: () => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const miniRef = useRef<HTMLCanvasElement>(null);
  const camRef = useRef<Cam>({ x: (game.spawn.x + 0.5) * TILE, y: (game.spawn.y + 0.5) * TILE, z: 1.05 });
  const keysRef = useRef<Set<string>>(new Set());
  const [, force] = useReducer((x: number) => x + 1, 0);

  const [sel, setSelState] = useState<Sel>(null);
  const selRef = useRef<Sel>(null);
  const [build, setBuildState] = useState<BuildKind | null>(null);
  const buildRef = useRef<BuildKind | null>(null);
  const [tab, setTab] = useState<"build" | "prio">("build");
  const [toast, setToast] = useState<string | null>(null);
  const [help, setHelp] = useState(true);
  const [muted, setMuted] = useState(false);
  const followRef = useRef<number | null>(null);
  const [follow, setFollowState] = useState<number | null>(null);
  const hoverTileRef = useRef<{ x: number; y: number } | null>(null);
  const hoverPawnRef = useRef<number | null>(null);
  const mouseRef = useRef({ down: false, sx: 0, sy: 0, panned: false, painting: false, lastTile: "", lastToastT: 0 });
  const prevSpeedRef = useRef(1);
  const toastTimer = useRef(0);

  const setSel = (v: Sel) => { selRef.current = v; setSelState(v); };
  const setBuild = (v: BuildKind | null) => { buildRef.current = v; setBuildState(v); };
  const setFollow = (v: number | null) => { followRef.current = v; setFollowState(v); };

  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  };

  // ----- boucle principale -----
  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;
    let last = performance.now();
    let uiAcc = 0, mmAcc = 0, tReal = 0;
    let w = 10, h = 10, dpr = 1;

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = r.width; h = r.height;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };
    resize();
    window.addEventListener("resize", resize);

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      tReal += dt;
      const cam = camRef.current;

      // clavier : déplacement caméra
      const keys = keysRef.current;
      const pan = 560 * dt / cam.z;
      if (keys.has("arrowleft") || keys.has("q") || keys.has("a")) cam.x -= pan;
      if (keys.has("arrowright") || keys.has("d")) cam.x += pan;
      if (keys.has("arrowup") || keys.has("z") || keys.has("w")) cam.y -= pan;
      if (keys.has("arrowdown") || keys.has("s")) cam.y += pan;

      // suivi d'un colon
      const fid = followRef.current;
      if (fid != null) {
        const p = getPawn(game, fid);
        if (p) { cam.x = p.x * TILE; cam.y = p.y * TILE; }
        else { followRef.current = null; setFollowState(null); }
      }

      tick(game, dt);
      if (game.events.length) {
        const evs = game.events.splice(0, game.events.length);
        for (const e of evs) sfx.play(e);
      }
      clampCam(cam, w, h);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const labels = new Set<number>();
      if (hoverPawnRef.current != null) labels.add(hoverPawnRef.current);
      if (selRef.current?.kind === "pawn") labels.add(selRef.current.id);
      const ht = hoverTileRef.current;
      const bk = buildRef.current;
      renderGame(ctx, game, cam, w, h, {
        build: bk,
        buildOk: bk && ht ? canBuildAt(game, bk, ht.x, ht.y) && affordCost(game, BUILD_DEFS[bk].cost) : false,
        hoverTile: ht,
        selId: selRef.current?.id ?? null,
        selKind: selRef.current?.kind ?? null,
        labelIds: labels,
      }, tReal);

      mmAcc += dt;
      if (mmAcc > 0.3) {
        mmAcc = 0;
        const mc = miniRef.current;
        if (mc) {
          const mg = mc.getContext("2d")!;
          renderMinimap(mg, game, cam, mc.width, mc.height, w, h);
        }
      }
      uiAcc += dt;
      if (uiAcc > 0.2) { uiAcc = 0; force(); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const kd = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) e.preventDefault();
      keysRef.current.add(key);
      if (key === " ") {
        if (game.speed > 0) { prevSpeedRef.current = game.speed; game.speed = 0; }
        else game.speed = prevSpeedRef.current;
        sfx.play("click"); force();
      }
      if (key === "1" || key === "2" || key === "3") { game.speed = Number(key); force(); }
      if (key === "escape") { setBuild(null); setSel(null); }
      if (key === "m") toggleMute();
    };
    const ku = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
    };
  }, [game]);

  const toggleMute = () => {
    setMuted((m) => { sfx.muted = !m; return !m; });
  };

  // ----- souris -----
  const localPos = (e: React.PointerEvent | React.MouseEvent | React.WheelEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { sx: e.clientX - r.left, sy: e.clientY - r.top, w: r.width, h: r.height };
  };

  const pickAt = (sx: number, sy: number, w: number, h: number) => {
    const cam = camRef.current;
    const wx = (cam.x + (sx - w / 2) / cam.z) / TILE;
    const wy = (cam.y + (sy - h / 2) / cam.z) / TILE;
    let best: { kind: "pawn"; id: number } | null = null;
    let bd = 0.7;
    for (const p of game.pawns) {
      const d = Math.hypot(p.x - wx, p.y - wy);
      if (d < bd) { bd = d; best = { kind: "pawn", id: p.id }; }
    }
    if (best) return best;
    const t = screenToTile(cam, sx, sy, w, h);
    const id = game.tileObj.get(k(t.x, t.y));
    if (id != null) return { kind: "obj" as const, id };
    return null;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const m = mouseRef.current;
    const { sx, sy } = localPos(e);
    m.down = true; m.sx = sx; m.sy = sy; m.panned = false;
    const bk = buildRef.current;
    if (bk && BUILD_DEFS[bk].paint) {
      m.painting = true;
      paintAt(sx, sy);
    }
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const paintAt = (sx: number, sy: number) => {
    const { w, h } = { w: canvasRef.current!.clientWidth, h: canvasRef.current!.clientHeight };
    const t = screenToTile(camRef.current, sx, sy, w, h);
    const bk = buildRef.current;
    if (!bk) return;
    const tk = k(t.x, t.y);
    const m = mouseRef.current;
    if (m.lastTile === tk) return;
    m.lastTile = tk;
    if (!tryBuild(game, bk, t.x, t.y)) {
      const now = performance.now();
      if (now - m.lastToastT > 900) {
        m.lastToastT = now;
        showToast(affordCost(game, BUILD_DEFS[bk].cost) ? "Emplacement invalide" : "Ressources insuffisantes");
      }
    }
    force();
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const m = mouseRef.current;
    const { sx, sy, w, h } = localPos(e);
    hoverTileRef.current = screenToTile(camRef.current, sx, sy, w, h);
    // pion survolé
    const cam = camRef.current;
    const wx = (cam.x + (sx - w / 2) / cam.z) / TILE;
    const wy = (cam.y + (sy - h / 2) / cam.z) / TILE;
    let hp: number | null = null, bd = 0.7;
    for (const p of game.pawns) {
      const d = Math.hypot(p.x - wx, p.y - wy);
      if (d < bd) { bd = d; hp = p.id; }
    }
    if (hp !== hoverPawnRef.current) hoverPawnRef.current = hp;

    if (!m.down) return;
    const bk = buildRef.current;
    if (m.painting && bk) { paintAt(sx, sy); return; }
    const dx = sx - m.sx, dy = sy - m.sy;
    if (Math.hypot(dx, dy) > 5) m.panned = true;
    if (m.panned) {
      camRef.current.x -= dx / camRef.current.z;
      camRef.current.y -= dy / camRef.current.z;
      m.sx = sx; m.sy = sy;
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const m = mouseRef.current;
    if (!m.down) return;
    m.down = false;
    m.painting = false;
    m.lastTile = "";
    if (m.panned) return;
    const { sx, sy, w, h } = localPos(e);
    const bk = buildRef.current;
    if (bk) {
      if (!BUILD_DEFS[bk].paint) {
        const t = screenToTile(camRef.current, sx, sy, w, h);
        if (!tryBuild(game, bk, t.x, t.y)) {
          showToast(affordCost(game, BUILD_DEFS[bk].cost) ? "Emplacement invalide" : "Ressources insuffisantes");
          sfx.play("error");
        } else force();
      }
      return;
    }
    const picked = pickAt(sx, sy, w, h);
    setSel(picked);
    sfx.play("click");
    force();
  };

  const onWheel = (e: React.WheelEvent) => {
    const { sx, sy, w, h } = localPos(e);
    const cam = camRef.current;
    const wx = cam.x + (sx - w / 2) / cam.z;
    const wy = cam.y + (sy - h / 2) / cam.z;
    cam.z = Math.max(0.55, Math.min(1.9, cam.z * Math.exp(-e.deltaY * 0.0012)));
    cam.x = wx - (sx - w / 2) / cam.z;
    cam.y = wy - (sy - h / 2) / cam.z;
  };

  const onMiniClick = (e: React.MouseEvent) => {
    const mc = miniRef.current!;
    const r = mc.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    const sc = Math.min(mc.width / MAP_W, mc.height / MAP_H);
    const ox = (mc.width - MAP_W * sc) / 2, oy = (mc.height - MAP_H * sc) / 2;
    camRef.current.x = ((mx - ox) / sc) * TILE;
    camRef.current.y = ((my - oy) / sc) * TILE;
    setFollow(null);
  };

  const focusPawn = (id: number) => {
    const p = getPawn(game, id);
    if (!p) return;
    camRef.current.x = p.x * TILE;
    camRef.current.y = p.y * TILE;
    setSel({ kind: "pawn", id });
  };

  // ----- données UI -----
  const colonists = game.pawns.filter((p) => p.team === "colony");
  const raiders = game.pawns.filter((p) => p.team === "raider");
  const selPawn = sel?.kind === "pawn" ? getPawn(game, sel.id) : null;
  const selObj = sel?.kind === "obj" ? game.objects.get(sel.id) ?? null : null;
  const season = seasonOf(dayOf(game));
  const raidersCount = raiders.length;

  const speedBtns: { v: number; Ic: typeof Pause; label: string }[] = [
    { v: 0, Ic: Pause, label: "Pause" },
    { v: 1, Ic: Play, label: "Vitesse 1" },
    { v: 2, Ic: FastForward, label: "Vitesse 2" },
    { v: 3, Ic: ChevronsRight, label: "Vitesse 3" },
  ];

  return (
    <div ref={wrapRef} className="relative h-screen w-screen overflow-hidden bg-soil-950">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 cursor-crosshair"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={() => { hoverTileRef.current = null; hoverPawnRef.current = null; }}
        onWheel={onWheel}
        onContextMenu={(e) => {
          e.preventDefault();
          mouseRef.current.painting = false;
          if (buildRef.current) setBuild(null);
          else setSel(null);
        }}
      />

      {/* ===== barre supérieure ===== */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-2.5">
        <div className="panel pointer-events-auto flex items-center gap-4 rounded-lg px-4 py-2">
          <div>
            <p className="font-display text-[15px] font-bold leading-tight text-ember-400">{game.colonyName}</p>
            <p className="font-mono text-[11px] text-soil-300">
              Jour {dayOf(game)} · {fmtTime(game)} · {season.name} · Richesse {game.wealth}
            </p>
          </div>
          <div className="h-8 w-px bg-soil-700" />
          <div className="flex items-center gap-2.5">
            {RES_ORDER.map((r) => {
              const Ic = RES_ICONS[r];
              return (
                <span key={r} className="chip" title={RES_INFO[r].label}>
                  <Ic size={12} style={{ color: RES_INFO[r].color }} />
                  <span className={game.resources[r] === 0 ? "text-blood-400" : ""}>{game.resources[r]}</span>
                </span>
              );
            })}
            <span className="chip" title="Population">
              <Users size={12} className="text-soil-300" /> {colonists.length}
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {game.raidActive && (
            <div className="alert-pulse flex items-center gap-2 rounded-lg border border-blood-500 bg-[#2a120e] px-3.5 py-2">
              <Swords size={15} className="text-blood-400" />
              <span className="font-display text-[13px] font-bold uppercase tracking-wider text-blood-400">
                Raid · {raidersCount} assaillant{raidersCount > 1 ? "s" : ""}
              </span>
            </div>
          )}
          <div className="panel flex items-center gap-1 rounded-lg p-1">
            {speedBtns.map(({ v, Ic, label }) => (
              <button key={v} title={label}
                className={`btn !border-0 !px-2 !py-1.5 ${game.speed === v ? "on" : ""}`}
                onClick={() => { game.speed = v; sfx.play("click"); force(); }}>
                <Ic size={14} />
              </button>
            ))}
            <div className="mx-0.5 h-5 w-px bg-soil-700" />
            <button className={`btn !border-0 !px-2 !py-1.5 ${muted ? "on" : ""}`} title="Son (M)" onClick={toggleMute}>
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
            <button className="btn !border-0 !px-2 !py-1.5" title="Aide" onClick={() => setHelp((v) => !v)}>
              <HelpCircle size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* ===== toast ===== */}
      {toast && (
        <div className="toast-in absolute left-1/2 top-16 z-30 rounded-md border border-ember-500/60 bg-[#241c0e]/95 px-4 py-2 font-display text-[13px] font-semibold text-ember-300 shadow-lg">
          {toast}
        </div>
      )}

      {/* ===== panneau colons ===== */}
      <div className="absolute left-2.5 top-[70px] z-10 w-[218px] space-y-1.5 overflow-y-auto pr-0.5" style={{ maxHeight: "calc(100vh - 240px)" }}>
        <p className="panel-title px-1">Colons</p>
        {colonists.map((p) => {
          const isSel = sel?.kind === "pawn" && sel.id === p.id;
          return (
            <button key={p.id} onClick={() => focusPawn(p.id)}
              className={`panel block w-full rounded-lg px-2.5 py-2 text-left transition-colors ${isSel ? "!border-ember-500" : "hover:!border-soil-500"}`}>
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-black/30 font-display text-[12px] font-bold text-black/70"
                  style={{ background: p.color }}>
                  {p.name[0]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-semibold text-soil-100">{p.name}</span>
                  <span className="block truncate font-mono text-[10px] text-soil-400">{p.stateLabel}</span>
                </span>
                <span className={`font-mono text-[11px] font-semibold ${p.mood > 0.6 ? "text-moss-400" : p.mood > 0.35 ? "text-ember-400" : "text-blood-400"}`}>
                  {Math.round(p.mood * 100)}%
                </span>
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1">
                <MiniBar v={p.needs.energy} c="#7ab2c6" />
                <MiniBar v={p.needs.food} c="#e3b64f" />
                <MiniBar v={p.needs.joy} c="#9ab465" />
              </div>
              {p.hp < p.maxHp && <div className="mt-1"><MiniBar v={p.hp / p.maxHp} c="#cf4f3f" /></div>}
            </button>
          );
        })}
        {raiders.length > 0 && (
          <div className="panel rounded-lg border-blood-600/60 px-2.5 py-2">
            <p className="flex items-center gap-1.5 font-mono text-[11px] text-blood-400">
              <Skull size={12} /> {raiders.length} assaillant{raiders.length > 1 ? "s" : ""} sur la carte
            </p>
          </div>
        )}
      </div>

      {/* ===== panneau droit ===== */}
      <div className="absolute right-2.5 top-[70px] z-10 flex w-[248px] flex-col gap-1.5" style={{ maxHeight: "calc(100vh - 250px)" }}>
        <div className="panel flex rounded-lg p-1">
          {([["build", "Construire", Hammer], ["prio", "Priorités", ListChecks]] as const).map(([id, label, Ic]) => (
            <button key={id} onClick={() => { setTab(id); sfx.play("click"); }}
              className={`btn flex-1 !border-0 !py-1.5 !text-[11px] ${tab === id ? "on" : ""}`}>
              <span className="flex items-center justify-center gap-1.5"><Ic size={12} /> {label}</span>
            </button>
          ))}
        </div>

        <div className="panel overflow-y-auto rounded-lg p-2.5" style={{ maxHeight: "calc(100vh - 320px)" }}>
          {sel && (selPawn || selObj) ? (
            <SelInfo game={game} sel={sel} onClose={() => setSel(null)}
              follow={follow} onFollow={(v) => setFollow(v)} onDemolish={(id) => { demolish(game, id); setSel(null); force(); }} />
          ) : tab === "build" ? (
            <BuildMenu build={build} game={game}
              onPick={(bk) => { setBuild(build === bk ? null : bk); sfx.play("click"); }} />
          ) : (
            <PrioTable game={game} onToggle={() => force()} />
          )}
        </div>
      </div>

      {/* ===== journal ===== */}
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 w-[330px]">
        <div className="space-y-1">
          {game.log.slice(0, 6).map((l, i) => (
            <div key={l.id} className={`log-in flex items-start gap-2 rounded-md border-l-2 bg-[#14110bd9] px-2.5 py-1.5 text-[11.5px] leading-snug ${
              l.kind === "raid" ? "border-blood-500 text-blood-400 font-semibold"
              : l.kind === "bad" ? "border-blood-600 text-soil-200"
              : l.kind === "good" ? "border-moss-500 text-soil-200"
              : "border-soil-600 text-soil-300"}`}
              style={{ opacity: 1 - i * 0.13 }}>
              <span className="mt-px shrink-0 font-mono text-[10px] text-soil-500">J{l.day} {l.time}</span>
              <span>{l.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ===== minimap ===== */}
      <div className="absolute bottom-2.5 right-2.5 z-10">
        <div className="panel rounded-lg p-1.5">
          <p className="panel-title mb-1 px-0.5">Carte</p>
          <canvas ref={miniRef} width={184} height={127} onClick={onMiniClick}
            className="cursor-pointer rounded border border-soil-700" />
        </div>
      </div>

      {/* ===== mode construction : bandeau ===== */}
      {build && (
        <div className="pointer-events-none absolute bottom-2.5 left-1/2 z-20 -translate-x-1/2">
          <div className="flex items-center gap-3 rounded-lg border border-ember-500/70 bg-[#241c0e]/95 px-4 py-2 shadow-xl">
            <span className="font-display text-[13px] font-bold text-ember-300">{BUILD_DEFS[build].label}</span>
            <span className="font-mono text-[11px] text-soil-300">
              {BUILD_DEFS[build].paint ? "glissez pour tracer" : "cliquez pour poser"} · clic droit pour annuler
            </span>
          </div>
        </div>
      )}

      {/* ===== aide ===== */}
      {help && (
        <div className="absolute bottom-40 left-1/2 z-20 w-[400px] -translate-x-1/2">
          <div className="panel fade-up rounded-xl p-4">
            <div className="flex items-center justify-between">
              <p className="font-display text-sm font-bold text-soil-50">Guide du gouverneur</p>
              <button className="btn !border-0 !px-1.5 !py-1" onClick={() => setHelp(false)}><X size={13} /></button>
            </div>
            <ul className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11.5px] text-soil-300">
              <li><b className="text-soil-100">Clic</b> — sélectionner</li>
              <li><b className="text-soil-100">Glisser</b> — déplacer la vue</li>
              <li><b className="text-soil-100">Molette</b> — zoomer</li>
              <li><b className="text-soil-100">ZQSD / WASD</b> — caméra</li>
              <li><b className="text-soil-100">Espace</b> — pause</li>
              <li><b className="text-soil-100">1 · 2 · 3</b> — vitesse</li>
            </ul>
            <p className="mt-2.5 border-t border-soil-700 pt-2 text-[11.5px] leading-relaxed text-soil-400">
              Premier réflexe : tracez une <b className="text-ember-400">zone de stockage</b> près du feu,
              semez quelques <b className="text-ember-400">parcelles</b>, coupez des arbres et montez des murs
              avant la première nuit de raid.
            </p>
            <button className="btn btn-acc mt-3 w-full !py-2" onClick={() => { setHelp(false); sfx.play("click"); }}>
              Compris, au travail
            </button>
          </div>
        </div>
      )}

      {/* ===== fin de partie ===== */}
      {game.gameOver && (
        <div className="fade-in absolute inset-0 z-40 flex items-center justify-center bg-black/75">
          <div className="panel fade-up w-[420px] rounded-xl p-6 text-center">
            <Skull size={38} className="mx-auto text-blood-500" />
            <h2 className="mt-3 font-display text-3xl font-extrabold text-soil-50">La colonie est tombée</h2>
            <p className="mt-1 text-[13px] text-soil-300">
              « {game.colonyName} » n'est plus qu'une histoire que l'on raconte au coin du feu.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                ["Jours", String(game.gameOver.day)],
                ["Richesse", String(game.gameOver.wealth)],
                ["Assaillants", String(game.gameOver.kills)],
              ].map(([a, b]) => (
                <div key={a} className="rounded-lg border border-soil-700 bg-soil-900 py-2.5">
                  <p className="font-display text-xl font-bold text-ember-400">{b}</p>
                  <p className="text-[10px] uppercase tracking-wider text-soil-400">{a}</p>
                </div>
              ))}
            </div>
            <button className="btn btn-acc mt-5 w-full !py-2.5 font-display !text-sm font-bold" onClick={onExit}>
              Écrire une nouvelle histoire
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MiniBar({ v, c }: { v: number; c: string }) {
  return (
    <div className="bar !h-[5px]">
      <i style={{ width: `${Math.max(0, Math.min(100, v * 100))}%`, background: c }} />
    </div>
  );
}

// ============================ SOUS-PANNEAUX ============================

function BuildMenu({ build, game, onPick }: { build: BuildKind | null; game: GameState; onPick: (b: BuildKind) => void }) {
  const cats = ["ordres", "structures", "mobilier", "production", "defense"] as const;
  return (
    <div className="space-y-3">
      {cats.map((cat) => (
        <div key={cat}>
          <p className="panel-title mb-1.5">{CAT_LABELS[cat]}</p>
          <div className="space-y-1.5">
            {(Object.keys(BUILD_DEFS) as BuildKind[]).filter((bk) => BUILD_DEFS[bk].cat === cat).map((bk) => {
              const def = BUILD_DEFS[bk];
              const Ic = BUILD_ICONS[bk];
              const afford = affordCost(game, def.cost);
              return (
                <button key={bk} className={`build-btn ${build === bk ? "active" : ""}`} onClick={() => onPick(bk)} title={def.desc}>
                  <span className="flex w-full items-center gap-2">
                    <Ic size={14} className={afford ? "text-ember-400" : "text-blood-400"} />
                    <span className="flex-1 text-[12px] font-semibold">{def.label}</span>
                    <span className="flex items-center gap-1.5">
                      {Object.entries(def.cost).map(([r, n]) => {
                        const RI = RES_ICONS[r as Res];
                        const enough = game.resources[r as Res] >= (n as number);
                        return (
                          <span key={r} className={`flex items-center gap-0.5 font-mono text-[10.5px] ${enough ? "text-soil-300" : "text-blood-400"}`}>
                            <RI size={10} /> {n as number}
                          </span>
                        );
                      })}
                      {Object.keys(def.cost).length === 0 && <span className="font-mono text-[10.5px] text-soil-500">gratuit</span>}
                    </span>
                  </span>
                  <span className="text-[10.5px] leading-snug text-soil-400">{def.desc}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function PrioTable({ game, onToggle }: { game: GameState; onToggle: () => void }) {
  const cols = game.pawns.filter((p) => p.team === "colony");
  return (
    <div>
      <p className="mb-2 text-[11px] leading-snug text-soil-400">
        Cochez les tâches autorisées pour chaque colon. Un colon ne fera jamais une tâche décochée.
      </p>
      <table className="w-full border-separate" style={{ borderSpacing: "2px" }}>
        <thead>
          <tr>
            <th />
            {cols.map((p) => (
              <th key={p.id} className="pb-1">
                <span className="mx-auto flex h-6 w-6 items-center justify-center rounded-full border border-black/30 font-display text-[10px] font-bold text-black/70"
                  style={{ background: p.color }} title={p.name}>
                  {p.name[0]}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {WORK_ORDER.map((wk) => (
            <tr key={wk}>
              <td className="pr-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-soil-200">
                  <span className="h-2 w-2 rounded-sm" style={{ background: WORK_INFO[wk].color }} />
                  {WORK_INFO[wk].label}
                </span>
              </td>
              {cols.map((p) => (
                <td key={p.id} className="text-center">
                  <button
                    onClick={() => { p.works[wk] = !p.works[wk]; sfx.play("click"); onToggle(); }}
                    className={`h-6 w-8 rounded border transition-colors ${p.works[wk] ? "border-moss-500 bg-moss-600" : "border-soil-700 bg-soil-900"}`}
                    title={`${p.name} : ${WORK_INFO[wk].label}`}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SelInfo(props: {
  game: GameState; sel: NonNullable<Sel>; onClose: () => void;
  follow: number | null; onFollow: (v: number | null) => void;
  onDemolish: (id: number) => void;
}) {
  const { game, sel } = props;
  if (sel.kind === "pawn") {
    const p = getPawn(game, sel.id);
    if (!p) return null;
    if (p.team === "raider") {
      return (
        <div>
          <Header title={p.name} sub="Assaillant" onClose={props.onClose} />
          <div className="mt-2"><LabeledBar label="Santé" v={p.hp / p.maxHp} c="#cf4f3f" txt={`${Math.ceil(p.hp)} / ${p.maxHp}`} /></div>
          <p className="mt-2 text-[11.5px] leading-snug text-soil-400">Venu piller votre colonie. Vos colons armés et vos tourelles s'en chargeront.</p>
        </div>
      );
    }
    return (
      <div>
        <Header title={p.name} sub={p.stateLabel} onClose={props.onClose} />
        <div className="mt-2 space-y-1.5">
          <LabeledBar label="Santé" v={p.hp / p.maxHp} c="#cf4f3f" txt={`${Math.ceil(p.hp)} / ${p.maxHp}`} />
          <LabeledBar label="Énergie" v={p.needs.energy} c="#7ab2c6" />
          <LabeledBar label="Satiété" v={p.needs.food} c="#e3b64f" />
          <LabeledBar label="Détente" v={p.needs.joy} c="#9ab465" />
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-[12px] font-semibold text-soil-100">
          Moral :
          <span className={p.mood > 0.6 ? "text-moss-400" : p.mood > 0.35 ? "text-ember-400" : "text-blood-400"}>
            {Math.round(p.mood * 100)} %
          </span>
        </p>
        <p className="panel-title mt-3">Compétences</p>
        <div className="mt-1.5 space-y-1">
          {SKILL_ORDER.map((sk) => {
            const lvl = skillLevel(p.xp[sk]);
            const next = 12 * (lvl + 1) * (lvl + 1);
            const prev = 12 * lvl * lvl;
            const frac = lvl >= 20 ? 1 : (p.xp[sk] - prev) / (next - prev);
            return (
              <div key={sk} className="flex items-center gap-2">
                <span className="w-[86px] text-[11px] text-soil-300">{SKILL_LABELS[sk]}</span>
                <span className="w-5 text-center font-mono text-[11px] font-semibold text-ember-400">{lvl}</span>
                <div className="bar flex-1"><i style={{ width: `${frac * 100}%`, background: "#8a7a55" }} /></div>
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex gap-1.5">
          <button className={`btn flex-1 !py-1.5 !text-[11px] ${props.follow === p.id ? "on" : ""}`}
            onClick={() => props.onFollow(props.follow === p.id ? null : p.id)}>
            {props.follow === p.id ? "Ne plus suivre" : "Suivre"}
          </button>
        </div>
        {p.hp < p.maxHp - 10 && (
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-soil-400">
            <HeartPulse size={12} className="text-blood-400" /> Blessé — dort et se soigne ; un soigneur avec des herbes accélère tout.
          </p>
        )}
      </div>
    );
  }
  const o = game.objects.get(sel.id);
  if (!o) return null;
  const def = BUILD_DEFS[o.kind as BuildKind];
  return (
    <div>
      <Header title={objLabel(o)} sub={o.bp ? "Chantier en cours" : def ? "Construction" : "Ressource naturelle"} onClose={props.onClose} />
      {o.maxHp > 1 && (
        <div className="mt-2"><LabeledBar label="Solidité" v={o.hp / o.maxHp} c="#8a7a55" txt={`${Math.ceil(o.hp)} / ${o.maxHp}`} /></div>
      )}
      {o.bp && (
        <>
          <div className="mt-1.5"><LabeledBar label="Progression" v={o.bp.progress / o.bp.total} c="#e09f3e" txt={`${Math.floor((o.bp.progress / o.bp.total) * 100)} %`} /></div>
          <p className="mt-2 text-[11px] text-soil-400">Un colon avec la tâche « Construction » activée viendra bâtir.</p>
        </>
      )}
      {o.kind === "plot" && !o.bp && (
        <p className="mt-2 text-[11.5px] leading-snug text-soil-400">
          {o.plotState === 0 && "Un agriculteur sèmera ici. La croissance dépend des saisons."}
          {o.plotState === 1 && `Croissance : ${Math.floor((o.growth ?? 0) * 100)} %. Récolte à maturité.`}
          {o.plotState === 2 && "Récolte prête ! Un agriculteur va ramasser les pommes de terre."}
        </p>
      )}
      {(o.bp || def) && (
        <button className="btn danger mt-3 w-full !py-1.5 !text-[11px]" onClick={() => props.onDemolish(o.id)}>
          <span className="flex items-center justify-center gap-1.5"><X size={12} /> {o.bp ? "Annuler le chantier (remboursé)" : "Démolir"}</span>
        </button>
      )}
      {!o.bp && !def && (
        <p className="mt-2 text-[11.5px] leading-snug text-soil-400">
          {o.kind === "tree" && "Bois à couper — activez la tâche « Bûcheron »."}
          {o.kind === "rock" && "Pierre à miner — tâche « Minage »."}
          {o.kind === "steel" && "Vestige métallique — de l'acier pour les tourelles."}
          {o.kind === "bush" && (o.hasBerries ? "Des baies à cueillir… ou à manger sur pied." : "Épuisé — les baies repousseront.")}
          {o.kind === "flower" && (o.hasBerries ? "Herbes médicinales en fleur." : "Fanées — repousseront plus tard.")}
          {o.kind === "item" && "En attente d'un transporteur vers la zone de stockage."}
        </p>
      )}
    </div>
  );
}

function Header({ title, sub, onClose }: { title: string; sub: string; onClose: () => void }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <div>
        <p className="font-display text-[14px] font-bold leading-tight text-soil-50">{title}</p>
        <p className="font-mono text-[10.5px] text-soil-400">{sub}</p>
      </div>
      <button className="btn !border-0 !px-1.5 !py-1" onClick={onClose} title="Fermer"><X size={13} /></button>
    </div>
  );
}

function LabeledBar({ label, v, c, txt }: { label: string; v: number; c: string; txt?: string }) {
  return (
    <div>
      <div className="mb-0.5 flex justify-between text-[10.5px]">
        <span className="text-soil-400">{label}</span>
        <span className="font-mono text-soil-300">{txt ?? `${Math.round(Math.max(0, Math.min(1, v)) * 100)} %`}</span>
      </div>
      <div className="bar"><i style={{ width: `${Math.max(0, Math.min(100, v * 100))}%`, background: c }} /></div>
    </div>
  );
}
