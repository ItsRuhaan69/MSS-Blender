import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  SimulationTelemetry,
} from '../scene/constants';
import { createDioramaScene, DioramaSceneHandle } from '../scene/dioramaBuilder';

export interface DioramaViewportHandle {
  capturePng: () => void;
  resetCars: () => void;
}

interface DioramaViewportProps {
  activeCamera: CameraPresetId;
  cameraTransitionNonce: number;
  simPlaying: boolean;
  soundEnabled: boolean;
  hiddenCollections: string[];
  onTelemetry: (telemetry: SimulationTelemetry) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const DioramaViewport = forwardRef<DioramaViewportHandle, DioramaViewportProps>(
  function DioramaViewport(
    {
      activeCamera,
      cameraTransitionNonce,
      simPlaying,
      soundEnabled,
      hiddenCollections,
      onTelemetry,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextError, setContextError] = useState<string | null>(null);

    const simPlayingRef = useRef(simPlaying);
    simPlayingRef.current = simPlaying;

    const soundEnabledRef = useRef(soundEnabled);
    soundEnabledRef.current = soundEnabled;

    const onTelemetryRef = useRef(onTelemetry);
    onTelemetryRef.current = onTelemetry;

    const dioramaRef = useRef<DioramaSceneHandle | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);

    // Smooth camera preset transition target
    const transitionRef = useRef<{
      active: boolean;
      pos: THREE.Vector3;
      target: THREE.Vector3;
      fov: number;
    }>({
      active: false,
      pos: new THREE.Vector3(...CAMERA_PRESETS.exhibition.position),
      target: new THREE.Vector3(...CAMERA_PRESETS.exhibition.target),
      fov: CAMERA_PRESETS.exhibition.fov,
    });

    useImperativeHandle(ref, () => ({
      capturePng: () => {
        const renderer = rendererRef.current;
        const diorama = dioramaRef.current;
        const camera = cameraRef.current;
        if (!renderer || !diorama || !camera) return;
        renderer.render(diorama.scene, camera);
        const url = renderer.domElement.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = url;
        link.download = `mountain-guard-${activeCamera}.png`;
        link.click();
      },
      resetCars: () => {
        dioramaRef.current?.resetCars();
      },
    }));

    // Trigger smooth camera glide when preset changes or user clicks active preset
    useEffect(() => {
      const preset = CAMERA_PRESETS[activeCamera];
      transitionRef.current = {
        active: true,
        pos: new THREE.Vector3(...preset.position),
        target: new THREE.Vector3(...preset.target),
        fov: preset.fov,
      };
    }, [activeCamera, cameraTransitionNonce]);

    // Sync collection visibility
    useEffect(() => {
      const diorama = dioramaRef.current;
      if (!diorama) return;
      Object.entries(diorama.collections).forEach(([name, grp]) => {
        grp.visible = !hiddenCollections.includes(name);
      });
    }, [hiddenCollections]);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
        });
      } catch {
        setContextError('WebGL rendering is unavailable in this browser context.');
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      const initialPreset = CAMERA_PRESETS.exhibition;
      const camera = new THREE.PerspectiveCamera(
        initialPreset.fov,
        Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
        0.1,
        120,
      );
      camera.position.set(...initialPreset.position);
      cameraRef.current = camera;

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...initialPreset.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.minDistance = 2.6;
      controls.maxDistance = 32;
      controls.maxPolarAngle = Math.PI * 0.485;
      controls.minPolarAngle = 0.08;
      controls.update();
      controlsRef.current = controls;

      // Cancel camera preset glide immediately if user manually orbits
      const onControlsStart = () => {
        transitionRef.current.active = false;
      };
      controls.addEventListener('start', onControlsStart);

      const diorama = createDioramaScene(renderer, isSoftwareGl);
      dioramaRef.current = diorama;

      // Apply initial collection visibility
      Object.entries(diorama.collections).forEach(([name, grp]) => {
        grp.visible = !hiddenCollections.includes(name);
      });

      if (!isSoftwareGl) {
        renderer.compile(diorama.scene, camera);
      }

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextError('WebGL context was lost. Restoring scene...');
      };
      const handleContextRestored = () => {
        setContextError(null);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const handleResize = () => {
        if (!container) return;
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      let disposed = false;
      let frameId = 0;
      let lastTime = performance.now();
      let elapsed = 0;
      let lastTelemetryPush = 0;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      function tick() {
        if (disposed) return;
        const now = performance.now();
        const rawDelta = (now - lastTime) / 1000;
        lastTime = now;
        const delta = Math.min(rawDelta, 0.1);
        elapsed += delta;

        // Smooth camera preset interpolation using THREE.MathUtils.damp
        const tr = transitionRef.current;
        if (tr.active) {
          const lambda = 5.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, tr.pos.x, lambda, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, tr.pos.y, lambda, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, tr.pos.z, lambda, delta);

          controls.target.x = THREE.MathUtils.damp(controls.target.x, tr.target.x, lambda, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, tr.target.y, lambda, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, tr.target.z, lambda, delta);

          if (Math.abs(camera.fov - tr.fov) > 0.05) {
            camera.fov = THREE.MathUtils.damp(camera.fov, tr.fov, lambda, delta);
            camera.updateProjectionMatrix();
          }

          if (
            camera.position.distanceTo(tr.pos) < 0.025 &&
            controls.target.distanceTo(tr.target) < 0.025
          ) {
            camera.position.copy(tr.pos);
            controls.target.copy(tr.target);
            camera.fov = tr.fov;
            camera.updateProjectionMatrix();
            tr.active = false;
          }
        }

        controls.update();

        const telemetry = diorama.update(
          delta,
          elapsed,
          simPlayingRef.current,
          soundEnabledRef.current,
        );

        if (now - lastTelemetryPush > 140) {
          lastTelemetryPush = now;
          onTelemetryRef.current(telemetry);
        }

        renderer.render(diorama.scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }

      tick();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('resize', handleResize);
        controls.removeEventListener('start', onControlsStart);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        controls.dispose();
        diorama.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
      <div className="relative w-full h-full bg-[#10141c]">
        <div ref={mountRef} className="w-full h-full" />
        {contextError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#10141c]/95 p-6 text-center">
            <div className="max-w-md rounded-xl border border-slate-700 bg-[#161c26] p-6">
              <h2 className="font-display text-lg font-semibold text-slate-100">
                3D Viewport Notice
              </h2>
              <p className="mt-2 text-sm text-slate-300">{contextError}</p>
            </div>
          </div>
        )}
      </div>
    );
  },
);
