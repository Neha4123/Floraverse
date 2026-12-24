import { useEffect, useRef, useState } from 'react';

export interface MouseGlowProps {
  theme: 'light' | 'dark';
  /** Diameter of the soft radial spotlight in pixels. */
  size?: number;
}

/**
 * Subtle, GPU-composited botanical green cursor spotlight.
 * Uses CSS variables and requestAnimationFrame without React re-renders on mouse move.
 * Automatically disables on touch-only devices and when prefers-reduced-motion is active.
 */
export function MouseGlow({ theme, size = 560 }: MouseGlowProps) {
  const glowRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    const evaluate = () => {
      setEnabled(pointerQuery.matches && !motionQuery.matches);
    };
    evaluate();

    pointerQuery.addEventListener?.('change', evaluate);
    motionQuery.addEventListener?.('change', evaluate);
    return () => {
      pointerQuery.removeEventListener?.('change', evaluate);
      motionQuery.removeEventListener?.('change', evaluate);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const node = glowRef.current;
    if (!node) return;

    let targetX = -1000;
    let targetY = -1000;
    let currentX = -1000;
    let currentY = -1000;
    let visible = false;
    let rafId = 0;

    const render = () => {
      rafId = 0;
      const dx = targetX - currentX;
      const dy = targetY - currentY;

      currentX += dx * 0.14;
      currentY += dy * 0.14;

      node.style.setProperty('--mouse-x', `${currentX.toFixed(1)}px`);
      node.style.setProperty('--mouse-y', `${currentY.toFixed(1)}px`);

      if (Math.abs(dx) > 0.35 || Math.abs(dy) > 0.35) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    const scheduleFrame = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;

      targetX = e.clientX;
      targetY = e.clientY;

      if (!visible) {
        visible = true;
        currentX = targetX;
        currentY = targetY;
        node.style.setProperty('--mouse-x', `${currentX.toFixed(1)}px`);
        node.style.setProperty('--mouse-y', `${currentY.toFixed(1)}px`);
        node.style.opacity = '1';
      }

      scheduleFrame();
    };

    const handleLeave = () => {
      visible = false;
      node.style.opacity = '0';
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', handleLeave, { passive: true });
    window.addEventListener('blur', handleLeave, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      document.documentElement.removeEventListener('pointerleave', handleLeave);
      window.removeEventListener('blur', handleLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  const effectiveSize = theme === 'dark' ? Math.max(size, 680) : size;
  const gradient =
    theme === 'dark'
      ? 'radial-gradient(circle, rgba(255, 215, 0, 0.56) 0%, rgba(255, 184, 0, 0.34) 28%, rgba(255, 184, 0, 0.12) 56%, transparent 76%)'
      : 'radial-gradient(circle, rgba(74, 222, 128, 0.16) 0%, rgba(74, 222, 128, 0.08) 32%, rgba(134, 239, 172, 0.03) 56%, transparent 74%)';

  return (
    <div
      aria-hidden="true"
      data-testid="mouse-glow"
      data-glow-theme={theme}
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
    >
      <div
        ref={glowRef}
        className="absolute left-0 top-0 rounded-full will-change-transform pointer-events-none"
        style={{
          width: `${effectiveSize}px`,
          height: `${effectiveSize}px`,
          opacity: 0,
          transition: 'opacity 320ms ease-out, background 400ms ease-out, width 300ms ease-out, height 300ms ease-out',
          background: gradient,
          filter: theme === 'dark' ? 'blur(42px)' : 'blur(38px)',
          transform:
            'translate3d(calc(var(--mouse-x, -1000px) - 50%), calc(var(--mouse-y, -1000px) - 50%), 0)',
        }}
      />
    </div>
  );
}
