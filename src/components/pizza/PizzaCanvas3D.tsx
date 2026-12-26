import { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

interface ToppingSpec {
  color: string;
  shape: 'disc' | 'cube' | 'leaf' | 'ring';
  height: number;
}

const TOPPING_COLORS: Record<string, ToppingSpec> = {
  cheese: { color: '#F5D98B', shape: 'cube', height: 0.09 },
  veg: { color: '#4E9A51', shape: 'leaf', height: 0.1 },
  nonveg: { color: '#B4462F', shape: 'disc', height: 0.09 },
  sauce: { color: '#8C2F1E', shape: 'ring', height: 0.06 },
  olive: { color: '#2E2A26', shape: 'ring', height: 0.07 },
  basil: { color: '#3F7A4A', shape: 'leaf', height: 0.1 },
};

const DEFAULT_TOPPINGS = ['nonveg', 'nonveg', 'veg', 'veg', 'cheese', 'olive', 'nonveg', 'basil', 'cheese', 'veg', 'nonveg', 'olive'];

/** Deterministic golden-angle spiral so the pie always looks the same. */
function useToppingLayout(kinds: string[]) {
  return useMemo(() => {
    const golden = Math.PI * (3 - Math.sqrt(5));
    return kinds.map((kind, index) => {
      const radius = 0.34 + 1.32 * Math.sqrt((index + 0.6) / kinds.length);
      const angle = index * golden;
      return {
        kind,
        position: [Math.cos(angle) * radius, 0, Math.sin(angle) * radius] as [number, number, number],
        rotation: angle * 1.7,
        scale: 0.9 + ((index * 37) % 7) / 26,
      };
    });
  }, [kinds]);
}

function Topping({ kind, position, rotation, scale }: { kind: string; position: [number, number, number]; rotation: number; scale: number }) {
  const spec = TOPPING_COLORS[kind] ?? TOPPING_COLORS.veg;
  const y = 0.2 + spec.height / 2;

  if (spec.shape === 'cube') {
    return (
      <mesh position={[position[0], y, position[2]]} rotation={[0, rotation, 0]} scale={scale} castShadow>
        <boxGeometry args={[0.18, spec.height, 0.18]} />
        <meshStandardMaterial color={spec.color} roughness={0.55} />
      </mesh>
    );
  }
  if (spec.shape === 'leaf') {
    return (
      <mesh position={[position[0], y, position[2]]} rotation={[0.1, rotation, 0.2]} scale={scale} castShadow>
        <sphereGeometry args={[0.13, 16, 12]} />
        <meshStandardMaterial color={spec.color} roughness={0.45} flatShading />
      </mesh>
    );
  }
  if (spec.shape === 'ring') {
    return (
      <mesh position={[position[0], y, position[2]]} rotation={[Math.PI / 2, 0, rotation]} scale={scale} castShadow>
        <torusGeometry args={[0.12, 0.045, 10, 18]} />
        <meshStandardMaterial color={spec.color} roughness={0.6} />
      </mesh>
    );
  }
  return (
    <mesh position={[position[0], y, position[2]]} rotation={[Math.PI / 2, 0, rotation]} scale={scale} castShadow>
      <cylinderGeometry args={[0.17, 0.17, spec.height, 22]} />
      <meshStandardMaterial color={spec.color} roughness={0.5} />
    </mesh>
  );
}

function Pizza({ interactive, toppingKinds }: { interactive: boolean; toppingKinds: string[] }) {
  const group = useRef<THREE.Group>(null);
  const { pointer } = useThree();
  const layout = useToppingLayout(toppingKinds.length ? toppingKinds : DEFAULT_TOPPINGS);
  const target = useRef({ x: 0, y: 0 });

  useFrame((state, delta) => {
    const node = group.current;
    if (!node) return;
    if (!interactive) {
      node.rotation.y = Math.sin(state.clock.elapsedTime * 0.12) * 0.22;
      node.rotation.x = -0.52;
      return;
    }
    target.current.x = -pointer.y * 0.34 - 0.35;
    target.current.y += delta * 0.32;

    node.rotation.x += (target.current.x - node.rotation.x) * Math.min(1, delta * 2.6);
    const mouseYaw = pointer.x * 0.55;
    node.rotation.y += (target.current.y + mouseYaw - node.rotation.y) * Math.min(1, delta * 1.8);
  });

  return (
    <group ref={group} position={[0, -0.15, 0]} scale={1.02}>
      {/* dough */}
      <mesh receiveShadow castShadow>
        <cylinderGeometry args={[2.02, 1.96, 0.16, 72]} />
        <meshStandardMaterial color="#E7BE78" roughness={0.92} />
      </mesh>
      {/* crust rim */}
      <mesh position={[0, 0.03, 0]} castShadow>
        <torusGeometry args={[1.92, 0.24, 20, 72]} />
        <meshStandardMaterial color="#D9A45B" roughness={0.85} />
      </mesh>
      {/* sauce */}
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[1.78, 1.78, 0.06, 64]} />
        <meshStandardMaterial color="#B33A22" roughness={0.65} />
      </mesh>
      {/* cheese */}
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[1.74, 1.74, 0.07, 64]} />
        <meshStandardMaterial color="#F2CE72" roughness={0.5} />
      </mesh>
      {/* cheese blobs */}
      {Array.from({ length: 16 }).map((_, index) => {
        const angle = (index / 16) * Math.PI * 2;
        const radius = 0.5 + (index % 4) * 0.34;
        return (
          <mesh key={`blob-${index}`} position={[Math.cos(angle) * radius, 0.19, Math.sin(angle) * radius]}>
            <sphereGeometry args={[0.16, 12, 10]} />
            <meshStandardMaterial color="#F7DE9B" roughness={0.4} />
          </mesh>
        );
      })}
      {layout.map((topping, index) => (
        <Topping key={`${topping.kind}-${index}`} {...topping} />
      ))}
    </group>
  );
}

export default function PizzaCanvas3D({
  toppingKinds = [],
  interactive = true,
  className,
}: {
  toppingKinds?: string[];
  interactive?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <Canvas
        shadows
        dpr={[1, 1.7]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        camera={{ position: [0, 3.1, 4.6], fov: 42 }}
        style={{ background: 'transparent' }}
      >
        <ambientLight intensity={0.75} color="#FFF4E2" />
        <directionalLight position={[3.4, 6, 3]} intensity={1.55} castShadow color="#FFE9C9" shadow-mapSize={[1024, 1024]} />
        <directionalLight position={[-4, 2.4, -3]} intensity={0.5} color="#FF9E6B" />
        <pointLight position={[0, 4.6, 0]} intensity={0.5} color="#FFB020" />
        <Pizza interactive={interactive} toppingKinds={toppingKinds} />
      </Canvas>
    </div>
  );
}
