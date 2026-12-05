import React, { useEffect, useRef } from 'react';

interface VictoryConfettiProps {
  active: boolean;
}

const COLORS = [
  '#FF3B7B', // Roșu-Zmeură
  '#24B4FF', // Albastru-Afină
  '#FFD426', // Galben-Lămâie
  '#2EE573', // Verde-Măr
  '#B252FF', // Mov-Prună
  '#FFE259', // Auriu
  '#FFF8D6', // Sclipire
];

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  shape: 'star' | 'circle' | 'ribbon';
  rot: number;
  vRot: number;
  tilt: number;
  vTilt: number;
  swayPhase: number;
  life: number;
  maxLife: number;
}

function drawStar(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.beginPath();
  for (let i = 0; i < 5; i++) {
    const outerA = (i * 2 * Math.PI) / 5 - Math.PI / 2;
    const innerA = outerA + Math.PI / 5;
    if (i === 0) c.moveTo(x + Math.cos(outerA) * r, y + Math.sin(outerA) * r);
    else c.lineTo(x + Math.cos(outerA) * r, y + Math.sin(outerA) * r);
    c.lineTo(x + Math.cos(innerA) * (r * 0.45), y + Math.sin(innerA) * (r * 0.45));
  }
  c.closePath();
  c.fill();
}

/**
 * Lightweight 60fps HTML5 Canvas Confetti Explosion ("Stil 2: Tunuri Laterale + Centru")
 * Renders cleanly in the top layer above the Victory modal for ~2.8 seconds.
 */
export const VictoryConfetti: React.FC<VictoryConfettiProps> = ({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const particles: ConfettiParticle[] = [];

    const spawnBurst = (
      originX: number,
      originY: number,
      count: number,
      spreadMin: number,
      spreadMax: number,
      speedMin: number,
      speedMax: number
    ) => {
      for (let i = 0; i < count; i++) {
        const angle = spreadMin + Math.random() * (spreadMax - spreadMin);
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        const isStar = Math.random() < 0.3;
        const isCircle = !isStar && Math.random() < 0.22;
        particles.push({
          x: originX + (Math.random() - 0.5) * 28,
          y: originY + (Math.random() - 0.5) * 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: isStar ? 7 + Math.random() * 6 : 6 + Math.random() * 6,
          color: isStar
            ? Math.random() < 0.65
              ? '#FFE259'
              : '#FFF8D6'
            : COLORS[Math.floor(Math.random() * COLORS.length)],
          shape: isStar ? 'star' : isCircle ? 'circle' : 'ribbon',
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.2,
          tilt: Math.random() * Math.PI,
          vTilt: 0.08 + Math.random() * 0.13,
          swayPhase: Math.random() * Math.PI * 2,
          life: 0,
          maxLife: 2760 + Math.random() * 900,
        });
      }
    };

    // Side cannons + center crown burst above the Victory modal
    spawnBurst(w * 0.1, h * 0.42, 42, -Math.PI * 0.45, -Math.PI * 0.12, 4.8, 9.8);
    spawnBurst(w * 0.9, h * 0.42, 42, -Math.PI * 0.88, -Math.PI * 0.55, 4.8, 9.8);

    const centerTimer = window.setTimeout(() => {
      spawnBurst(w * 0.5, h * 0.24, 38, -Math.PI * 0.92, -Math.PI * 0.08, 2.5, 6.8);
    }, 265);

    let rafId = 0;
    let lastT = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(32, now - lastT);
      lastT = now;
      // 20% slower, silky floating confetti pace
      const dtScale = (dt / 16.67) * 0.8;

      ctx.clearRect(0, 0, w, h);

      let alive = 0;
      for (const p of particles) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        alive++;

        p.vx *= Math.pow(0.985, dtScale);
        p.vy = p.vy * Math.pow(0.99, dtScale) + 0.16 * dtScale;
        p.x += (p.vx + Math.sin(p.life * 0.006 + p.swayPhase) * 0.45) * dtScale;
        p.y += p.vy * dtScale;
        p.rot += p.vRot * dtScale;
        p.tilt += p.vTilt * dtScale;

        const progress = p.life / p.maxLife;
        const alpha = progress > 0.72 ? Math.max(0, 1 - (progress - 0.72) / 0.28) : 1;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;

        if (p.shape === 'star') {
          ctx.shadowColor = '#FFE259';
          ctx.shadowBlur = 8;
          drawStar(ctx, 0, 0, p.size);
        } else if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.48, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath();
          ctx.arc(-p.size * 0.14, -p.size * 0.14, p.size * 0.16, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const scaleY = Math.cos(p.tilt);
          ctx.scale(1, scaleY);
          ctx.fillRect(-p.size * 0.65, -p.size * 0.36, p.size * 1.3, p.size * 0.72);
          ctx.fillStyle = 'rgba(255,255,255,0.38)';
          ctx.fillRect(-p.size * 0.55, -p.size * 0.3, p.size * 1.1, p.size * 0.22);
        }

        ctx.restore();
      }

      if (alive > 0) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      window.clearTimeout(centerTimer);
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, w, h);
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100dvh',
        pointerEvents: 'none',
        zIndex: 9999,
      }}
    />
  );
};
