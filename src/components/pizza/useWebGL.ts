import { useEffect, useState } from 'react';

/** Cheap capability probe so the 3D scene only loads where it can actually render. */
export function useWebGLSupport(): boolean | null {
  const [supported, setSupported] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
      if (alive) setSupported(Boolean(gl));
    } catch {
      if (alive) setSupported(false);
    }
    return () => {
      alive = false;
    };
  }, []);

  return supported;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
