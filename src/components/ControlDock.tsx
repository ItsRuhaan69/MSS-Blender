import { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Code2,
  Eye,
  EyeOff,
  ImageDown,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BLENDER_COLLECTIONS,
  CAMERA_PRESETS,
  CameraPresetId,
  SimulationTelemetry,
  WIRING_SPEC,
} from '../scene/constants';

interface ControlDockProps {
  activeCamera: CameraPresetId;
  onSelectCamera: (id: CameraPresetId) => void;
  simPlaying: boolean;
  onToggleSim: () => void;
  onResetCars: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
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
  'top',
  'electronics',
  'blindTurn',
  'roadA',
  'roadB',
];

export function ControlDock({
  activeCamera,
  onSelectCamera,
  simPlaying,
  onToggleSim,
  onResetCars,
  soundEnabled,
  onToggleSound,
  hiddenCollections,
  onToggleCollection,
  onShowAllCollections,
  onCapturePng,
  onOpenBlenderScript,
  telemetry,
  collapsed,
  onToggleCollapsed,
}: ControlDockProps) {
  const [drawerTab, setDrawerTab] = useState<'none' | 'collections' | 'wiring'>('none');

  const toggleDrawer = (tab: 'collections' | 'wiring') => {
    setDrawerTab((prev) => (prev === tab ? 'none' : tab));
  };

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex flex-col items-center px-3 transition-transform duration-200 ease-out"
      style={{
        transform: collapsed ? 'translateY(calc(100% - 34px))' : 'translateY(0)',
      }}
    >
      {/* Collapse / Expand Handle */}
      <button
        type="button"
        onClick={onToggleCollapsed}
        className="pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-t-lg border border-b-0 border-slate-700/80 bg-[#12161f]/95 px-3 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-[#1a202c] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {/* Main Dock Container (solid rgba surface — no backdrop-filter over WebGL) */}
      <div className="pointer-events-auto w-full max-w-[960px] rounded-xl border border-slate-700/80 bg-[#12161f]/95 shadow-2xl">
        {/* Optional Expandable Sub-Drawer for Collections or Pinout/Wiring Reference */}
        {drawerTab === 'collections' && !collapsed && (
          <div className="border-b border-slate-800 px-4 py-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-display text-xs font-semibold tracking-wide text-slate-200">
                Scene Collections (10 Blender Groups)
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
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
              {BLENDER_COLLECTIONS.map((col) => {
                const isHidden = hiddenCollections.includes(col.name);
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => onToggleCollection(col.name)}
                    title={col.summary}
                    className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                      isHidden
                        ? 'border-slate-800 bg-[#0d1017] text-slate-500'
                        : 'border-slate-700 bg-[#19202d] text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <span className="truncate font-medium">
                      {col.index}. {col.name}
                    </span>
                    {isHidden ? (
                      <EyeOff className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    ) : (
                      <Eye className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {drawerTab === 'wiring' && !collapsed && (
          <div className="border-b border-slate-800 px-4 py-3">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-display font-semibold text-slate-100">
                    Road A Control Unit (Arduino UNO #1)
                  </span>
                  <span className="font-mono-tabular text-slate-400">
                    {telemetry.roadADetected ? 'Alert Active' : 'Clear'} · {telemetry.roadADistanceCm} cm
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
                    Road B Control Unit (Arduino UNO #2)
                  </span>
                  <span className="font-mono-tabular text-slate-400">
                    {telemetry.roadBDetected ? 'Alert Active' : 'Clear'} · {telemetry.roadBDistanceCm} cm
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

        {/* Primary Horizontal Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
          {/* Camera View Presets */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0c0f15] p-1">
            <span className="hidden items-center gap-1 px-2 text-xs font-medium text-slate-400 md:flex">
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
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${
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

          {/* Simulation, Audio & Export Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleSim}
              className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#181f2b] px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-[#212a3a]"
            >
              {simPlaying ? (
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
              className="flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#181f2b] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-[#212a3a] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              title="Toggle 5V Buzzer audio alert"
              className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                soundEnabled
                  ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-[#181f2b] text-slate-300 hover:bg-[#212a3a]'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">Buzzer</span>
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
              <span>Collections</span>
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
              <span>Wiring Pins</span>
            </button>

            <button
              type="button"
              onClick={onCapturePng}
              title="Save high-resolution PNG render"
              className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#181f2b] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-[#212a3a] hover:text-white"
            >
              <ImageDown className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Save PNG</span>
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
