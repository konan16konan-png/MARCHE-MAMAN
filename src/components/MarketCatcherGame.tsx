import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Heart, Pause, Play, RotateCcw, Trophy } from 'lucide-react';

const BEST_SCORE_KEY = 'marche_maman_game_best_v1';

interface FallingItem {
  id: number;
  x: number;
  y: number;
  radius: number;
  speed: number;
  kind: 'tomato' | 'mango' | 'plantain' | 'golden' | 'stone';
  points: number;
}

interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
}

const LOGICAL_W = 320;
const LOGICAL_H = 400;
const BASKET_W = 72;
const BASKET_H = 26;
const BASKET_Y = LOGICAL_H - 38;

export function MarketCatcherGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'gameover'>('ready');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [streak, setStreak] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(BEST_SCORE_KEY));
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  });

  const stateRef = useRef({
    basketX: LOGICAL_W / 2,
    moveDir: 0 as -1 | 0 | 1,
    items: [] as FallingItem[],
    popups: [] as FloatingPopup[],
    nextId: 1,
    spawnTimer: 0,
    score: 0,
    lives: 3,
    streak: 0,
    shakeFrames: 0,
  });

  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const updateBestScore = (candidate: number) => {
    setBestScore((prev) => {
      const next = Math.max(prev, candidate);
      try {
        localStorage.setItem(BEST_SCORE_KEY, String(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const resetAndStart = () => {
    stateRef.current = {
      basketX: LOGICAL_W / 2,
      moveDir: 0,
      items: [],
      popups: [],
      nextId: 1,
      spawnTimer: 0.4,
      score: 0,
      lives: 3,
      streak: 0,
      shakeFrames: 0,
    };
    setScore(0);
    setLives(3);
    setStreak(0);
    setPhase('playing');
  };

  // Keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        stateRef.current.moveDir = -1;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        stateRef.current.moveDir = 1;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (
        (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') &&
        stateRef.current.moveDir === -1
      ) {
        stateRef.current.moveDir = 0;
      } else if (
        (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') &&
        stateRef.current.moveDir === 1
      ) {
        stateRef.current.moveDir = 0;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Main canvas loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_W * dpr;
    canvas.height = LOGICAL_H * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const spawnItem = () => {
      const s = stateRef.current;
      const level = 1 + Math.floor(s.score / 100);
      const roll = Math.random();
      let kind: FallingItem['kind'] = 'tomato';
      let points = 10;

      if (roll < Math.min(0.28, 0.16 + level * 0.02)) {
        kind = 'stone';
        points = 0;
      } else if (roll < 0.36) {
        kind = 'golden';
        points = 30;
      } else if (roll < 0.58) {
        kind = 'mango';
        points = 15;
      } else if (roll < 0.78) {
        kind = 'plantain';
        points = 15;
      }

      const radius = kind === 'stone' ? 14 : 15;
      s.items.push({
        id: s.nextId++,
        x: radius + 10 + Math.random() * (LOGICAL_W - (radius + 10) * 2),
        y: -20,
        radius,
        speed: 115 + Math.random() * 55 + Math.min(130, level * 16),
        kind,
        points,
      });
    };

    const drawItem = (item: FallingItem) => {
      ctx.save();
      ctx.translate(item.x, item.y);

      if (item.kind === 'tomato') {
        ctx.fillStyle = '#d93b2b';
        ctx.beginPath();
        ctx.arc(0, 2, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1d5b3a';
        ctx.beginPath();
        ctx.ellipse(0, -10, 5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.kind === 'mango') {
        ctx.fillStyle = '#e08a1e';
        ctx.beginPath();
        ctx.ellipse(0, 1, 10, 13, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1d5b3a';
        ctx.beginPath();
        ctx.ellipse(3, -12, 4, 2, -0.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.kind === 'plantain') {
        ctx.strokeStyle = '#d6a419';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-4, 0, 13, -0.8, 1.0);
        ctx.stroke();
      } else if (item.kind === 'golden') {
        ctx.fillStyle = '#c47f17';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 1);
      } else {
        // Stone hazard
        ctx.fillStyle = '#57534e';
        ctx.beginPath();
        ctx.moveTo(-12, 4);
        ctx.lineTo(-7, -10);
        ctx.lineTo(7, -11);
        ctx.lineTo(13, 3);
        ctx.lineTo(4, 11);
        ctx.lineTo(-9, 10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#292524';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      ctx.restore();
    };

    const drawBasket = (bx: number, shake: number) => {
      const offsetX = shake > 0 ? (shake % 2 === 0 ? -4 : 4) : 0;
      const x = bx - BASKET_W / 2 + offsetX;
      const y = BASKET_Y;

      ctx.save();
      // Basket body
      ctx.fillStyle = '#b7791f';
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 6);
      ctx.lineTo(x + BASKET_W - 4, y + 6);
      ctx.lineTo(x + BASKET_W - 12, y + BASKET_H);
      ctx.lineTo(x + 12, y + BASKET_H);
      ctx.closePath();
      ctx.fill();

      // Woven stripes
      ctx.strokeStyle = '#744210';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + 20, y + 7);
      ctx.lineTo(x + 22, y + BASKET_H - 1);
      ctx.moveTo(x + BASKET_W / 2, y + 7);
      ctx.lineTo(x + BASKET_W / 2, y + BASKET_H - 1);
      ctx.moveTo(x + BASKET_W - 20, y + 7);
      ctx.lineTo(x + BASKET_W - 22, y + BASKET_H - 1);
      ctx.stroke();

      // Rim
      ctx.fillStyle = '#1d5b3a';
      ctx.beginPath();
      ctx.roundRect(x, y, BASKET_W, 7, 3.5);
      ctx.fill();
      ctx.restore();
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = stateRef.current;

      if (phaseRef.current === 'playing') {
        if (s.moveDir !== 0) {
          s.basketX += s.moveDir * 280 * dt;
        }
        s.basketX = Math.max(
          BASKET_W / 2 + 4,
          Math.min(LOGICAL_W - BASKET_W / 2 - 4, s.basketX)
        );

        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          spawnItem();
          const level = 1 + Math.floor(s.score / 100);
          s.spawnTimer = Math.max(0.36, 0.88 - level * 0.05);
        }

        if (s.shakeFrames > 0) s.shakeFrames -= 1;

        const remaining: FallingItem[] = [];
        for (const item of s.items) {
          item.y += item.speed * dt;

          const caughtHoriz = Math.abs(item.x - s.basketX) <= BASKET_W / 2 + 6;
          const caughtVert =
            item.y + item.radius >= BASKET_Y &&
            item.y - item.radius <= BASKET_Y + BASKET_H;

          if (caughtHoriz && caughtVert) {
            if (item.kind === 'stone') {
              s.lives = Math.max(0, s.lives - 1);
              s.streak = 0;
              s.shakeFrames = 10;
              setLives(s.lives);
              setStreak(0);
              s.popups.push({
                id: s.nextId++,
                x: item.x,
                y: BASKET_Y - 8,
                text: '-1 vie',
                color: '#b42318',
                alpha: 1,
              });
              if (s.lives <= 0) {
                updateBestScore(s.score);
                setPhase('gameover');
              }
            } else {
              s.streak += 1;
              const bonus = s.streak >= 5 ? 5 : 0;
              const gained = item.points + bonus;
              s.score += gained;
              setScore(s.score);
              setStreak(s.streak);
              updateBestScore(s.score);
              s.popups.push({
                id: s.nextId++,
                x: item.x,
                y: BASKET_Y - 8,
                text: `+${gained}`,
                color: item.kind === 'golden' ? '#c47f17' : '#1d5b3a',
                alpha: 1,
              });
            }
            continue;
          }

          if (item.y - item.radius > LOGICAL_H) {
            if (item.kind !== 'stone' && s.streak > 0) {
              s.streak = 0;
              setStreak(0);
            }
            continue;
          }

          remaining.push(item);
        }
        s.items = remaining;

        s.popups = s.popups
          .map((p) => ({ ...p, y: p.y - 32 * dt, alpha: p.alpha - 1.5 * dt }))
          .filter((p) => p.alpha > 0);
      }

      // Draw frame
      ctx.save();
      ctx.scale(dpr, dpr);

      // Soft botanical sky background
      const grad = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      grad.addColorStop(0, '#eef4ef');
      grad.addColorStop(1, '#f7f8f5');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Ground strip
      ctx.fillStyle = '#dce5dc';
      ctx.fillRect(0, LOGICAL_H - 14, LOGICAL_W, 14);

      for (const item of s.items) {
        drawItem(item);
      }

      drawBasket(s.basketX, s.shakeFrames);

      for (const p of s.popups) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePointer = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas || phaseRef.current !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * LOGICAL_W;
    stateRef.current.basketX = Math.max(
      BASKET_W / 2 + 4,
      Math.min(LOGICAL_W - BASKET_W / 2 - 4, relX)
    );
  };

  return (
    <div className="flex-1 flex flex-col bg-[#f7f8f5]">
      {/* Top HUD */}
      <div className="px-3.5 py-2.5 bg-white border-b border-[#e2e5dd] flex items-center justify-between gap-2">
        <div>
          <p className="font-serif text-sm font-semibold text-[#162019] leading-tight">
            Attrape-Récolte
          </p>
          <p className="text-[11px] text-[#525c55] tabular-nums">
            Score <strong className="text-[#1d5b3a]">{score}</strong>
            {streak >= 5 ? ` · Série ×${streak}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5" aria-label={`${lives} vies`}>
            {[0, 1, 2].map((i) => (
              <Heart
                key={i}
                className={`w-3.5 h-3.5 ${
                  i < lives ? 'fill-[#d93b2b] text-[#d93b2b]' : 'text-[#d6dbd0]'
                }`}
              />
            ))}
          </div>

          {phase === 'playing' || phase === 'paused' ? (
            <button
              type="button"
              onClick={() => setPhase((p) => (p === 'playing' ? 'paused' : 'playing'))}
              aria-label={phase === 'playing' ? 'Pause' : 'Reprendre'}
              className="p-1.5 rounded-lg border border-[#d6dbd0] bg-[#f7f8f5] text-[#162019] cursor-pointer"
            >
              {phase === 'playing' ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
            </button>
          ) : null}
        </div>
      </div>

      {/* Playfield */}
      <div className="relative flex-1 flex items-center justify-center p-2.5">
        <div className="relative w-full h-full max-h-[400px] aspect-[4/5] rounded-xl overflow-hidden border border-[#d6dbd0] bg-[#eef4ef]">
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => handlePointer(e.clientX)}
            onPointerMove={(e) => {
              if (e.buttons > 0 || e.pointerType === 'touch') {
                handlePointer(e.clientX);
              }
            }}
            className="w-full h-full block touch-none cursor-ew-resize"
          />

          {phase === 'ready' && (
            <div className="absolute inset-0 bg-[#162019]/70 backdrop-blur-[2px] flex flex-col items-center justify-center p-5 text-center text-white">
              <p className="text-xs font-medium text-[#fde68a]">Jeu Marché Maman</p>
              <h3 className="mt-1 font-serif text-xl font-semibold">
                Attrapez les produits frais
              </h3>
              <p className="mt-2 text-xs text-white/85 leading-relaxed">
                Glissez le panier pour récolter tomates, mangues, plantains et étoiles
                dorées. Évitez les cailloux !
              </p>
              {bestScore > 0 && (
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#fde68a]">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Record : {bestScore} pts</span>
                </p>
              )}
              <button
                type="button"
                onClick={resetAndStart}
                className="mt-4 px-5 py-2.5 rounded-xl bg-[#1d5b3a] hover:bg-[#15462c] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Jouer maintenant</span>
              </button>
            </div>
          )}

          {phase === 'paused' && (
            <div className="absolute inset-0 bg-[#162019]/60 flex flex-col items-center justify-center p-5 text-center text-white">
              <h3 className="font-serif text-xl font-semibold">Jeu en pause</h3>
              <button
                type="button"
                onClick={() => setPhase('playing')}
                className="mt-4 px-5 py-2.5 rounded-xl bg-[#1d5b3a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Reprendre</span>
              </button>
            </div>
          )}

          {phase === 'gameover' && (
            <div className="absolute inset-0 bg-[#162019]/75 backdrop-blur-[2px] flex flex-col items-center justify-center p-5 text-center text-white">
              <p className="text-xs text-[#fde68a] font-medium">Partie terminée</p>
              <h3 className="mt-1 font-serif text-2xl font-semibold tabular-nums">
                {score} points
              </h3>
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-white/90">
                <Trophy className="w-3.5 h-3.5 text-[#fde68a]" />
                <span>Meilleur score : {bestScore} pts</span>
              </p>
              <button
                type="button"
                onClick={resetAndStart}
                className="mt-5 px-5 py-2.5 rounded-xl bg-[#c47f17] hover:bg-[#a86a12] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Rejouer</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Touch Direction Pad for easy tapping */}
      <div className="px-3.5 pb-3 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onPointerDown={() => {
            stateRef.current.moveDir = -1;
          }}
          onPointerUp={() => {
            if (stateRef.current.moveDir === -1) stateRef.current.moveDir = 0;
          }}
          onPointerLeave={() => {
            if (stateRef.current.moveDir === -1) stateRef.current.moveDir = 0;
          }}
          aria-label="Déplacer le panier à gauche"
          className="py-2 rounded-xl bg-white border border-[#d6dbd0] text-[#162019] flex items-center justify-center active:bg-[#eef0eb] cursor-pointer select-none"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onPointerDown={() => {
            stateRef.current.moveDir = 1;
          }}
          onPointerUp={() => {
            if (stateRef.current.moveDir === 1) stateRef.current.moveDir = 0;
          }}
          onPointerLeave={() => {
            if (stateRef.current.moveDir === 1) stateRef.current.moveDir = 0;
          }}
          aria-label="Déplacer le panier à droite"
          className="py-2 rounded-xl bg-white border border-[#d6dbd0] text-[#162019] flex items-center justify-center active:bg-[#eef0eb] cursor-pointer select-none"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
