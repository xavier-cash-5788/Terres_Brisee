import { useEffect, useRef, useState } from "react";
import {
  ArrowUpCircle, Baby, ChevronRight, Dices, FlaskConical, Hammer, Heart, HelpCircle, ListChecks,
  Lock, Moon, Pause, Play, Skull, Sun, Tent, Users, Volume2, VolumeX, X,
} from "lucide-react";
import {
  BUILD_DEFS, BUILD_ORDER, CAT_LABELS, DIFFICULTIES, RES_INFO, RES_ORDER, SEASONS,
  SKILL_ORDER, STORAGE_LEVELS, STORYTELLERS, TECHS, TOTEM_RADIUS, TOWER_VISION, TRAITS,
  UPGRADE_COSTS, WORK_INFO, WORK_ORDER,
} from "./game/types";
import type { BuildCat, GameState, Pawn, Res, SkillKey, WorkKey } from "./game/types";
import {
  buildAt, cancelAt, createGame, demolish, randomColonyName, recallToCamp, startResearch,
  storageCap, storageUsed, techUnlocked, tileInfo, toggleSound, update, upgradeAt, upgradeStorage,
} from "./game/engine";
import { renderGame, renderMinimap } from "./game/render";
import type { View } from "./game/render";
import { MAP_H, MAP_W } from "./game/types";
import { sfx } from "./game/audio";

/* ============================================================ */
export default function App() {
  const [screen, setScreen] = useState<"menu" | "game">("menu");
  const [storyteller, setStoryteller] = useState(0);
  const [difficulty, setDifficulty] = useState(1);
  const [colonyName, setColonyName] = useState(randomColonyName());
  const [runKey, setRunKey] = useState(0);

  if (screen === "menu") {
    return (
      <Menu
        storyteller={storyteller} setStoryteller={setStoryteller}
        difficulty={difficulty} setDifficulty={setDifficulty}
        colonyName={colonyName} setColonyName={setColonyName}
        onStart={() => { setRunKey((k) => k + 1); setScreen("game"); }}
      />
    );
  }
  return (
    <Game
      key={runKey} storyteller={storyteller} difficulty={difficulty} colonyName={colonyName}
      onExit={() => setScreen("menu")}
    />
  );
}

/* ============================================================ */
function Menu(props: {
  storyteller: number; setStoryteller: (i: number) => void;
  difficulty: number; setDifficulty: (i: number) => void;
  colonyName: string; setColonyName: (s: string) => void;
  onStart: () => void;
}) {
  const [broken, setBroken] = useState<Record<number, boolean>>({});
  return (
    <div className="fixed inset-0 overflow-y-auto bg-[#14161a] text-[#e8e2d0]"
      style={{
        backgroundImage:
          "radial-gradient(1100px 500px at 75% -10%, rgba(224,159,62,0.12), transparent 60%), radial-gradient(900px 600px at 10% 110%, rgba(63,125,92,0.12), transparent 60%), linear-gradient(#171a1f, #101216)",
      }}>
      <div className="mx-auto flex min-h-full w-full max-w-[1120px] flex-col px-6 py-8">
        <header className="flex items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
                <path d="M20 3 33 12v14L20 37 7 26V12Z" fill="none" stroke="#e09f3e" strokeWidth="2.4" />
                <path d="M20 11 27 16v8l-7 6-7-6v-8Z" fill="#e09f3e" opacity="0.85" />
              </svg>
              <h1 className="font-display text-[42px] font-extrabold leading-none tracking-tight text-[#f2ead2]">
                TERRES <span className="text-[#e09f3e]">BRISÉES</span>
              </h1>
            </div>
            <p className="mt-2 max-w-[560px] text-[13px] leading-relaxed text-[#a8a294]">
              Un simulateur de colonie. Trois survivants, une vallée hostile, des pillards à l'horizon.
              Bâtissez, cultivez, fondez des familles — et priez pour que le conteur soit clément.
            </p>
          </div>
          <div className="hidden shrink-0 rounded border border-[#3a3d44] bg-[#1c1f25] px-3 py-2 text-[11px] leading-relaxed text-[#a8a294] md:block">
            <span className="font-semibold text-[#d8cfae]">Commandes</span><br />
            Glisser : caméra · Molette : zoom<br />
            ZQSD / WASD : déplacer · Espace : pause<br />
            Clic droit : annuler · 1-3 : vitesse
          </div>
        </header>

        <section className="mt-8">
          <h2 className="font-display text-[13px] font-bold uppercase tracking-[0.18em] text-[#8f8a7a]">Choisissez votre conteur</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {STORYTELLERS.map((st, i) => (
              <button key={st.name}
                onClick={() => { sfx.init(); sfx.play("click"); props.setStoryteller(i); }}
                className={`group relative overflow-hidden rounded-md border text-left transition-all duration-200 ${
                  props.storyteller === i
                    ? "border-[#e09f3e] shadow-[0_0_0_1px_#e09f3e,0_10px_30px_rgba(0,0,0,0.45)]"
                    : "border-[#33363d] hover:border-[#5a5f68]"
                }`}>
                <div className="relative h-44 w-full overflow-hidden bg-[#23262d]">
                  {!broken[i] ? (
                    <img src={st.img} alt={st.name} onError={() => setBroken((b) => ({ ...b, [i]: true }))}
                      className={`h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105 ${
                        props.storyteller === i ? "" : "opacity-75 saturate-[0.8]"}`} />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Skull size={44} style={{ color: st.accent }} />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#14161a] via-transparent to-transparent" />
                  <div className="absolute bottom-2 left-3">
                    <div className="font-display text-lg font-bold leading-tight text-[#f2ead2]">{st.name}</div>
                    <div className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: st.accent }}>{st.title}</div>
                  </div>
                  {props.storyteller === i && (
                    <div className="absolute right-2 top-2 rounded-sm px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#14161a]" style={{ background: st.accent }}>
                      Choisi
                    </div>
                  )}
                </div>
                <p className="px-3 py-2.5 text-[12px] leading-snug text-[#a8a294]">{st.desc}</p>
              </button>
            ))}
          </div>
        </section>

        <section className="mt-7 grid gap-6 md:grid-cols-[1fr_320px]">
          <div>
            <h2 className="font-display text-[13px] font-bold uppercase tracking-[0.18em] text-[#8f8a7a]">Difficulté</h2>
            <div className="mt-3 flex gap-2">
              {DIFFICULTIES.map((d, i) => (
                <button key={d.label} onClick={() => { sfx.init(); sfx.play("click"); props.setDifficulty(i); }}
                  className={`flex-1 rounded-md border px-3 py-2.5 text-left transition-all ${
                    props.difficulty === i ? "border-[#e09f3e] bg-[#26231c]" : "border-[#33363d] bg-[#1a1d22] hover:border-[#5a5f68]"}`}>
                  <div className={`font-display text-sm font-bold ${props.difficulty === i ? "text-[#e09f3e]" : "text-[#d8cfae]"}`}>{d.label}</div>
                  <div className="mt-0.5 text-[11px] text-[#8f8a7a]">{d.desc}</div>
                </button>
              ))}
            </div>

            <h2 className="font-display mt-7 text-[13px] font-bold uppercase tracking-[0.18em] text-[#8f8a7a]">Nom de la colonie</h2>
            <div className="mt-3 flex gap-2">
              <input value={props.colonyName} onChange={(e) => props.setColonyName(e.target.value)}
                maxLength={26}
                className="h-11 flex-1 rounded-md border border-[#33363d] bg-[#1a1d22] px-3 font-display text-sm font-semibold text-[#e8e2d0] outline-none focus:border-[#e09f3e]" />
              <button onClick={() => { sfx.play("click"); props.setColonyName(randomColonyName()); }}
                className="flex h-11 items-center gap-2 rounded-md border border-[#33363d] bg-[#1a1d22] px-3 text-[12px] font-semibold text-[#a8a294] transition-colors hover:border-[#5a5f68] hover:text-[#e8e2d0]">
                <Dices size={15} /> Aléatoire
              </button>
            </div>

            <button onClick={() => { sfx.init(); sfx.play("ui"); props.onStart(); }}
              className="font-display mt-8 flex h-14 w-full items-center justify-center gap-3 rounded-md bg-[#e09f3e] text-lg font-extrabold uppercase tracking-wider text-[#1c1508] shadow-[0_8px_24px_rgba(224,159,62,0.35)] transition-all hover:bg-[#f0b25b] hover:shadow-[0_10px_32px_rgba(224,159,62,0.5)] active:translate-y-0.5 md:w-auto md:px-12">
              <ChevronRight size={20} /> Fonder la colonie
            </button>
          </div>

          <aside className="rounded-md border border-[#33363d] bg-[#1a1d22] p-4">
            <h3 className="font-display text-[12px] font-bold uppercase tracking-[0.18em] text-[#8f8a7a]">La vie de colon</h3>
            <ul className="mt-3 space-y-2.5 text-[12px] leading-relaxed text-[#a8a294]">
              <li><b className="text-[#d8cfae]">ADN & caractère</b> — chaque colon naît avec des traits génétiques et un tempérament qui colorent son moral.</li>
              <li><b className="text-[#d8cfae]">Mémoire</b> — deuils, naissances, repas chauds : tout laisse une trace qui s'estompe avec le temps.</li>
              <li><b className="text-[#d8cfae]">Familles</b> — des couples se forment, des enfants naissent et grandissent jusqu'à l'âge adulte.</li>
              <li><b className="text-[#d8cfae]">30 constructions</b> — du sac de couchage au phare, débloquées par 5 technologies.</li>
              <li><b className="text-[#d8cfae]">Le temps s'écoule lentement</b> — une journée dure 4 minutes. Savourez chaque saison.</li>
            </ul>
          </aside>
        </section>
        <footer className="mt-10 pb-2 text-center text-[11px] text-[#5f5b50]">
          Hommage aux jeux de colonie — toute ressemblance avec des conteurs existants est un acte d'amour.
        </footer>
      </div>
    </div>
  );
}

/* ============================================================ */
type Tab = "colons" | "construire" | "priorites" | "techno";

function Game(props: { storyteller: number; difficulty: number; colonyName: string; onExit: () => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mmRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<GameState | null>(null);
  const camRef = useRef({ x: 0, y: 0, z: 20 });
  const mouseRef = useRef({ sx: 0, sy: 0, wx: 0, wy: 0, pan: false, paint: false, lx: 0, ly: 0, plX: -99, plY: -99 });
  const keysRef = useRef<Set<string>>(new Set());

  const [, setTick] = useState(0);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [tab, setTab] = useState<Tab>("colons");
  const [build, setBuild] = useState<string | null>(null);
  const [demolishMode, setDemolishMode] = useState(false);
  const [sel, setSel] = useState<number | null>(null);
  const [selTile, setSelTile] = useState<{ x: number; y: number } | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [showHelp, setShowHelp] = useState(false);

  const buildRef = useRef(build); buildRef.current = build;
  const demolishRef = useRef(demolishMode); demolishRef.current = demolishMode;
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const speedRef = useRef(speed); speedRef.current = speed;
  const selRef = useRef(sel); selRef.current = sel;
  const selTileRef = useRef(selTile); selTileRef.current = selTile;

  const g = () => gameRef.current!;

  /* ---------- init & boucle ---------- */
  useEffect(() => {
    const game = createGame(props.storyteller, props.difficulty, props.colonyName);
    gameRef.current = game;
    const wrap = wrapRef.current!, canvas = canvasRef.current!;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(wrap.clientWidth * dpr);
      canvas.height = Math.floor(wrap.clientHeight * dpr);
      canvas.style.width = `${wrap.clientWidth}px`;
      canvas.style.height = `${wrap.clientHeight}px`;
    };
    resize();
    window.addEventListener("resize", resize);

    camRef.current = {
      x: game.spawn.x - wrap.clientWidth / 2 / 20,
      y: game.spawn.y - wrap.clientHeight / 2 / 20,
      z: 20,
    };

    const onKey = (e: KeyboardEvent, down: boolean) => {
      const k = e.key.toLowerCase();
      if (down) keysRef.current.add(k); else keysRef.current.delete(k);
      if (!down) return;
      if (k === " ") { e.preventDefault(); setPaused((p) => !p); }
      if (k === "1") setSpeed(1);
      if (k === "2") setSpeed(2);
      if (k === "3") setSpeed(3);
      if (k === "escape") { setBuild(null); setDemolishMode(false); setSel(null); setSelTile(null); }
      if (k === "b") setTab("construire");
    };
    const kd = (e: KeyboardEvent) => onKey(e, true);
    const ku = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);

    const hud = window.setInterval(() => setTick((t) => t + 1), 125);

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const gm = gameRef.current;
      if (!gm) return;

      // clavier caméra
      const keys = keysRef.current;
      const mv = 460 / camRef.current.z * dt;
      if (keys.has("arrowleft") || keys.has("q") || keys.has("a")) camRef.current.x -= mv;
      if (keys.has("arrowright") || keys.has("d")) camRef.current.x += mv;
      if (keys.has("arrowup") || keys.has("z") || keys.has("w")) camRef.current.y -= mv;
      if (keys.has("arrowdown") || keys.has("s")) camRef.current.y += mv;

      // simulation (1 journée ≈ 4 min réelles à vitesse 1)
      update(gm, dt, speedRef.current, pausedRef.current || !!gm.gameOver);

      // clamp caméra
      const w = canvas.width, h = canvas.height;
      const vw = w / camRef.current.z, vh = h / camRef.current.z;
      camRef.current.x = Math.max(-8, Math.min(MAP_W + 8 - vw, camRef.current.x));
      camRef.current.y = Math.max(-8, Math.min(MAP_H + 8 - vh, camRef.current.y));

      const ctx = canvas.getContext("2d")!;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const view: View = {
        camX: camRef.current.x, camY: camRef.current.y, zoom: camRef.current.z,
        w: canvas.width, h: canvas.height, time: now / 1000,
      };
      const m = mouseRef.current;
      const hx = Math.floor(m.wx), hy = Math.floor(m.wy);
      renderGame(ctx, gm, view, {
        hover: m.sx >= 0 && hx >= 0 && hy >= 0 && hx < MAP_W && hy < MAP_H ? { x: hx, y: hy } : null,
        build: buildRef.current, demolish: demolishRef.current, selectedId: selRef.current,
        selTile: selTileRef.current,
      });
      if (mmRef.current) renderMinimap(mmRef.current, gm, view);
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
    return {
      wx: camRef.current.x + px / camRef.current.z,
      wy: camRef.current.y + py / camRef.current.z,
    };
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
    if (demolishRef.current) {
      const gm = g();
      if (!cancelAt(gm, tx, ty) && demolish(gm, tx, ty)) sfx.play("demolish");
      return;
    }
    // sélection pion
    const gm = g();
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

  const onMouseMove = (e: React.MouseEvent) => {
    const m = mouseRef.current;
    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    m.wx = wx; m.wy = wy;
    setHover({ x: Math.floor(wx), y: Math.floor(wy) });
    if (m.pan) {
      const rect = canvasRef.current!.getBoundingClientRect();
      const dpr = canvasRef.current!.width / rect.width;
      camRef.current.x -= ((e.clientX - m.lx) * dpr) / camRef.current.z;
      camRef.current.y -= ((e.clientY - m.ly) * dpr) / camRef.current.z;
      m.lx = e.clientX; m.ly = e.clientY;
    } else if (m.paint && buildRef.current) {
      const tx = Math.floor(wx), ty = Math.floor(wy);
      if (tx !== m.plX || ty !== m.plY) { m.plX = tx; m.plY = ty; tryBuildAt(tx, ty); }
    }
    m.sx = e.clientX; m.sy = e.clientY;
  };

  const stopMouse = () => { const m = mouseRef.current; m.pan = false; m.paint = false; };

  const onWheel = (e: React.WheelEvent) => {
    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    const z0 = camRef.current.z;
    const z1 = Math.max(9, Math.min(64, z0 * Math.exp(-e.deltaY * 0.0012)));
    camRef.current.z = z1;
    camRef.current.x = wx - (wx - camRef.current.x) * (z0 / z1);
    camRef.current.y = wy - (wy - camRef.current.y) * (z0 / z1);
  };

  const onMinimap = (e: React.MouseEvent) => {
    const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * MAP_W;
    const my = ((e.clientY - rect.top) / rect.height) * MAP_H;
    const canvas = canvasRef.current!;
    camRef.current.x = mx - canvas.width / camRef.current.z / 2;
    camRef.current.y = my - canvas.height / camRef.current.z / 2;
  };

  /* ---------- données dérivées ---------- */
  const gm = gameRef.current;
  const colonists = gm ? gm.pawns.filter((p) => p.team === "colony") : [];
  const animals = gm ? gm.pawns.filter((p) => p.team === "animal") : [];
  const selPawn = sel !== null ? gm?.pawns.find((p) => p.id === sel) ?? null : null;
  const isNight = gm ? gm.hour >= 20 || gm.hour < 7 : false;
  const info = hover && gm ? tileInfo(gm, Math.max(0, Math.min(MAP_W - 1, hover.x)), Math.max(0, Math.min(MAP_H - 1, hover.y))) : null;

  const afford = (id: string) => {
    const def = BUILD_DEFS[id];
    if (!gm) return false;
    return Object.entries(def.cost).every(([r, n]) => gm.resources[r as Res] >= (n ?? 0));
  };

  return (
    <div ref={wrapRef} className="fixed inset-0 select-none overflow-hidden bg-[#14181c] text-[#e8e2d0]">
      <canvas ref={canvasRef}
        className="absolute inset-0 cursor-crosshair"
        style={{ imageRendering: "pixelated" }}
        onMouseDown={onMouseDown} onMouseMove={onMouseMove} onMouseUp={stopMouse}
        onMouseLeave={() => { stopMouse(); setHover(null); mouseRef.current.wx = -10; }}
        onWheel={onWheel}
        onContextMenu={(e) => {
          e.preventDefault();
          mouseRef.current.paint = false;
          if (buildRef.current) setBuild(null);
          else setSel(null);
        }}
      />

      {/* ======== barre supérieure ======== */}
      <div className="absolute left-0 right-0 top-0 z-20 flex h-[54px] items-center gap-2 border-b border-[#2e3238] bg-[#191c21f2] px-3 shadow-[0_4px_18px_rgba(0,0,0,0.4)]">
        <div className="mr-1 flex items-center gap-2">
          <svg width="26" height="26" viewBox="0 0 40 40" aria-hidden>
            <path d="M20 3 33 12v14L20 37 7 26V12Z" fill="none" stroke="#e09f3e" strokeWidth="3" />
            <path d="M20 11 27 16v8l-7 6-7-6v-8Z" fill="#e09f3e" opacity="0.85" />
          </svg>
          <div className="leading-tight">
            <div className="font-display text-[14px] font-extrabold tracking-wide text-[#f2ead2]">{props.colonyName}</div>
            <div className="text-[10px] text-[#8f8a7a]">{STORYTELLERS[props.storyteller].name} · {DIFFICULTIES[props.difficulty].label}</div>
          </div>
        </div>

        <div className="ml-2 flex items-center gap-1.5 rounded border border-[#33363d] bg-[#1e2126] px-2.5 py-1.5">
          {isNight ? <Moon size={14} className="text-[#8fa8d8]" /> : <Sun size={14} className="text-[#e0b23e]" />}
          <span className="font-display text-[12px] font-bold text-[#d8cfae]">
            Jour {gm ? Math.floor(gm.day) + 1 : 1} · An {gm ? gm.year : 1} · {gm ? SEASONS[gm.season] : "Printemps"}
          </span>
          <span className="ml-1 text-[11px] tabular-nums text-[#8f8a7a]">{gm ? `${String(Math.floor(gm.hour)).padStart(2, "0")}h` : "08h"}</span>
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          {gm && RES_ORDER.map((r) => (
            <div key={r} title={`${RES_INFO[r].label}`}
              className="flex items-center gap-1.5 rounded border border-[#33363d] bg-[#1e2126] px-2 py-1.5">
              <span className="inline-block h-2.5 w-2.5 rotate-45" style={{ background: RES_INFO[r].color }} />
              <span className="font-display text-[13px] font-bold tabular-nums text-[#e8e2d0]">{gm.resources[r]}</span>
            </div>
          ))}
          <div title="Savoir — alimente la recherche" className="flex items-center gap-1.5 rounded border border-[#4d4468] bg-[#241f30] px-2 py-1.5">
            <FlaskConical size={13} className="text-[#b39ddb]" />
            <span className="font-display text-[13px] font-bold tabular-nums text-[#d5c8f0]">{gm ? Math.floor(gm.research.points) : 0}</span>
          </div>
          <div title="Richesse de la colonie" className="flex items-center gap-1.5 rounded border border-[#33363d] bg-[#1e2126] px-2 py-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8f8a7a]">Rich.</span>
            <span className="font-display text-[13px] font-bold tabular-nums text-[#e0b23e]">{gm ? gm.wealth : 0}</span>
          </div>
        </div>

        <div className="ml-2 flex items-center overflow-hidden rounded border border-[#33363d]">
          <button title="Pause (Espace)" onClick={() => { sfx.play("click"); setPaused((p) => !p); }}
            className={`h-9 w-9 ${paused ? "bg-[#e09f3e] text-[#1c1508]" : "bg-[#1e2126] text-[#a8a294] hover:text-[#e8e2d0]"}`}>
            {paused ? <Play size={15} className="mx-auto" /> : <Pause size={15} className="mx-auto" />}
          </button>
          {[1, 2, 3].map((s) => (
            <button key={s} title={`Vitesse ×${s} (touche ${s})`} onClick={() => { sfx.play("click"); setSpeed(s); setPaused(false); }}
              className={`font-display flex h-9 w-10 items-center justify-center border-l border-[#33363d] text-[11px] font-extrabold ${
                !paused && speed === s ? "bg-[#3a3f47] text-[#f2ead2]" : "bg-[#1e2126] text-[#a8a294] hover:text-[#e8e2d0]"}`}>
              ×{s}
            </button>
          ))}
        </div>

        <button title="Rappeler tous les colons au camp le plus proche" onClick={() => { sfx.play("click"); if (gameRef.current) recallToCamp(gameRef.current); }}
          className="ml-1 flex h-9 items-center gap-1.5 rounded border border-[#33363d] bg-[#1e2126] px-2.5 text-[#a8a294] transition-colors hover:border-[#e09f3e] hover:text-[#f2ead2]">
          <Tent size={15} className="text-[#e09f3e]" />
          <span className="font-display text-[11px] font-extrabold uppercase tracking-wider">Rappeler</span>
        </button>
        <button title="Son" onClick={() => { const on = toggleSound(); setSoundOn(on); }}
          className="ml-1 flex h-9 w-9 items-center justify-center rounded border border-[#33363d] bg-[#1e2126] text-[#a8a294] hover:text-[#e8e2d0]">
          {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>
        <button title="Aide" onClick={() => setShowHelp((v) => !v)}
          className="flex h-9 w-9 items-center justify-center rounded border border-[#33363d] bg-[#1e2126] text-[#a8a294] hover:text-[#e8e2d0]">
          <HelpCircle size={15} />
        </button>
      </div>

      {/* ======== faune & événements ======== */}
      {gm && animals.length > 0 && (
        <div className="pointer-events-none absolute left-1/2 top-[64px] z-10 -translate-x-1/2">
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
      {gm && animals.length === 0 && gm.day + 1 > gm.nextWanderDay && (
        <div className="pointer-events-none absolute left-1/2 top-[64px] z-10 -translate-x-1/2 rounded border border-[#7a5a30] bg-[#2a2115e8] px-3 py-1.5 text-[11px] font-semibold text-[#e0b23e]">
          Un vagabond approche de la colonie…
        </div>
      )}

      {/* ======== inspecteur de bâtiment ======== */}
      {gm && selTile && (() => {
        const oid = gm.tileObj.get(`${selTile.x},${selTile.y}`);
        const o = oid !== undefined ? gm.objects.get(oid) : undefined;
        if (!o) return null;
        const def = BUILD_DEFS[o.kind];
        const lvl = o.level ?? 1;
        const upgradable = o.kind === "totem" || o.kind === "watchtower";
        const upCost = upgradable && lvl < 3 ? UPGRADE_COSTS[o.kind as "totem" | "watchtower"][lvl] : null;
        const canUp = upCost ? Object.entries(upCost).every(([r, n]) => gm.resources[r as Res] >= (n ?? 0)) : false;
        return (
          <div className="absolute right-[268px] top-[70px] z-20 w-[252px] rounded border border-[#3a3d44] bg-[#171a1ff7] p-3 shadow-[0_12px_34px_rgba(0,0,0,0.55)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-display text-[13.5px] font-extrabold leading-tight text-[#f2ead2]">
                  {def?.name ?? "Objet"}
                  {upgradable && <span className="ml-1.5 text-[#e09f3e]">· niv. {lvl}/3</span>}
                </div>
                {upgradable && (
                  <div className="mt-1 flex gap-1">
                    {[1, 2, 3].map((i) => (
                      <span key={i} className={`h-1.5 w-6 rounded-full ${i <= lvl ? "bg-[#e09f3e]" : "bg-[#33363d]"}`} />
                    ))}
                  </div>
                )}
              </div>
              <button onClick={() => setSelTile(null)} className="text-[#8f8a7a] transition-colors hover:text-[#e8e2d0]"><X size={15} /></button>
            </div>

            {o.bp ? (
              <div className="mt-2 text-[11.5px] text-[#a8a294]">
                <div>Chantier — {Math.floor((o.bp.work / o.bp.workMax) * 100)} %</div>
                <div className="mt-1 h-1.5 overflow-hidden rounded bg-[#2a2d33]">
                  <div className="h-full bg-[#e8c05b]" style={{ width: `${Math.min(100, (o.bp.work / o.bp.workMax) * 100)}%` }} />
                </div>
                <button onClick={() => { if (cancelAt(gm, o.x, o.y)) { sfx.play("demolish"); setSelTile(null); } }}
                  className="mt-2 w-full rounded border border-[#7a5a30] bg-[#2a2115] py-1.5 text-[11px] font-bold text-[#e0b23e] transition-colors hover:bg-[#3a3018]">
                  Annuler le chantier (remboursé)
                </button>
              </div>
            ) : (
              <>
                {def && <p className="mt-2 text-[11.5px] leading-relaxed text-[#a8a294]">{def.desc}</p>}
                {o.kind === "totem" && (
                  <p className="mt-1.5 text-[11px] text-[#d8b878]">
                    Cercle de camp : <b>rayon {TOTEM_RADIUS[lvl - 1]}</b> cases
                    {lvl < 3 && <> → {TOTEM_RADIUS[lvl]} au niv. {lvl + 1}</>}
                  </p>
                )}
                {o.kind === "watchtower" && (
                  <p className="mt-1.5 text-[11px] text-[#9fd9c9]">
                    Vision & chasse : <b>rayon {TOWER_VISION[lvl - 1]}</b> cases
                    {lvl < 3 && <> → {TOWER_VISION[lvl]} au niv. {lvl + 1}</>}
                  </p>
                )}
                {upCost && (
                  <button onClick={() => { const r = upgradeAt(gm, o.x, o.y); if (r !== "ok") sfx.play("error"); }}
                    disabled={!canUp}
                    title={`Coût : ${Object.entries(upCost).map(([r, n]) => `${n} ${RES_INFO[r as Res].label}`).join(" + ")}`}
                    className={`font-display mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded border text-[11.5px] font-extrabold uppercase tracking-wide transition-all ${
                      canUp
                        ? "border-[#e09f3e] bg-[#e09f3e] text-[#1c1508] hover:bg-[#f0b25b] shadow-[0_0_14px_rgba(224,159,62,0.35)]"
                        : "border-[#33363d] bg-[#1e2126] text-[#5f5b50]"}`}>
                    <ArrowUpCircle size={14} />
                    Améliorer — {Object.entries(upCost).map(([r, n]) => `${n} ${RES_INFO[r as Res].label}`).join(" + ")}
                  </button>
                )}
                {def && o.kind !== "zone" && (
                  <button onClick={() => { if (demolish(gm, o.x, o.y)) { sfx.play("demolish"); setSelTile(null); } }}
                    className="mt-1.5 w-full rounded border border-[#4a3038] bg-[#241a1d] py-1.5 text-[11px] font-bold text-[#d98a7a] transition-colors hover:bg-[#3a2126]">
                    Démolir (récupère la moitié)
                  </button>
                )}
              </>
            )}
          </div>
        );
      })()}

      {/* ======== panneau colons (gauche, haut) ======== */}
      <div className="absolute left-2.5 top-[70px] z-10 w-[224px] space-y-1.5 overflow-y-auto pr-0.5" style={{ maxHeight: "calc(100vh - 300px)" }}>
        {colonists.map((p) => (
          <button key={p.id} onClick={() => { setSel(p.id); setTab("colons"); sfx.play("click"); }}
            className={`block w-full rounded border px-2.5 py-2 text-left transition-all ${
              sel === p.id ? "border-[#e09f3e] bg-[#26221ae8]" : "border-[#2e3238] bg-[#1a1d22dd] hover:border-[#4a4f57]"}`}>
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-[13px] font-bold text-[#f2ead2]">{p.name}</span>
              <span className="flex items-center gap-1 text-[10px] text-[#8f8a7a]">
                {p.pregnant !== null && <Baby size={11} className="text-[#e8b6c7]" />}
                {p.partnerId !== null && <Heart size={11} className="text-[#d97b6c]" />}
                <span>{p.sex === "F" ? "♀" : "♂"} {Math.floor(p.age)} ans</span>
              </span>
            </div>
            {p.age < 16 && <div className="text-[10px] font-semibold text-[#a8d878]">Enfant — ne travaille pas encore</div>}
            <MoodBar mood={p.mood} />
            <div className="mt-1 flex gap-1">
              <MiniBar v={p.needs.energy} c="#e0b23e" label="Énergie" />
              <MiniBar v={p.needs.food} c="#d98f4e" label="Satiété" />
              <MiniBar v={p.needs.recreation} c="#8fb565" label="Détente" />
            </div>
            <div className="mt-1 truncate text-[10.5px] italic text-[#a8a294]">{p.stateLabel}</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {p.traits.map((t) => (
                <span key={t} title={TRAITS[t]?.desc} className="rounded-sm border border-[#3f444c] bg-[#23262d] px-1 py-px text-[9px] font-semibold uppercase tracking-wide text-[#9fb4c9]">
                  {TRAITS[t]?.label ?? t}
                </span>
              ))}
            </div>
          </button>
        ))}
        {colonists.length === 0 && (
          <div className="rounded border border-[#2e3238] bg-[#1a1d22dd] px-3 py-3 text-center text-[12px] text-[#8f8a7a]">
            Plus personne… la colonie s'éteint.
          </div>
        )}
      </div>

      {/* ======== onglets bas-gauche ======== */}
      <div className="absolute bottom-2.5 left-2.5 z-10 w-[400px] max-w-[calc(100vw-16px)]">
        <div className="flex gap-1">
          {([["colons", "Colons", Users], ["construire", "Construire", Hammer], ["priorites", "Priorités", ListChecks], ["techno", "Techno", FlaskConical]] as [Tab, string, typeof Users][]).map(([id, label, Icon]) => (
            <button key={id} onClick={() => { setTab(id); sfx.play("click"); }}
              className={`flex h-9 items-center gap-1.5 rounded-t border border-b-0 px-3 text-[12px] font-bold transition-colors ${
                tab === id ? "border-[#e09f3e] bg-[#23262d] text-[#e09f3e]" : "border-[#2e3238] bg-[#191c21cc] text-[#8f8a7a] hover:text-[#d8cfae]"}`}>
              <Icon size={13} /> {label}
              {id === "construire" && build && <span className="ml-1 rounded-sm bg-[#e09f3e] px-1 text-[9px] text-[#1c1508]">{BUILD_DEFS[build]?.short}</span>}
            </button>
          ))}
        </div>
        <div className="max-h-[248px] overflow-y-auto rounded rounded-tl-none border border-[#2e3238] bg-[#191c21f2] p-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
          {tab === "colons" && <ColonistsTab gm={gm} selPawn={selPawn} colonists={colonists} onSelect={setSel} />}
          {tab === "construire" && (
            <BuildTab gm={gm} build={build} demolishMode={demolishMode}
              onBuild={(id) => { setBuild(build === id ? null : id); setDemolishMode(false); sfx.play("click"); }}
              onDemolish={() => { setDemolishMode((v) => !v); setBuild(null); sfx.play("click"); }}
              afford={afford} />
          )}
          {tab === "priorites" && <PriorityTab colonists={colonists} />}
          {tab === "techno" && gm && <TechTab gm={gm} />}
        </div>
      </div>

      {/* ======== droite : minimap + info + journal ======== */}
      <div className="absolute bottom-2.5 right-2.5 top-[62px] z-10 flex w-[248px] flex-col gap-2">
        <canvas ref={mmRef} width={180} height={180}
          onMouseDown={onMinimap}
          className="w-full cursor-pointer rounded border border-[#2e3238] bg-[#101318] shadow-[0_6px_18px_rgba(0,0,0,0.4)]"
          style={{ aspectRatio: "1 / 1" }} />
        {info && (
          <div className="rounded border border-[#2e3238] bg-[#191c21f2] px-2.5 py-2 text-[11px] leading-relaxed">
            <span className="font-semibold text-[#d8cfae]">{info.obj ?? info.terrain}</span>
            {info.obj && <span className="text-[#8f8a7a]"> · {info.terrain}</span>}
            {info.lines.map((l, i) => <div key={i} className="text-[#a8a294]">{l}</div>)}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-hidden rounded border border-[#2e3238] bg-[#191c21f2] p-2">
          <div className="font-display mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#8f8a7a]">Journal de la colonie</div>
          <div className="flex flex-col-reverse gap-1 overflow-y-auto" style={{ maxHeight: "100%" }}>
            {gm && [...gm.logs].reverse().slice(0, 14).map((l, i) => (
              <div key={`${l.day}-${i}`} className="text-[11px] leading-snug">
                <span className="tabular-nums text-[#5f5b50]">J{l.day} </span>
                <span className={l.kind === "bad" ? "text-[#e08a76]" : l.kind === "good" ? "text-[#a8d878]" : "text-[#a8a294]"}>{l.msg}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ======== overlays ======== */}
      {paused && !gm?.gameOver && !showHelp && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-start justify-center bg-[#0c0e12a8] pt-[16vh]">
          <div className="rounded border border-[#3a3d44] bg-[#191c21] px-8 py-4 text-center shadow-[0_12px_40px_rgba(0,0,0,0.6)]">
            <div className="font-display text-2xl font-extrabold uppercase tracking-widest text-[#e09f3e]">Pause</div>
            <div className="mt-1 text-[12px] text-[#a8a294]">Espace pour reprendre · le conteur patiente</div>
          </div>
        </div>
      )}

      {showHelp && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0c0e12cc] p-6" onClick={() => setShowHelp(false)}>
          <div className="max-h-[80vh] w-[560px] overflow-y-auto rounded-md border border-[#3a3d44] bg-[#191c21] p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold text-[#f2ead2]">Guide du gouverneur</h2>
              <button onClick={() => setShowHelp(false)} className="text-[#8f8a7a] hover:text-[#e8e2d0]"><X size={18} /></button>
            </div>
            <ul className="mt-4 space-y-2.5 text-[13px] leading-relaxed text-[#a8a294]">
              <li><b className="text-[#d8cfae]">Territoire</b> — vos colons vivent dans le cercle doré du <b>totem</b> et n'ont pas le droit d'en sortir. Construisez d'autres totems pour fonder des avant-postes.</li>
              <li><b className="text-[#d8cfae]">Brouillard</b> — la carte est voilée. Les colons explorent d'eux-mêmes ; un <b>mirador</b> révèle une large zone et étend le territoire de chasse.</li>
              <li><b className="text-[#d8cfae]">Expansion</b> — posez un mirador en lisière du camp : son cercle turquoise repousse la frontière et permet de construire plus loin.</li>
              <li><b className="text-[#d8cfae]">Améliorations</b> — cliquez sur un totem ou un mirador pour l'améliorer (niv. 3 max) : cercle plus grand, vision accrue. Le stockage s'améliore dans l'onglet Construire.</li>
              <li><b className="text-[#d8cfae]">Chasse</b> — activez la priorité Combat : les chasseurs traquent la faune visible et suivent ses traces rousses au sol.</li>
              <li><b className="text-[#d8cfae]">Jamais oisifs</b> — sans consigne, les colons glanent, cueillent, sèment, explorent ou patrouillent.</li>
              <li><b className="text-[#d8cfae]">Zone de stockage</b> — tracez-la près du totem : sans elle, rien n'est entreposé. Capacité limitée, améliorable.</li>
              <li><b className="text-[#d8cfae]">Familles</b> — les adultes de bon moral tombent amoureux ; les enfants grandissent (16 ans ≈ 48 jours) puis travaillent, avec l'XP héritée de leurs parents.</li>
              <li><b className="text-[#d8cfae]">Mémoire & ADN</b> — cliquez un colon pour lire ses traits, ses souvenirs et son moral.</li>
              <li><b className="text-[#d8cfae]">Raccourcis</b> — Espace : pause · 1/2/3 : vitesse · B : construire · Échap : annuler.</li>
            </ul>
          </div>
        </div>
      )}

      {gm?.gameOver && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0c0e12e0] p-6">
          <div className="w-[460px] rounded-md border border-[#7a2e24] bg-[#1c1512] p-7 text-center shadow-[0_20px_60px_rgba(0,0,0,0.7)]">
            <Skull size={40} className="mx-auto text-[#d95d4a]" />
            <h2 className="font-display mt-3 text-3xl font-extrabold uppercase tracking-wider text-[#f2ead2]">La colonie s'éteint</h2>
            <p className="mt-2 text-[13px] text-[#a8a294]">
              Les Terres Brisées reprennent leurs droits au jour {gm.gameOver.day}.
            </p>
            <div className="mt-5 grid grid-cols-3 gap-2">
              <Stat label="Jours vécus" v={String(gm.gameOver.day)} />
              <Stat label="Richesse" v={String(gm.gameOver.wealth)} />
              <Stat label="Pillards repoussés" v={String(gm.gameOver.kills)} />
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

/* ============================================================ */
function Stat(props: { label: string; v: string }) {
  return (
    <div className="rounded border border-[#3a3225] bg-[#241d15] px-2 py-2.5">
      <div className="font-display text-lg font-extrabold text-[#e0b23e]">{props.v}</div>
      <div className="mt-0.5 text-[10px] uppercase tracking-wider text-[#8f8a7a]">{props.label}</div>
    </div>
  );
}

function MoodBar(props: { mood: number }) {
  const c = props.mood > 65 ? "#8fb565" : props.mood > 35 ? "#e0b23e" : "#d95d4a";
  return (
    <div className="mt-1 h-[5px] w-full overflow-hidden rounded-sm bg-[#0e1013]">
      <div className="h-full rounded-sm transition-all duration-500" style={{ width: `${props.mood}%`, background: c }} />
    </div>
  );
}

function MiniBar(props: { v: number; c: string; label: string }) {
  return (
    <div className="h-[4px] flex-1 overflow-hidden rounded-sm bg-[#0e1013]" title={props.label}>
      <div className="h-full" style={{ width: `${Math.round(props.v * 100)}%`, background: props.c }} />
    </div>
  );
}

/* ---------- onglet Colons ---------- */
function ColonistsTab(props: { gm: GameState | null; selPawn: Pawn | null; colonists: Pawn[]; onSelect: (id: number) => void }) {
  const p = props.selPawn;
  if (!p) {
    return (
      <div className="px-2 py-6 text-center text-[12px] leading-relaxed text-[#8f8a7a]">
        Cliquez sur un colon (carte ou liste)<br />pour lire son histoire : âge, ADN, souvenirs, liens.
      </div>
    );
  }
  const partner = p.partnerId !== null ? props.colonists.find((c) => c.id === p.partnerId) : null;
  const kids = props.colonists.filter((c) => c.parentIds.includes(p.id));
  const mems = [...p.memories].sort((a, b) => b.age - a.age === 0 ? 0 : a.age - b.age).slice(0, 5);
  const child = p.age < 16;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <div className="font-display text-[16px] font-extrabold text-[#f2ead2]">{p.name}</div>
        <div className="text-[11px] text-[#8f8a7a]">{p.sex === "F" ? "Femme" : "Homme"} · {Math.floor(p.age)} ans {child && "(enfant)"}</div>
      </div>
      <div className="mt-0.5 text-[11px] text-[#a8a294]">
        Tempérament {p.personality.temperament} · Moral <b className={p.mood > 65 ? "text-[#a8d878]" : p.mood > 35 ? "text-[#e0b23e]" : "text-[#e08a76]"}>{p.mood}</b>
      </div>
      <MoodBar mood={p.mood} />
      <div className="mt-2 flex flex-wrap gap-1">
        {p.traits.map((t) => (
          <span key={t} title={TRAITS[t]?.desc} className="rounded-sm border border-[#4d4468] bg-[#241f30] px-1.5 py-0.5 text-[10px] font-semibold text-[#d5c8f0]">
            {TRAITS[t]?.label}
          </span>
        ))}
      </div>
      {(partner || kids.length > 0 || p.pregnant !== null) && (
        <div className="mt-2 space-y-0.5 text-[11.5px] text-[#a8a294]">
          {partner && <div className="flex items-center gap-1.5"><Heart size={11} className="text-[#d97b6c]" /> En couple avec <b className="text-[#d8cfae]">{partner.name}</b></div>}
          {p.pregnant !== null && <div className="flex items-center gap-1.5"><Baby size={11} className="text-[#e8b6c7]" /> Enceinte — encore {Math.ceil(p.pregnant)} jours</div>}
          {kids.length > 0 && <div className="flex items-center gap-1.5"><Baby size={11} className="text-[#a8d878]" /> Parent de {kids.map((k) => k.name).join(", ")}</div>}
        </div>
      )}
      <div className="font-display mt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#8f8a7a]">Souvenirs</div>
      <div className="mt-1 space-y-1">
        {mems.length === 0 && <div className="text-[11px] italic text-[#5f5b50]">Rien à signaler pour l'instant.</div>}
        {mems.map((m, i) => {
          const fade = Math.max(0, 1 - m.age / m.dur);
          return (
            <div key={i} className="flex items-center justify-between gap-2 rounded-sm border border-[#262a30] bg-[#1e2126] px-2 py-1 text-[11px]" style={{ opacity: 0.45 + fade * 0.55 }}>
              <span className="text-[#c9c2ae]">{m.text}</span>
              <span className={`shrink-0 font-bold tabular-nums ${m.mood >= 0 ? "text-[#a8d878]" : "text-[#e08a76]"}`}>{m.mood >= 0 ? "+" : ""}{Math.round(m.mood * fade)}</span>
            </div>
          );
        })}
      </div>
      {!child && (
        <>
          <div className="font-display mt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#8f8a7a]">Compétences</div>
          <div className="mt-1 grid grid-cols-3 gap-1">
            {SKILL_ORDER.map((sk) => <SkillCell key={sk} k={sk} p={p} />)}
          </div>
        </>
      )}
    </div>
  );
}

function SkillCell(props: { k: SkillKey; p: Pawn }) {
  const lv = props.p.skills[props.k].level;
  return (
    <div className="rounded-sm border border-[#262a30] bg-[#1e2126] px-1.5 py-1 text-[10px]">
      <div className="truncate text-[#8f8a7a] capitalize">{props.k}</div>
      <div className={`font-display text-[13px] font-extrabold ${lv > 0 ? "text-[#e0b23e]" : "text-[#4a4f57]"}`}>{lv > 0 ? lv : "—"}</div>
    </div>
  );
}

/* ---------- onglet Construire ---------- */
function BuildTab(props: {
  gm: GameState | null; build: string | null; demolishMode: boolean;
  onBuild: (id: string) => void; onDemolish: () => void; afford: (id: string) => boolean;
}) {
  const cats: BuildCat[] = ["structures", "defense", "vie", "production", "merveilles"];
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <button onClick={props.onDemolish}
          className={`flex h-8 items-center gap-1.5 rounded border px-2.5 text-[11px] font-bold transition-colors ${
            props.demolishMode ? "border-[#d95d4a] bg-[#3a1512] text-[#ff9d86]" : "border-[#33363d] bg-[#1e2126] text-[#a8a294] hover:text-[#e8e2d0]"}`}>
          <X size={12} /> Démolir / Annuler
        </button>
        <span className="text-[10.5px] text-[#5f5b50]">Clic droit : quitter l'outil · glisser pour tracer</span>
      </div>
      {props.gm && (() => {
        const gm = props.gm;
        const lvl = gm.storageLevel;
        const used = storageUsed(gm), cap = storageCap(gm);
        const next = lvl < STORAGE_LEVELS.length ? STORAGE_LEVELS[lvl] : null;
        const canUp = next ? Object.entries(next.cost).every(([r, n]) => gm.resources[r as Res] >= (n ?? 0)) : false;
        return (
          <div className={`mb-2.5 flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 ${
            used >= cap ? "border-[#d95d4a] bg-[#3a1512cc]" : "border-[#33363d] bg-[#1e2126]"}`}>
            <div className="leading-tight">
              <div className="font-display text-[11px] font-extrabold uppercase tracking-wider text-[#d8cfae]">Entrepôt · niv. {lvl}/3</div>
              <div className="text-[10.5px] text-[#8f8a7a]">
                Stock <span className={used >= cap ? "font-bold text-[#ff9d86]" : "text-[#d8cfae]"}>{used} / {cap}</span>
                {used >= cap && " — plein, plus rien n'est entreposé !"}
              </div>
            </div>
            {next ? (
              <button onClick={() => { const r = upgradeStorage(gm); if (r === "ok") sfx.play("build"); }}
                disabled={!canUp}
                title={`Améliorer le stockage → capacité ${next.cap} · coût : ${Object.entries(next.cost).map(([r, n]) => `${n} ${RES_INFO[r as Res].label}`).join(" + ")}`}
                className={`flex h-8 shrink-0 items-center gap-1 rounded border px-2 text-[10px] font-bold transition-colors ${
                  canUp ? "border-[#e09f3e] bg-[#2b2517] text-[#f2c878] hover:bg-[#3a3018]" : "border-[#33363d] bg-[#1e2126] text-[#5f5b50]"}`}>
                <ArrowUpCircle size={13} />
                {Object.entries(next.cost).map(([r, n]) => `${n} ${RES_INFO[r as Res].label}`).join(" + ")}
              </button>
            ) : <span className="shrink-0 text-[9.5px] font-bold uppercase tracking-wider text-[#8fb565]">Maximum</span>}
          </div>
        );
      })()}
      {cats.map((cat) => (
        <div key={cat} className="mb-2.5">
          <div className="font-display mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#8f8a7a]">{CAT_LABELS[cat]}</div>
          <div className="grid grid-cols-5 gap-1">
            {BUILD_ORDER.filter((id) => BUILD_DEFS[id].cat === cat).map((id) => {
              const def = BUILD_DEFS[id];
              const unlocked = props.gm ? techUnlocked(props.gm, def.tech) : false;
              const ok = unlocked && props.afford(id);
              const active = props.build === id;
              const techName = TECHS.find((t) => t.id === def.tech)?.name ?? "";
              return (
                <button key={id} onClick={() => unlocked && props.onBuild(id)}
                  title={`${def.name} — ${def.desc}${unlocked ? "" : ` (nécessite ${techName})`}`}
                  className={`relative flex h-[52px] flex-col items-center justify-center gap-0.5 rounded border px-1 transition-all ${
                    active ? "border-[#e09f3e] bg-[#2b2517] shadow-[0_0_10px_rgba(224,159,62,0.35)]"
                    : ok ? "border-[#33363d] bg-[#1e2126] hover:border-[#5a5f68] hover:bg-[#23262d]"
                    : "border-[#262a30] bg-[#191c21] opacity-55"}`}>
                  <span className={`font-display text-[10px] font-bold leading-tight ${active ? "text-[#e09f3e]" : "text-[#d8cfae]"}`}>{def.short}</span>
                  <span className="flex flex-wrap justify-center gap-x-1 text-[8.5px] leading-none text-[#8f8a7a]">
                    {Object.entries(def.cost).length === 0 && "gratuit"}
                    {Object.entries(def.cost).map(([r, n]) => (
                      <span key={r} style={{ color: RES_INFO[r as Res].color }}>{n} {RES_INFO[r as Res].label.slice(0, 3).toLowerCase()}.</span>
                    ))}
                  </span>
                  {!unlocked && (
                    <span className="absolute right-1 top-1 text-[#8f8a7a]"><Lock size={10} /></span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- onglet Priorités ---------- */
function PriorityTab(props: { colonists: Pawn[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[11px]">
        <thead>
          <tr>
            <th className="pb-1.5 pr-2 text-left font-semibold text-[#8f8a7a]">Colon</th>
            {WORK_ORDER.map((w) => (
              <th key={w} className="px-0.5 pb-1.5 text-center font-semibold" style={{ color: WORK_INFO[w].color }}>
                {WORK_INFO[w].label.slice(0, 5)}.
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.colonists.map((p) => {
            const child = p.age < 16;
            return (
              <tr key={p.id} className="border-t border-[#262a30]">
                <td className="py-1 pr-2">
                  <span className="font-display font-bold text-[#d8cfae]">{p.name}</span>
                  {child && <span className="ml-1 text-[9px] text-[#a8d878]">enfant</span>}
                </td>
                {WORK_ORDER.map((w) => (
                  <td key={w} className="px-0.5 py-1 text-center">
                    <button
                      disabled={child}
                      onClick={() => { p.works[w] = !p.works[w]; sfx.play("click"); }}
                      className={`mx-auto block h-[18px] w-[26px] rounded-sm border transition-all ${child ? "cursor-not-allowed border-[#262a30] bg-[#191c21]" :
                        p.works[w] ? "border-transparent" : "border-[#33363d] bg-[#191c21] hover:border-[#5a5f68]"}`}
                      style={p.works[w] && !child ? { background: WORK_INFO[w].color, boxShadow: `0 0 8px ${WORK_INFO[w].color}55` } : undefined}
                      title={`${p.name} — ${WORK_INFO[w].label}`}
                    />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-[10.5px] leading-relaxed text-[#5f5b50]">
        Un colon ne fait que ce qu'il accepte. Les enfants jouent, apprennent (surtout avec une École) et grandissent.
      </p>
    </div>
  );
}

/* ---------- onglet Techno ---------- */
function TechTab(props: { gm: GameState }) {
  const { gm } = props;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between rounded border border-[#4d4468] bg-[#241f30] px-2.5 py-1.5 text-[11.5px]">
        <span className="text-[#b3a6d8]">Savoir accumulé</span>
        <span className="font-display text-[14px] font-extrabold text-[#d5c8f0]">{Math.floor(gm.research.points)} pts</span>
      </div>
      <div className="space-y-1.5">
        {TECHS.map((t, i) => {
          const done = gm.research.done.includes(t.id);
          const current = gm.research.current === t.id;
          const reqOk = !t.req || gm.research.done.includes(t.req);
          const available = !done && reqOk;
          return (
            <div key={t.id} className={`rounded border p-2 transition-colors ${
              done ? "border-[#3f7d5c] bg-[#17241c]" : current ? "border-[#e09f3e] bg-[#2b2517]" : "border-[#2e3238] bg-[#1e2126]"}`}>
              <div className="flex items-center gap-2">
                <div className="font-display flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#4a4f57] text-[10px] font-extrabold text-[#8f8a7a]">{i + 1}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className={`font-display text-[13px] font-extrabold ${done ? "text-[#a8d878]" : "text-[#f2ead2]"}`}>{t.name}</span>
                    <span className="text-[10px] text-[#8f8a7a]">{t.cost} pts de savoir</span>
                  </div>
                  <div className="truncate text-[10.5px] text-[#8f8a7a]">{t.desc}</div>
                </div>
                {done && <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-[#a8d878]">Acquise</span>}
                {current && (
                  <div className="w-[90px] shrink-0">
                    <div className="h-[6px] overflow-hidden rounded-sm bg-[#0e1013]">
                      <div className="h-full bg-[#e09f3e] transition-all" style={{ width: `${Math.min(100, (gm.research.points / t.cost) * 100)}%` }} />
                    </div>
                    <div className="mt-0.5 text-center text-[9px] text-[#e0b23e]">en cours…</div>
                  </div>
                )}
                {available && !current && (
                  <button onClick={() => { startResearch(gm, t.id); sfx.play("ui"); }}
                    className="font-display shrink-0 rounded bg-[#e09f3e] px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-[#1c1508] transition-colors hover:bg-[#f0b25b]">
                    Chercher
                  </button>
                )}
                {!reqOk && !done && <Lock size={13} className="shrink-0 text-[#4a4f57]" />}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {t.unlocks.map((u) => (
                  <span key={u} title={BUILD_DEFS[u]?.desc}
                    className={`rounded-sm border px-1.5 py-0.5 text-[9.5px] font-semibold ${done ? "border-[#3f7d5c] text-[#a8d878]" : "border-[#33363d] text-[#8f8a7a]"}`}>
                    {BUILD_DEFS[u]?.short ?? u}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[10.5px] text-[#5f5b50]">Le savoir progresse chaque jour (2 + 0,7 par adulte ; ×2 avec une École).</p>
    </div>
  );
}
