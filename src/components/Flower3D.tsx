import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { Species3DSpec } from '../three/flowerSpecs';
import {
  applyBloomAmount,
  buildSpeciesRig,
  disposeBuiltRig,
} from '../three/proceduralSpecies';

export interface Flower3DSceneProps {
  spec: Species3DSpec;
  bloom: number;
  autoRotate: boolean;
  isSoftwareGl: boolean;
  theme: 'light' | 'dark';
  zoomAction: { seq: number; factor: number };
  resetSeq: number;
  onReady?: () => void;
}

function FlowerStage({
  spec,
  bloom,
  autoRotate,
  isSoftwareGl,
  theme,
  zoomAction,
  resetSeq,
  onReady,
}: Flower3DSceneProps) {
  const { camera, invalidate, gl } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const spinGroupRef = useRef<THREE.Group | null>(null);
  const elapsedRef = useRef(0);
  const lastZoomSeqRef = useRef(0);
  const lastResetSeqRef = useRef(0);
  const initializedSpecRef = useRef<string | null>(null);

  const rig = useMemo(() => buildSpeciesRig(spec), [spec]);

  // Apply bloom whenever it or the rig changes
  useEffect(() => {
    applyBloomAmount(rig, bloom);
    invalidate();
  }, [rig, bloom, invalidate]);

  // Dispose GPU resources when rig is replaced or unmounted
  useEffect(() => {
    return () => {
      disposeBuiltRig(rig);
    };
  }, [rig]);

  // Match background & tone mapping to active theme
  const isDark = theme === 'dark';
  const bgHex = isDark ? '#141a17' : '#f2eee7';
  const fogHex = isDark ? '#141a17' : '#f2eee7';

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = isDark ? 1.12 : 1.04;
    invalidate();
  }, [gl, isDark, invalidate]);

  // Reset camera & rotation when species changes
  useEffect(() => {
    if (initializedSpecRef.current !== spec.id) {
      initializedSpecRef.current = spec.id;
      camera.position.set(...spec.cameraPos);
      if (controlsRef.current) {
        controlsRef.current.target.set(...spec.target);
        controlsRef.current.update();
      } else {
        camera.lookAt(...spec.target);
      }
      if (spinGroupRef.current) {
        spinGroupRef.current.rotation.y = 0;
        spinGroupRef.current.position.y = 0;
      }
      invalidate();
      onReady?.();
    }
  }, [spec, camera, invalidate, onReady]);

  // Handle explicit reset button
  useEffect(() => {
    if (resetSeq === lastResetSeqRef.current) return;
    lastResetSeqRef.current = resetSeq;
    camera.position.set(...spec.cameraPos);
    if (controlsRef.current) {
      controlsRef.current.target.set(...spec.target);
      controlsRef.current.update();
    }
    if (spinGroupRef.current) {
      spinGroupRef.current.rotation.y = 0;
      spinGroupRef.current.position.y = 0;
    }
    invalidate();
  }, [resetSeq, spec, camera, invalidate]);

  // Handle imperative zoom in / zoom out buttons
  useEffect(() => {
    if (zoomAction.seq === lastZoomSeqRef.current) return;
    lastZoomSeqRef.current = zoomAction.seq;
    const targetVec = controlsRef.current
      ? controlsRef.current.target.clone()
      : new THREE.Vector3(...spec.target);
    const offset = camera.position.clone().sub(targetVec);
    const currentDist = offset.length() || 1;
    const nextDist = THREE.MathUtils.clamp(currentDist * zoomAction.factor, 2.8, 11.5);
    offset.setLength(nextDist);
    camera.position.copy(targetVec).add(offset);
    if (controlsRef.current) {
      controlsRef.current.update();
    }
    invalidate();
  }, [zoomAction, camera, spec.target, invalidate]);

  // Smooth idle rotation & floating animation on real GPUs
  useFrame((_state, rawDelta) => {
    if (isSoftwareGl || !autoRotate || !spinGroupRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    elapsedRef.current += dt;
    spinGroupRef.current.rotation.y += dt * 0.24;
    spinGroupRef.current.position.y = Math.sin(elapsedRef.current * 1.15) * 0.055;
  });

  // Invalidate once on initial mount so demand frameloop draws immediately
  useEffect(() => {
    invalidate();
  }, [theme, invalidate]);

  return (
    <>
      <color attach="background" args={[bgHex]} />
      <fog attach="fog" args={[fogHex, 12, 24]} />

      {/* Declarative procedural environment — zero external HDR network fetches */}
      <Environment resolution={128} frames={1} environmentIntensity={isDark ? 0.55 : 0.65}>
        <Lightformer
          form="rect"
          intensity={2.1}
          color="#fff6e6"
          position={[5, 6, 4]}
          scale={[6, 6, 1]}
          target={[0, 1.2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color={isDark ? '#8aa8c4' : '#c8ddf2'}
          position={[-6, 4, -2]}
          scale={[7, 5, 1]}
          target={[0, 1.2, 0]}
        />
        <Lightformer
          form="ring"
          intensity={0.9}
          color="#ffffff"
          position={[0, 8, -3]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={8}
        />
        <Lightformer
          form="rect"
          intensity={0.5}
          color={isDark ? '#2a3830' : '#d6d0c4'}
          position={[0, -3, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[14, 14, 1]}
        />
      </Environment>

      {/* Studio 3-point + hemisphere botanical lighting */}
      <hemisphereLight
        args={[isDark ? '#d8e4ec' : '#fff8ee', isDark ? '#1d2621' : '#c8c2b4', isDark ? 0.72 : 0.92]}
      />
      <directionalLight
        position={[4.8, 7.2, 5.4]}
        intensity={isDark ? 1.85 : 1.75}
        color="#fff2dc"
        castShadow={!isSoftwareGl}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={20}
        shadow-camera-left={-4.5}
        shadow-camera-right={4.5}
        shadow-camera-top={5}
        shadow-camera-bottom={-2}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <directionalLight
        position={[-4.5, 3.8, -4.6]}
        intensity={isDark ? 0.78 : 0.56}
        color={isDark ? '#9ac2df' : '#bfd8ee'}
      />
      <pointLight
        position={[0.6, 2.8, 3.4]}
        intensity={isDark ? 0.45 : 0.3}
        distance={10}
        decay={2}
        color="#ffe8d4"
      />

      <group ref={spinGroupRef}>
        <primitive object={rig.root} />
      </group>

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={false}
        enableZoom
        enableRotate
        minDistance={2.8}
        maxDistance={11.5}
        minPolarAngle={0.18}
        maxPolarAngle={Math.PI * 0.48}
        enableDamping={!isSoftwareGl}
        dampingFactor={0.06}
        onChange={() => {
          invalidate();
        }}
      />
    </>
  );
}

export interface Flower3DProps extends Flower3DSceneProps {
  onContextLost?: () => void;
}

export function Flower3D({ onContextLost, ...sceneProps }: Flower3DProps) {
  const [canvasLost, setCanvasLost] = useState(false);

  if (canvasLost) {
    return null;
  }

  return (
    <Canvas
      className="w-full h-full block touch-none cursor-grab active:cursor-grabbing"
      frameloop={sceneProps.isSoftwareGl ? 'demand' : 'always'}
      dpr={sceneProps.isSoftwareGl ? 1 : [1, 2]}
      shadows={!sceneProps.isSoftwareGl}
      camera={{
        position: sceneProps.spec.cameraPos,
        fov: 38,
        near: 0.1,
        far: 60,
      }}
      gl={{
        antialias: !sceneProps.isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      }}
      onCreated={({ gl }) => {
        const dom = gl.domElement;
        const handleLost = (e: Event) => {
          e.preventDefault();
          setCanvasLost(true);
          onContextLost?.();
        };
        dom.addEventListener('webglcontextlost', handleLost, { once: true });
      }}
    >
      <FlowerStage {...sceneProps} />
    </Canvas>
  );
}

export default Flower3D;
