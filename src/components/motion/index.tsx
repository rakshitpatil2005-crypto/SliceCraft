import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  type HTMLMotionProps,
} from 'framer-motion';
import confetti from 'canvas-confetti';
import { cn } from '@/lib/cn';

/* ------------------------------------------------------------------ Reveal */

export function Reveal({
  children,
  delay = 0,
  y = 24,
  className,
  once = true,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  once?: boolean;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount: 0.2 }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/* --------------------------------------------------------------- TiltCard */

interface TiltCardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children: ReactNode;
  /** Max rotation in degrees. */
  intensity?: number;
  scale?: number;
  className?: string;
  /** Disable the tap-to-tilt behaviour on touch devices. */
  disableTap?: boolean;
}

/**
 * Zooms in and tilts toward the pointer, then springs back on leave.
 * Touch devices get the same effect on tap (toggled), per the spec.
 */
export function TiltCard({ children, intensity = 8, scale = 1.03, className, disableTap, ...props }: TiltCardProps) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const tapped = useRef(false);
  const rotateX = useSpring(0, { stiffness: 220, damping: 22 });
  const rotateY = useSpring(0, { stiffness: 220, damping: 22 });
  const scaleValue = useSpring(1, { stiffness: 240, damping: 24 });
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);
  const glare = useMotionTemplate`radial-gradient(420px circle at ${glareX}% ${glareY}%, rgb(255 255 255 / 0.16), transparent 45%)`;

  const reset = () => {
    rotateX.set(0);
    rotateY.set(0);
    scaleValue.set(1);
  };

  if (reduced) {
    return (
      <div className={cn('relative', className)} {...(props as Record<string, unknown>)}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      ref={ref}
      className={cn('relative [transform-style:preserve-3d] will-change-transform', className)}
      style={{ rotateX, rotateY, scale: scaleValue, transformPerspective: 900 }}
      onPointerMove={(event) => {
        if (event.pointerType === 'touch') return;
        const rect = ref.current?.getBoundingClientRect();
        if (!rect) return;
        const px = (event.clientX - rect.left) / rect.width;
        const py = (event.clientY - rect.top) / rect.height;
        rotateY.set((px - 0.5) * intensity * 2);
        rotateX.set(-(py - 0.5) * intensity * 2);
        scaleValue.set(scale);
        glareX.set(px * 100);
        glareY.set(py * 100);
      }}
      onPointerLeave={reset}
      onPointerDown={(event) => {
        if (disableTap || event.pointerType !== 'touch') return;
        tapped.current = !tapped.current;
        if (tapped.current) {
          scaleValue.set(1.04);
          rotateX.set(-4);
          rotateY.set(4);
        } else {
          reset();
        }
      }}
      {...props}
    >
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] opacity-0 transition-opacity duration-300 [.group:hover_&]:opacity-100"
        style={{ background: glare }}
      />
      {children}
    </motion.div>
  );
}

/* ---------------------------------------------------------- PageTransition */

export function PageTransition({ children, className }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.main
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.main>
  );
}

/* ------------------------------------------------------------- HeartBurst */

const PARTICLES = [0, 45, 90, 135, 180, 225, 270, 315];

export function HeartBurst({ active }: { active: boolean }) {
  const reduced = useReducedMotion();
  if (reduced) return null;
  return (
    <AnimatePresence>
      {active ? (
        <span className="pointer-events-none absolute inset-0 z-20">
          {PARTICLES.map((angle, index) => (
            <motion.span
              key={angle}
              className="absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full bg-brand"
              initial={{ opacity: 1, x: -3, y: -3, scale: 1 }}
              animate={{
                opacity: 0,
                x: Math.cos((angle * Math.PI) / 180) * (18 + (index % 3) * 6) - 3,
                y: Math.sin((angle * Math.PI) / 180) * (18 + (index % 3) * 6) - 3,
                scale: 0.2,
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
            />
          ))}
        </span>
      ) : null}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------ FlyingToCart */

/**
 * Launches a small copy of the item image from the tapped card into the cart
 * button. Uses the Web Animations API so it never blocks React rendering.
 */
export function flyToCart(source: HTMLElement | null, imageSrc?: string, label?: string) {
  if (typeof window === 'undefined') return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !source) return;
  const target = document.querySelector<HTMLElement>('[data-cart-target="true"]');
  if (!target) return;

  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const node = document.createElement('div');
  node.style.cssText = `position:fixed;left:${from.left + from.width / 2 - 26}px;top:${from.top + from.height / 2 - 26}px;width:52px;height:52px;border-radius:50%;z-index:120;pointer-events:none;overflow:hidden;box-shadow:0 12px 40px -12px rgba(0,0,0,.6);background:radial-gradient(circle at 35% 30%, #ffd28a, #e04e28);display:grid;place-items:center;font-size:22px`;
  if (imageSrc) {
    const img = document.createElement('img');
    img.src = imageSrc;
    img.style.cssText = 'width:100%;height:100%;object-fit:cover';
    node.appendChild(img);
  } else {
    node.textContent = '🍕';
  }
  if (label) node.setAttribute('aria-label', label);
  document.body.appendChild(node);

  const deltaX = to.left + to.width / 2 - (from.left + from.width / 2);
  const deltaY = to.top + to.height / 2 - (from.top + from.height / 2);

  const animation = node.animate(
    [
      { transform: 'translate(0,0) scale(1)', opacity: 1, offset: 0 },
      {
        transform: `translate(${deltaX * 0.55}px, ${deltaY * 0.35 - 90}px) scale(0.72)`,
        opacity: 0.95,
        offset: 0.55,
      },
      { transform: `translate(${deltaX}px, ${deltaY}px) scale(0.24)`, opacity: 0.2, offset: 1 },
    ],
    { duration: 720, easing: 'cubic-bezier(.36,.07,.19,.97)' },
  );
  animation.onfinish = () => {
    node.remove();
    target.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.22)' }, { transform: 'scale(1)' }],
      { duration: 380, easing: 'ease-out' },
    );
  };
}

/* ---------------------------------------------------------------- Confetti */

let confettiSupported: boolean | null = null;

/**
 * canvas-confetti draws into a 2D context and animates with requestAnimationFrame.
 * SSR, jsdom, privacy-hardened browsers and low-memory devices can hand back a null
 * context, which makes the animation frame throw on `clearRect`. Probe once and let
 * the celebration degrade to a no-op instead of an uncaught exception.
 */
function canUseConfetti(): boolean {
  if (confettiSupported !== null) return confettiSupported;
  confettiSupported = false;
  if (typeof document === 'undefined') return confettiSupported;
  try {
    const canvas = document.createElement('canvas');
    confettiSupported = Boolean(canvas.getContext?.('2d'));
  } catch {
    confettiSupported = false;
  }
  return confettiSupported;
}

export function burstConfetti(options?: { rain?: boolean }) {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  if (!canUseConfetti()) return;

  const colors = ['#E04E28', '#F5A623', '#3F7A4A', '#F6F2EB', '#FF6B3D'];
  const fire = (config: Parameters<typeof confetti>[0]) => {
    if (canUseConfetti()) confetti(config);
  };

  fire({ particleCount: 90, spread: 72, origin: { y: 0.68 }, colors, scalar: 0.95 });
  window.setTimeout(() => fire({ particleCount: 55, spread: 100, origin: { x: 0.25, y: 0.5 }, colors }), 180);
  window.setTimeout(() => fire({ particleCount: 55, spread: 100, origin: { x: 0.75, y: 0.5 }, colors }), 260);

  if (options?.rain) {
    const end = Date.now() + 1200;
    const frame = () => {
      fire({ particleCount: 4, spread: 60, startVelocity: 24, origin: { x: Math.random(), y: -0.1 }, colors });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  }
}

/* ---------------------------------------------------------- AnimatedNumber */

export function AnimatedNumber({
  value,
  format = (input: number) => String(Math.round(input)),
  className,
}: {
  value: number;
  format?: (input: number) => string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const previous = useRef(value);

  useEffect(() => {
    if (reduced) {
      setDisplay(value);
      previous.current = value;
      return;
    }
    const start = previous.current;
    const delta = value - start;
    if (delta === 0) return;
    const duration = 450;
    const startedAt = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(start + delta * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else previous.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);

  return <span className={className}>{format(display)}</span>;
}

/* ----------------------------------------------------------- ScrollHint */

export function PulseRing({ className }: { className?: string }) {
  return (
    <span className={cn('absolute inset-0 rounded-full border border-basil/60 animate-pulse-ring', className)} aria-hidden />
  );
}
