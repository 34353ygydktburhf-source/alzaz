import { describe, expect, it } from "vitest";
import { generateOrbParticles, resolveParticleCount } from "@/components/ai/liv-ai-orb";

describe("LIV AI Particle Orb", () => {
  it("generates upper orange/gold and lower white/silver hemispheres with equatorial separation", () => {
    const particles = generateOrbParticles(600);
    expect(particles).toHaveLength(600);

    const upper = particles.filter((p) => p.hemisphere === 1);
    const lower = particles.filter((p) => p.hemisphere === -1);
    expect(upper.length).toBe(300);
    expect(lower.length).toBe(300);

    for (const p of upper) {
      expect(p.by).toBeLessThanOrEqual(-0.055);
      expect(p.r).toBeGreaterThanOrEqual(235);
      expect(p.r).toBeGreaterThan(p.b);
    }

    for (const p of lower) {
      expect(p.by).toBeGreaterThanOrEqual(0.06);
      expect(Math.abs(p.r - p.g)).toBeLessThanOrEqual(8);
      expect(p.b).toBeGreaterThanOrEqual(p.r);
    }
  });

  it("scales particle density responsively by orb size", () => {
    expect(resolveParticleCount(68)).toBeGreaterThan(resolveParticleCount(40));
    expect(resolveParticleCount(40)).toBeGreaterThan(resolveParticleCount(22));
  });
});
