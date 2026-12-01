/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CAMERA_PRESETS,
  CameraPresetId,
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
  const [simPlaying, setSimPlaying] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [hiddenCollections, setHiddenCollections] = useState<string[]>([]);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [blenderModalOpen, setBlenderModalOpen] = useState(false);

  const [telemetry, setTelemetry] = useState<SimulationTelemetry>({
    roadADetected: true,
    roadBDetected: true,
    roadADistanceCm: 14,
    roadBDistanceCm: 14,
    roadACarT: 0.11,
    roadBCarT: 0.89,
  });

  const handleSelectCamera = useCallback((id: CameraPresetId) => {
    setActiveCamera(id);
    setCameraTransitionNonce((n) => n + 1);
  }, []);

  const handleToggleCollection = useCallback((name: string) => {
    setHiddenCollections((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name],
    );
  }, []);

  const handleShowAllCollections = useCallback(() => {
    setHiddenCollections([]);
  }, []);

  // Keyboard shortcut 'H' to toggle Cinema/Zen mode (collapse bottom dock)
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
        setSimPlaying((p) => !p);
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
        simPlaying={simPlaying}
        soundEnabled={soundEnabled}
        hiddenCollections={hiddenCollections}
        onTelemetry={setTelemetry}
      />

      {/* Minimal Top-Left Title & Static Telemetry Strip (Unobtrusive, Zero Pills, Zero Pulsing Dots) */}
      {!dockCollapsed && (
        <header className="pointer-events-none fixed left-5 top-4 z-10 max-w-xl">
          <h1 className="font-display text-lg font-bold tracking-tight text-slate-100 sm:text-xl">
            Mountain Guard
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span>STREAM Fair 2026</span>
            <span aria-hidden="true">·</span>
            <span>Smart Blind-Turn Safety Diorama</span>
            <span aria-hidden="true">·</span>
            <span>{activePreset.label}</span>
          </div>
          <div className="font-mono-tabular mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
            <span className={telemetry.roadADetected ? 'text-red-400' : 'text-slate-400'}>
              Road A: {telemetry.roadADetected ? 'VEHICLE DETECTED' : 'Clear'} ({telemetry.roadADistanceCm} cm)
            </span>
            <span aria-hidden="true" className="text-slate-600">
              /
            </span>
            <span className={telemetry.roadBDetected ? 'text-red-400' : 'text-slate-400'}>
              Road B: {telemetry.roadBDetected ? 'VEHICLE DETECTED' : 'Clear'} ({telemetry.roadBDistanceCm} cm)
            </span>
          </div>
        </header>
      )}

      {/* Collapsible Bottom Control Dock */}
      <ControlDock
        activeCamera={activeCamera}
        onSelectCamera={handleSelectCamera}
        simPlaying={simPlaying}
        onToggleSim={() => setSimPlaying((p) => !p)}
        onResetCars={() => viewportRef.current?.resetCars()}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((s) => !s)}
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
