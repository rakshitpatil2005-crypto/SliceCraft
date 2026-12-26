import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { useWebGLSupport } from './useWebGL';
import { PizzaDisc } from './PizzaVisual2D';

const PizzaCanvas3D = lazy(() => import('./PizzaCanvas3D'));

const HERO_TOPPINGS = ['nonveg', 'veg', 'cheese', 'olive', 'basil', 'veg', 'nonveg', 'cheese', 'veg', 'nonveg'];

/**
 * Hero pizza: a real 3D scene that rotates on its own and leans toward the
 * pointer. Falls back to the SVG pizza when WebGL is missing, motion is
 * reduced, or the device is small and likely to struggle.
 */
export function PizzaHero() {
  const webgl = useWebGLSupport();
  const reduced = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });

  const motionX = useMotionValue(0);
  const motionY = useMotionValue(0);
  const springX = useSpring(motionX, { stiffness: 120, damping: 18 });
  const springY = useSpring(motionY, { stiffness: 120, damping: 18 });
  const rotateY = useTransform(springX, [-1, 1], [-14, 14]);
  const rotateX = useTransform(springY, [-1, 1], [10, -10]);

  useEffect(() => {
    if (reduced) return;
    const onMove = (event: PointerEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      motionX.set(Math.max(-1, Math.min(1, x)));
      motionY.set(Math.max(-1, Math.min(1, y)));
      setPointer({ x, y });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [motionX, motionY, reduced]);

  const use3D = webgl === true && !reduced;

  return (
    <div ref={containerRef} className="relative mx-auto aspect-square w-full max-w-[520px]">
      <div className="absolute inset-0 rounded-full bg-hero-glow blur-2xl" aria-hidden />
      <div className="absolute inset-[7%] rounded-full border border-line/40" aria-hidden />
      <div className="absolute inset-[16%] rounded-full border border-line/25" aria-hidden />

      <motion.div
        className="absolute inset-[3%] [transform-style:preserve-3d]"
        style={reduced ? undefined : { rotateX, rotateY }}
        initial={reduced ? undefined : { opacity: 0, scale: 0.86 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      >
        {use3D ? (
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center">
                <PizzaDisc toppingKinds={HERO_TOPPINGS} className="max-h-full max-w-full" />
              </div>
            }
          >
            <PizzaCanvas3D className="h-full w-full" toppingKinds={HERO_TOPPINGS} />
          </Suspense>
        ) : (
          <div className={reduced ? 'h-full w-full' : 'h-full w-full animate-spin-slow'}>
            <PizzaDisc toppingKinds={HERO_TOPPINGS} />
          </div>
        )}
      </motion.div>

      {/* floating info chips that drift with the pointer */}
      <motion.div
        className="absolute left-0 top-[18%] hidden sm:block"
        animate={reduced ? undefined : { x: pointer.x * -12, y: pointer.y * -8 }}
        transition={{ type: 'spring', stiffness: 90, damping: 18 }}
      >
        <div className="glass flex items-center gap-2 rounded-2xl px-3 py-2 shadow-soft">
          <span className="text-lg">🔥</span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Stone baked</p>
            <p className="text-xs font-semibold">480°C · 90 seconds</p>
          </div>
        </div>
      </motion.div>

      <motion.div
        className="absolute bottom-[12%] right-0 hidden sm:block"
        animate={reduced ? undefined : { x: pointer.x * 14, y: pointer.y * 10 }}
        transition={{ type: 'spring', stiffness: 90, damping: 18 }}
      >
        <div className="glass flex items-center gap-2 rounded-2xl px-3 py-2 shadow-soft">
          <Sparkles className="h-4 w-4 text-accent" />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Half & half</p>
            <p className="text-xs font-semibold">Two pizzas, one pie</p>
          </div>
        </div>
      </motion.div>

      <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-line bg-surface/80 px-3 py-1 text-[11px] text-muted backdrop-blur">
        {use3D ? 'Live 3D · move your cursor to spin it' : '2D mode · lighter on your device'}
      </div>
    </div>
  );
}
