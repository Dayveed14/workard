import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import './Snowfall.css';

// Gentle falling snow over the whole page. It can't be clicked (clicks go straight through),
// pauses when the tab is hidden, and doesn't run at all for people who ask for less motion.
export default function Snowfall() {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let flakes = [];
    let frame = 0;
    let last = performance.now();

    const makeFlake = (anywhere) => {
      const r = 1 + Math.random() * 2.6; // radius in px; bigger = nearer = faster
      return {
        x: Math.random() * width,
        y: anywhere ? Math.random() * height : -10,
        r,
        speed: 18 + r * 16, // px per second
        drift: Math.random() * Math.PI * 2,
        sway: 8 + Math.random() * 18,
        alpha: 0.45 + Math.random() * 0.5,
      };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // About one flake per 14,000 px² of screen, never more than 140
      const count = Math.min(140, Math.round((width * height) / 14000));
      flakes = Array.from({ length: count }, () => makeFlake(true));
    };

    const draw = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05); // seconds since last frame (capped after a pause)
      last = now;
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.y += f.speed * dt;
        f.drift += dt * 0.8;
        const x = f.x + Math.sin(f.drift) * f.sway;
        if (f.y - f.r > height) Object.assign(f, makeFlake(false));
        ctx.globalAlpha = f.alpha;
        // A faint blue-grey rim so the snow still shows over white sections of the page
        ctx.fillStyle = 'rgba(100, 116, 139, 0.35)';
        ctx.beginPath();
        ctx.arc(x, f.y, f.r + 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    };

    resize();
    frame = requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return createPortal(<canvas ref={canvasRef} className="snowfall" aria-hidden="true" />, document.body);
}
