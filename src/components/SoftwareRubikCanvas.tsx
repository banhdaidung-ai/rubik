import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { applyMove } from '../cube/cubeLogic';
import { MOVE_INFO, STICKER_HEX } from '../cube/types';
import type { CubeSize, CubieState, Face, Move } from '../cube/types';
import type { RubikCanvasHandle } from './RubikCanvas';

interface SoftwareRubikCanvasProps {
  size: CubeSize;
  initialCubies: CubieState[];
  hintMove?: Move | null;
  interactive?: boolean;
  onUserMove?: (move: Move) => void;
  className?: string;
}

type Vec3 = [number, number, number];

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
function norm(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

function rotatePoint(p: Vec3, axis: 'x' | 'y' | 'z', angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const [x, y, z] = p;
  if (axis === 'x') return [x, y * c - z * s, y * s + z * c];
  if (axis === 'y') return [x * c + z * s, y, -x * s + z * c];
  return [x * c - y * s, x * s + y * c, z];
}

function getWorldOffset(coord: number, size: CubeSize, spacing: number): number {
  return size === 2 ? (coord * spacing) / 2 : coord * spacing;
}

const FACE_DEFS: { face: Face; normal: Vec3; u: Vec3; v: Vec3 }[] = [
  { face: 'U', normal: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { face: 'D', normal: [0, -1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { face: 'F', normal: [0, 0, 1], u: [1, 0, 0], v: [0, -1, 0] },
  { face: 'B', normal: [0, 0, -1], u: [-1, 0, 0], v: [0, -1, 0] },
  { face: 'R', normal: [1, 0, 0], u: [0, 0, -1], v: [0, -1, 0] },
  { face: 'L', normal: [-1, 0, 0], u: [0, 0, 1], v: [0, -1, 0] },
];

export const SoftwareRubikCanvas = forwardRef<
  RubikCanvasHandle,
  SoftwareRubikCanvasProps
>(({ size, initialCubies, hintMove = null, className = '' }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cubiesRef = useRef<CubieState[]>(initialCubies);
  const sizeRef = useRef<CubeSize>(size);
  const hintRef = useRef<Move | null>(hintMove);
  hintRef.current = hintMove;

  const orbitRef = useRef({
    theta: Math.PI / 4,
    phi: Math.PI / 3.1,
    targetTheta: Math.PI / 4,
    targetPhi: Math.PI / 3.1,
    radius: size === 2 ? 6.2 : 7.8,
  });

  const queueRef = useRef<{ move: Move; durationMs: number }[]>([]);
  const activeAnimRef = useRef<{
    move: Move;
    axis: 'x' | 'y' | 'z';
    layer: number;
    targetAngle: number;
    startTime: number;
    durationMs: number;
  } | null>(null);

  useImperativeHandle(ref, () => ({
    animateMove: (move: Move, durationMs = 210) => {
      queueRef.current.push({ move, durationMs });
    },
    syncState: (newCubies: CubieState[], newSize: CubeSize) => {
      queueRef.current = [];
      activeAnimRef.current = null;
      cubiesRef.current = newCubies;
      sizeRef.current = newSize;
      orbitRef.current.radius = newSize === 2 ? 6.2 : 7.8;
    },
    resetCamera: () => {
      orbitRef.current.targetTheta = Math.PI / 4;
      orbitRef.current.targetPhi = Math.PI / 3.1;
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      orbitRef.current.targetTheta -= dx * 0.009;
      orbitRef.current.targetPhi = Math.max(
        0.25,
        Math.min(Math.PI - 0.25, orbitRef.current.targetPhi - dy * 0.009)
      );
    };
    const onUp = (e: PointerEvent) => {
      dragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    let frameId = 0;
    const SPACING = 1.04;

    const render = (now: number) => {
      frameId = requestAnimationFrame(render);

      // Update animation queue
      if (!activeAnimRef.current && queueRef.current.length > 0) {
        const next = queueRef.current.shift()!;
        const info = MOVE_INFO[next.move];
        activeAnimRef.current = {
          move: next.move,
          axis: info.axis,
          layer: info.layer,
          targetAngle: info.angle,
          startTime: now,
          durationMs: next.durationMs,
        };
      }

      let animAngle = 0;
      if (activeAnimRef.current) {
        const anim = activeAnimRef.current;
        const t = Math.min(1, (now - anim.startTime) / anim.durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        animAngle = anim.targetAngle * eased;
        if (t >= 1) {
          cubiesRef.current = applyMove(cubiesRef.current, anim.move);
          activeAnimRef.current = null;
          animAngle = 0;
        }
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 400;
      const cssH = canvas.clientHeight || 400;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const o = orbitRef.current;
      o.theta += (o.targetTheta - o.theta) * 0.16;
      o.phi += (o.targetPhi - o.phi) * 0.16;

      const camPos: Vec3 = [
        o.radius * Math.sin(o.phi) * Math.sin(o.theta),
        o.radius * Math.cos(o.phi),
        o.radius * Math.sin(o.phi) * Math.cos(o.theta),
      ];
      const forward = norm([-camPos[0], -camPos[1], -camPos[2]]);
      const right = norm(cross(forward, [0, 1, 0]));
      const up = cross(right, forward);
      const focal = Math.min(cssW, cssH) * 1.12;

      const project = (p: Vec3): [number, number, number] => {
        const d = sub(p, camPos);
        const cx = dot(d, right);
        const cy = dot(d, up);
        const cz = dot(d, forward);
        return [cssW / 2 + (cx / cz) * focal, cssH / 2 - (cy / cz) * focal, cz];
      };

      const hintInfo = hintRef.current ? MOVE_INFO[hintRef.current] : null;
      const pulse = 0.65 + 0.35 * Math.sin(now * 0.008);

      interface Poly {
        pts: [number, number][];
        depth: number;
        fill: string;
        stroke: string;
        lineWidth: number;
      }

      const polys: Poly[] = [];
      const curSize = sizeRef.current;
      const halfBody = 0.48;
      const halfSticker = 0.39;

      for (const c of cubiesRef.current) {
        const center: Vec3 = [
          getWorldOffset(c.x, curSize, SPACING),
          getWorldOffset(c.y, curSize, SPACING),
          getWorldOffset(c.z, curSize, SPACING),
        ];

        const anim = activeAnimRef.current;
        const isMoving =
          anim !== null &&
          ((anim.axis === 'x' && c.x === anim.layer) ||
            (anim.axis === 'y' && c.y === anim.layer) ||
            (anim.axis === 'z' && c.z === anim.layer));

        const isHinted =
          hintInfo !== null &&
          ((hintInfo.axis === 'x' && c.x === hintInfo.layer) ||
            (hintInfo.axis === 'y' && c.y === hintInfo.layer) ||
            (hintInfo.axis === 'z' && c.z === hintInfo.layer));

        const xform = (pt: Vec3): Vec3 =>
          isMoving && anim ? rotatePoint(pt, anim.axis, animAngle) : pt;

        for (const fd of FACE_DEFS) {
          const nWorld = xform(fd.normal);
          const fCenter = xform(
            add(center, [
              fd.normal[0] * halfBody,
              fd.normal[1] * halfBody,
              fd.normal[2] * halfBody,
            ])
          );
          const toCam = sub(camPos, fCenter);
          if (dot(nWorld, toCam) <= 0) continue;

          // Body plastic quad
          const bodyQuad: Vec3[] = [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([su, sv]) =>
            xform([
              center[0] + fd.normal[0] * halfBody + fd.u[0] * su * halfBody + fd.v[0] * sv * halfBody,
              center[1] + fd.normal[1] * halfBody + fd.u[1] * su * halfBody + fd.v[1] * sv * halfBody,
              center[2] + fd.normal[2] * halfBody + fd.u[2] * su * halfBody + fd.v[2] * sv * halfBody,
            ])
          );

          const bodyProj = bodyQuad.map(project);
          const bodyDepth =
            (bodyProj[0][2] + bodyProj[1][2] + bodyProj[2][2] + bodyProj[3][2]) / 4;

          polys.push({
            pts: bodyProj.map(([x, y]) => [x, y]),
            depth: bodyDepth + 0.01,
            fill: '#1c2230',
            stroke: isHinted
              ? `rgba(250, 204, 21, ${pulse.toFixed(2)})`
              : '#0f172a',
            lineWidth: isHinted ? 2.8 : 1,
          });

          // Colored sticker quad if visible outside face
          const stickerColor = c.colors[fd.face];
          if (stickerColor !== 'K') {
            const stickOff = halfBody + 0.008;
            const stickerQuad: Vec3[] = [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
            ].map(([su, sv]) =>
              xform([
                center[0] + fd.normal[0] * stickOff + fd.u[0] * su * halfSticker + fd.v[0] * sv * halfSticker,
                center[1] + fd.normal[1] * stickOff + fd.u[1] * su * halfSticker + fd.v[1] * sv * halfSticker,
                center[2] + fd.normal[2] * stickOff + fd.u[2] * su * halfSticker + fd.v[2] * sv * halfSticker,
              ])
            );

            const stickProj = stickerQuad.map(project);
            const stickDepth =
              (stickProj[0][2] + stickProj[1][2] + stickProj[2][2] + stickProj[3][2]) / 4;

            polys.push({
              pts: stickProj.map(([x, y]) => [x, y]),
              depth: stickDepth,
              fill: STICKER_HEX[stickerColor],
              stroke: 'rgba(15, 23, 42, 0.28)',
              lineWidth: 1,
            });
          }
        }
      }

      polys.sort((a, b) => b.depth - a.depth);

      for (const p of polys) {
        ctx.beginPath();
        ctx.moveTo(p.pts[0][0], p.pts[0][1]);
        for (let i = 1; i < p.pts.length; i++) {
          ctx.lineTo(p.pts[i][0], p.pts[i][1]);
        }
        ctx.closePath();
        ctx.fillStyle = p.fill;
        ctx.fill();
        ctx.strokeStyle = p.stroke;
        ctx.lineWidth = p.lineWidth;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    };

    frameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(frameId);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`w-full h-full block select-none cursor-grab ${className}`}
      style={{ touchAction: 'none' }}
      aria-label="Khối Rubik 3D (Chế độ tương thích)"
    />
  );
});

SoftwareRubikCanvas.displayName = 'SoftwareRubikCanvas';
