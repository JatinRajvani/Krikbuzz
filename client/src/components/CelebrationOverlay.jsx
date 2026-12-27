import React, { useEffect, useRef } from 'react';

const EVENT_CONFIG = {
  six: {
    badge: '6',
    title: 'SIX!',
    particleCount: 100,
    spread: 1.15,
    velocityScale: 1.15,
    durationMs: 2500,
    colors: ['#4338ca', '#ea580c', '#e11d48', '#f59e0b', '#0284c7', '#6366f1'],
  },
  four: {
    badge: '4',
    title: 'FOUR!',
    particleCount: 40,
    spread: 0.8,
    velocityScale: 0.82,
    durationMs: 1800,
    colors: ['#0284c7', '#4338ca', '#38bdf8', '#f59e0b'],
  },
  wicket: {
    badge: 'W',
    title: 'WICKET!',
    particleCount: 0,
    durationMs: 2400,
  },
};

function spawnPoppers(width, height, cfg) {
  const particles = [];
  const half = Math.ceil(cfg.particleCount / 2);

  const origins = [
    { x: width * 0.14, y: height * 0.78, baseAngle: -Math.PI * 0.34 },
    { x: width * 0.86, y: height * 0.78, baseAngle: -Math.PI * 0.66 },
  ];

  origins.forEach((origin) => {
    for (let i = 0; i < half; i += 1) {
      const angle = origin.baseAngle + (Math.random() - 0.5) * 0.85 * cfg.spread;
      const speed = (7 + Math.random() * 9.5) * cfg.velocityScale;
      const isRibbon = Math.random() > 0.35;
      particles.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.5 * cfg.velocityScale,
        gravity: 0.24,
        drag: 0.985,
        w: isRibbon ? 6 + Math.random() * 6 : 5 + Math.random() * 4,
        h: isRibbon ? 10 + Math.random() * 8 : 5 + Math.random() * 4,
        isCircle: !isRibbon,
        color: cfg.colors[Math.floor(Math.random() * cfg.colors.length)],
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.24,
        alpha: 1,
      });
    }
  });

  return particles;
}

export function CelebrationOverlay({ event }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!event) return undefined;
    const cfg = EVENT_CONFIG[event.kind];
    if (!cfg || !cfg.particleCount) return undefined;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return undefined;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const particles = spawnPoppers(window.innerWidth, window.innerHeight, cfg);
    const startTime = performance.now();
    let rafId = null;

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / cfg.durationMs);

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      let alive = 0;
      for (const p of particles) {
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;
        p.alpha = Math.max(0, 1 - Math.pow(progress, 1.8));

        if (p.alpha <= 0.01 || p.y > window.innerHeight + 40) continue;
        alive += 1;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.isCircle) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }

      if (alive > 0 && progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    };

    rafId = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    };
  }, [event]);

  if (!event) return null;
  const cfg = EVENT_CONFIG[event.kind];
  if (!cfg) return null;

  return (
    <div className="celebration-layer" aria-hidden="true">
      {cfg.particleCount > 0 && <canvas ref={canvasRef} className="celebration-canvas" />}
      <div key={event.id} className={`celebration-card celebration-${event.kind}`}>
        <div className="celebration-badge tabular">{cfg.badge}</div>
        <div className="celebration-text">
          <div className="celebration-title">{cfg.title}</div>
          {event.subtitle && <div className="celebration-subtitle">{event.subtitle}</div>}
        </div>
      </div>
    </div>
  );
}
