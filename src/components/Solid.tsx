import { useEffect, useRef } from "react";

// The platonic solids, drawn as wireframes. The Kleros logo is one, and the
// Kleros design system stands its five traits on the five of them; here each
// reward program has its own.

export type SolidKind = "tetrahedron" | "octahedron" | "icosahedron" | "dodecahedron";
type Point = [x: number, y: number, z: number];

const PHI = (1 + Math.sqrt(5)) / 2;
const SIGNS = [-1, 1];
const cyclic = (a: number, b: number): Point[] =>
  SIGNS.flatMap((s) => SIGNS.flatMap((t): Point[] => [[0, s * a, t * b], [s * a, t * b, 0], [t * b, 0, s * a]]));

const VERTICES: Record<SolidKind, Point[]> = {
  tetrahedron: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]],
  octahedron: SIGNS.flatMap((s): Point[] => [[s, 0, 0], [0, s, 0], [0, 0, s]]),
  icosahedron: cyclic(1, PHI),
  dodecahedron: [
    ...SIGNS.flatMap((x) => SIGNS.flatMap((y) => SIGNS.map((z): Point => [x, y, z]))),
    ...cyclic(1 / PHI, PHI),
  ],
};

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

interface Mesh {
  points: Point[]; // on the unit sphere
  edges: [number, number][]; // the shortest vertex pairs
}

function mesh(kind: SolidKind): Mesh {
  const raw = VERTICES[kind];
  const radius = Math.hypot(...raw[0]);
  const points = raw.map((p) => p.map((v) => v / radius) as Point);
  const pairs = points.flatMap((_, i) => points.slice(i + 1).map((__, k): [number, number] => [i, i + 1 + k]));
  const shortest = Math.min(...pairs.map(([i, j]) => distance(points[i], points[j])));
  return { points, edges: pairs.filter(([i, j]) => distance(points[i], points[j]) < shortest * 1.01) };
}

const MESHES = Object.fromEntries(
  (Object.keys(VERTICES) as SolidKind[]).map((kind) => [kind, mesh(kind)])
) as Record<SolidKind, Mesh>;

function project([x, y, z]: Point, angle: number): Point {
  const tilt = 0.42;
  const x1 = x * Math.cos(angle) + z * Math.sin(angle);
  const z1 = z * Math.cos(angle) - x * Math.sin(angle);
  return [x1, y * Math.cos(tilt) - z1 * Math.sin(tilt), y * Math.sin(tilt) + z1 * Math.cos(tilt)];
}

function edgeAt({ points, edges }: Mesh, index: number, angle: number) {
  const [a, b] = edges[index].map((vertex) => project(points[vertex], angle));
  // Edges at the back fade, which is what makes the wireframe read as a solid.
  const depth = (a[2] + b[2]) / 2;
  return { x1: a[0], y1: a[1], x2: b[0], y2: b[1], opacity: 0.28 + 0.72 * ((depth + 1) / 2) };
}

const REST_ANGLE = 0.5;

interface SolidProps {
  kind: SolidKind;
  size: number | string;
  strokeWidth?: number; // in pixels, whatever the size
  spin?: boolean;
  secondsPerTurn?: number;
  className?: string;
}

export default function Solid({ kind, size, strokeWidth = 1.5, spin = false, secondsPerTurn = 60, className }: SolidProps) {
  const lines = useRef<(SVGLineElement | null)[]>([]);
  const angle = useRef(REST_ANGLE);
  const shape = MESHES[kind];

  useEffect(() => {
    if (!spin || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let last: number | null = null;
    const step = (time: number) => {
      angle.current += ((time - (last ?? time)) / 1000) * ((2 * Math.PI) / secondsPerTurn);
      last = time;
      shape.edges.forEach((_, i) => {
        for (const [name, value] of Object.entries(edgeAt(shape, i, angle.current))) {
          lines.current[i]?.setAttribute(name, value.toFixed(4));
        }
      });
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [spin, secondsPerTurn, shape]);

  return (
    <svg
      viewBox="-1.08 -1.08 2.16 2.16"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      {shape.edges.map((edge, i) => (
        <line
          key={edge.join("-")}
          ref={(element) => {
            lines.current[i] = element;
          }}
          vectorEffect="non-scaling-stroke"
          {...edgeAt(shape, i, angle.current)}
        />
      ))}
    </svg>
  );
}
