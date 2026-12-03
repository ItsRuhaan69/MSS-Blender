/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  SimulationControlsState,
  SimulationTelemetry,
} from './scene/constants';
import {
  DioramaViewport,
  DioramaViewportHandle,
} from './components/DioramaViewport';
import { ControlDock } from './components/ControlDock';
import { BlenderScriptModal } from './components/BlenderScriptModal';

export default function App() {
  const viewportRef = useRef<DioramaViewportHandle | null>(null);

  const [activeCamera, setActiveCamera] = useState<CameraPresetId>('exhibition');
  const [cameraTransitionNonce, setCameraTransitionNonce] = useState(0);
  const [hiddenCollections, setHiddenCollections] = useState<string[]>([]);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [blenderModalOpen, setBlenderModalOpen] = useState(false);

  const [controlsState, setControlsState] = useState<SimulationControlsState>({
    playing: true,
    lightingMode: 'daylight',
    sensorAEnabled: true,
    sensorBEnabled: true,
    detectionRangeCm: 28,
    showWaves: true,
    manualLedA: false,
    manualLedB: false,
    manualBuzzerA: false,
    manualBuzzerB: false,
    soundEnabled: false,
  });

  const [telemetry, setTelemetry] = useState<SimulationTelemetry>({
    roadADetected: true,
    roadBDetected: true,
    roadADistanceCm: 14,
    roadBDistanceCm: 14,
    sensorAActive: true,
    sensorBActive: true,
    ledAOn: true,
    ledBOn: true,
    buzzerAActive: true,
    buzzerBActive: true,
    vehiclesInZoneCount: 2,
    overallStatus: 'DUAL BLIND-TURN ALERT',
    roadACarT: 0.84,
    roadBCarT: 0.16,
  });

  const handleUpdateControls = useCallback(
    (patch: Partial<SimulationControlsState>) => {
      setControlsState((prev) => ({ ...prev, ...patch }));
    },
    [],
  );

  const handleSelectCamera = useCallback((id: CameraPresetId) => {
    setActiveCamera(id);
    setCameraTransitionNonce((n) => n + 1);
  }, []);

  const handleStepBlueCar = useCallback((deltaT: number) => {
    setControlsState((prev) => ({ ...prev, playing: false }));
    viewportRef.current?.stepBlueCar(deltaT);
  }, []);

  const handleStepRedCar = useCallback((deltaT: number) => {
    setControlsState((prev) => ({ ...prev, playing: false }));
    viewportRef.current?.stepRedCar(deltaT);
  }, []);

  const handleResetCars = useCallback(() => {
    viewportRef.current?.resetCars();
  }, []);

  const handleResetWarnings = useCallback(() => {
    setControlsState((prev) => ({
      ...prev,
      manualLedA: false,
      manualLedB: false,
      manualBuzzerA: false,
      manualBuzzerB: false,
    }));
  }, []);

  const handleToggleCollection = useCallback((name: string) => {
    setHiddenCollections((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name],
    );
  }, []);

  const handleShowAllCollections = useCallback(() => {
    setHiddenCollections([]);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        blenderModalOpen
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      } else if (e.key === ' ') {
        e.preventDefault();
        setControlsState((prev) => ({ ...prev, playing: !prev.playing }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [blenderModalOpen]);

  const activePreset = CAMERA_PRESETS[activeCamera];

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#10141c] select-none">
      {/* 100% Full-Viewport 3D Scene */}
      <DioramaViewport
        ref={viewportRef}
        activeCamera={activeCamera}
        cameraTransitionNonce={cameraTransitionNonce}
        controlsState={controlsState}
        hiddenCollections={hiddenCollections}
        onTelemetry={setTelemetry}
      />

      {/* Minimal Top-Left Title & Static Telemetry Strip */}
      {!dockCollapsed && (
        <header className="pointer-events-none fixed left-4 top-4 z-10 max-w-xl rounded-xl border border-slate-700/70 bg-[#0c1018]/85 px-3.5 py-2.5 text-slate-100">
          <h1 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
            Mountain Guard
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-300">
            <span>STREAM Fair 2026</span>
            <span aria-hidden="true">·</span>
            <span>{activePreset.label}</span>
            <span aria-hidden="true">·</span>
            <span>{telemetry.overallStatus}</span>
          </div>
          <div className="font-mono-tabular mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
            <span className={telemetry.roadADetected ? 'text-red-400' : 'text-slate-300'}>
              Road A: {telemetry.roadADetected ? 'DETECTED' : 'Clear'} ({telemetry.roadADistanceCm} cm)
            </span>
            <span aria-hidden="true" className="text-slate-500">
              /
            </span>
            <span className={telemetry.roadBDetected ? 'text-red-400' : 'text-slate-300'}>
              Road B: {telemetry.roadBDetected ? 'DETECTED' : 'Clear'} ({telemetry.roadBDistanceCm} cm)
            </span>
          </div>
        </header>
      )}

      {/* Collapsible Bottom Control Center Dock */}
      <ControlDock
        activeCamera={activeCamera}
        onSelectCamera={handleSelectCamera}
        controlsState={controlsState}
        onUpdateControls={handleUpdateControls}
        onStepBlueCar={handleStepBlueCar}
        onStepRedCar={handleStepRedCar}
        onResetCars={handleResetCars}
        onResetWarnings={handleResetWarnings}
        hiddenCollections={hiddenCollections}
        onToggleCollection={handleToggleCollection}
        onShowAllCollections={handleShowAllCollections}
        onCapturePng={() => viewportRef.current?.capturePng()}
        onOpenBlenderScript={() => setBlenderModalOpen(true)}
        telemetry={telemetry}
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((c) => !c)}
      />

      {/* Blender Python (.py) Generator Modal */}
      <BlenderScriptModal
        open={blenderModalOpen}
        onClose={() => setBlenderModalOpen(false)}
      />
    </main>
  );
}
