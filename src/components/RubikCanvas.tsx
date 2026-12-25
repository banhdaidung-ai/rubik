import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { STICKER_EMOJI, getThemeById } from '../cube/themes';
import { MOVE_INFO } from '../cube/types';
import type {
  CubeSize,
  CubieState,
  Face,
  Move,
  StickerColor,
} from '../cube/types';
import { SoftwareRubikCanvas } from './SoftwareRubikCanvas';

export interface RubikCanvasHandle {
  /** Animate a single move in 3D */
  animateMove: (move: Move, durationMs?: number) => void;
  /** Immediately rebuild 3D cubies to match a given logical state (cancels pending animations) */
  syncState: (cubies: CubieState[], size: CubeSize) => void;
  /** Reset camera orbit angle back to default isometric view */
  resetCamera: () => void;
}

interface RubikCanvasProps {
  size: CubeSize;
  initialCubies: CubieState[];
  hintMove?: Move | null;
  interactive?: boolean;
  onUserMove?: (move: Move) => void;
  className?: string;
  themeId?: string;
  emojiEnabled?: boolean;
}

interface QueuedAnimation {
  move: Move;
  durationMs: number;
}

interface CubieMeshMeta {
  gx: number; // integer grid coords {-1,0,1} or {-1,1}
  gy: number;
  gz: number;
}

function createEmojiStickerTexture(
  bgHex: string,
  emoji: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 128);
  if (emoji) {
    ctx.font = '74px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 64, 68);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function getWorldOffset(coord: number, size: CubeSize, spacing: number): number {
  if (size === 2) {
    // coord is -1 or +1 -> center positions at -0.5*spacing and +0.5*spacing
    return (coord * spacing) / 2;
  }
  return coord * spacing;
}

function buildHintVisual(move: Move, size: CubeSize, spacing: number): THREE.Group {
  const info = MOVE_INFO[move];
  const group = new THREE.Group();

  const span = size === 2 ? spacing * 2.15 : spacing * 3.12;
  const layerOffset = getWorldOffset(info.layer, size, spacing);

  // Glowing frame around the rotating slice
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffeb3b,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });

  const frameThickness = 0.08;
  const half = span / 2;
  const barLong = new THREE.BoxGeometry(span + frameThickness, frameThickness, frameThickness);
  const barShort = new THREE.BoxGeometry(frameThickness, span + frameThickness, frameThickness);

  const frame = new THREE.Group();
  const topBar = new THREE.Mesh(barLong, ringMat);
  topBar.position.set(0, half, 0);
  const botBar = new THREE.Mesh(barLong, ringMat);
  botBar.position.set(0, -half, 0);
  const leftBar = new THREE.Mesh(barShort, ringMat);
  leftBar.position.set(-half, 0, 0);
  const rightBar = new THREE.Mesh(barShort, ringMat);
  rightBar.position.set(half, 0, 0);
  frame.add(topBar, botBar, leftBar, rightBar);

  // Curved directional arrow on the outside of the slice
  const arrowGroup = new THREE.Group();
  const arrowRadius = half * 0.62;
  const arcAngle = Math.PI * 0.68;
  const clockwiseInLocalXY = info.angle < 0; // local Z matches rotation axis

  const tubePts: THREE.Vector3[] = [];
  const segs = 24;
  const startA = clockwiseInLocalXY ? Math.PI * 0.85 : Math.PI * 0.15;
  const dir = clockwiseInLocalXY ? -1 : 1;
  for (let i = 0; i <= segs; i++) {
    const a = startA + dir * (arcAngle * i) / segs;
    tubePts.push(new THREE.Vector3(Math.cos(a) * arrowRadius, Math.sin(a) * arrowRadius, 0));
  }
  const curve = new THREE.CatmullRomCurve3(tubePts);
  const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.075, 10, false);
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xffe600,
    emissive: 0xff9800,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  const tubeMesh = new THREE.Mesh(tubeGeo, arrowMat);
  arrowGroup.add(tubeMesh);

  // Arrowhead cone at the end of the curve
  const endPt = tubePts[tubePts.length - 1];
  const prevPt = tubePts[tubePts.length - 2];
  const tangent = new THREE.Vector3().subVectors(endPt, prevPt).normalize();
  const coneGeo = new THREE.ConeGeometry(0.19, 0.42, 16);
  const coneMesh = new THREE.Mesh(coneGeo, arrowMat);
  coneMesh.position.copy(endPt);
  coneMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
  arrowGroup.add(coneMesh);

  const faceSign = info.layer === 0 ? 1 : info.layer; // +1 or -1 (place middle-slice arrow outside +face)
  const outDist = size === 2 ? spacing * 1.18 : spacing * 1.66;
  arrowGroup.position.set(0, 0, faceSign * (outDist - Math.abs(layerOffset)));

  const sliceGroup = new THREE.Group();
  sliceGroup.add(frame);
  sliceGroup.add(arrowGroup);

  // Align local +Z with the rotation axis
  if (info.axis === 'x') {
    sliceGroup.rotation.y = Math.PI / 2;
    sliceGroup.position.x = layerOffset;
  } else if (info.axis === 'y') {
    sliceGroup.rotation.x = -Math.PI / 2;
    sliceGroup.position.y = layerOffset;
  } else {
    sliceGroup.position.z = layerOffset;
  }

  group.add(sliceGroup);
  return group;
}

export const RubikCanvas = forwardRef<RubikCanvasHandle, RubikCanvasProps>(
  (
    {
      size,
      initialCubies,
      hintMove = null,
      interactive = true,
      onUserMove,
      className = '',
      themeId = 'classic',
      emojiEnabled = false,
    },
    ref
  ) => {
    const [useFallback2D, setUseFallback2D] = useState(false);
    const fallbackRef = useRef<RubikCanvasHandle | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const themeIdRef = useRef(themeId);
    themeIdRef.current = themeId;
    const emojiEnabledRef = useRef(emojiEnabled);
    emojiEnabledRef.current = emojiEnabled;
    const bodyMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
    const stickerMatsRef = useRef<Record<StickerColor, THREE.MeshStandardMaterial> | null>(null);
    const onUserMoveRef = useRef(onUserMove);
    onUserMoveRef.current = onUserMove;
    const interactiveRef = useRef(interactive);
    interactiveRef.current = interactive;

    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const cubeGroupRef = useRef<THREE.Group | null>(null);
    const pivotGroupRef = useRef<THREE.Group | null>(null);
    const hintGroupRef = useRef<THREE.Group | null>(null);
    const cubieGroupsRef = useRef<THREE.Group[]>([]);
    const sizeRef = useRef<CubeSize>(size);

    // Orbit spherical angles
    const orbitRef = useRef({
      theta: Math.PI / 4,
      phi: Math.PI / 3.1,
      radius: 7.4,
      targetTheta: Math.PI / 4,
      targetPhi: Math.PI / 3.1,
    });

    // Move animation queue
    const queueRef = useRef<QueuedAnimation[]>([]);
    const activeAnimRef = useRef<{
      move: Move;
      axis: 'x' | 'y' | 'z';
      targetAngle: number;
      startTime: number;
      durationMs: number;
      cubies: THREE.Group[];
    } | null>(null);

    const SPACING = 1.04;

    const clearHint = () => {
      if (hintGroupRef.current && cubeGroupRef.current) {
        cubeGroupRef.current.remove(hintGroupRef.current);
        hintGroupRef.current = null;
      }
    };

    const rebuildCubies = (cubies: CubieState[], newSize: CubeSize) => {
      sizeRef.current = newSize;
      queueRef.current = [];
      activeAnimRef.current = null;

      const cubeGroup = cubeGroupRef.current;
      const pivotGroup = pivotGroupRef.current;
      if (!cubeGroup || !pivotGroup) return;

      // Clear old cubies
      for (const cg of cubieGroupsRef.current) {
        cubeGroup.remove(cg);
        pivotGroup.remove(cg);
      }
      cubieGroupsRef.current = [];
      pivotGroup.rotation.set(0, 0, 0);

      const theme = getThemeById(themeIdRef.current);
      const cubieSize = 0.96;
      const bodyGeo = new RoundedBoxGeometry(cubieSize, cubieSize, cubieSize, 4, 0.12);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: theme.bodyHex,
        roughness: 0.42,
        metalness: 0.08,
      });
      bodyMatRef.current = bodyMat;

      const stickerShape = createRoundedRectShape(0.76, 0.76, 0.11);
      const stickerGeo = new THREE.ShapeGeometry(stickerShape, 6);
      // Normalize ShapeGeometry UVs from [-0.38..0.38] to [0..1] for CanvasTexture emojis!
      const uvAttr = stickerGeo.attributes.uv;
      for (let i = 0; i < uvAttr.count; i++) {
        uvAttr.setXY(i, uvAttr.getX(i) / 0.76 + 0.5, uvAttr.getY(i) / 0.76 + 0.5);
      }
      uvAttr.needsUpdate = true;

      const makeMat = (sc: StickerColor) => {
        if (emojiEnabledRef.current && sc !== 'K') {
          return new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: createEmojiStickerTexture(theme.stickers[sc], STICKER_EMOJI[sc]),
            roughness: 0.25,
            metalness: 0.02,
          });
        }
        return new THREE.MeshStandardMaterial({
          color: theme.stickers[sc],
          roughness: 0.22,
          metalness: 0.02,
        });
      };

      const stickerMats: Record<StickerColor, THREE.MeshStandardMaterial> = {
        W: makeMat('W'),
        Y: makeMat('Y'),
        G: makeMat('G'),
        B: makeMat('B'),
        R: makeMat('R'),
        O: makeMat('O'),
        K: makeMat('K'),
      };
      stickerMatsRef.current = stickerMats;

      const half = cubieSize / 2 + 0.008;

      const faceConfigs: {
        face: Face;
        pos: [number, number, number];
        rot: [number, number, number];
      }[] = [
        { face: 'U', pos: [0, half, 0], rot: [-Math.PI / 2, 0, 0] },
        { face: 'D', pos: [0, -half, 0], rot: [Math.PI / 2, 0, 0] },
        { face: 'F', pos: [0, 0, half], rot: [0, 0, 0] },
        { face: 'B', pos: [0, 0, -half], rot: [0, Math.PI, 0] },
        { face: 'R', pos: [half, 0, 0], rot: [0, Math.PI / 2, 0] },
        { face: 'L', pos: [-half, 0, 0], rot: [0, -Math.PI / 2, 0] },
      ];

      for (const c of cubies) {
        const grp = new THREE.Group();
        grp.position.set(
          getWorldOffset(c.x, newSize, SPACING),
          getWorldOffset(c.y, newSize, SPACING),
          getWorldOffset(c.z, newSize, SPACING)
        );
        grp.userData = { gx: c.x, gy: c.y, gz: c.z } as CubieMeshMeta;

        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.userData = { cubieGroup: grp };
        grp.add(body);

        for (const fc of faceConfigs) {
          const color = c.colors[fc.face];
          if (color === 'K') continue;
          const sticker = new THREE.Mesh(stickerGeo, stickerMats[color]);
          sticker.position.set(...fc.pos);
          sticker.rotation.set(...fc.rot);
          sticker.userData = { cubieGroup: grp };
          grp.add(sticker);
        }

        cubeGroup.add(grp);
        cubieGroupsRef.current.push(grp);
      }

      // Adjust camera distance slightly for 2x2 vs 3x3
      orbitRef.current.radius = newSize === 2 ? 5.9 : 7.4;
    };

    const snapCubieGroup = (grp: THREE.Group, sz: CubeSize) => {
      // Snap position back to exact integer grid
      const toGrid = (v: number) => {
        if (sz === 2) {
          return v >= 0 ? 1 : -1;
        }
        return Math.round(v / SPACING);
      };
      const gx = toGrid(grp.position.x);
      const gy = toGrid(grp.position.y);
      const gz = toGrid(grp.position.z);
      grp.userData = { gx, gy, gz } as CubieMeshMeta;
      grp.position.set(
        getWorldOffset(gx, sz, SPACING),
        getWorldOffset(gy, sz, SPACING),
        getWorldOffset(gz, sz, SPACING)
      );

      // Snap rotation matrix columns to exact orthogonal axes {-1, 0, 1}
      const m = new THREE.Matrix4().makeRotationFromQuaternion(grp.quaternion);
      const e = m.elements;
      for (let i = 0; i < 16; i++) {
        e[i] = Math.round(e[i]);
      }
      grp.quaternion.setFromRotationMatrix(m);
    };

    useImperativeHandle(ref, () => ({
      animateMove: (move: Move, durationMs = 210) => {
        if (useFallback2D) {
          fallbackRef.current?.animateMove(move, durationMs);
          return;
        }
        queueRef.current.push({ move, durationMs });
      },
      syncState: (cubies: CubieState[], newSize: CubeSize) => {
        if (useFallback2D) {
          fallbackRef.current?.syncState(cubies, newSize);
          return;
        }
        rebuildCubies(cubies, newSize);
      },
      resetCamera: () => {
        if (useFallback2D) {
          fallbackRef.current?.resetCamera();
          return;
        }
        orbitRef.current.targetTheta = Math.PI / 4;
        orbitRef.current.targetPhi = Math.PI / 3.1;
      },
    }), [useFallback2D]);

    // Live-update materials when themeId or emojiEnabled changes
    useEffect(() => {
      const theme = getThemeById(themeId);
      if (bodyMatRef.current) {
        bodyMatRef.current.color.set(theme.bodyHex);
      }
      if (stickerMatsRef.current) {
        for (const sc of ['W', 'Y', 'G', 'B', 'R', 'O', 'K'] as StickerColor[]) {
          const mat = stickerMatsRef.current[sc];
          if (emojiEnabled && sc !== 'K') {
            mat.color.set(0xffffff);
            mat.map = createEmojiStickerTexture(theme.stickers[sc], STICKER_EMOJI[sc]);
          } else {
            mat.map = null;
            mat.color.set(theme.stickers[sc]);
          }
          mat.needsUpdate = true;
        }
      }
    }, [themeId, emojiEnabled]);

    // Update 3D Hint overlay whenever hintMove or size changes
    useEffect(() => {
      clearHint();
      if (hintMove && cubeGroupRef.current) {
        const visual = buildHintVisual(hintMove, size, SPACING);
        cubeGroupRef.current.add(visual);
        hintGroupRef.current = visual;
      }
    }, [hintMove, size]);

    // Initialize Three.js scene
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const scene = new THREE.Scene();
      sceneRef.current = scene;

      const width = container.clientWidth || 400;
      const height = container.clientHeight || 400;

      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
      cameraRef.current = camera;

      let renderer: THREE.WebGLRenderer | null = null;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          failIfMajorPerformanceCaveat: false,
        });
      } catch {
        try {
          renderer = new THREE.WebGLRenderer({
            antialias: false,
            alpha: true,
            failIfMajorPerformanceCaveat: false,
          });
        } catch (err) {
          console.warn('WebGL unavailable, switching to Software 3D Canvas:', err);
          setUseFallback2D(true);
          return;
        }
      }

      if (!renderer || !renderer.getContext()) {
        setUseFallback2D(true);
        return;
      }

      const handleContextLost = (ev: Event) => {
        ev.preventDefault();
        setUseFallback2D(true);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      // Bright cheerful studio lighting
      const ambient = new THREE.AmbientLight(0xffffff, 0.88);
      scene.add(ambient);

      const hemi = new THREE.HemisphereLight(0xfffbeb, 0xcbd5e1, 0.72);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
      keyLight.position.set(7, 10, 8);
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.55);
      fillLight.position.set(-8, -5, -6);
      scene.add(fillLight);

      const cubeGroup = new THREE.Group();
      scene.add(cubeGroup);
      cubeGroupRef.current = cubeGroup;

      const pivotGroup = new THREE.Group();
      cubeGroup.add(pivotGroup);
      pivotGroupRef.current = pivotGroup;

      rebuildCubies(initialCubies, size);

      // Pointer interactions: drag empty space to orbit, drag on a cubie face to twist layer!
      const raycaster = new THREE.Raycaster();
      const pointerDownState: {
        active: boolean;
        mode: 'none' | 'orbit' | 'twist';
        startX: number;
        startY: number;
        lastX: number;
        lastY: number;
        hitCubie: CubieMeshMeta | null;
        hitNormalWorld: THREE.Vector3 | null;
        hitPointWorld: THREE.Vector3 | null;
      } = {
        active: false,
        mode: 'none',
        startX: 0,
        startY: 0,
        lastX: 0,
        lastY: 0,
        hitCubie: null,
        hitNormalWorld: null,
        hitPointWorld: null,
      };

      const getPointerNDC = (clientX: number, clientY: number) => {
        const rect = renderer.domElement.getBoundingClientRect();
        return new THREE.Vector2(
          ((clientX - rect.left) / rect.width) * 2 - 1,
          -((clientY - rect.top) / rect.height) * 2 + 1
        );
      };

      const projectVectorToScreen = (origin: THREE.Vector3, dir: THREE.Vector3) => {
        const rect = renderer.domElement.getBoundingClientRect();
        const p1 = origin.clone().project(camera);
        const p2 = origin.clone().add(dir).project(camera);
        return new THREE.Vector2(
          ((p2.x - p1.x) * rect.width) / 2,
          -((p2.y - p1.y) * rect.height) / 2
        ).normalize();
      };

      const resolveDragMove = (
        cubie: CubieMeshMeta,
        normal: THREE.Vector3,
        hitPoint: THREE.Vector3,
        dx: number,
        dy: number
      ): Move | null => {
        // Snap normal to closest cardinal world axis
        const ax = Math.abs(normal.x);
        const ay = Math.abs(normal.y);
        const az = Math.abs(normal.z);
        const faceNormal = new THREE.Vector3();
        if (ax >= ay && ax >= az) faceNormal.set(Math.sign(normal.x), 0, 0);
        else if (ay >= ax && ay >= az) faceNormal.set(0, Math.sign(normal.y), 0);
        else faceNormal.set(0, 0, Math.sign(normal.z));

        // Candidate tangent axes perpendicular to faceNormal
        const axes: THREE.Vector3[] = [];
        if (faceNormal.x === 0) axes.push(new THREE.Vector3(1, 0, 0));
        if (faceNormal.y === 0) axes.push(new THREE.Vector3(0, 1, 0));
        if (faceNormal.z === 0) axes.push(new THREE.Vector3(0, 0, 1));

        const drag2D = new THREE.Vector2(dx, dy).normalize();
        let bestMoveDir = new THREE.Vector3();
        let bestDot = -1;

        for (const axis of axes) {
          for (const sign of [1, -1]) {
            const candidate = axis.clone().multiplyScalar(sign);
            const screenDir = projectVectorToScreen(hitPoint, candidate);
            const dot = drag2D.dot(screenDir);
            if (dot > bestDot) {
              bestDot = dot;
              bestMoveDir = candidate;
            }
          }
        }

        if (bestDot < 0.35) return null;

        // Rotation axis = faceNormal x bestMoveDir (right-hand rule: rotating faceNormal toward bestMoveDir)
        const rotAxis = new THREE.Vector3().crossVectors(faceNormal, bestMoveDir);
        const rx = Math.round(rotAxis.x);
        const ry = Math.round(rotAxis.y);
        const rz = Math.round(rotAxis.z);

        let axisName: 'x' | 'y' | 'z';
        let rotSign: number;
        let coord: number;

        if (rx !== 0) {
          axisName = 'x';
          rotSign = rx;
          coord = cubie.gx;
        } else if (ry !== 0) {
          axisName = 'y';
          rotSign = ry;
          coord = cubie.gy;
        } else if (rz !== 0) {
          axisName = 'z';
          rotSign = rz;
          coord = cubie.gz;
        } else {
          return null;
        }

        // Allow middle slice (coord === 0) on 3x3 cubes (M, E, S moves)
        if (coord === 0 && sizeRef.current !== 3) return null;

        // Match against MOVE_INFO
        const desiredAngleSign = rotSign > 0 ? 1 : -1;
        for (const m of Object.keys(MOVE_INFO) as Move[]) {
          const info = MOVE_INFO[m];
          if (
            info.axis === axisName &&
            info.layer === coord &&
            Math.sign(info.angle) === desiredAngleSign
          ) {
            return m;
          }
        }
        return null;
      };

      const onPointerDown = (e: PointerEvent) => {
        renderer.domElement.setPointerCapture(e.pointerId);
        pointerDownState.active = true;
        pointerDownState.startX = e.clientX;
        pointerDownState.startY = e.clientY;
        pointerDownState.lastX = e.clientX;
        pointerDownState.lastY = e.clientY;

        // Raycast against cubies if interactive and not currently mid-twist
        if (interactiveRef.current && !activeAnimRef.current && queueRef.current.length === 0) {
          const ndc = getPointerNDC(e.clientX, e.clientY);
          raycaster.setFromCamera(ndc, camera);
          const hits = raycaster.intersectObjects(cubieGroupsRef.current, true);
          const firstHit = hits[0];
          if (firstHit && firstHit.face) {
            const cubieGroup = firstHit.object.userData.cubieGroup as THREE.Group | undefined;
            if (cubieGroup) {
              const worldNormal = firstHit.face.normal
                .clone()
                .transformDirection(firstHit.object.matrixWorld)
                .normalize();
              pointerDownState.mode = 'twist';
              pointerDownState.hitCubie = cubieGroup.userData as CubieMeshMeta;
              pointerDownState.hitNormalWorld = worldNormal;
              pointerDownState.hitPointWorld = firstHit.point.clone();
              return;
            }
          }
        }

        pointerDownState.mode = 'orbit';
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!pointerDownState.active) return;

        if (pointerDownState.mode === 'orbit') {
          const dx = e.clientX - pointerDownState.lastX;
          const dy = e.clientY - pointerDownState.lastY;
          pointerDownState.lastX = e.clientX;
          pointerDownState.lastY = e.clientY;

          orbitRef.current.targetTheta -= dx * 0.0085;
          orbitRef.current.targetPhi = Math.max(
            0.25,
            Math.min(Math.PI - 0.25, orbitRef.current.targetPhi - dy * 0.0085)
          );
        } else if (pointerDownState.mode === 'twist') {
          const dx = e.clientX - pointerDownState.startX;
          const dy = e.clientY - pointerDownState.startY;
          if (Math.hypot(dx, dy) >= 24) {
            const move =
              pointerDownState.hitCubie &&
              pointerDownState.hitNormalWorld &&
              pointerDownState.hitPointWorld
                ? resolveDragMove(
                    pointerDownState.hitCubie,
                    pointerDownState.hitNormalWorld,
                    pointerDownState.hitPointWorld,
                    dx,
                    dy
                  )
                : null;

            if (move && onUserMoveRef.current) {
              pointerDownState.active = false;
              pointerDownState.mode = 'none';
              onUserMoveRef.current(move);
            } else {
              // If user dragged middle slice of 3x3, fall back to orbiting smoothly
              pointerDownState.mode = 'orbit';
              pointerDownState.lastX = e.clientX;
              pointerDownState.lastY = e.clientY;
            }
          }
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        pointerDownState.active = false;
        pointerDownState.mode = 'none';
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      };

      renderer.domElement.style.touchAction = 'none';
      renderer.domElement.style.cursor = 'grab';
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('pointercancel', onPointerUp);

      const handleResize = () => {
        if (!container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w <= 0 || h <= 0) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };

      const resizeObs =
        typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver(handleResize)
          : null;
      resizeObs?.observe(container);
      window.addEventListener('resize', handleResize);

      let frameId = 0;

      const animate = (now: number) => {
        frameId = requestAnimationFrame(animate);

        // Smooth camera orbit interpolation
        const o = orbitRef.current;
        o.theta += (o.targetTheta - o.theta) * 0.16;
        o.phi += (o.targetPhi - o.phi) * 0.16;

        camera.position.set(
          o.radius * Math.sin(o.phi) * Math.sin(o.theta),
          o.radius * Math.cos(o.phi),
          o.radius * Math.sin(o.phi) * Math.cos(o.theta)
        );
        camera.lookAt(0, 0, 0);

        // Pulse the 3D hint overlay gently if visible
        if (hintGroupRef.current) {
          const pulse = 1 + Math.sin(now * 0.007) * 0.045;
          hintGroupRef.current.scale.setScalar(pulse);
        }

        // Start next queued move animation if idle
        if (!activeAnimRef.current && queueRef.current.length > 0) {
          const next = queueRef.current.shift()!;
          const info = MOVE_INFO[next.move];
          const moving = cubieGroupsRef.current.filter((cg) => {
            const meta = cg.userData as CubieMeshMeta;
            const coord =
              info.axis === 'x'
                ? meta.gx
                : info.axis === 'y'
                ? meta.gy
                : meta.gz;
            return coord === info.layer;
          });

          pivotGroup.rotation.set(0, 0, 0);
          for (const cg of moving) {
            pivotGroup.attach(cg);
          }

          activeAnimRef.current = {
            move: next.move,
            axis: info.axis,
            targetAngle: info.angle,
            startTime: now,
            durationMs: next.durationMs,
            cubies: moving,
          };
        }

        // Step active move animation
        if (activeAnimRef.current) {
          const anim = activeAnimRef.current;
          const elapsed = now - anim.startTime;
          const t = Math.min(1, elapsed / anim.durationMs);
          // Ease out cubic for snappy tactile feel
          const eased = 1 - Math.pow(1 - t, 3);
          const curAngle = anim.targetAngle * eased;

          pivotGroup.rotation.set(
            anim.axis === 'x' ? curAngle : 0,
            anim.axis === 'y' ? curAngle : 0,
            anim.axis === 'z' ? curAngle : 0
          );

          if (t >= 1) {
            pivotGroup.updateMatrixWorld(true);
            for (const cg of anim.cubies) {
              cubeGroup.attach(cg);
              snapCubieGroup(cg, sizeRef.current);
            }
            pivotGroup.rotation.set(0, 0, 0);
            activeAnimRef.current = null;
          }
        }

        renderer.render(scene, camera);
      };

      frameId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(frameId);
        resizeObs?.disconnect();
        window.removeEventListener('resize', handleResize);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('pointercancel', onPointerUp);
        renderer.dispose();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (useFallback2D) {
      return (
        <SoftwareRubikCanvas
          ref={fallbackRef}
          size={size}
          initialCubies={initialCubies}
          hintMove={hintMove}
          interactive={interactive}
          onUserMove={onUserMove}
          className={className}
          themeId={themeId}
          emojiEnabled={emojiEnabled}
        />
      );
    }

    return (
      <div
        ref={containerRef}
        className={`relative w-full h-full select-none ${className}`}
        aria-label="Khối Rubik 3D tương tác"
      />
    );
  }
);

RubikCanvas.displayName = 'RubikCanvas';
