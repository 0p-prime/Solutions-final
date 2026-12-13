/**
 * Single manifest for the intro's 3D assets and world layout (docs/reference/asset-contract.md).
 * Every asset has a `real` flag: false renders the procedural placeholder from
 * components/three/placeholders (built to the same node and material names), true loads the GLB.
 * Switching an asset over is one line here.
 */
export type AssetKey = "katana" | "card" | "airship" | "samurai" | "city";

export interface AssetEntry {
  url: string;
  /** true: load the GLB with useGLTF (meshopt). false: procedural placeholder. */
  real: boolean;
}

export const ASSETS: Record<AssetKey, AssetEntry> = {
  katana: { url: "/models/katana.glb", real: true },
  card: { url: "/models/card.glb", real: true },
  airship: { url: "/models/airship.glb", real: true },
  samurai: { url: "/models/samurai.glb", real: true },
  city: { url: "/models/city.glb", real: true },
};

/**
 * Lite tier: true once public/images/intro/ has the Blender plates (asset contract). Until
 * then the lite tier draws SVG/CSS stand-ins.
 */
export const LITE_PLATES = true;

export type Vec3 = [number, number, number];

/** World layout in metres (asset contract: camera path, moon, airship). */
export const WORLD = {
  moon: { position: [0, 205, -1800] as Vec3, radius: 400 },
  /** Camera positions along the intro spline (contract points 1-3, plus a low standoff push). */
  cameraPath: [
    [0, 220, 900],
    [60, 90, 380],
    [20, 30, 140],
    [0, 6, 40],
    [0, 2.4, 10],
  ] as Vec3[],
  /** Where the camera looks at each point. */
  lookPath: [
    [0, 80, 0],
    [0, 60, -200],
    [0, 50, -330],
    [0, 40, -400],
    [0, 13, -90],
  ] as Vec3[],
  airship: {
    from: [-430, 190, -620] as Vec3,
    to: [380, 150, -430] as Vec3,
    /** Continues drifting after the intro ends. */
    beyond: [620, 140, -380] as Vec3,
  },
  card: { position: [0, 33, -95] as Vec3, scale: 11 },
  samurai: { position: [0, 0, 0] as Vec3 },
  landmark: { position: [-180, 0, -650] as Vec3 },
};
