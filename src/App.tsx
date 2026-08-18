import { useEffect, useRef, useState } from "react";
import {
  ArrowUpCircle, Baby, ChevronRight, Dices, FlaskConical, Hammer, Heart, HelpCircle,
  ListChecks, Lock, Moon, Pause, Play, Skull, Sun, Tent, Users, Volume2, VolumeX, X,
} from "lucide-react";
import {
  BUILD_DEFS, BUILD_ORDER, CARRIERS, CARRIER_ORDER, CAT_LABELS, DIFFICULTIES, MAP_H, MAP_W,
  RES_INFO, RES_ORDER, SEASONS, SKILL_ORDER, STORAGE_LEVELS, STORYTELLERS, TECHS, TOOLS,
  TOOL_ORDER, TOTEM_RADIUS, TOWER_VISION, TRAITS, UPGRADE_COSTS, WORK_INFO, WORK_ORDER, YEAR_DAYS,
} from "./game/types";
import type { BuildCat, CarrierKind, GameState, Pawn, Res, SkillKey, ToolKind, WorkKey } from "./game/types";
import {
  baseLabel, buildAt, cancelAt, carryCap, createGame, craftCarrier, craftTool, demolish, randomColonyName,
  recallToCamp, startResearch, storageCap, storageUsed, techUnlocked, tileInfo, toggleSound,
  update, upgradeAt, upgradeStorage, xpForLevel,
} from "./game/engine";
import { renderGame, renderMinimap } from "./game/render";
import type { View } from "./game/render";
import { sfx } from "./game/audio";

/* ============================================================ */
export default function App() {
  const [screen, setScreen] = useState<"start" | "game">("start");
  const [setup, setSetup] = useState({ st: 0, diff: 1, name: randomColonyName() });
  const [gameKey, setGameKey] = useState(0);
  return screen === "start"
    ? <StartScreen setup={setup} setSetup={setSetup} onStart={() => { setGameKey((k) => k + 1); setScreen("game"); }} />
    : <GameScreen key={gameKey} st={setup.st} diff={setup.diff} name={setup.name} onExit={() => setScreen("start")} />;
}

/* ---------------- écran titre ---------------- */
function StorytellerPortrait({ hue, accent, idx }: { hue: string; accent: string; idx: number }) {
  return (
    <svg viewBox="0 0 120 140" className="h-full w-full">
      <rect width="120" height="140" fill="#1c1a16" />
      <rect width="120" height="140" fill={`url(#none)`} opacity="0" />
      <circle cx="60" cy="58" r="46" fill={hue} opacity="0.14" />
      <circle cx="60" cy="58" r="34" fill={hue} opacity="0.18" />
      {/* épaules */}
      <path d="M18 140 Q60 92 102 140 Z" fill={hue} opacity="0.55" />
      <path d="M28 140 Q60 104 92 140 Z" fill={hue} opacity="0.7" />
      {/* tête */}
      <circle cx="60" cy="60" r="21" fill="#d9b08a" />
      {idx === 0 && <>
        <path d="M39 56 Q60 30 81 56 L78 46 Q60 26 42 46 Z" fill="#5c4430" />
        <circle cx="60" cy="32" r="8" fill="#5c4430" />
        <rect x="50" y="70" width="20" height="4" rx="2" fill="#a9714b" opacity="0.6" />
      </>}
      {idx === 1 && <>
        <path d="M36 52 Q60 24 84 52 L84 44 Q60 18 36 44 Z" fill="#3a3630" />
        <path d="M44 66 Q60 92 76 66 L76 84 Q60 96 44 84 Z" fill="#8a8f96" />
        <path d="M34 44 L86 44 L80 32 L40 32 Z" fill="#3a3630" />
      </>}
      {idx === 2 && <>
        <path d="M40 44 Q60 30 80 44 L80 66 Q74 52 60 52 Q46 52 40 66 Z" fill="#22201c" />
        <circle cx="78" cy="86" r="6" fill="#c9c0b0" />
        <rect x="74" y="84" width="9" height="2" fill="#8a8f96" />
      </>}
      {/* yeux + bouche */}
      <rect x="51" y="56" width="5" height="4" rx="1" fill="#2a231c" />
      <rect x="64" y="56" width="5" height="4" rx="1" fill="#2a231c" />
      <path d={idx === 1 ? "M52 70 Q60 76 68 70" : "M53 70 Q60 74 67 70"} stroke="#8d5a3b" strokeWidth="2" fill="none" strokeLinecap="round" />
      <rect x="0" y="132" width="120" height="8" fill={accent} opacity="0.25" />
    </svg>
  );
}

function StartScreen(props: {
  setup: { st: number; diff: number; name: string };
  setSetup: (s: { st: number; diff: number; name: string }) => void;
  onStart: () => void;
}) {
  const { setup, setSetup } = props;
  return (
    <div className="relative flex h-full flex-col items-center overflow-y-auto bg-[#0e0d0b] px-6 py-10">
      {/* fond vivant */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="animate-drift absolute -left-24 top-10 h-96 w-96 rounded-full bg-[#e09f3e0d] blur-3xl" />
        <div className="animate-drift absolute -right-32 bottom-0 h-[28rem] w-[28rem] rounded-full bg-[#8fb5650f] blur-3xl" style={{ animationDelay: "-4s" }} />
        <div className="absolute left-1/2 top-0 h-40 w-[120%] -translate-x-1/2 bg-gradient-to-b from-[#e09f3e12] to-transparent" />
      </div>

      <div className="relative z-10 w-full max-w-[1060px]">
        <p className="font-mono text-[11px] uppercase tracking-[0.5em] text-[#8f8a7a]">Simulateur de colonie</p>
        <h1 className="font-display mt-1 text-[52px] font-extrabold leading-none tracking-tight text-[#f2ead2]">
          TERRES <span className="text-[#e09f3e]">BRISÉES</span>
        </h1>
        <p className="mt-2 max-w-[560px] text-[13.5px] leading-relaxed text-[#a8a294]">
          Trois survivants, un totem, un mirador et la brume tout autour. Faites grandir votre camp —
          chassez, minez, fondez des outils, fondez une famille — car personne d'autre ne viendra.
        </p>

        {/* conteurs */}
        <div className="font-display mt-8 text-[12px] font-bold uppercase tracking-[0.22em] text-[#8f8a7a]">1 · Choisissez votre conteur</div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          {STORYTELLERS.map((st, i) => (
            <button key={st.id} onClick={() => { setSetup({ ...setup, st: i }); sfx.play("click"); }}
              className={`group relative overflow-hidden rounded-md border text-left transition-all duration-200 ${
                setup.st === i ? "border-[#e09f3e] bg-[#221f18] shadow-[0_0_0_1px_#e09f3e,0_12px_36px_rgba(224,159,62,0.18)]"
                  : "border-[#2e3238] bg-[#17181c] hover:-translate-y-0.5 hover:border-[#4a4f57]"}`}>
              <div className="flex gap-3 p-3">
                <div className="h-[120px] w-[100px] shrink-0 overflow-hidden rounded border border-[#2e3238]">
                  <StorytellerPortrait hue={st.hue} accent={st.accent} idx={i} />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-[17px] font-extrabold text-[#f2ead2]">{st.name}</div>
                  <div className="font-display text-[11px] font-bold uppercase tracking-widest" style={{ color: st.hue }}>{st.title}</div>
                  <p className="mt-1.5 text-[11.5px] leading-snug text-[#a8a294]">{st.desc}</p>
                </div>
              </div>
              <div className="h-[3px] w-full transition-all" style={{ background: setup.st === i ? st.hue : "transparent" }} />
            </button>
          ))}
        </div>

        {/* difficulté + nom */}
        <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <div className="font-display text-[12px] font-bold uppercase tracking-[0.22em] text-[#8f8a7a]">2 · Difficulté</div>
            <div className="mt-3 flex gap-2">
              {DIFFICULTIES.map((d, i) => (
                <button key={d.id} onClick={() => { setSetup({ ...setup, diff: i }); sfx.play("click"); }}
                  className={`flex-1 rounded-md border px-3 py-2.5 text-left transition-all ${
                    setup.diff === i ? "border-[#e09f3e] bg-[#221f18]" : "border-[#2e3238] bg-[#17181c] hover:border-[#4a4f57]"}`}>
                  <div className="font-display text-[14px] font-extrabold text-[#f2ead2]">{d.label}</div>
                  <div className="mt-0.5 text-[10.5px] leading-snug text-[#8f8a7a]">{d.desc}</div>
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="font-display text-[12px] font-bold uppercase tracking-[0.22em] text-[#8f8a7a]">3 · Nom de la colonie</div>
            <div className="mt-3 flex gap-2">
              <input value={setup.name} onChange={(e) => setSetup({ ...setup, name: e.target.value })}
                maxLength={24}
                className="font-display h-12 min-w-0 flex-1 rounded-md border border-[#2e3238] bg-[#17181c] px-4 text-[16px] font-bold text-[#f2ead2] outline-none transition-colors focus:border-[#e09f3e]" />
              <button title="Nom aléatoire" onClick={() => { setSetup({ ...setup, name: randomColonyName() }); sfx.play("click"); }}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-[#2e3238] bg-[#17181c] text-[#a8a294] transition-colors hover:border-[#e09f3e] hover:text-[#e09f3e]">
                <Dices size={18} />
              </button>
            </div>
          </div>
        </div>

        <button onClick={() => { sfx.play("ui"); props.onStart(); }}
          className="font-display group relative mt-9 h-14 w-full overflow-hidden rounded-md bg-[#e09f3e] text-[17px] font-extrabold uppercase tracking-[0.2em] text-[#1c1508] transition-all hover:bg-[#f0b25b] hover:shadow-[0_10px_40px_rgba(224,159,62,0.35)] active:scale-[0.995]">
          Fonder la colonie
          <ChevronRight className="absolute right-5 top-1/2 -translate-y-1/2 transition-transform group-hover:translate-x-1" size={20} />
        </button>

        <p className="mt-5 text-center font-mono text-[10.5px] text-[#5f5b50]">
          ZQSD / flèches : caméra · molette : zoom · Espace : pause · 1-4 : vitesse · B : construire · Échap : annuler
        </p>
      </div>
    </div>
  );
}

/* ---------------- barre de besoin ---------------- */
function NeedBar({ label, v, color }: { label: string; v: number; color: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-[44px] text-[9px] uppercase tracking-wide text-[#8f8a7a]">{label}</span>
      <div className="h-[7px] flex-1 overflow-hidden rounded-sm bg-[#12141800] ring-1 ring-[#2e3238]" style={{ background: "#14161a" }}>
        <div className="h-full rounded-sm transition-all duration-500" style={{ width: `${Math.round(v * 100)}%`, background: color }} />
      </div>
    </div>
  );
}
const needColor = (v: number) => (v > 0.5 ? "#8fb565" : v > 0.25 ? "#e0b23e" : "#d95d4a");

function MoodFace({ mood }: { mood: number }) {
  const c = mood > 65 ? "#8fb565" : mood > 35 ? "#e0b23e" : "#d95d4a";
  return (
    <svg viewBox="0 0 20 20" className="h-[15px] w-[15px]">
      <circle cx="10" cy="10" r="8.4" fill="none" stroke={c} strokeWidth="1.6" />
      <circle cx="7" cy="8.4" r="1.2" fill={c} />
      <circle cx="13" cy="8.4" r="1.2" fill={c} />
      {mood > 65 ? <path d="M6.4 12.4 Q10 15.4 13.6 12.4" stroke={c} strokeWidth="1.4" fill="none" strokeLinecap="round" />
        : mood > 35 ? <path d="M6.6 13.2 L13.4 13.2" stroke={c} strokeWidth="1.4" strokeLinecap="round" />
        : <path d="M6.4 14 Q10 11.2 13.6 14" stroke={c} strokeWidth="1.4" fill="none" strokeLinecap="round" />}
    </svg>
  );
}

function Stat({ label, v }: { label: string; v: string }) {
  return (
    <div className="rounded border border-[#2e3238] bg-[#14161a] px-2 py-2 text-center">
      <div className="font-display text-[19px] font-extrabold text-[#f2ead2]">{v}</div>
      <div className="text-[9.5px] uppercase tracking-wider text-[#8f8a7a]">{label}</div>
    </div>
  );
}

/* ============================================================ */
function GameScreen(props: { st: number; diff: number; name: string; onExit: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mmRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<GameState | null>(null);
  if (!gameRef.current) gameRef.current = createGame(props.st, props.diff, props.name);

  const camRef = useRef({ x: gameRef.current.spawn.x - 14, y: gameRef.current.spawn.y - 10, z: 26 });
  const keysRef = useRef(new Set<string>());
  const mouseRef = useRef({ sx: 0, sy: 0, wx: -10, wy: -10, pan: false, paint: false, lx: 0, ly: 0, plX: -99, plY: -99, moved: false });

  const [speed, setSpeed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tab, setTab] = useState<"colons" | "construire" | "priorites" | "techno">("colons");
  const [build, setBuild] = useState<string | null>(null);
  const [demolishMode, setDemolishMode] = useState(false);
  const [sel, setSel] = useState<number | null>(null);
  const [selTile, setSelTile] = useState<{ x: number; y: number } | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [expandedRes, setExpandedRes] = useState(false);
  const [, setTick] = useState(0);

  const speedRef = useRef(speed); speedRef.current = speed;
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const buildRef = useRef(build); buildRef.current = build;
  const demolishRef = useRef(demolishMode); demolishRef.current = demolishMode;
  const selRef = useRef(sel); selRef.current = sel;
  const selTileRef = useRef(selTile); selTileRef.current = selTile;

  const g = () => gameRef.current!;

  /* ---------- boucle ---------- */
  useEffect(() => {
    const canvas = canvasRef.current!;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(canvas.clientWidth * dpr);
      canvas.height = Math.floor(canvas.clientHeight * dpr);
    };
    resize();
    window.addEventListener("resize", resize);

    const onKey = (e: KeyboardEvent, down: boolean) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      if (down) keysRef.current.add(k); else keysRef.current.delete(k);
      if (!down) return;
      if (k === " ") setPaused((p) => !p);
      if (k === "1") { setSpeed(0); setPaused(false); }
      if (k === "2") { setSpeed(1); setPaused(false); }
      if (k === "3") { setSpeed(2); setPaused(false); }
      if (k === "4") { setSpeed(3); setPaused(false); }
      if (k === "b") setTab("construire");
      if (k === "escape") { setBuild(null); setDemolishMode(false); setSel(null); setSelTile(null); }
    };
    const kd = (e: KeyboardEvent) => onKey(e, true);
    const ku = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);

    const hud = window.setInterval(() => setTick((t) => t + 1), 250);

    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const gm = g();
      const keys = keysRef.current;
      const mv = 26 * dt;
      if (keys.has("arrowleft") || keys.has("q") || keys.has("a")) camRef.current.x -= mv;
      if (keys.has("arrowright") || keys.has("d")) camRef.current.x += mv;
      if (keys.has("arrowup") || keys.has("z") || keys.has("w")) camRef.current.y -= mv;
      if (keys.has("arrowdown") || keys.has("s")) camRef.current.y += mv;

      update(gm, dt, speedRef.current, pausedRef.current || !!gm.gameOver);

      const w = canvas.width, h = canvas.height;
      const vw = w / camRef.current.z, vh = h / camRef.current.z;
      camRef.current.x = Math.max(-8, Math.min(MAP_W + 8 - vw, camRef.current.x));
      camRef.current.y = Math.max(-8, Math.min(MAP_H + 8 - vh, camRef.current.y));

      const ctx = canvas.getContext("2d")!;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const view: View = { camX: camRef.current.x, camY: camRef.current.y, zoom: camRef.current.z, w, h, time: now / 1000 };
      const m = mouseRef.current;
      const hx = Math.floor(m.wx), hy = Math.floor(m.wy);
      renderGame(ctx, gm, view, {
        hover: m.sx >= 0 && hx >= 0 && hy >= 0 && hx < MAP_W && hy < MAP_H ? { x: hx, y: hy } : null,
        build: buildRef.current, demolish: demolishRef.current, selectedId: selRef.current,
        selTile: selTileRef.current,
      });
      if (mmRef.current) renderMinimap(mmRef.current, gm, view);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.clearInterval(hud);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- souris ---------- */
  const screenToWorld = (sx: number, sy: number) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const dpr = canvasRef.current!.width / rect.width;
    const px = (sx - rect.left) * dpr, py = (sy - rect.top) * dpr;
    return { wx: camRef.current.x + px / camRef.current.z, wy: camRef.current.y + py / camRef.current.z };
  };

  const tryBuildAt = (tx: number, ty: number) => {
    const gm = g();
    if (!buildRef.current) return;
    const r = buildAt(gm, buildRef.current, tx, ty);
    if (r === "ok") sfx.play("build");
  };

  const onMouseDown = (e: React.MouseEvent) => {
    sfx.init();
    const m = mouseRef.current;
    m.sx = e.clientX; m.sy = e.clientY;
    m.moved = false;
    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    m.wx = wx; m.wy = wy;
    const tx = Math.floor(wx), ty = Math.floor(wy);
    if (e.button === 1 || e.button === 2) {
      m.pan = true; m.lx = e.clientX; m.ly = e.clientY;
      return;
    }
    if (e.button !== 0) return;
    if (buildRef.current) {
      m.paint = true;
      m.plX = tx; m.plY = ty;
      tryBuildAt(tx, ty);
      return;
    }
    m.pan = true; m.lx = e.clientX; m.ly = e.clientY;
  };

  const onMouseMove = (e: React.MouseEvent) => {
    const m = mouseRef.current;
    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    m.wx = wx; m.wy = wy;
    setHover({ x: Math.floor(wx), y: Math.floor(wy) });
    const dx = e.clientX - m.lx, dy = e.clientY - m.ly;
    if (m.pan) {
      if (Math.abs(e.clientX - m.sx) + Math.abs(e.clientY - m.sy) > 5) m.moved = true;
      camRef.current.x -= dx / camRef.current.z;
      camRef.current.y -= dy / camRef.current.z;
      m.lx = e.clientX; m.ly = e.clientY;
    } else if (m.paint && buildRef.current) {
      const tx = Math.floor(wx), ty = Math.floor(wy);
      if (tx !== m.plX || ty !== m.plY) { m.plX = tx; m.plY = ty; tryBuildAt(tx, ty); }
    }
  };

  const onMouseUp = (e: React.MouseEvent) => {
    const m = mouseRef.current;
    const wasPaint = m.paint;
    m.pan = false; m.paint = false;
    if (e.button !== 0) return;
    if (wasPaint || m.moved || buildRef.current) return;
    // clic simple : sélection
    const gm = g();
    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    const tx = Math.floor(wx), ty = Math.floor(wy);
    let best: Pawn | null = null, bd = 1.1;
    for (const p of gm.pawns) {
      const d = Math.hypot(p.fx - wx, p.fy + 0.5 - wy);
      if (d < bd) { bd = d; best = p; }
    }
    if (best) { setSel(best.id); setSelTile(null); sfx.play("click"); }
    else {
      setSel(null);
      const oid = gm.tileObj.get(`${tx},${ty}`);
      if (oid !== undefined && gm.objects.has(oid)) { setSelTile({ x: tx, y: ty }); sfx.play("click"); }
      else setSelTile(null);
    }
  };

  const stopMouse = () => { const m = mouseRef.current; m.pan = false; m.paint = false; };

  const onWheel = (e: React.WheelEvent) => {
    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    const z0 = camRef.current.z;
    const z1 = Math.max(3.5, Math.min(64, z0 * Math.exp(-e.deltaY * 0.0012)));
    camRef.current.z = z1;
    camRef.current.x = wx - (wx - camRef.current.x) * (z0 / z1);
    camRef.current.y = wy - (wy - camRef.current.y) * (z0 / z1);
  };

  const onMinimap = (e: React.MouseEvent) => {
    const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
    const k = rect.width / MAP_W;
    const tx = (e.clientX - rect.left) / k, ty = (e.clientY - rect.top) / k;
    const vw = canvasRef.current!.width / camRef.current.z, vh = canvasRef.current!.height / camRef.current.z;
    camRef.current.x = tx - vw / 2; camRef.current.y = ty - vh / 2;
  };

  /* ---------- données HUD ---------- */
  const gm = gameRef.current;
  const colonists = gm.pawns.filter((p) => p.team === "colony");
  const animals = gm.pawns.filter((p) => p.team === "animal");
  const selPawn = sel !== null ? gm.pawns.find((p) => p.id === sel) ?? null : null;
  const selObj = selTile ? gm.objects.get(gm.tileObj.get(`${selTile.x},${selTile.y}`) ?? -1) ?? null : null;
  const info = hover && hover.x >= 0 && hover.y >= 0 && hover.x < MAP_W && hover.y < MAP_H ? tileInfo(gm, hover.x, hover.y) : null;
  const isNight = gm.hour >= 22 || gm.hour < 2;
  const used = storageUsed(gm), cap = storageCap(gm);
  let seenCount = 0;
  for (let i = 0; i < gm.seen.length; i += 97) if (gm.seen[i]) seenCount++;
  const explored = Math.round((seenCount / Math.ceil(gm.seen.length / 97)) * 100);
  const st = STORYTELLERS[props.st];

  const afford = (id: string) => Object.entries(BUILD_DEFS[id].cost).every(([r, n]) => gm.resources[r as Res] >= (n ?? 0));
  const Cost = ({ cost }: { cost: Partial<Record<Res, number>> }) => (
    <span className="inline-flex flex-wrap gap-x-1.5 gap-y-0.5">
      {Object.entries(cost).map(([r, n]) => (
        <span key={r} className={gm.resources[r as Res] >= (n ?? 0) ? "text-[#a8a294]" : "text-[#d95d4a]"}>
          {n} <span style={{ color: RES_INFO[r as Res].color }}>{RES_INFO[r as Res].label.toLowerCase()}</span>
        </span>
      ))}
    </span>
  );

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0e0d0b]">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full cursor-crosshair"
        style={{ imageRendering: "pixelated" }}
        onMouseDown={onMouseDown} onMouseMove={onMouseMove} onMouseUp={onMouseUp}
        onMouseLeave={() => { stopMouse(); setHover(null); mouseRef.current.wx = -10; }}
        onWheel={onWheel}
        onContextMenu={(e) => {
          e.preventDefault();
          mouseRef.current.paint = false;
          if (buildRef.current) setBuild(null);
          else { setSel(null); setSelTile(null); }
        }}
      />

      {/* ======== barre supérieure ======== */}
      <div className="absolute left-0 right-0 top-0 z-20 flex h-[54px] items-center gap-2 border-b border-[#2e3238] bg-[#191c21f2] px-3 shadow-[0_4px_18px_rgba(0,0,0,0.4)]">
        <div className="mr-1 flex min-w-0 items-center gap-2">
          <div className="h-8 w-8 shrink-0 rounded-sm border border-[#e09f3e55] bg-[#221f18]" style={{ boxShadow: `inset 0 0 12px ${st.hue}33` }}>
            <div className="flex h-full items-center justify-center">
              {isNight ? <Moon size={15} style={{ color: st.hue }} /> : <Sun size={15} style={{ color: st.hue }} />}
            </div>
          </div>
          <div className="min-w-0 leading-tight">
            <div className="font-display truncate text-[14px] font-extrabold text-[#f2ead2]">{gm.colonyName}</div>
            <div className="font-mono text-[9.5px] uppercase tracking-wider text-[#8f8a7a]">
              Jour {Math.floor(gm.day) + 1} · {SEASONS[gm.season]} · An {gm.year} · {String(Math.floor(gm.hour)).padStart(2, "0")}h{String(Math.floor((gm.hour % 1) * 60)).padStart(2, "0")}
            </div>
          </div>
        </div>

        {/* ressources */}
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
          {(["wood", "food", "rock", "steel", "sapling"] as Res[]).map((r) => (
            <div key={r} title={RES_INFO[r].label} className="flex shrink-0 items-center gap-1 rounded border border-[#2e3238] bg-[#14161a] px-2 py-1">
              <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: RES_INFO[r].color }} />
              <span className="font-mono text-[12px] font-semibold text-[#e8e2d0]">
                {Math.floor(gm.resources[r])}
                {r === "food" && <span className={used >= cap ? "font-bold text-[#d95d4a]" : "text-[#5f5b50]"}> · {used}/{cap}</span>}
              </span>
            </div>
          ))}
          <button onClick={() => setExpandedRes((v) => !v)}
            className={`shrink-0 rounded border px-2 py-1 text-[10px] font-bold uppercase tracking-wide transition-colors ${
              expandedRes ? "border-[#e09f3e] text-[#e09f3e]" : "border-[#2e3238] bg-[#14161a] text-[#8f8a7a] hover:text-[#e8e2d0]"}`}>
            + pierres & minerais
          </button>
          {expandedRes && (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1 overflow-hidden">
              {RES_ORDER.slice(5).map((r) => gm.resources[r] > 0 && (
                <span key={r} className="flex shrink-0 items-center gap-1 rounded border border-[#2e3238] bg-[#14161a] px-1.5 py-0.5">
                  <span className="h-2 w-2 rounded-[2px]" style={{ background: RES_INFO[r].color }} />
                  <span className="font-mono text-[11px] text-[#d8cfae]">{Math.floor(gm.resources[r])}</span>
                </span>
              ))}
            </div>
          )}
          <div title="Territoire exploré" className="ml-auto flex shrink-0 items-center gap-1.5 rounded border border-[#2e3238] bg-[#14161a] px-2 py-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#7fd9c9]">Brume</span>
            <span className="font-mono text-[12px] text-[#e8e2d0]">{explored} %</span>
          </div>
        </div>

        {/* contrôles temps */}
        <div className="flex shrink-0 items-center overflow-hidden rounded border border-[#2e3238]">
          <button title="Pause (Espace)" onClick={() => { sfx.play("click"); setPaused((p) => !p); }}
            className={`flex h-9 w-9 items-center justify-center ${paused ? "bg-[#e09f3e] text-[#1c1508]" : "bg-[#1e2126] text-[#a8a294] hover:text-[#e8e2d0]"}`}>
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
          {[1, 2, 3, 6].map((sp, i) => (
            <button key={sp} title={`Vitesse ×${sp} (touche ${i + 1})`}
              onClick={() => { sfx.play("click"); setSpeed(i); setPaused(false); }}
              className={`font-display flex h-9 w-10 items-center justify-center border-l border-[#33363d] text-[11px] font-extrabold ${
                !paused && speed === i ? "bg-[#3a3f47] text-[#f2ead2]" : "bg-[#1e2126] text-[#a8a294] hover:text-[#e8e2d0]"}`}>
              ×{sp}
            </button>
          ))}
        </div>

        <button title="Rappeler tous les colons au camp le plus proche" onClick={() => { sfx.play("click"); recallToCamp(gm); }}
          className="ml-1 flex h-9 shrink-0 items-center gap-1.5 rounded border border-[#33363d] bg-[#1e2126] px-2.5 text-[#a8a294] transition-colors hover:border-[#e09f3e] hover:text-[#f2ead2]">
          <Tent size={15} className="text-[#e09f3e]" />
          <span className="font-display text-[11px] font-extrabold uppercase tracking-wider">Rappeler</span>
        </button>
        <button title="Son" onClick={() => { const on = toggleSound(); setSoundOn(on); }}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[#33363d] bg-[#1e2126] text-[#a8a294] hover:text-[#e8e2d0]">
          {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>
        <button title="Aide" onClick={() => setShowHelp((v) => !v)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[#33363d] bg-[#1e2126] text-[#a8a294] hover:text-[#e8e2d0]">
          <HelpCircle size={15} />
        </button>
      </div>

      {/* ======== faune ======== */}
      {animals.length > 0 && (
        <div className="pointer-events-none absolute left-1/2 top-[62px] z-10 -translate-x-1/2">
          <div className="flex items-center gap-2 rounded border border-[#6a5a38] bg-[#241f14e8] px-4 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.4)]">
            <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden>
              <circle cx="6.5" cy="8" r="2.1" fill="#d9b98a" /><circle cx="12" cy="5.8" r="2.1" fill="#d9b98a" />
              <circle cx="17.5" cy="8" r="2.1" fill="#d9b98a" />
              <path d="M12 11c-3.2 0-5.7 2.7-5.7 5.6 0 1.7 1.3 2.7 2.9 2.7 1.1 0 1.9-.7 2.8-.7s1.7.7 2.8.7c1.6 0 2.9-1 2.9-2.7C17.7 13.7 15.2 11 12 11Z" fill="#d9b98a" />
            </svg>
            <span className="font-display text-[12px] font-bold tracking-wide text-[#e8d9ae]">
              Faune — {animals.length} animal{animals.length > 1 ? "x" : ""} dans la région
            </span>
          </div>
        </div>
      )}

      {/* ======== panneau colons ======== */}
      <div className="absolute left-2.5 top-[70px] z-10 w-[218px] space-y-1.5 overflow-y-auto pr-0.5" style={{ maxHeight: "calc(100vh - 240px)" }}>
        <div className="font-display flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#8f8a7a]">
          <Users size={12} /> Colons · {colonists.length}
        </div>
        {colonists.map((p) => (
          <button key={p.id} onClick={() => { setSel(p.id); setSelTile(null); setTab("colons"); sfx.play("click"); }}
            className={`block w-full rounded border px-2.5 py-2 text-left transition-all ${
              sel === p.id ? "border-[#e09f3e] bg-[#26221ae8]" : "border-[#2e3238] bg-[#1a1d22dd] hover:border-[#4a4f57]"}`}>
            <div className="flex items-center justify-between gap-1">
              <span className="font-display truncate text-[13px] font-bold text-[#f2ead2]">{p.name}</span>
              <span className="flex shrink-0 items-center gap-1 text-[10px] text-[#8f8a7a]">
                {p.pregnant !== null && <Baby size={11} className="text-[#e8b6c7]" />}
                <MoodFace mood={p.mood} />
              </span>
            </div>
            <div className="mt-0.5 text-[10px] text-[#8f8a7a]">
              {Math.floor(p.age)} ans · {p.age < 16 ? "enfant" : p.sex === "F" ? "colon" : "colon"} · <span className="text-[#c9c0a4]">{p.stateLabel}</span>
            </div>
            <div className="mt-1.5 space-y-0.5">
              <NeedBar label="Énerg" v={p.needs.energy} color={needColor(p.needs.energy)} />
              <NeedBar label="Faim" v={p.needs.food} color={needColor(p.needs.food)} />
              <NeedBar label="Détente" v={p.needs.recreation} color={needColor(p.needs.recreation)} />
            </div>
          </button>
        ))}
        {colonists.length === 0 && (
          <div className="rounded border border-[#2e3238] bg-[#1a1d22dd] px-3 py-3 text-center text-[12px] text-[#8f8a7a]">
            Plus personne… la colonie s'éteint.
          </div>
        )}
      </div>

      {/* ======== inspecteur (pion ou bâtiment sélectionné) ======== */}
      {(selPawn || selObj) && (
        <div className="animate-fade-up absolute left-[240px] top-[70px] z-10 w-[264px] rounded border border-[#2e3238] bg-[#191c21f5] p-3 shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
          {selPawn && <PawnDetails p={selPawn} partner={selPawn.partnerId !== null ? gm.pawns.find((q) => q.id === selPawn.partnerId) : undefined} />}
          {selObj && !selPawn && (
            <div>
              <div className="font-display text-[14px] font-extrabold text-[#f2ead2]">{baseLabel(gm, selObj)}</div>
              <div className="mt-0.5 text-[11px] text-[#8f8a7a]">{BUILD_DEFS[selObj.kind]?.desc ?? "Objet du monde."}</div>
              {(selObj.kind === "totem" || selObj.kind === "watchtower") && (
                <>
                  <div className="mt-2 flex items-center gap-1">
                    {[1, 2, 3].map((lv) => (
                      <span key={lv} className={`h-2 w-6 rounded-sm ${lv <= (selObj.level ?? 1) ? "bg-[#e8c05b]" : "bg-[#2e3238]"}`} />
                    ))}
                    <span className="ml-1.5 text-[10.5px] text-[#a8a294]">
                      Rayon {selObj.kind === "totem" ? TOTEM_RADIUS[(selObj.level ?? 1) - 1] : TOWER_VISION[(selObj.level ?? 1) - 1]} cases
                    </span>
                  </div>
                  {(() => {
                    const lvl = selObj.level ?? 1;
                    const cost = UPGRADE_COSTS[selObj.kind][lvl + 1];
                    if (!cost) return <div className="mt-2 text-[10.5px] font-bold uppercase tracking-wider text-[#8fb565]">Niveau maximum</div>;
                    const ok = Object.entries(cost).every(([r, n]) => gm.resources[r as Res] >= (n ?? 0));
                    return (
                      <button onClick={() => {
                          const r = upgradeAt(gm, selObj.x, selObj.y);
                          if (r === "ok") setTick((t) => t + 1); else sfx.play("error");
                        }}
                        disabled={!ok}
                        className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded border px-2 py-2 text-[11px] font-bold transition-colors ${
                          ok ? "border-[#e09f3e] bg-[#2b2517] text-[#f2c878] hover:bg-[#3a3018]" : "border-[#33363d] bg-[#1e2126] text-[#5f5b50]"}`}>
                        <ArrowUpCircle size={14} /> Améliorer niv. {lvl + 1} — <Cost cost={cost} />
                      </button>
                    );
                  })()}
                </>
              )}
              {selObj.maxHp > 1 && (
                <div className="mt-2">
                  <NeedBar label="PV" v={selObj.hp / selObj.maxHp} color={needColor(selObj.hp / selObj.maxHp)} />
                </div>
              )}
              <div className="mt-2.5 flex gap-1.5">
                {selObj.bp && (
                  <button onClick={() => { cancelAt(gm, selObj.x, selObj.y); setSelTile(null); sfx.play("demolish"); }}
                    className="flex-1 rounded border border-[#7a5a30] bg-[#2a2115] px-2 py-1.5 text-[11px] font-bold text-[#e0b23e] hover:bg-[#3a3018]">
                    Annuler (remboursé)
                  </button>
                )}
                <button onClick={() => { if (demolish(gm, selObj.x, selObj.y)) { setSelTile(null); sfx.play("demolish"); } else sfx.play("error"); }}
                  className="flex-1 rounded border border-[#7a2e24] bg-[#2a1512] px-2 py-1.5 text-[11px] font-bold text-[#ff9d86] hover:bg-[#3a1d18]">
                  Démolir (50 %)
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======== onglets bas-gauche ======== */}
      <div className="absolute bottom-2.5 left-2.5 z-10 w-[400px] max-w-[calc(100vw-16px)]">
        <div className="flex gap-1">
          {([["colons", "Colons", Users], ["construire", "Construire", Hammer], ["priorites", "Priorités", ListChecks], ["techno", "Techno", FlaskConical]] as ["colons" | "construire" | "priorites" | "techno", string, typeof Users][]).map(([id, label, Icon]) => (
            <button key={id} onClick={() => { setTab(id); sfx.play("click"); }}
              className={`flex h-9 items-center gap-1.5 rounded-t border border-b-0 px-3 text-[12px] font-bold transition-colors ${
                tab === id ? "border-[#e09f3e] bg-[#23262d] text-[#e09f3e]" : "border-[#2e3238] bg-[#191c21cc] text-[#8f8a7a] hover:text-[#d8cfae]"}`}>
              <Icon size={13} /> {label}
              {id === "construire" && build && <span className="ml-1 rounded-sm bg-[#e09f3e] px-1 text-[9px] text-[#1c1508]">{BUILD_DEFS[build]?.short}</span>}
            </button>
          ))}
        </div>
        <div className="max-h-[248px] overflow-y-auto rounded rounded-tl-none border border-[#2e3238] bg-[#191c21f2] p-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
          {tab === "colons" && (
            <div className="text-[12px] leading-relaxed text-[#a8a294]">
              Sélectionnez un colon dans la liste de gauche pour consulter son <b className="text-[#d8cfae]">ADN</b> (traits hérités ou acquis),
              sa <b className="text-[#d8cfae]">mémoire</b> et ses compétences. Les enfants héritent de 35 % du niveau de leurs parents.
            </div>
          )}
          {tab === "construire" && (
            <div>
              {/* stockage */}
              <div className={`mb-2.5 flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 ${used >= cap ? "border-[#d95d4a] bg-[#3a1512cc]" : "border-[#33363d] bg-[#1e2126]"}`}>
                <div className="leading-tight">
                  <div className="font-display text-[11px] font-extrabold uppercase tracking-wider text-[#d8cfae]">Entrepôt · niv. {gm.storageLevel}/3</div>
                  <div className="text-[10.5px] text-[#8f8a7a]">
                    Stock <span className={used >= cap ? "font-bold text-[#ff9d86]" : "text-[#d8cfae]"}>{used} / {cap}</span>
                    {used >= cap && " — plein, plus rien n'est entreposé !"}
                  </div>
                </div>
                {gm.storageLevel < STORAGE_LEVELS.length ? (
                  <button onClick={() => { const r = upgradeStorage(gm); if (r === "ok") sfx.play("build"); else sfx.play("error"); }}
                    className="flex h-8 shrink-0 items-center gap-1 rounded border border-[#e09f3e] bg-[#2b2517] px-2 text-[10px] font-bold text-[#f2c878] hover:bg-[#3a3018]">
                    <ArrowUpCircle size={13} />
                    <Cost cost={STORAGE_LEVELS[gm.storageLevel].cost ?? {}} />
                  </button>
                ) : <span className="shrink-0 text-[9.5px] font-bold uppercase tracking-wider text-[#8fb565]">Maximum</span>}
              </div>

              <div className="mb-2 flex items-center gap-2">
                <button onClick={() => { setDemolishMode((v) => !v); setBuild(null); sfx.play("click"); }}
                  className={`flex h-8 items-center gap-1.5 rounded border px-2.5 text-[11px] font-bold transition-colors ${
                    demolishMode ? "border-[#d95d4a] bg-[#3a1512] text-[#ff9d86]" : "border-[#33363d] bg-[#1e2126] text-[#a8a294] hover:text-[#e8e2d0]"}`}>
                  <X size={12} /> Démolir / Annuler
                </button>
                <span className="text-[10.5px] text-[#5f5b50]">Clic droit : quitter l'outil · glisser pour tracer</span>
              </div>

              {(Object.keys(CAT_LABELS) as BuildCat[]).map((cat) => (
                <div key={cat} className="mb-2.5">
                  <div className="font-display mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#8f8a7a]">{CAT_LABELS[cat]}</div>
                  <div className="grid grid-cols-5 gap-1">
                    {BUILD_ORDER.filter((id) => BUILD_DEFS[id].cat === cat).map((id) => {
                      const def = BUILD_DEFS[id];
                      const unlocked = techUnlocked(gm, def.tech);
                      const ok = unlocked && afford(id);
                      const active = build === id;
                      return (
                        <button key={id} onClick={() => { if (unlocked) { setBuild(build === id ? null : id); setDemolishMode(false); sfx.play("click"); } }}
                          title={`${def.name} — ${def.desc}${unlocked ? "" : ` (nécessite ${TECHS.find((t) => t.id === def.tech)?.name})`}`}
                          className={`relative flex h-[52px] flex-col items-center justify-center gap-0.5 rounded border px-1 transition-all ${
                            active ? "border-[#e09f3e] bg-[#2b2517] shadow-[0_0_10px_rgba(224,159,62,0.35)]"
                              : ok ? "border-[#33363d] bg-[#1e2126] hover:border-[#5a5f68] hover:bg-[#23262d]"
                              : "border-[#24272c] bg-[#171a1e] opacity-60"}`}>
                          {!unlocked && <Lock size={11} className="absolute right-1 top-1 text-[#5f5b50]" />}
                          <span className={`font-display text-[10.5px] font-bold leading-tight ${active ? "text-[#f2c878]" : ok ? "text-[#d8cfae]" : "text-[#6a665a]"}`}>{def.short}</span>
                          <span className="text-[8.5px] leading-tight text-[#8f8a7a]">
                            {Object.entries(def.cost).length === 0 ? "gratuit" : Object.entries(def.cost).map(([r, n]) => `${n}${RES_INFO[r as Res].label[0].toLowerCase()}`).join(" ")}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* forge */}
              <div className="font-display mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#8f8a7a]">Forge — outils</div>
              <div className="grid grid-cols-2 gap-1.5">
                {TOOL_ORDER.map((t: ToolKind) => {
                  const def = TOOLS[t];
                  const owned = gm.tools[t];
                  const can = gm.fx.forge && gm.resources.wood >= def.wood && gm.resources[def.stone] >= 10 && gm.resources[def.ore] >= 8;
                  return (
                    <button key={t} onClick={() => { const r = craftTool(gm, t); if (r !== "ok") sfx.play("error"); }}
                      disabled={!can}
                      title={`${def.desc} — coût : ${def.wood} bois, 10 ${RES_INFO[def.stone].label.toLowerCase()}, 8 ${RES_INFO[def.ore].label.toLowerCase()}${gm.fx.forge ? "" : " (nécessite une forge construite)"}`}
                      className={`rounded border px-2 py-1.5 text-left transition-colors ${
                        owned > 0 ? "border-[#8fb56566] bg-[#1c241a]" : can ? "border-[#33363d] bg-[#1e2126] hover:border-[#e09f3e]" : "border-[#24272c] bg-[#171a1e] opacity-60"}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-display text-[11px] font-bold text-[#d8cfae]">{def.label}</span>
                        {owned > 0 && <span className="rounded-sm bg-[#8fb565] px-1 text-[9px] font-bold text-[#12200e]">×{owned}</span>}
                      </div>
                      <div className="text-[9px] text-[#8f8a7a]">{def.desc}</div>
                    </button>
                  );
                })}
              </div>

              {/* transports */}
              <div className="font-display mb-1 mt-2.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#8f8a7a]">Forge — transports</div>
              <div className="mb-1.5 rounded border border-[#33363d] bg-[#1e2126] px-2 py-1 text-[10px] text-[#8f8a7a]">
                Capacité par voyage : <span className="font-bold text-[#e8c05b]">{carryCap(gm)} unités</span>
                {gm.trains.length > 0 && <span className="ml-2 text-[#9fd8e8]">· {gm.trains.length} train{gm.trains.length > 1 ? "s" : ""} en service</span>}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {CARRIER_ORDER.map((c: CarrierKind) => {
                  const def = CARRIERS[c];
                  const owned = gm.carriers[c];
                  const techOk = techUnlocked(gm, def.tech);
                  const can = gm.fx.forge && techOk && gm.resources.wood >= def.wood && gm.resources[def.stone] >= 12 && gm.resources[def.ore] >= 10;
                  const techName = TECHS.find((t) => t.id === def.tech)?.name ?? "";
                  return (
                    <button key={c} onClick={() => { const r = craftCarrier(gm, c); if (r !== "ok") sfx.play("error"); }}
                      disabled={!can}
                      title={`${def.desc} — coût : ${def.wood} bois, 12 ${RES_INFO[def.stone].label.toLowerCase()}, 10 ${RES_INFO[def.ore].label.toLowerCase()}${gm.fx.forge ? "" : " (nécessite une forge construite)"}${techOk ? "" : ` (nécessite ${techName})`}`}
                      className={`rounded border px-2 py-1.5 text-left transition-colors ${
                        owned > 0 ? "border-[#8fb56566] bg-[#1c241a]" : can ? "border-[#33363d] bg-[#1e2126] hover:border-[#e09f3e]" : "border-[#24272c] bg-[#171a1e] opacity-60"}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-display text-[11px] font-bold text-[#d8cfae]">{def.label}</span>
                        {owned > 0 && <span className="rounded-sm bg-[#8fb565] px-1 text-[9px] font-bold text-[#12200e]">×{owned}</span>}
                      </div>
                      <div className="text-[9px] text-[#8f8a7a]">{def.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {tab === "priorites" && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr>
                    <th className="sticky left-0 bg-[#191c21] px-1.5 py-1 text-left font-display text-[10px] uppercase tracking-wider text-[#8f8a7a]">Colon</th>
                    {WORK_ORDER.map((w) => (
                      <th key={w} className="px-1 py-1 font-display text-[9.5px] uppercase tracking-wide text-[#8f8a7a]" title={WORK_INFO[w].label}>{WORK_INFO[w].short}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {colonists.map((p) => (
                    <tr key={p.id} className="border-t border-[#24272c]">
                      <td className="sticky left-0 bg-[#191c21] px-1.5 py-1 font-semibold text-[#d8cfae]">{p.name.split(" ")[0]}</td>
                      {WORK_ORDER.map((w: WorkKey) => (
                        <td key={w} className="px-1 py-1 text-center">
                          <button onClick={() => { if (p.age >= 16) { p.works[w] = !p.works[w]; sfx.play("click"); setTick((t) => t + 1); } }}
                            className={`mx-auto block h-5 w-5 rounded-sm border transition-colors ${
                              p.age < 16 ? "cursor-not-allowed border-[#24272c] bg-[#171a1e]"
                              : p.works[w] ? "border-[#e09f3e] bg-[#e09f3e]" : "border-[#33363d] bg-[#1e2126] hover:border-[#5a5f68]"}`} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-1.5 text-[10px] text-[#5f5b50]">Les enfants ne travaillent pas — ils jouent, dorment et apprennent.</div>
            </div>
          )}
          {tab === "techno" && (
            <div>
              <div className="mb-2 flex items-center justify-between rounded border border-[#33363d] bg-[#1e2126] px-2.5 py-1.5">
                <span className="font-display text-[11px] font-bold uppercase tracking-wider text-[#9fd8e8]">Savoir accumulé</span>
                <span className="font-mono text-[13px] font-semibold text-[#e8e2d0]">{Math.floor(gm.research.points)} pts</span>
              </div>
              <div className="space-y-1.5">
                {TECHS.map((t) => {
                  const done = gm.research.done.includes(t.id);
                  const current = gm.research.current === t.id;
                  const reqOk = !t.req || gm.research.done.includes(t.req);
                  return (
                    <div key={t.id} className={`rounded border px-2.5 py-2 ${done ? "border-[#8fb56566] bg-[#1c241a]" : current ? "border-[#9fd8e8] bg-[#16222a]" : "border-[#33363d] bg-[#1e2126]"}`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-display flex items-center gap-1.5 text-[13px] font-extrabold text-[#f2ead2]">
                            {!reqOk && !done && <Lock size={12} className="text-[#5f5b50]" />}
                            {t.name}
                            {done && <span className="rounded-sm bg-[#8fb565] px-1 text-[9px] font-bold text-[#12200e]">ACQUIS</span>}
                          </div>
                          <div className="text-[10.5px] text-[#8f8a7a]">{t.desc}</div>
                        </div>
                        {!done && (
                          <button onClick={() => { if (reqOk) { startResearch(gm, t.id); sfx.play("click"); setTick((t2) => t2 + 1); } else sfx.play("error"); }}
                            className={`shrink-0 rounded border px-2 py-1.5 text-[10.5px] font-bold transition-colors ${
                              current ? "border-[#9fd8e8] text-[#9fd8e8]"
                              : reqOk ? "border-[#e09f3e] bg-[#2b2517] text-[#f2c878] hover:bg-[#3a3018]"
                              : "border-[#33363d] text-[#5f5b50]"}`}>
                            {current ? `${Math.min(100, Math.floor((gm.research.points / t.cost) * 100))} %` : `Rechercher · ${t.cost}`}
                          </button>
                        )}
                      </div>
                      {current && (
                        <div className="mt-1.5 h-[6px] overflow-hidden rounded-sm bg-[#12141a]">
                          <div className="h-full bg-[#9fd8e8] transition-all" style={{ width: `${Math.min(100, (gm.research.points / t.cost) * 100)}%` }} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ======== droite : minimap + info + journal ======== */}
      <div className="absolute bottom-2.5 right-2.5 top-[62px] z-10 flex w-[248px] flex-col gap-2">
        <canvas ref={mmRef} width={220} height={220}
          onMouseDown={onMinimap}
          className="w-full cursor-pointer rounded border border-[#2e3238] bg-[#101318] shadow-[0_6px_18px_rgba(0,0,0,0.4)]"
          style={{ aspectRatio: "1 / 1" }} />
        {info && (
          <div className="rounded border border-[#2e3238] bg-[#191c21f2] px-2.5 py-2 text-[11px] leading-relaxed">
            <div className="font-display text-[11px] font-extrabold uppercase tracking-wider text-[#8f8a7a]">
              {info.terrain}{info.obj && <span className="text-[#d8cfae]"> — {info.obj}</span>}
            </div>
            {info.lines.map((l, i) => <div key={i} className="text-[#a8a294]">{l}</div>)}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto rounded border border-[#2e3238] bg-[#191c21f2] p-2">
          <div className="font-display mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8f8a7a]">Chronique</div>
          <div className="space-y-1">
            {[...gm.logs].reverse().map((l, i) => (
              <div key={i} className="text-[10.5px] leading-snug">
                <span className="font-mono text-[#5f5b50]">J{l.day} {l.t}</span>{" "}
                <span className={l.kind === "good" ? "text-[#a8cf8a]" : l.kind === "bad" ? "text-[#f0907e]" : "text-[#a8a294]"}>{l.msg}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ======== overlays ======== */}
      {paused && !gm.gameOver && !showHelp && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-start justify-center bg-[#0c0e12a8] pt-[16vh]">
          <div className="rounded border border-[#3a3d44] bg-[#191c21] px-8 py-4 text-center shadow-[0_12px_40px_rgba(0,0,0,0.6)]">
            <div className="font-display text-2xl font-extrabold uppercase tracking-widest text-[#e09f3e]">Pause</div>
            <div className="mt-1 text-[12px] text-[#a8a294]">Espace pour reprendre · le conteur patiente</div>
          </div>
        </div>
      )}

      {showHelp && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0c0e12cc] p-6" onClick={() => setShowHelp(false)}>
          <div className="max-h-[82vh] w-[600px] overflow-y-auto rounded-md border border-[#3a3d44] bg-[#191c21] p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold text-[#f2ead2]">Guide du gouverneur</h2>
              <button onClick={() => setShowHelp(false)} className="text-[#8f8a7a] hover:text-[#e8e2d0]"><X size={18} /></button>
            </div>
            <ul className="mt-4 space-y-2.5 text-[13px] leading-relaxed text-[#a8a294]">
              <li><b className="text-[#d8cfae]">Territoire</b> — vos colons vivent dans les cercles des <b className="text-[#e8c05b]">totems</b> (or) et des <b className="text-[#7fd9c9]">miradors</b> (pointillés) et n'ont pas le droit d'en sortir. Agrandissez-le en construisant des miradors en lisière… et améliorez totems et miradors (clic sur le bâtiment) jusqu'au niveau 3.</li>
              <li><b className="text-[#d8cfae]">Brouillard</b> — la carte est masquée. Les colons, les miradors et les constructions révèlent la zone ; les miradors la révèlent de loin. On ne construit que sur du terrain exploré.</li>
              <li><b className="text-[#d8cfae]">Chasse & traces</b> — les animaux laissent des traces rousses qui s'estompent. Un chasseur sans proie à vue suit la piste la plus fraîche. Les tourelles et les pièges tiennent les prédateurs à distance.</li>
              <li><b className="text-[#d8cfae]">Ressources</b> — un arbre = 100 bois (avec chance de pousse à replanter), roches régionales + minerai. Chaque région de la carte a sa pierre et son minerai. Les mines produisent sans fin.</li>
              <li><b className="text-[#d8cfae]">Outils</b> — construisez une forge puis forgez hache, pioche, houe, marteau et ciseau : chaque outil accélère toute la colonie.</li>
              <li><b className="text-[#d8cfae]">Entrepôt</b> — la capacité de stockage est limitée (onglet Construire, en haut). Plein = plus rien n'est entreposé.</li>
              <li><b className="text-[#d8cfae]">Familles</b> — les adultes de bon moral tombent amoureux ; les enfants héritent de traits et de 35 % des compétences de leurs parents, puis travaillent à 16 ans (1 an ≈ {YEAR_DAYS / 4} saisons… 16 ans ≈ 192 jours).</li>
              <li><b className="text-[#d8cfae]">Temps</b> — 1 journée dure 2 h réelles à vitesse ×1 : jour de 1 h 40 (02 h–22 h) puis nuit de 20 min (22 h–02 h). Vitesses ×1 à ×6. Espace : pause.</li>
              <li><b className="text-[#d8cfae]">Rythme paisible</b> — la faim, l'énergie et la détente baissent très lentement : vos colons ont tout le temps de vivre. Déplacements et travaux sont très rapides.</li>
              <li><b className="text-[#d8cfae]">Voies & transports</b> — tracez des chemins (+60 %), routes (+120 %) et rails (+200 %) pour circuler vite sans se fatiguer. Forgez sacs à dos, chariots et camions pour transporter plus par voyage ; posez deux gares reliées par des rails et une locomotive pour mettre un train en service.</li>
              <li><b className="text-[#d8cfae]">Raccourcis</b> — ZQSD/flèches : caméra · molette : zoom · 1-4 : vitesse · B : construire · Échap : annuler · clic droit : quitter l'outil.</li>
            </ul>
          </div>
        </div>
      )}

      {gm.gameOver && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0c0e12e0] p-6">
          <div className="w-[460px] rounded-md border border-[#7a2e24] bg-[#1c1512] p-7 text-center shadow-[0_20px_60px_rgba(0,0,0,0.7)]">
            <Skull size={40} className="mx-auto text-[#d95d4a]" />
            <h2 className="font-display mt-3 text-3xl font-extrabold uppercase tracking-wider text-[#f2ead2]">La colonie s'éteint</h2>
            <p className="mt-2 text-[13px] text-[#a8a294]">Les Terres Brisées reprennent leurs droits au jour {gm.gameOver.day}.</p>
            <div className="mt-5 grid grid-cols-3 gap-2">
              <Stat label="Jours vécus" v={String(gm.gameOver.day)} />
              <Stat label="Richesse" v={String(gm.gameOver.wealth)} />
              <Stat label="Gibier chassé" v={String(gm.gameOver.kills)} />
            </div>
            <button onClick={() => { sfx.play("click"); props.onExit(); }}
              className="font-display mt-6 h-12 w-full rounded bg-[#e09f3e] text-sm font-extrabold uppercase tracking-wider text-[#1c1508] transition-colors hover:bg-[#f0b25b]">
              Nouvelle colonie
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- fiche colon ---------------- */
function PawnDetails({ p, partner }: { p: Pawn; partner?: Pawn }) {
  const partnerName = partner?.name;
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <div className="font-display text-[15px] font-extrabold text-[#f2ead2]">{p.name}</div>
        <MoodFace mood={p.mood} />
      </div>
      <div className="mt-0.5 text-[11px] text-[#8f8a7a]">
        {Math.floor(p.age)} ans ({Math.floor((p.age % 1) * 12)} mois) · {p.sex === "F" ? "femme" : "homme"} · moral {p.mood} · {p.stateLabel}
      </div>
      {partnerName && (
        <div className="mt-1 flex items-center gap-1 text-[11px] text-[#e8b6c7]"><Heart size={11} /> En couple avec {partnerName}</div>
      )}
      {p.pregnant !== null && (
        <div className="mt-1 flex items-center gap-1 text-[11px] text-[#e8b6c7]"><Baby size={11} /> Attend un enfant</div>
      )}

      <div className="font-display mt-2.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8f8a7a]">ADN — traits</div>
      <div className="mt-1 flex flex-wrap gap-1">
        {p.traits.map((t) => (
          <span key={t} title={TRAITS[t]?.desc} className="rounded border border-[#7c4f77] bg-[#241a28] px-1.5 py-0.5 text-[10px] font-semibold text-[#d8b0e8]">
            {TRAITS[t]?.label ?? t}
          </span>
        ))}
        <span title="Tempérament" className="rounded border border-[#4a6b96] bg-[#16202e] px-1.5 py-0.5 text-[10px] font-semibold text-[#a8c8e8]">
          {p.personality.temperament}
        </span>
        {p.inherited && (
          <span title="Compétences héritées des parents" className="rounded border border-[#8fb56566] bg-[#1c241a] px-1.5 py-0.5 text-[10px] font-semibold text-[#a8cf8a]">
            héritage
          </span>
        )}
      </div>

      <div className="font-display mt-2.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8f8a7a]">Compétences</div>
      <div className="mt-1 space-y-1">
        {SKILL_ORDER.map((k: SkillKey) => {
          const sk = p.skills[k];
          const need = xpForLevel(sk.level);
          return (
            <div key={k} className="flex items-center gap-1.5">
              <span className="w-[72px] text-[9.5px] uppercase tracking-wide text-[#8f8a7a]">{k}</span>
              <span className="font-mono w-4 text-[10px] font-bold text-[#e09f3e]">{sk.level}</span>
              <div className="h-[6px] flex-1 overflow-hidden rounded-sm bg-[#14161a] ring-1 ring-[#2e3238]">
                <div className="h-full bg-[#e09f3e]" style={{ width: `${Math.min(100, (sk.xp / need) * 100)}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="font-display mt-2.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8f8a7a]">Mémoire</div>
      <div className="mt-1 space-y-0.5">
        {p.memories.length === 0 && <div className="text-[10.5px] text-[#5f5b50]">Rien à signaler pour l'instant.</div>}
        {[...p.memories].reverse().slice(0, 6).map((m, i) => {
          const w = m.mood * Math.max(0, 1 - m.age / m.dur);
          return (
            <div key={i} className="flex items-baseline justify-between gap-2 text-[10.5px]">
              <span className="text-[#a8a294]">{m.text}</span>
              <span className={`font-mono shrink-0 ${w >= 0 ? "text-[#a8cf8a]" : "text-[#f0907e]"}`}>{w >= 0 ? "+" : ""}{Math.round(w)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
