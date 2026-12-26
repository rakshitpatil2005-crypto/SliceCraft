import { useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/cn';

const KIND_COLORS: Record<string, string> = {
  veg: '#4E9A51',
  nonveg: '#B4462F',
  cheese: '#F7DE9B',
  sauce: '#8C2F1E',
  olive: '#2E2A26',
  basil: '#3F7A4A',
};

const DEFAULT_KINDS = ['nonveg', 'nonveg', 'veg', 'veg', 'cheese', 'olive', 'nonveg', 'basil', 'cheese', 'veg', 'nonveg', 'olive'];

interface PlacedTopping {
  kind: string;
  x: number;
  y: number;
  angle: number;
  scale: number;
  id: string;
}

export function useToppingPositions(kinds: string[]): PlacedTopping[] {
  return useMemo(() => {
    const list = kinds.length ? kinds : DEFAULT_KINDS;
    const golden = Math.PI * (3 - Math.sqrt(5));
    return list.map((kind, index) => {
      const radius = 16 + 58 * Math.sqrt((index + 0.6) / list.length);
      const angle = index * golden;
      return {
        id: `${kind}-${index}`,
        kind,
        x: 100 + Math.cos(angle) * radius,
        y: 100 + Math.sin(angle) * radius,
        angle: (angle * 180) / Math.PI,
        scale: 0.86 + ((index * 41) % 9) / 28,
      };
    });
  }, [kinds]);
}

function ToppingShape({ topping }: { topping: PlacedTopping }) {
  const color = KIND_COLORS[topping.kind] ?? KIND_COLORS.veg;
  const transform = `translate(${topping.x} ${topping.y}) rotate(${topping.angle}) scale(${topping.scale})`;

  if (topping.kind === 'cheese') {
    return (
      <g transform={transform}>
        <rect x={-6} y={-6} width={12} height={12} rx={2.5} fill={color} opacity={0.95} />
      </g>
    );
  }
  if (topping.kind === 'olive' || topping.kind === 'sauce') {
    return (
      <g transform={transform}>
        <circle r={6.4} fill="none" stroke={color} strokeWidth={3.4} opacity={0.9} />
      </g>
    );
  }
  if (topping.kind === 'basil' || topping.kind === 'veg') {
    return (
      <g transform={transform}>
        <ellipse rx={7.6} ry={5.2} fill={color} opacity={0.94} />
        <ellipse rx={4.6} ry={1.1} fill="#2F5C36" opacity={0.5} />
      </g>
    );
  }
  return (
    <g transform={transform}>
      <circle r={7.2} fill={color} />
      <circle r={7.2} fill="none" stroke="#7C2A18" strokeWidth={1.4} opacity={0.55} />
      <circle cx={-2} cy={-2} r={1.5} fill="#D97150" opacity={0.7} />
    </g>
  );
}

export function PizzaDisc({
  toppingKinds = [],
  className,
  showSlices = true,
}: {
  toppingKinds?: string[];
  className?: string;
  showSlices?: boolean;
}) {
  const toppings = useToppingPositions(toppingKinds);

  return (
    <svg viewBox="0 0 200 200" className={cn('h-full w-full', className)} role="img" aria-label="Pizza preview">
      <defs>
        <radialGradient id="dough" cx="38%" cy="32%" r="78%">
          <stop offset="0%" stopColor="#F6D9A4" />
          <stop offset="62%" stopColor="#E7BE78" />
          <stop offset="100%" stopColor="#C99553" />
        </radialGradient>
        <radialGradient id="cheese" cx="36%" cy="30%" r="76%">
          <stop offset="0%" stopColor="#FCEBB8" />
          <stop offset="70%" stopColor="#F2CE72" />
          <stop offset="100%" stopColor="#E0B152" />
        </radialGradient>
        <radialGradient id="sauce" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor="#C24427" />
          <stop offset="100%" stopColor="#8E2C18" />
        </radialGradient>
        <filter id="soft-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#1A0F08" floodOpacity="0.35" />
        </filter>
      </defs>

      <circle cx="100" cy="100" r="93" fill="url(#dough)" filter="url(#soft-shadow)" />
      <circle cx="100" cy="100" r="86" fill="#D9A45B" opacity="0.55" />
      <circle cx="100" cy="100" r="79" fill="url(#sauce)" />
      <circle cx="100" cy="100" r="76" fill="url(#cheese)" />
      <circle cx="100" cy="100" r="78" fill="none" stroke="#C98A3F" strokeWidth="5" opacity="0.5" />

      {toppings.map((topping) => (
        <ToppingShape key={topping.id} topping={topping} />
      ))}

      {showSlices ? (
        <g stroke="#B97B33" strokeWidth="0.8" opacity="0.22">
          <line x1="100" y1="24" x2="100" y2="176" />
          <line x1="24" y1="100" x2="176" y2="100" />
          <line x1="46" y1="46" x2="154" y2="154" />
          <line x1="154" y1="46" x2="46" y2="154" />
        </g>
      ) : null}
    </svg>
  );
}

/** Builder preview: toppings visibly drop onto the pie as you pick them. */
export function PizzaDiscAnimated({ toppingKinds, className }: { toppingKinds: string[]; className?: string }) {
  const reduced = useReducedMotion();
  const toppings = useToppingPositions(toppingKinds);

  return (
    <div className={cn('relative', className)}>
      <svg viewBox="0 0 200 200" className="h-full w-full" role="img" aria-label="Your pizza so far">
        <defs>
          <radialGradient id="dough-b" cx="38%" cy="32%" r="78%">
            <stop offset="0%" stopColor="#F6D9A4" />
            <stop offset="60%" stopColor="#E7BE78" />
            <stop offset="100%" stopColor="#C99553" />
          </radialGradient>
          <radialGradient id="cheese-b" cx="36%" cy="30%" r="76%">
            <stop offset="0%" stopColor="#FCEBB8" />
            <stop offset="72%" stopColor="#F2CE72" />
            <stop offset="100%" stopColor="#E0B152" />
          </radialGradient>
          <filter id="soft-shadow-b" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#1A0F08" floodOpacity="0.35" />
          </filter>
        </defs>
        <circle cx="100" cy="100" r="93" fill="url(#dough-b)" filter="url(#soft-shadow-b)" />
        <circle cx="100" cy="100" r="79" fill="url(#sauce)" />
        <circle cx="100" cy="100" r="76" fill="url(#cheese-b)" />
        <circle cx="100" cy="100" r="78" fill="none" stroke="#C98A3F" strokeWidth="5" opacity="0.5" />
      </svg>

      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full">
        <AnimatePresence>
          {toppings.map((topping, index) => (
            <motion.g
              key={topping.id}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: -70, scale: 1.25 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={
                reduced
                  ? { duration: 0.1 }
                  : { type: 'spring', stiffness: 260, damping: 16, delay: Math.min(0.32, index * 0.035) }
              }
            >
              <ToppingShape topping={topping} />
            </motion.g>
          ))}
        </AnimatePresence>
      </svg>
      <div className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.28),transparent_55%)]" />
    </div>
  );
}
