import { useEffect, useRef } from 'react';

function hexToRgbTuple(hexOrColor, fallback = '245, 158, 11') {
  const str = String(hexOrColor || '').trim();
  const hex = str.startsWith('#') ? str.slice(1) : '';
  if (/^[0-9a-fA-F]{6}$/.test(hex)) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `${r}, ${g}, ${b}`;
  }
  const rgbMatch = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (rgbMatch) {
    return `${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}`;
  }
  return fallback;
}

export function ReactiveBackdrop({ themeId, accentColor }) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ x: -9999, y: -9999, active: false });
  const colorsRef = useRef({ accentRgb: '245, 158, 11', mutedRgb: '148, 163, 184' });

  useEffect(() => {
    const styles = getComputedStyle(document.documentElement);
    const accentVal = styles.getPropertyValue('--accent');
    const mutedVal = styles.getPropertyValue('--text-muted');
    colorsRef.current = {
      accentRgb: hexToRgbTuple(accentVal, '245, 158, 11'),
      mutedRgb: hexToRgbTuple(mutedVal, '148, 163, 184'),
    };
  }, [themeId, accentColor]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const particleCount = Math.min(72, Math.max(32, Math.floor((width * height) / 22000)));
    const particles = Array.from({ length: particleCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.48,
      vy: (Math.random() - 0.5) * 0.48,
      r: 1.4 + Math.random() * 2.1,
      accent: i % 3 === 0,
      phase: Math.random() * Math.PI * 2,
    }));

    const onPointerMove = (e) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);

    let rafId = 0;
    let time = 0;

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);
      const { accentRgb, mutedRgb } = colorsRef.current;
      const pointer = pointerRef.current;

      // Ambient drifting glow orbs
      const orb1X = width * 0.22 + Math.sin(time * 0.008) * 90;
      const orb1Y = height * 0.28 + Math.cos(time * 0.006) * 70;
      const grad1 = ctx.createRadialGradient(orb1X, orb1Y, 0, orb1X, orb1Y, Math.max(width, height) * 0.42);
      grad1.addColorStop(0, `rgba(${accentRgb}, 0.12)`);
      grad1.addColorStop(1, `rgba(${accentRgb}, 0)`);
      ctx.fillStyle = grad1;
      ctx.fillRect(0, 0, width, height);

      const orb2X = width * 0.78 + Math.cos(time * 0.007) * 95;
      const orb2Y = height * 0.72 + Math.sin(time * 0.009) * 75;
      const grad2 = ctx.createRadialGradient(orb2X, orb2Y, 0, orb2X, orb2Y, Math.max(width, height) * 0.4);
      grad2.addColorStop(0, `rgba(${mutedRgb}, 0.08)`);
      grad2.addColorStop(1, `rgba(${mutedRgb}, 0)`);
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, width, height);

      // Interactive pointer aura
      if (pointer.active) {
        const pGrad = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 240);
        pGrad.addColorStop(0, `rgba(${accentRgb}, 0.16)`);
        pGrad.addColorStop(1, `rgba(${accentRgb}, 0)`);
        ctx.fillStyle = pGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Update and draw particles
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (!reducedMotion) {
          p.phase += 0.015;
          p.x += p.vx + Math.sin(p.phase) * 0.12;
          p.y += p.vy + Math.cos(p.phase) * 0.12;

          if (pointer.active) {
            const dx = pointer.x - p.x;
            const dy = pointer.y - p.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < 28000 && distSq > 4) {
              const dist = Math.sqrt(distSq);
              const pull = (1 - dist / 168) * 0.035;
              p.x += dx * pull;
              p.y += dy * pull;
            }
          }

          if (p.x < -16) p.x = width + 16;
          if (p.x > width + 16) p.x = -16;
          if (p.y < -16) p.y = height + 16;
          if (p.y > height + 16) p.y = -16;
        }

        // Connect nearby particles
        for (let j = i + 1; j < particles.length; j += 1) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 16500) {
            const alpha = (1 - Math.sqrt(distSq) / 128) * 0.18;
            ctx.strokeStyle = p.accent || q.accent
              ? `rgba(${accentRgb}, ${alpha.toFixed(3)})`
              : `rgba(${mutedRgb}, ${(alpha * 0.8).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }

        // Connect particles near cursor
        if (pointer.active) {
          const dx = pointer.x - p.x;
          const dy = pointer.y - p.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 25000) {
            const alpha = (1 - Math.sqrt(distSq) / 158) * 0.36;
            ctx.strokeStyle = `rgba(${accentRgb}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }

        ctx.fillStyle = p.accent
          ? `rgba(${accentRgb}, 0.55)`
          : `rgba(${mutedRgb}, 0.35)`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        time += 1;
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
