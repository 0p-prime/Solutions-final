import type * as THREE from "three";

/**
 * Per-material environment strength. three.js ignores `envMapIntensity` for materials that
 * use `scene.environment` (it applies `scene.environmentIntensity` to all of them), so a
 * material that needs its own strength gets the env texture assigned as its own `envMap`.
 * Works in either order: Env may be created before or after the asset loads.
 */
const tagged = new Set<THREE.MeshStandardMaterial>();
let envTexture: THREE.Texture | null = null;

function assign(m: THREE.MeshStandardMaterial): void {
  m.envMap = envTexture;
  m.envMapIntensity = m.userData.envK as number;
  m.needsUpdate = true;
}

/** Give one material its own reflection strength (k multiplies the studio env map). */
export function setEnvStrength(m: THREE.Material, k: number): void {
  const std = m as THREE.MeshStandardMaterial;
  if (!("envMapIntensity" in std)) return;
  std.userData.envK = k;
  tagged.add(std);
  if (envTexture) assign(std);
}

/** Called by Env when its texture is created (or null on dispose). */
export function setEnvTexture(t: THREE.Texture | null): void {
  envTexture = t;
  for (const m of tagged) {
    if (t) assign(m);
    else {
      m.envMap = null;
      m.needsUpdate = true;
    }
  }
}
