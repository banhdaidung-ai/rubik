import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import {
  PYRAMINX_HEX,
  PYRA_MOVE_META,
  PYRA_UNIT_AXES,
  applyPyraminxMove,
  isStickerInPyraminxMove,
  rotateAroundAxis,
} from '../cube/pyraminx';
import type { PyraminxMove, PyraminxSticker, Vec3 } from '../cube/pyraminx';

export interface PyraminxCanvasHandle {
  animateMove: (move: PyraminxMove, durationMs?: number) => void;
  syncState: (stickers: PyraminxSticker[]) => void;
  resetCamera: () => void;
}

interface PyraminxCanvasProps {
  initialStickers: PyraminxSticker[];
  hintMove?: PyraminxMove | null;
  className?: string;
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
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

function shrinkTriangle(
  verts: [Vec3, Vec3, Vec3],
  centroid: Vec3,
  factor: number,
  normalOffset: Vec3
): [Vec3, Vec3, Vec3] {
  return verts.map((v) => [
    centroid[0] + (v[0] - centroid[0]) * factor + normalOffset[0],
    centroid[1] + (v[1] - centroid[1]) * factor + normalOffset[1],
    centroid[2] + (v[2] - centroid[2]) * factor + normalOffset[2],
  ]) as [Vec3, Vec3, Vec3];
}

/**
 * Crisp 3D Pyraminx Renderer using hardware-accelerated HTML5 Canvas 3D projection
 * (works universally on 100% of desktop & mobile devices regardless of WebGL support!)
 */
export const PyraminxCanvas = forwardRef<
  PyraminxCanvasHandle,
  PyraminxCanvasProps
>(({ initialStickers, hintMove = null, className = '' }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stickersRef = useRef<PyraminxSticker[]>(initialStickers);
  const hintRef = useRef<PyraminxMove | null>(hintMove);
  hintRef.current = hintMove;

  const orbitRef = useRef({
    theta: 0.42,
    phi: 1.22,
    targetTheta: 0.42,
    targetPhi: 1.22,
    radius: 6.4,
  });

  const queueRef = useRef<{ move: PyraminxMove; durationMs: number }[]>([]);
  const activeAnimRef = useRef<{
    move: PyraminxMove;
    axis: Vec3;
    targetAngle: number;
    startTime: number;
    durationMs: number;
  } | null>(null);

  useImperativeHandle(ref, () => ({
    animateMove: (move: PyraminxMove, durationMs = 240) => {
      queueRef.current.push({ move, durationMs });
    },
    syncState: (stickers: PyraminxSticker[]) => {
      queueRef.current = [];
      activeAnimRef.current = null;
      stickersRef.current = stickers;
    },
    resetCamera: () => {
      orbitRef.current.targetTheta = 0.42;
      orbitRef.current.targetPhi = 1.22;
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

    const render = (now: number) => {
      frameId = requestAnimationFrame(render);

      if (!activeAnimRef.current && queueRef.current.length > 0) {
        const next = queueRef.current.shift()!;
        const meta = PYRA_MOVE_META[next.move];
        activeAnimRef.current = {
          move: next.move,
          axis: PYRA_UNIT_AXES[meta.vertex],
          targetAngle: meta.angle,
          startTime: now,
          durationMs: next.durationMs,
        };
      }

      let curAngle = 0;
      if (activeAnimRef.current) {
        const anim = activeAnimRef.current;
        const t = Math.min(1, (now - anim.startTime) / anim.durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        curAngle = anim.targetAngle * eased;
        if (t >= 1) {
          stickersRef.current = applyPyraminxMove(stickersRef.current, anim.move);
          activeAnimRef.current = null;
          curAngle = 0;
        }
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 400;
      const cssH = canvas.clientHeight || 400;
      if (
        canvas.width !== Math.round(cssW * dpr) ||
        canvas.height !== Math.round(cssH * dpr)
      ) {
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
      const focal = Math.min(cssW, cssH) * 1.1;

      const project = (p: Vec3): [number, number, number] => {
        const d = sub(p, camPos);
        const cx = dot(d, right);
        const cy = dot(d, up);
        const cz = dot(d, forward);
        return [cssW / 2 + (cx / cz) * focal, cssH / 2 - (cy / cz) * focal, cz];
      };

      interface TriPoly {
        pts: [number, number][];
        depth: number;
        fill: string;
        stroke: string;
        lineWidth: number;
      }

      const tris: TriPoly[] = [];
      const pulse = 0.65 + 0.35 * Math.sin(now * 0.008);
      const anim = activeAnimRef.current;

      for (const st of stickersRef.current) {
        const moving = anim !== null && isStickerInPyraminxMove(st, anim.move);
        const hinted =
          hintRef.current !== null &&
          isStickerInPyraminxMove(st, hintRef.current);

        const xform = (v: Vec3): Vec3 =>
          moving && anim ? rotateAroundAxis(v, anim.axis, curAngle) : v;

        const nWorld = xform(st.normal);
        const cWorld = xform(st.centroid);

        // Draw inner dark plastic backing even when twisting so slice looks solid!
        const baseTri = shrinkTriangle(st.verts, st.centroid, 0.99, [0, 0, 0]).map(xform);
        const toCam = sub(camPos, cWorld);

        // Back-face cull outer sticker unless visible
        if (dot(nWorld, toCam) > -0.08) {
          const bProj = baseTri.map(project);
          const bDepth = (bProj[0][2] + bProj[1][2] + bProj[2][2]) / 3;
          tris.push({
            pts: bProj.map(([x, y]) => [x, y]),
            depth: bDepth + 0.015,
            fill: '#1e2433',
            stroke: hinted
              ? `rgba(250, 204, 21, ${pulse.toFixed(2)})`
              : '#0f172a',
            lineWidth: hinted ? 3.5 : 1.8,
          });

          if (dot(nWorld, toCam) > 0) {
            const stickerTri = shrinkTriangle(st.verts, st.centroid, 0.82, [
              st.normal[0] * 0.012,
              st.normal[1] * 0.012,
              st.normal[2] * 0.012,
            ]).map(xform);
            const sProj = stickerTri.map(project);
            const sDepth = (sProj[0][2] + sProj[1][2] + sProj[2][2]) / 3;

            tris.push({
              pts: sProj.map(([x, y]) => [x, y]),
              depth: sDepth,
              fill: PYRAMINX_HEX[st.color],
              stroke: 'rgba(15, 23, 42, 0.25)',
              lineWidth: 1,
            });
          }
        }
      }

      tris.sort((a, b) => b.depth - a.depth);

      for (const t of tris) {
        ctx.beginPath();
        ctx.moveTo(t.pts[0][0], t.pts[0][1]);
        ctx.lineTo(t.pts[1][0], t.pts[1][1]);
        ctx.lineTo(t.pts[2][0], t.pts[2][1]);
        ctx.closePath();
        ctx.fillStyle = t.fill;
        ctx.fill();
        ctx.strokeStyle = t.stroke;
        ctx.lineWidth = t.lineWidth;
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
      aria-label="Khối Rubik Tam Giác Pyraminx 3D"
    />
  );
});

PyraminxCanvas.displayName = 'PyraminxCanvas';
