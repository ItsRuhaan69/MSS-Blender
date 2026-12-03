import { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cloud,
  Code2,
  Eye,
  EyeOff,
  ImageDown,
  Layers,
  Pause,
  Play,
  Radio,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Sunrise,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BLENDER_COLLECTIONS,
  CAMERA_PRESETS,
  CameraPresetId,
  LightingMode,
  SimulationControlsState,
  SimulationTelemetry,
  WIRING_SPEC,
} from '../scene/constants';

interface ControlDockProps {
  activeCamera: CameraPresetId;
  onSelectCamera: (id: CameraPresetId) => void;
  controlsState: SimulationControlsState;
  onUpdateControls: (patch: Partial<SimulationControlsState>) => void;
  onStepBlueCar: (deltaT: number) => void;
  onStepRedCar: (deltaT: number) => void;
  onResetCars: () => void;
  onResetWarnings: () => void;
  hiddenCollections: string[];
  onToggleCollection: (name: string) => void;
  onShowAllCollections: () => void;
  onCapturePng: () => void;
  onOpenBlenderScript: () => void;
  telemetry: SimulationTelemetry;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

const CAMERA_ORDER: CameraPresetId[] = [
  'exhibition',
  'aerial',
  'blindTurn',
  'roadA',
  'roadB',
  'electronics',
  'cinematic',
];

const LIGHTING_OPTIONS: Array<{
  id: LightingMode;
  label: string;
  Icon: typeof Sun;
}> = [
  { id: 'daylight', label: 'Daylight', Icon: Sun },
  { id: 'overcast', label: 'Overcast', Icon: Cloud },
  { id: 'goldenHour', label: 'Golden Hour', Icon: Sunrise },
];

export function ControlDock({
  activeCamera,
  onSelectCamera,
  controlsState,
  onUpdateControls,
  onStepBlueCar,
  onStepRedCar,
  onResetCars,
  onResetWarnings,
  hiddenCollections,
  onToggleCollection,
  onShowAllCollections,
  onCapturePng,
  onOpenBlenderScript,
  telemetry,
  collapsed,
  onToggleCollapsed,
}: ControlDockProps) {
  const [drawerTab, setDrawerTab] = useState<'none' | 'controls' | 'collections' | 'wiring'>('none');

  const toggleDrawer = (tab: 'controls' | 'collections' | 'wiring') => {
    setDrawerTab((prev) => (prev === tab ? 'none' : tab));
  };

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex flex-col items-center px-3 transition-transform duration-200 ease-out"
      style={{
        transform: collapsed ? 'translateY(calc(100% - 32px))' : 'translateY(0)',
      }}
    >
      {/* Collapse / Expand Handle */}
      <button
        type="button"
        onClick={onToggleCollapsed}
        className="pointer-events-auto mb-1 flex items-center gap-1.5 rounded-t-lg border border-b-0 border-slate-700/80 bg-[#12161f]/95 px-3 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-[#1a202c] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" />
            <span>Show Control Center</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {/* Main Dock Surface */}
      <div className="pointer-events-auto w-full max-w-[1160px] rounded-xl border border-slate-700/80 bg-[#12161f]/95 shadow-2xl">
        {/* Drawer 1: Mountain Guard Control Center (Vehicles, Sensors, Warnings) */}
        {drawerTab === 'controls' && !collapsed && (
          <div className="border-b border-slate-800 px-4 py-3">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* Vehicle Controls */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-semibold tracking-wide text-slate-200">
                    Vehicle Controls
                  </span>
                  <button
                    type="button"
                    onClick={onResetCars}
                    className="text-xs font-medium text-sky-400 hover:text-sky-300"
                  >
                    Reset Both
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0d1118] px-2.5 py-1.5 text-xs">
                  <span className="font-medium text-blue-400">Blue Car (Road A)</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onStepBlueCar(-0.025)}
                      className="flex items-center gap-0.5 rounded bg-[#18202c] px-2 py-1 text-slate-200 hover:bg-[#232e3f]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStepBlueCar(0.025)}
                      className="flex items-center gap-0.5 rounded bg-[#18202c] px-2 py-1 text-slate-200 hover:bg-[#232e3f]"
                    >
                      <span>Fwd</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0d1118] px-2.5 py-1.5 text-xs">
                  <span className="font-medium text-red-400">Red Car (Road B)</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onStepRedCar(-0.025)}
                      className="flex items-center gap-0.5 rounded bg-[#18202c] px-2 py-1 text-slate-200 hover:bg-[#232e3f]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStepRedCar(0.025)}
                      className="flex items-center gap-0.5 rounded bg-[#18202c] px-2 py-1 text-slate-200 hover:bg-[#232e3f]"
                    >
                      <span>Fwd</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Sensor Controls */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-semibold tracking-wide text-slate-200">
                    Sensor Controls
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateControls({ showWaves: !controlsState.showWaves })}
                    className="text-xs font-medium text-sky-400 hover:text-sky-300"
                  >
                    {controlsState.showWaves ? 'Hide Waves' : 'Show Waves'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateControls({ sensorAEnabled: !controlsState.sensorAEnabled })
                    }
                    className={`rounded-lg border px-2.5 py-1.5 font-medium transition-colors ${
                      controlsState.sensorAEnabled
                        ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                        : 'border-slate-800 bg-[#0d1118] text-slate-400'
                    }`}
                  >
                    Road A: {controlsState.sensorAEnabled ? 'Active' : 'Disabled'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateControls({ sensorBEnabled: !controlsState.sensorBEnabled })
                    }
                    className={`rounded-lg border px-2.5 py-1.5 font-medium transition-colors ${
                      controlsState.sensorBEnabled
                        ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                        : 'border-slate-800 bg-[#0d1118] text-slate-400'
                    }`}
                  >
                    Road B: {controlsState.sensorBEnabled ? 'Active' : 'Disabled'}
                  </button>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0d1118] px-2.5 py-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>Detection Range</span>
                    <span className="font-mono-tabular font-semibold text-sky-300">
                      {controlsState.detectionRangeCm} cm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={45}
                    step={1}
                    value={controlsState.detectionRangeCm}
                    onChange={(e) =>
                      onUpdateControls({ detectionRangeCm: Number(e.target.value) })
                    }
                    className="mt-1 h-1.5 w-full cursor-pointer accent-sky-400"
                  />
                </div>
              </div>

              {/* Warning Controls */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-semibold tracking-wide text-slate-200">
                    Warning Controls
                  </span>
                  <button
                    type="button"
                    onClick={onResetWarnings}
                    className="text-xs font-medium text-amber-400 hover:text-amber-300"
                  >
                    Reset Warnings
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => onUpdateControls({ manualLedA: !controlsState.manualLedA })}
                    className={`rounded-lg border px-2.5 py-1.5 font-medium transition-colors ${
                      controlsState.manualLedA
                        ? 'border-red-500/60 bg-red-500/20 text-red-300'
                        : 'border-slate-800 bg-[#0d1118] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    Test Road A LED
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateControls({ manualLedB: !controlsState.manualLedB })}
                    className={`rounded-lg border px-2.5 py-1.5 font-medium transition-colors ${
                      controlsState.manualLedB
                        ? 'border-red-500/60 bg-red-500/20 text-red-300'
                        : 'border-slate-800 bg-[#0d1118] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    Test Road B LED
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateControls({ manualBuzzerA: !controlsState.manualBuzzerA })
                    }
                    className={`rounded-lg border px-2.5 py-1.5 font-medium transition-colors ${
                      controlsState.manualBuzzerA
                        ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                        : 'border-slate-800 bg-[#0d1118] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    Test Road A Buzzer
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateControls({ manualBuzzerB: !controlsState.manualBuzzerB })
                    }
                    className={`rounded-lg border px-2.5 py-1.5 font-medium transition-colors ${
                      controlsState.manualBuzzerB
                        ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                        : 'border-slate-800 bg-[#0d1118] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    Test Road B Buzzer
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Drawer 2: 14 Blender Scene Collections */}
        {drawerTab === 'collections' && !collapsed && (
          <div className="border-b border-slate-800 px-4 py-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-display text-xs font-semibold tracking-wide text-slate-200">
                Blender Scene Collections (14 Organized Groups)
              </span>
              {hiddenCollections.length > 0 && (
                <button
                  type="button"
                  onClick={onShowAllCollections}
                  className="text-xs font-medium text-sky-400 hover:text-sky-300"
                >
                  Show All
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
              {BLENDER_COLLECTIONS.map((col) => {
                const isHidden = hiddenCollections.includes(col.name);
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => onToggleCollection(col.name)}
                    title={col.summary}
                    className={`flex items-center justify-between gap-1 rounded-lg border px-2 py-1.5 text-left text-xs transition-colors ${
                      isHidden
                        ? 'border-slate-800 bg-[#0d1017] text-slate-500'
                        : 'border-slate-700 bg-[#19202d] text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <span className="truncate font-medium">{col.name}</span>
                    {isHidden ? (
                      <EyeOff className="h-3 w-3 shrink-0 text-slate-500" />
                    ) : (
                      <Eye className="h-3 w-3 shrink-0 text-sky-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Drawer 3: Live Simulation Telemetry & Arduino Wiring Schematic */}
        {drawerTab === 'wiring' && !collapsed && (
          <div className="border-b border-slate-800 px-4 py-3">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-display font-semibold text-slate-100">
                    Road A · Arduino UNO #1
                  </span>
                  <span className="font-mono-tabular text-slate-300">
                    Detected: {telemetry.roadADetected ? 'YES' : 'NO'} · {telemetry.roadADistanceCm} cm · LED:{' '}
                    {telemetry.ledAOn ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  {WIRING_SPEC.roadA.map((item) => (
                    <div
                      key={item.pin + item.component}
                      className="flex items-center justify-between rounded-md border border-slate-800 bg-[#161c26] px-2.5 py-1"
                    >
                      <span className="truncate text-slate-300">{item.component}</span>
                      <span className="font-mono-tabular font-semibold text-sky-300">
                        {item.pin}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-display font-semibold text-slate-100">
                    Road B · Arduino UNO #2
                  </span>
                  <span className="font-mono-tabular text-slate-300">
                    Detected: {telemetry.roadBDetected ? 'YES' : 'NO'} · {telemetry.roadBDistanceCm} cm · LED:{' '}
                    {telemetry.ledBOn ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  {WIRING_SPEC.roadB.map((item) => (
                    <div
                      key={item.pin + item.component}
                      className="flex items-center justify-between rounded-md border border-slate-800 bg-[#161c26] px-2.5 py-1"
                    >
                      <span className="truncate text-slate-300">{item.component}</span>
                      <span className="font-mono-tabular font-semibold text-sky-300">
                        {item.pin}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Primary Compact Bottom Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
          {/* 7 Photography Camera Presets */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0c0f15] p-1">
            <span className="hidden items-center px-1.5 text-slate-400 lg:flex">
              <Camera className="h-3.5 w-3.5" />
            </span>
            {CAMERA_ORDER.map((id) => {
              const preset = CAMERA_PRESETS[id];
              const active = activeCamera === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectCamera(id)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2 py-1 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${
                    active
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-[#1a202c] hover:text-white'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>

          {/* 3 Photorealistic Lighting Presets + Simulation Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-0.5 rounded-lg bg-[#0c0f15] p-1">
              {LIGHTING_OPTIONS.map(({ id, label, Icon }) => {
                const active = controlsState.lightingMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onUpdateControls({ lightingMode: id })}
                    title={`${label} Himalayan lighting`}
                    className={`flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-slate-200 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:bg-[#1a202c] hover:text-white'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onUpdateControls({ playing: !controlsState.playing })}
              className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#181f2b] px-2.5 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-[#212a3a]"
            >
              {controlsState.playing ? (
                <>
                  <Pause className="h-3.5 w-3.5 text-amber-400" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Simulate</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onResetCars}
              title="Reset vehicle positions"
              className="flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#181f2b] px-2 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-[#212a3a] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateControls({ soundEnabled: !controlsState.soundEnabled })
              }
              title="Toggle 5V Buzzer audio alert"
              className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                controlsState.soundEnabled
                  ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-[#181f2b] text-slate-300 hover:bg-[#212a3a]'
              }`}
            >
              {controlsState.soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span className="hidden xl:inline">Buzzer</span>
            </button>

            <button
              type="button"
              onClick={() => toggleDrawer('controls')}
              className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                drawerTab === 'controls'
                  ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-[#181f2b] text-slate-200 hover:bg-[#212a3a]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Controls</span>
            </button>

            <button
              type="button"
              onClick={() => toggleDrawer('collections')}
              className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                drawerTab === 'collections'
                  ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-[#181f2b] text-slate-300 hover:bg-[#212a3a]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span className="hidden md:inline">14 Groups</span>
            </button>

            <button
              type="button"
              onClick={() => toggleDrawer('wiring')}
              className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                drawerTab === 'wiring'
                  ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-[#181f2b] text-slate-300 hover:bg-[#212a3a]'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Pins</span>
            </button>

            <button
              type="button"
              onClick={onCapturePng}
              title="Save PNG Render"
              className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#181f2b] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-[#212a3a] hover:text-white"
            >
              <ImageDown className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onOpenBlenderScript}
              className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-white"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Blender .py</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
