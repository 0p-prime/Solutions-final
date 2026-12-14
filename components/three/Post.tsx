"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Bloom,
  ChromaticAberration,
  EffectComposer,
  Noise,
  ToneMapping,
  Vignette,
} from "@react-three/postprocessing";
import {
  BlendFunction,
  Effect,
  Pass,
  ToneMappingMode,
  type EffectComposer as ComposerImpl,
} from "postprocessing";
import { warmComposer, warmGate } from "@/lib/intro/warm";
import * as THREE from "three";
import { frame } from "@/lib/intro/frame";

const gradeFragment = /* glsl */ `
uniform float uAmount;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // teal shadows, warm red-gold highlights, a touch of contrast
  vec3 shadow = vec3(0.88, 1.03, 1.10);
  vec3 high = vec3(1.10, 0.97, 0.88);
  c *= mix(vec3(1.0), mix(shadow, high, smoothstep(0.04, 0.7, l)), uAmount);
  c = pow(max(c, vec3(0.0)), vec3(1.05));
  outputColor = vec4(c, inputColor.a);
}`;

class GradeEffect extends Effect {
  constructor() {
    super("GradeEffect", gradeFragment, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([["uAmount", new THREE.Uniform(1)]]),
    });
  }
}

/** High tier: bloom on neon / moon / gleam, grade, AgX, vignette, film grain, slash aberration. */
export function Post() {
  const bloom = useRef<{ intensity: number } | null>(null);
  const offset = useMemo(() => new THREE.Vector2(0, 0), []);
  const grade = useMemo(() => new GradeEffect(), []);
  useEffect(() => () => grade.dispose(), [grade]);

  // Off until its shaders are compiled in the background (lib/intro/warm.ts): enabling it
  // straight away would compile them inside the first frames and block for ~1 s.
  const composer = useRef<ComposerImpl>(null);
  const [on, setOn] = useState(false);
  const { gl, scene } = useThree();
  useEffect(() => {
    let live = true;
    warmGate.postPending = true;
    const done = () => {
      warmGate.postPending = false;
      if (live) setOn(true);
    };
    // a frame later the composer has added and initialised its passes
    const id = requestAnimationFrame(() => {
      if (!composer.current) return done();
      warmComposer(gl, composer.current, scene, (o) => o instanceof Pass).finally(done);
    });
    return () => {
      live = false;
      warmGate.postPending = false;
      cancelAnimationFrame(id);
    };
  }, [gl, scene]);

  useFrame(() => {
    if (bloom.current) bloom.current.intensity = frame.bloom;
    offset.set(frame.aberration, frame.aberration * 0.6);
  });

  return (
    <EffectComposer
      ref={composer as never}
      enabled={on}
      multisampling={2}
      enableNormalPass={false}
    >
      <Bloom
        ref={bloom as never}
        mipmapBlur
        luminanceThreshold={0.85}
        luminanceSmoothing={0.35}
        intensity={0.8}
        radius={0.72}
      />
      <ChromaticAberration
        offset={offset}
        radialModulation={false}
        modulationOffset={0}
      />
      <primitive object={grade} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.28} darkness={0.78} />
      <Noise premultiply blendFunction={BlendFunction.OVERLAY} opacity={0.12} />
    </EffectComposer>
  );
}
