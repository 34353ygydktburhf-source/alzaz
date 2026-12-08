import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export type LivAiOrbState = "idle" | "listening" | "thinking" | "responding" | "error";

export interface OrbParticle {
  /** Unit sphere base coordinates */
  bx: number;
  by: number;
  bz: number;
  /** Radial jitter factor for organic volume */
  radiusFactor: number;
  /** Base particle size in CSS px */
  size: number;
  /** Individual phase offset for gentle drift & twinkle */
  phase: number;
  /** Hemisphere: 1 = upper (orange/gold), -1 = lower (silver/white) */
  hemisphere: 1 | -1;
  /** Pre-computed RGB triplet */
  r: number;
  g: number;
  b: number;
  baseAlpha: number;
}

/** Deterministic PRNG (Mulberry32) so particle distribution is organic yet stable. */
function createRng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a 3D spherical particle cloud with transparent backdrop compatibility:
 * - Upper hemisphere: warm orange, amber, and gold
 * - Lower hemisphere: crisp silver-slate and white (visible on both light & dark UI)
 * - Subtle dark horizontal equatorial separation
 */
export function generateOrbParticles(count: number, seed = 4207): OrbParticle[] {
  const rand = createRng(seed);
  const particles: OrbParticle[] = [];

  for (let i = 0; i < count; i += 1) {
    const isUpper = i % 2 === 0;
    const hemisphere: 1 | -1 = isUpper ? 1 : -1;

    const u = rand();
    const absY = 0.06 + Math.pow(u, 0.72) * 0.94;
    const by = hemisphere === 1 ? -absY : absY;

    const ringRadius = Math.sqrt(Math.max(0, 1 - by * by));
    const theta = rand() * Math.PI * 2;
    const bx = Math.cos(theta) * ringRadius;
    const bz = Math.sin(theta) * ringRadius;

    const radiusFactor = 0.85 + rand() * 0.17;
    const size = 0.7 + Math.pow(rand(), 1.55) * 1.3;
    const phase = rand() * Math.PI * 2;

    const equatorFade = Math.min(1, (absY - 0.045) * 3.4);
    const poleBoost = absY > 0.78 ? 1.15 : 1;
    const baseAlpha = Math.min(1, (0.42 + rand() * 0.58) * equatorFade * poleBoost);

    let r: number;
    let g: number;
    let b: number;

    if (isUpper) {
      const tone = rand();
      if (absY > 0.82 && tone > 0.5) {
        r = 255;
        g = Math.round(190 + rand() * 35);
        b = Math.round(90 + rand() * 45);
      } else if (tone > 0.52) {
        r = 255;
        g = Math.round(145 + rand() * 45);
        b = Math.round(20 + rand() * 35);
      } else {
        r = Math.round(235 + rand() * 20);
        g = Math.round(95 + rand() * 40);
        b = Math.round(10 + rand() * 20);
      }
    } else {
      // Cool silver-slate -> bright white for clear contrast on transparent background
      const tone = rand();
      if (absY > 0.78 && tone > 0.45) {
        const lum = Math.round(215 + rand() * 35);
        r = lum;
        g = lum;
        b = Math.min(255, lum + 6);
      } else {
        const base = Math.round(115 + rand() * 85);
        r = base;
        g = Math.min(255, base + 6);
        b = Math.min(255, base + 16);
      }
    }

    particles.push({
      bx,
      by,
      bz,
      radiusFactor,
      size,
      phase,
      hemisphere,
      r,
      g,
      b,
      baseAlpha,
    });
  }

  return particles;
}

interface StateMotionProfile {
  rotationSpeed: number;
  driftAmp: number;
  driftSpeed: number;
  expand: number;
  brightness: number;
  orangeBoost: number;
}

const STATE_PROFILES: Record<LivAiOrbState, StateMotionProfile> = {
  idle: {
    rotationSpeed: 0.24,
    driftAmp: 0.018,
    driftSpeed: 1.15,
    expand: 1.0,
    brightness: 1.0,
    orangeBoost: 1.0,
  },
  listening: {
    rotationSpeed: 0.42,
    driftAmp: 0.032,
    driftSpeed: 1.9,
    expand: 1.045,
    brightness: 1.14,
    orangeBoost: 1.08,
  },
  thinking: {
    rotationSpeed: 0.96,
    driftAmp: 0.048,
    driftSpeed: 3.2,
    expand: 1.02,
    brightness: 1.18,
    orangeBoost: 1.25,
  },
  responding: {
    rotationSpeed: 0.55,
    driftAmp: 0.04,
    driftSpeed: 2.5,
    expand: 1.05,
    brightness: 1.22,
    orangeBoost: 1.12,
  },
  error: {
    rotationSpeed: 0.08,
    driftAmp: 0.008,
    driftSpeed: 0.7,
    expand: 0.96,
    brightness: 0.68,
    orangeBoost: 0.85,
  },
};

export function resolveParticleCount(size: number): number {
  const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4;
  const perfScale = cores <= 2 ? 0.6 : cores <= 4 ? 0.85 : 1;
  const base = size >= 60 ? 1250 : size >= 36 ? 620 : 360;
  return Math.round(base * perfScale);
}

export interface LivAiOrbProps {
  state?: LivAiOrbState;
  size?: number;
  className?: string;
}

/**
 * Pure transparent floating 3D particle sphere — zero solid background, zero border.
 */
export function LivAiOrb({ state = "idle", size = 68, className }: LivAiOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<LivAiOrbState>(state);
  stateRef.current = state;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    const particleCount = resolveParticleCount(size);
    const particles = generateOrbParticles(particleCount);

    const reducedMotionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let reduceMotion = reducedMotionQuery?.matches ?? false;
    const onMotionChange = (e: MediaQueryListEvent) => {
      reduceMotion = e.matches;
    };
    reducedMotionQuery?.addEventListener?.("change", onMotionChange);

    let isVisible = !document.hidden;
    const onVisibilityChange = () => {
      isVisible = !document.hidden;
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    let inViewport = true;
    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              inViewport = entries[0]?.isIntersecting ?? true;
            },
            { threshold: 0.05 },
          )
        : null;
    observer?.observe(canvas);

    let rafId = 0;
    let lastTime = performance.now();
    let rotY = 0;
    let animTime = 0;

    const current: StateMotionProfile = { ...STATE_PROFILES[stateRef.current] };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!isVisible || !inViewport) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      const target = STATE_PROFILES[stateRef.current];
      const lerpFactor = Math.min(1, dt * 4.5);
      current.rotationSpeed += (target.rotationSpeed - current.rotationSpeed) * lerpFactor;
      current.driftAmp += (target.driftAmp - current.driftAmp) * lerpFactor;
      current.driftSpeed += (target.driftSpeed - current.driftSpeed) * lerpFactor;
      current.expand += (target.expand - current.expand) * lerpFactor;
      current.brightness += (target.brightness - current.brightness) * lerpFactor;
      current.orangeBoost += (target.orangeBoost - current.orangeBoost) * lerpFactor;

      if (!reduceMotion) {
        rotY += current.rotationSpeed * dt;
        animTime += dt;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const sphereRadius = size * 0.42 * current.expand;

      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = 0.99;
      const sinX = 0.14;

      const isThinking = stateRef.current === "thinking";
      const isResponding = stateRef.current === "responding";

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (!p) continue;

        const wave = reduceMotion
          ? 0
          : Math.sin(animTime * current.driftSpeed + p.phase) * current.driftAmp;
        const pulse =
          !reduceMotion && isResponding
            ? Math.sin(animTime * 4.2 - Math.abs(p.by) * 3.0) * 0.035
            : 0;
        const rScale = p.radiusFactor + wave + pulse;

        const x0 = p.bx * rScale;
        const y0 = p.by * rScale;
        const z0 = p.bz * rScale;

        const x1 = x0 * cosY - z0 * sinY;
        const z1 = x0 * sinY + z0 * cosY;

        const y2 = y0 * cosX - z1 * sinX;
        const z2 = y0 * sinX + z1 * cosX;

        const perspective = 2.4 / (2.4 - z2);
        const px = cx + x1 * sphereRadius * perspective;
        const py = cy + y2 * sphereRadius * perspective;

        const depthFactor = Math.max(0.24, (z2 + 1.15) / 2.15);
        const twinkle = reduceMotion
          ? 1
          : 0.85 + 0.15 * Math.sin(animTime * (isThinking ? 4.2 : 1.8) + p.phase * 1.7);

        const hemiBoost = p.hemisphere === 1 ? current.orangeBoost : 1;
        const alpha = Math.min(
          1,
          p.baseAlpha * depthFactor * twinkle * current.brightness * hemiBoost,
        );
        const dotSize = Math.max(0.6, p.size * (size / 68) * (0.74 + 0.44 * depthFactor));

        ctx.fillStyle = `rgba(${p.r},${p.g},${p.b},${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, dotSize, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reduceMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      reducedMotionQuery?.removeEventListener?.("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      observer?.disconnect();
    };
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn(
        "block shrink-0 bg-transparent drop-shadow-[0_2px_6px_rgba(0,0,0,0.28)]",
        className,
      )}
      style={{ width: size, height: size }}
    />
  );
}
