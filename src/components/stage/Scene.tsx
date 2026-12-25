"use client";

import * as THREE from "three";
import { useEffect, useMemo, useRef } from "react";
import { Canvas, advance, useFrame, useThree } from "@react-three/fiber";
import {
  Environment,
  Lightformer,
  MeshTransmissionMaterial,
  RoundedBox,
  useFBO,
} from "@react-three/drei";
import { gsap } from "@/lib/gsap";
import { stage, diveProgress, turnProgress } from "@/lib/stage";
import { anchorBox, anchorOnScreen, clearAnchorCache } from "./anchors";
import { buildWord, diveWords, type DiveWord } from "./words";

// 4 : 9 : 1 slab, scaled per shot to the height of its DOM anchor
const W = 1;
const H = 2.25;
const D = 0.25;
const CAM_Z = 12;
const FOV = 24;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

// ---- the dive, as fractions of the pinned hero scroll (stage.hero)
/** the slab is face-on and fills the frame; past this it is hidden */
const FILLED = 0.34;
/** black comes up over the glass between these */
const VEIL_FROM = 0.26;
/** the inside fades in from here */
const INSIDE_FROM = 0.3;
/** the light at the far end floods the frame from here to the cut */
const EXIT_FROM = 0.86;
/** how much wider the lens opens once inside, in degrees */
const FOV_OPEN = 40;
/** world units travelled through the inside over the whole run */
const TRAVEL = 112;
/** depth of the streak field; streaks wrap around it */
const RANGE = 60;

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const ramp = (v: number, a: number, b: number) => smooth(clamp01((v - a) / (b - a)));

/** Seeded random, so the inside looks the same on every visit. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.22, "rgba(255,255,255,0.5)");
  r.addColorStop(0.55, "rgba(255,255,255,0.12)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * What the glass "sees": a scene that is never drawn to the screen, only
 * into a buffer the slab refracts. It holds a screen-aligned copy of the
 * hero name (so the DOM title shows through the glass) and the red core
 * that lives inside the slab.
 */
function createBack() {
  const scene = new THREE.Scene();

  // screen-aligned plane carrying the title copy
  const rig = new THREE.Group();
  const titleTex = new THREE.CanvasTexture(document.createElement("canvas"));
  titleTex.colorSpace = THREE.SRGBColorSpace;
  titleTex.generateMipmaps = false;
  titleTex.minFilter = THREE.LinearFilter;
  const title = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: titleTex, transparent: true, depthTest: false, depthWrite: false }),
  );
  title.renderOrder = 0;
  rig.add(title);
  scene.add(rig);

  // the core, posed with the slab every frame
  const body = new THREE.Group();
  const glowMat = new THREE.MeshBasicMaterial({
    map: glowTexture(),
    color: new THREE.Color(1, 0.1, 0.07),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat);
  glow.scale.set(W * 1.15, H * 0.95, 1);
  glow.renderOrder = 1;

  const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(), depthTest: false, depthWrite: false });
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.01, H * 0.8, 0.01), coreMat);
  core.renderOrder = 2;

  body.add(glow, core);
  scene.add(body);

  let canvas: HTMLCanvasElement | null = null;
  let version = -1;
  let texW = 0;
  let texH = 0;

  return {
    scene,
    /** Follow the camera, the slab and the DOM title copy. */
    sync(
      camera: THREE.PerspectiveCamera,
      slab: THREE.Object3D,
      open: number,
      heat: number,
      vw: number,
      vh: number,
    ) {
      rig.position.copy(camera.position);
      rig.quaternion.copy(camera.quaternion);
      // the copy covers a crop of the screen: place it exactly over that crop
      const dist = 30;
      const fh = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const fw = fh * camera.aspect;
      const r = stage.glassRect;
      title.position.set(
        ((r.x + r.w / 2) / vw - 0.5) * fw,
        -((r.y + r.h / 2) / vh - 0.5) * fh,
        -dist,
      );
      title.scale.set((r.w / vw) * fw, (r.h / vh) * fh, 1);
      // the name only stands behind the glass in the title shot
      title.visible = stage.scene === 0 && r.w > 0 && vw > 0 && vh > 0;

      body.visible = slab.visible;
      body.position.copy(slab.position);
      body.quaternion.copy(slab.quaternion);
      body.scale.copy(slab.scale);
      glow.quaternion.copy(slab.quaternion).invert().multiply(camera.quaternion);

      // a steady light: no breathing, no flicker. It only heats up as the
      // camera dives toward it, and that follows the scroll
      const b = 0.85 * open * (1 + 0.9 * heat);
      coreMat.color.setRGB(5.5 * b, 0.42 * b, 0.3 * b);
      glowMat.opacity = Math.min(0.6, 0.22 * b);
    },
    /** Upload the latest title copy when the hero repaints it. */
    title(src: HTMLCanvasElement | null, v: number) {
      if (!src) return;
      if (src !== canvas || src.width !== texW || src.height !== texH) {
        // a resized canvas needs fresh GPU storage
        titleTex.dispose();
        titleTex.image = src;
        canvas = src;
        texW = src.width;
        texH = src.height;
        version = -1;
      }
      if (v !== version) {
        version = v;
        titleTex.needsUpdate = true;
      }
    },
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.MeshBasicMaterial | undefined;
        mat?.map?.dispose();
        mat?.dispose();
      });
    },
  };
}

/**
 * The cold-open hairline: two halves of the front face's outline, each from
 * the top centre round its side to the bottom centre, so a draw range of
 * 0..N traces the slab like a pen.
 */
function createOutline() {
  const N = 96;
  const half = (side: 1 | -1) => {
    const path: [number, number][] = [
      [0, H / 2],
      [(side * W) / 2, H / 2],
      [(side * W) / 2, -H / 2],
      [0, -H / 2],
    ];
    const segs: [number, number, number, number, number][] = [];
    let total = 0;
    for (let i = 0; i < path.length - 1; i++) {
      const [x0, y0] = path[i];
      const [x1, y1] = path[i + 1];
      const l = Math.hypot(x1 - x0, y1 - y0);
      segs.push([x0, y0, x1, y1, l]);
      total += l;
    }
    const pts: number[] = [];
    for (let k = 0; k <= N; k++) {
      let s = (k / N) * total;
      for (const [x0, y0, x1, y1, l] of segs) {
        if (s <= l + 1e-9) {
          const f = l ? s / l : 0;
          pts.push(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, D / 2 + 0.004);
          break;
        }
        s -= l;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  };
  const mat = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
  });
  const left = new THREE.Line(half(-1), mat);
  const right = new THREE.Line(half(1), mat);
  left.renderOrder = right.renderOrder = 10;
  return { left, right, mat, count: N + 1 };
}

function Monolith() {
  const slab = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Mesh>(null!);
  const size = useThree((s) => s.size);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;

  // what the glass refracts, at full CSS resolution so the name stays crisp
  const fbo = useFBO(Math.max(2, Math.round(size.width)), Math.max(2, Math.round(size.height)), {
    depthBuffer: false,
  });
  const back = useMemo(() => createBack(), []);
  useEffect(() => () => back.dispose(), [back]);
  const outline = useMemo(() => createOutline(), []);
  useEffect(
    () => () => {
      outline.left.geometry.dispose();
      outline.right.geometry.dispose();
      outline.mat.dispose();
    },
    [outline],
  );

  const live = useRef({ px: 0, py: 0, shown: false });

  useFrame((state, delta) => {
    const g = slab.current;
    const v = live.current;
    // heavy damping: the slab drifts after the pointer, it never snaps
    const k = 1 - Math.exp(-Math.min(delta, 0.05) * 1.8);
    const still = stage.still;
    v.px += ((still ? 0 : stage.pointer.x) - v.px) * k;
    v.py += ((still ? 0 : stage.pointer.y) - v.py) * k;

    const vw = size.width;
    const vh = size.height;
    const box = anchorBox();
    const d = diveProgress();
    // once the face fills the frame the camera is "inside": the slab goes
    g.visible = anchorOnScreen(box, vh) && d < FILLED;

    if (g.visible && box) {
      const upp = (2 * CAM_Z * TAN) / vh; // world units per CSS px at z = 0
      const open = easeOut(clamp01(stage.open));
      const sc = (box.h * upp) / H;
      // at rest it stands three-quarter on so the bevel and side face read
      // as glass; the pointer only leans it a few degrees
      let ry = -0.3 - 0.9 * (1 - open) + v.px * 0.07;
      let rx = 0.05 * (1 - open) - v.py * 0.03;
      let z = 0;
      let heat = 0;
      let sweep = 0;

      if (stage.dive) {
        // first the turn: one full revolution with the scroll, the name
        // bending through the glass as it goes round, coming to rest square
        // to the camera a little closer in (2π is the same pose as 0)
        const tt = smooth(turnProgress());
        if (tt < 1) {
          ry = ry * (1 - tt) + tt * Math.PI * 2;
          rx *= 1 - tt;
        } else {
          ry = 0;
          rx = 0;
        }
        const zTurn = 1.6 * tt;
        // then the dive: it rushes at the camera until its face overfills
        // the frame. It never reaches the near plane
        const a = clamp01(d / FILLED);
        const dist = Math.max(
          0.6,
          Math.min((W * sc) / (1.25 * 2 * TAN * camera.aspect), (H * sc) / (1.25 * 2 * TAN)),
        );
        const zMax = CAM_Z - dist - (D * sc) / 2;
        z = zTurn + (zMax - zTurn) * a * a * a;
        heat = smooth(a);
        sweep = a * 1.6;
      } else {
        // phones and short screens: the slab turns edge-on as it scrolls away
        const h = smooth(clamp01(stage.hero));
        ry += h * (Math.PI / 2 + 0.3);
        z = h * 2.4;
      }

      // moving toward the camera keeps the same screen position
      const keep = (CAM_Z - z) / CAM_Z;
      g.position.set((box.cx - vw / 2) * upp * keep, -(box.cy - vh / 2) * upp * keep, z);
      g.rotation.set(rx, ry, 0);
      g.scale.setScalar(sc);

      const mat = body.current.material as THREE.MeshPhysicalMaterial;
      mat.envMapIntensity = 0.1 + 1.25 * open;

      // the studio turns a little with the pointer, so the strips glide
      // across the glass; the cold open and the dive sweep them once more
      state.scene.environmentRotation.set(-v.py * 0.05, v.px * 0.2 - 1.1 * (1 - open) + sweep, 0);

      back.sync(camera, g, open, heat, vw, vh);

      // the pen line around the face: traced once in the cold open, and lit
      // again as the camera closes in, so the face reads against the black
      const o = stage.outline;
      const pen = o > 0 && o < 2 ? 0.8 * (o > 1 ? 1 - clamp01(o - 1) : 1) : 0;
      const edge = stage.dive ? 0.55 * ramp(d, 0.03, 0.16) * (1 - ramp(d, VEIL_FROM - 0.04, FILLED)) : 0;
      const on = pen > 0.001 || edge > 0.001;
      outline.left.visible = outline.right.visible = on;
      if (on) {
        const drawn = edge > pen ? 1 : clamp01(o);
        const n = Math.max(0, Math.floor(drawn * outline.count));
        outline.left.geometry.setDrawRange(0, n);
        outline.right.geometry.setDrawRange(0, n);
        outline.mat.opacity = Math.max(pen, edge);
      }

      back.title(stage.glass, stage.glassVersion);
      // only refract while there is glass to see
      const gl = state.gl;
      gl.setRenderTarget(fbo);
      gl.render(back.scene, camera);
      gl.setRenderTarget(null);
    }

    if (!v.shown) {
      v.shown = true;
      stage.ready = true;
      document.querySelector(".stage")?.classList.add("is-live");
    }
  });

  return (
    <group ref={slab} visible={false}>
      <RoundedBox ref={body} args={[W, H, D]} radius={0.02} smoothness={6} bevelSegments={6} creaseAngle={0.1}>
        {/* smoked glass, not a lens: no colour split, no blur noise, and no
            bend (ior 1), so the name behind it lines up with the page */}
        <MeshTransmissionMaterial
          buffer={fbo.texture}
          resolution={16}
          backsideResolution={16}
          samples={1}
          transmission={1}
          thickness={0.16}
          roughness={0}
          ior={1}
          chromaticAberration={0}
          anisotropicBlur={0}
          distortion={0}
          temporalDistortion={0}
          color="#6c6c74"
          clearcoat={1}
          clearcoatRoughness={0.04}
        />
      </RoundedBox>
      <primitive object={outline.left} />
      <primitive object={outline.right} />
    </group>
  );
}

// ---- inside the slab -------------------------------------------------------

const STREAK_VERT = /* glsl */ `
  attribute vec2 aCorner;   // x: side -1/1, y: 0 head, 1 tail
  attribute vec4 aSeed;     // xy: place on the cross-section, z: depth phase, w: random
  uniform float uTravel;
  uniform float uStretch;
  uniform float uRange;
  uniform float uWidth;
  uniform vec2 uRes;
  varying float vFade;
  varying float vRed;
  varying float vEnd;

  void main() {
    float r = aSeed.w;
    float len = (0.25 + 1.6 * fract(r * 7.13)) * (1.0 + uStretch);
    // the camera sits at the group's origin looking down -z
    float zh = mod(aSeed.z + uTravel, uRange) - uRange + 0.4;
    float zt = zh - len;
    zh = min(zh, -0.12);
    zt = min(zt, zh - 0.01);
    vec4 h = projectionMatrix * modelViewMatrix * vec4(aSeed.xy, zh, 1.0);
    vec4 t = projectionMatrix * modelViewMatrix * vec4(aSeed.xy, zt, 1.0);
    vec2 hn = h.xy / h.w;
    vec2 tn = t.xy / t.w;
    vec2 dir = (hn - tn) * uRes;
    float dl = length(dir);
    dir = dl > 1e-4 ? dir / dl : vec2(0.0, 1.0);
    vec2 nrm = vec2(-dir.y, dir.x);
    vec4 base = aCorner.y < 0.5 ? h : t;
    base.xy += nrm * aCorner.x * uWidth / uRes * 2.0 * base.w;
    gl_Position = base;

    float ahead = -zh;
    // fade in from the far end, out as it passes the lens
    // far streaks stay dark so the vanishing point is not a ball of dots
    vFade = (1.0 - smoothstep(uRange * 0.22, uRange * 0.62, ahead)) * smoothstep(0.2, 2.0, ahead)
          * mix(0.3, 1.0, fract(r * 3.7));
    vRed = step(0.92, r);
    vEnd = aCorner.y;
  }
`;

const STREAK_FRAG = /* glsl */ `
  uniform float uAlpha;
  varying float vFade;
  varying float vRed;
  varying float vEnd;

  void main() {
    float a = uAlpha * vFade * (1.0 - vEnd * 0.92);
    vec3 c = mix(vec3(0.86, 0.87, 0.9), vec3(1.0, 0.23, 0.19), vRed);
    gl_FragColor = vec4(c, a);
  }
`;

function createStreaks(count: number) {
  const rand = rng(7);
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute(
    "aCorner",
    new THREE.Float32BufferAttribute([-1, 0, 1, 0, -1, 1, 1, 1], 2),
  );
  // a position attribute keeps three happy; the shader ignores it
  quad.setAttribute("position", new THREE.Float32BufferAttribute(new Array(12).fill(0), 3));
  quad.setIndex([0, 2, 1, 1, 2, 3]);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.6 + Math.pow(rand(), 1.4) * 4.4;
    seeds[i * 4] = Math.cos(a) * r;
    seeds[i * 4 + 1] = Math.sin(a) * r * 0.78;
    seeds[i * 4 + 2] = rand() * RANGE;
    seeds[i * 4 + 3] = rand();
  }
  quad.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
  quad.instanceCount = count;

  const mat = new THREE.ShaderMaterial({
    vertexShader: STREAK_VERT,
    fragmentShader: STREAK_FRAG,
    uniforms: {
      uTravel: { value: 0 },
      uStretch: { value: 0 },
      uRange: { value: RANGE },
      uWidth: { value: 1 },
      uRes: { value: new THREE.Vector2(1, 1) },
      uAlpha: { value: 0 },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    // the quads are built in screen space and wind clockwise
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(quad, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 22;
  return { mesh, mat };
}

type Placed = DiveWord & { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial };

/**
 * Inside the monolith: black, hairlines of light streaming past, and the
 * work itself (project titles, the stack) flying by. Everything is a pure
 * function of scroll: stop scrolling and the shot holds still.
 */
function Inside({ low }: { low: boolean }) {
  const group = useRef<THREE.Group>(null!);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);

  const parts = useMemo(() => {
    const veilMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    });
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), veilMat);
    veil.renderOrder = 20;

    const streaks = createStreaks(low ? 420 : 900);

    const glow = glowTexture();
    const farMat = new THREE.MeshBasicMaterial({
      map: glow,
      color: new THREE.Color(1, 0.16, 0.1),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });
    const far = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), farMat);
    far.renderOrder = 24;
    const hotMat = farMat.clone();
    hotMat.color = new THREE.Color(1, 1, 1);
    const hot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), hotMat);
    hot.renderOrder = 25;

    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    });
    const flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flashMat);
    flash.renderOrder = 30;

    return { veil, veilMat, streaks, far, farMat, hot, hotMat, flash, flashMat, glow };
  }, [low]);

  const words = useRef<{ list: DiveWord[]; placed: Placed[]; fonts: boolean }>({
    list: [],
    placed: [],
    fonts: false,
  });

  useEffect(() => {
    let alive = true;
    words.current.list = diveWords();
    document.fonts?.ready.then(() => {
      if (alive) words.current.fonts = true;
    });
    const placed = words.current.placed;
    return () => {
      alive = false;
      placed.forEach((p) => {
        p.mesh.geometry.dispose();
        p.mat.map?.dispose();
        p.mat.dispose();
      });
      placed.length = 0;
      parts.veil.geometry.dispose();
      parts.veilMat.dispose();
      parts.streaks.mesh.geometry.dispose();
      parts.streaks.mat.dispose();
      parts.far.geometry.dispose();
      parts.farMat.dispose();
      parts.hot.geometry.dispose();
      parts.hotMat.dispose();
      parts.flash.geometry.dispose();
      parts.flashMat.dispose();
      parts.glow.dispose();
    };
  }, [parts]);

  useFrame((state) => {
    const g = group.current;
    const d = diveProgress();

    // build the word cards two per frame once the fonts are in and the cold
    // open is over, and upload them now, so nothing stalls mid-dive
    const w = words.current;
    const idle = document.documentElement.dataset.intro !== "run";
    if (stage.dive && idle && w.fonts && w.placed.length < w.list.length) {
      for (let n = 0; n < 2 && w.placed.length < w.list.length; n++) {
        const spec = w.list[w.placed.length];
        const tex = buildWord(spec);
        if (!tex) {
          w.list.splice(w.placed.length, 1);
          continue;
        }
        state.gl.initTexture(tex.texture);
        const mat = new THREE.MeshBasicMaterial({
          map: tex.texture,
          transparent: true,
          opacity: 0,
          depthTest: false,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
        const width = spec.height * tex.aspect;
        mesh.scale.set(width, spec.height, 1);
        mesh.renderOrder = 23;
        mesh.visible = false;
        g.add(mesh);
        // titles keep their inner edge just off the axis, so they fly past
        // beside the lens instead of through it; the stack sits on the walls
        const x = spec.kind === "title" ? Math.sign(spec.x) * (Math.abs(spec.x) + width / 2) : spec.x;
        w.placed.push({ ...spec, x, mesh, mat });
      }
    }

    // the lens opens once the glass is gone; it is back at 24° before the
    // slab can show again, so the slab always lines up with its anchor
    const fov = FOV + FOV_OPEN * ramp(d, FILLED - 0.01, FILLED + 0.14);
    if (Math.abs(camera.fov - fov) > 1e-4) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    const veil = ramp(d, VEIL_FROM, FILLED);
    // only in the title shot: the cut to About swaps the scene while the
    // frame is shut, and the canvas must be clear when the bars open
    g.visible = stage.dive && d > VEIL_FROM && stage.scene === 0;
    if (!g.visible) return;

    g.position.copy(camera.position);
    g.quaternion.copy(camera.quaternion);

    // frustum size one unit ahead, for the screen-filling planes
    const fh = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fw = fh * camera.aspect;
    parts.veil.position.set(0, 0, -1);
    parts.veil.scale.set(fw * 1.3, fh * 1.3, 1);
    parts.veilMat.opacity = veil;

    const inside = ramp(d, INSIDE_FROM, FILLED + 0.06);
    const t = clamp01((d - FILLED) / (1 - FILLED));
    const exit = ramp(d, EXIT_FROM, 1);
    // a touch faster at the very end, as the light pulls you out
    const travel = TRAVEL * (0.9 * t + 0.1 * t * t * t);

    const u = parts.streaks.mat.uniforms;
    u.uTravel.value = travel;
    u.uStretch.value = Math.min(2.4, stage.speed / 1600) + exit * 2.2;
    u.uAlpha.value = inside * (0.75 + 0.5 * exit);
    u.uWidth.value = 1.1 * dpr;
    (u.uRes.value as THREE.Vector2).set(size.width * dpr, size.height * dpr);

    for (const p of words.current.placed) {
      const z = p.z + travel;
      const ahead = -z;
      const a =
        inside *
        (1 - exit) *
        ramp(ahead, 34, 21) *
        (1 - ramp(ahead, 2.6, 0.7)) *
        p.alpha;
      // ramp(x, a, b) with a > b reads as "fades in as x falls from a to b"
      p.mat.opacity = a;
      p.mesh.visible = a > 0.002 && ahead > 0.3;
      p.mesh.position.set(p.x, p.y, z);
    }

    // the far end: a slit of light that grows until it takes the frame
    const farZ = -(TRAVEL + 6) + travel;
    const fa = inside * ramp(d, FILLED + 0.1, 1);
    parts.far.position.set(0, 0, farZ);
    parts.far.scale.set(7.5, 11, 1);
    parts.farMat.opacity = 0.5 * fa + 0.5 * exit;
    parts.hot.position.set(0, 0, farZ + 0.01);
    parts.hot.scale.set(1.6 + 4 * exit, 3.6 + 6 * exit, 1);
    parts.hotMat.opacity = 0.25 * fa + 0.75 * exit;

    parts.flash.position.set(0, 0, -0.9);
    parts.flash.scale.set(fw * 1.3, fh * 1.3, 1);
    parts.flashMat.opacity = 0.9 * ramp(d, 0.95, 1);
  });

  return (
    <group ref={group} visible={false}>
      <primitive object={parts.veil} />
      <primitive object={parts.streaks.mesh} />
      <primitive object={parts.far} />
      <primitive object={parts.hot} />
      <primitive object={parts.flash} />
    </group>
  );
}

/** Black → white → black: a softbox that fades at its edges instead of a hard card. */
function softboxTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 1;
  const g = c.getContext("2d")!;
  const grd = g.createLinearGradient(0, 0, 128, 0);
  grd.addColorStop(0, "#000");
  grd.addColorStop(0.3, "#5a5a5a");
  grd.addColorStop(0.5, "#fff");
  grd.addColorStop(0.7, "#5a5a5a");
  grd.addColorStop(1, "#000");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 1);
  return new THREE.CanvasTexture(c);
}

/**
 * Studio light, baked once into the environment: strips that slide across
 * the glass as it turns, a top light for the bevel, a faint fill, one red.
 */
function Studio() {
  const soft = useMemo(() => softboxTexture(), []);
  useEffect(() => () => soft.dispose(), [soft]);
  return (
    <Environment resolution={256} frames={1}>
      {/* soft key, left-front: the broad sheen on the face, feathered */}
      <Lightformer form="rect" map={soft} intensity={2.6} position={[-5.4, 0.4, 5.2]} scale={[2.6, 10, 1]} />
      {/* hard line just inside it: the crisp streak that slides */}
      <Lightformer form="rect" intensity={8} position={[-3.6, 0, 6.8]} scale={[0.1, 10, 1]} />
      {/* right kicker */}
      <Lightformer form="rect" intensity={2} position={[5.2, 0, 4.6]} scale={[0.3, 10, 1]} />
      {/* behind-right: lights the side face so the slab shows its thickness */}
      <Lightformer form="rect" map={soft} intensity={3.2} position={[4.6, 0, -4.6]} scale={[1.2, 10, 1]} />
      {/* top panel: the upper bevel and a falloff down the face */}
      <Lightformer form="rect" intensity={1.8} position={[0, 4.2, 6]} scale={[9, 1.2, 1]} />
      {/* rim from behind for the edge-on shot */}
      <Lightformer form="rect" intensity={1.6} position={[-6, 0, -3]} scale={[0.3, 10, 1]} />
      {/* the red strips: catch them by moving the pointer */}
      <Lightformer form="rect" color="#ff3b30" intensity={3} position={[6.6, 0, 1.6]} scale={[0.22, 10, 1]} />
      <Lightformer form="rect" color="#ff3b30" intensity={1.4} position={[-7, -1, 0.5]} scale={[0.22, 6, 1]} />
      {/* near-black fill so the face is never a dead hole */}
      <Lightformer form="rect" intensity={0.05} position={[0, 0, 10]} scale={[14, 8, 1]} />
    </Environment>
  );
}

export default function Scene() {
  const low = useMemo(
    () => window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768,
    [],
  );

  // Render from GSAP's ticker, after Lenis has moved the page this frame,
  // so the slab never trails its anchor. Skip frames while it is off screen.
  useEffect(() => {
    let hidden = 0;
    let frames = 0;
    let lastY = Number.NaN;
    let lastW = 0;
    let lastH = 0;
    let lastGlass = -1;
    let speedY = window.scrollY;
    let speedT = performance.now();
    const tick = () => {
      // page speed, smoothed: it stretches the light inside the slab
      const now = performance.now();
      const sy = window.scrollY;
      const inst = (Math.abs(sy - speedY) / Math.max(1, now - speedT)) * 1000;
      stage.speed += (inst - stage.speed) * 0.18;
      speedY = sy;
      speedT = now;

      const vh = window.innerHeight;
      // live while the slab is near the screen, and while the dive still
      // fills it: the scrub runs on after the hero scrolls away (or after a
      // jump straight past it), so drawing must go on until the cut
      const d = diveProgress();
      const live = stage.scene === 0 && (anchorOnScreen(anchorBox(), vh) || d > VEIL_FROM);
      if (!live) {
        if (hidden > 1) return; // two more frames clear the canvas, then rest
        hidden += 1;
      } else {
        hidden = 0;
      }
      if (stage.still && frames > 8) {
        const w = window.innerWidth;
        if (sy === lastY && w === lastW && vh === lastH && stage.glassVersion === lastGlass) return;
        lastY = sy;
        lastW = w;
        lastH = vh;
        lastGlass = stage.glassVersion;
      }
      frames += 1;
      // the title copy is redrawn here, after Lenis has moved the page, so
      // the name inside the glass never trails the name on the page
      stage.repaint?.();
      advance(performance.now());
    };
    gsap.ticker.add(tick);
    window.addEventListener("resize", clearAnchorCache);
    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener("resize", clearAnchorCache);
    };
  }, []);

  return (
    <Canvas
      frameloop="never"
      dpr={[1, low ? 1.5 : 2]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ position: [0, 0, CAM_Z], fov: FOV, near: 0.1, far: 200 }}
      resize={{ scroll: false }}
      style={{ pointerEvents: "none" }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        gl.toneMapping = THREE.NeutralToneMapping;
      }}
    >
      <Studio />
      <Monolith />
      <Inside low={low} />
    </Canvas>
  );
}
