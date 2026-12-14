/**
 * Single manifest for the intro's 3D assets and world layout (docs/reference/asset-contract.md).
 * Every asset has a `real` flag: false renders the procedural placeholder from
 * components/three/placeholders (built to the same node and material names), true loads the GLB.
 * Switching an asset over is one line here.
 */
export type AssetKey = "katana" | "card" | "airship" | "samurai" | "city" | "cityFar";

export interface AssetEntry {
  url: string;
  /** true: load the GLB with useGLTF (meshopt). false: procedural placeholder. */
  real: boolean;
  /** Not preloaded: fetched once the scene is showing (streamed after the essentials). */
  deferred?: boolean;
  /** Lighter copy for the Medium tier (2048 textures; scripts/models/downscale_glb.py). */
  urlMedium?: string;
}

/** The GLB to load for a tier: the Medium copy when there is one. */
export const assetUrl = (key: AssetKey, tier: "high" | "medium"): string =>
  (tier === "medium" && ASSETS[key].urlMedium) || ASSETS[key].url;

export const ASSETS: Record<AssetKey, AssetEntry> = {
  /** Realistic katana: rest pose is sheathed, clip `Draw` pulls the blade (tsuba ends at the origin). */
  katana: { url: "/models/katana_v2.glb", real: true },
  card: { url: "/models/card.glb", real: true },
  airship: { url: "/models/airship.glb", real: true },
  /** Realistic samurai: LOD0-2 skinned meshes, node KatanaAttach (its own clips are unused: see SAMURAI_MOTION_URL). */
  // 2048 textures on every tier: the samurai never fills enough of the screen to use the
  // 4096 copy, whose two 4096 maps cost ~1 s of upload and 180 MB of GPU memory
  samurai: { url: "/models/samurai_v2_med.glb", real: true },
  /** Web chunk of the real Shibuya: only what the intro camera sees (world/scripts/chunk.py). */
  city: { url: "/models/city/crossing.glb", real: true },
  /** Outer-detail skyline in view; streamed after the crossing, textured from the outer atlas. */
  cityFar: { url: "/models/city/crossing_far.glb", real: true, deferred: true },
};

/**
 * The samurai's clips (Idle_Wind, Standoff, Draw, Sheathe) and its SwordCtrl / SayaCtrl bones,
 * armature only (scripts/blender/samurai_v2_anim.py). Loaded with the samurai.
 */
// bump ?v= whenever the file changes: models are cached for 7 days (vercel.json)
export const SAMURAI_MOTION_URL = "/models/samurai_v2_anim.glb?v=3";

/** Shared outer atlas for `OuterFacade` in crossing_far.glb (public/models/city/crossing.json). */
export const OUTER_ATLAS = {
  base: "/models/city/outer_atlas_base.webp",
  emissive: "/models/city/outer_atlas_emissive.webp",
  emissiveIntensity: 1.2,
};

/**
 * Lite tier: true once public/images/intro/ has the Blender plates (asset contract). Until
 * then the lite tier draws SVG/CSS stand-ins.
 */
export const LITE_PLATES = true;

export type Vec3 = [number, number, number];

/** World layout in metres (asset contract: camera path, moon, airship). */
export const WORLD = {
  moon: { position: [330, 215, -1800] as Vec3, radius: 280 },
  /**
   * Camera positions along the intro spline: a crane down from above the crossing toward the
   * tower cluster (-Z), the hero view, street level, then the standoff push.
   * The city web chunk is cut to what these views see: keep world/config.yaml `web_chunk` in
   * step and rebuild the chunk if the path moves (docs/reference/asset-contract.md).
   */
  cameraPath: [
    [40, 160, 150],
    [60, 75, 95],
    [30, 38, 56],
    [-12, 4, 30],
    [0, 2.4, 10],
  ] as Vec3[],
  /** Where the camera looks at each point. */
  lookPath: [
    [-20, 100, -400],
    [-15, 50, -330],
    [-10, 10, -250],
    [5, 35, -300],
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

/** Every file the High/Medium scene downloads, for an early download into the HTTP cache
 *  (no parsing) before the 3D code needs them (HomeExperience). */
export function sceneFileUrls(): string[] {
  const urls = (Object.keys(ASSETS) as AssetKey[])
    .filter((k) => ASSETS[k].real)
    .map((k) => assetUrl(k, "high"));
  if (ASSETS.samurai.real) urls.push(SAMURAI_MOTION_URL);
  if (ASSETS.cityFar.real) urls.push(OUTER_ATLAS.base, OUTER_ATLAS.emissive);
  return urls;
}
