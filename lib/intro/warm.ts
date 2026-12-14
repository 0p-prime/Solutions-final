import * as THREE from "three";

/**
 * Shader warm-up gate for the intro scene. Compiling a three.js program blocks the main
 * thread until the GPU driver finishes (seconds on D3D11 for this scene) when it happens
 * during a render; compileAsync starts the compiles in parallel and waits without blocking
 * (KHR_parallel_shader_compile). So nothing is drawn before its programs are ready:
 * the scene's content stays hidden behind the loader until the first warm-up is done
 * (IntroCanvas LoadReporter), and a model that streams in later is hidden until its own
 * programs are ready (Asset).
 */
export const warmGate = {
  open: false,
  /** True when the scene is drawn into an offscreen buffer (post-processing): three.js
   *  builds different program variants for that (linear output, no tone mapping). */
  offscreen: false,
  /** Post-processing is mounted but its shaders are still compiling. */
  postPending: false,
};

let probeTarget: THREE.WebGLRenderTarget | null = null;

/** Compile everything under `root` (hidden parts too) without blocking; resolves when ready. */
export function compileHidden(
  gl: THREE.WebGLRenderer,
  root: THREE.Object3D,
  camera: THREE.Camera,
  scene: THREE.Scene,
): Promise<unknown> {
  const saved: [THREE.Object3D, boolean][] = [];
  root.traverse((o) => {
    saved.push([o, o.visible]);
    o.visible = true;
  });
  let done: Promise<unknown>;
  const prev = gl.getRenderTarget();
  if (warmGate.offscreen) {
    probeTarget ??= new THREE.WebGLRenderTarget(1, 1);
    gl.setRenderTarget(probeTarget);
  }
  try {
    done = gl.compileAsync(root, camera, scene);
  } catch {
    done = Promise.resolve();
  }
  gl.setRenderTarget(prev);
  for (const [o, v] of saved) o.visible = v;
  return done;
}

/** Every texture used by the meshes under `root` (render targets excluded). */
export function collectTextures(root: THREE.Object3D): THREE.Texture[] {
  const out = new Set<THREE.Texture>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material])
      for (const v of Object.values(m)) {
        const t = v as THREE.Texture | null;
        if (t && t.isTexture && !t.isRenderTargetTexture) out.add(t);
      }
  });
  return [...out];
}

/** The post-processing passes' own shaders (bloom mips, the merged effect pass, ...): each
 *  pass draws one full-screen mesh in its own scene, so every material it can swap in is
 *  compiled there, into an offscreen target unless the pass draws to the screen. */
export function warmComposer(
  gl: THREE.WebGLRenderer,
  composer: { passes: unknown[] },
  mainScene: THREE.Scene,
  isPass: (o: unknown) => boolean,
): Promise<unknown> {
  type P = {
    scene: THREE.Scene;
    camera: THREE.Camera;
    fullscreenMaterial: THREE.Material | null;
    renderToScreen: boolean;
    effects?: object[];
  };
  const passes = new Set<P>();
  for (const pass of composer.passes as P[]) {
    passes.add(pass);
    for (const effect of pass.effects ?? [])
      for (const v of Object.values(effect)) if (isPass(v)) passes.add(v as P);
  }
  const prev = gl.getRenderTarget();
  probeTarget ??= new THREE.WebGLRenderTarget(1, 1);
  const jobs: Promise<unknown>[] = [];
  for (const pass of passes) {
    if (!pass.scene || pass.scene === mainScene || !pass.camera) continue;
    const own = pass.fullscreenMaterial;
    const mats = new Set<THREE.Material>();
    if (own) mats.add(own);
    for (const v of Object.values(pass))
      if (v && (v as THREE.ShaderMaterial).isShaderMaterial)
        mats.add(v as THREE.Material);
    gl.setRenderTarget(pass.renderToScreen ? null : probeTarget);
    for (const m of mats) {
      pass.fullscreenMaterial = m;
      try {
        jobs.push(gl.compileAsync(pass.scene, pass.camera));
      } catch {
        /* compiled on first use instead */
      }
    }
    pass.fullscreenMaterial = own;
  }
  gl.setRenderTarget(prev);
  return Promise.allSettled(jobs);
}
