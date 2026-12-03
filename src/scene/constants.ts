import * as THREE from 'three';

/**
 * Diorama real-world dimensions: 180 cm x 120 cm x 8 cm
 * Scene unit scale: 1 unit = 10 cm
 */
export const DIORAMA_SCALE = {
  baseLength: 18.0, // 180 cm along X
  baseWidth: 12.0,  // 120 cm along Z
  baseHeight: 0.8,  // 8 cm along Y
  mountainMaxHeight: 7.4, // ~74 cm above base top
  roadWidth: 1.15,  // ~11.5 cm wide two-lane mountain road
  baseTopY: 0.4,    // base centered at Y=0, top surface at +0.4
} as const;

export type CameraPresetId =
  | 'exhibition'
  | 'aerial'
  | 'blindTurn'
  | 'roadA'
  | 'roadB'
  | 'electronics'
  | 'cinematic';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  shortLabel: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  exhibition: {
    id: 'exhibition',
    label: 'Main Exhibition View',
    shortLabel: 'Main View',
    position: [0.6, 11.4, 16.2],
    target: [0, 1.35, 0.25],
    fov: 38,
  },
  aerial: {
    id: 'aerial',
    label: 'Aerial Top View',
    shortLabel: 'Top View',
    position: [0, 21.8, 0.7],
    target: [0, 0.6, -0.3],
    fov: 38,
  },
  blindTurn: {
    id: 'blindTurn',
    label: 'Blind Turn & Forest Close-Up',
    shortLabel: 'Forest View',
    position: [-1.5, 4.1, 4.9],
    target: [0, 1.45, 0.25],
    fov: 35,
  },
  roadA: {
    id: 'roadA',
    label: 'Road A Detection Station Close-Up',
    shortLabel: 'Road A View',
    position: [-6.8, 3.8, 6.2],
    target: [-3.8, 1.12, 1.75],
    fov: 32,
  },
  roadB: {
    id: 'roadB',
    label: 'Road B Detection Station Close-Up',
    shortLabel: 'Road B View',
    position: [6.8, 3.8, 6.2],
    target: [3.8, 1.12, 1.75],
    fov: 32,
  },
  electronics: {
    id: 'electronics',
    label: 'Electronics Macro View',
    shortLabel: 'Electronics View',
    position: [-2.6, 3.3, 9.2],
    target: [-3.9, 0.68, 4.55],
    fov: 30,
  },
  cinematic: {
    id: 'cinematic',
    label: 'Cinematic Himalayan Low-Angle',
    shortLabel: 'Cinematic',
    position: [-9.8, 3.2, 8.6],
    target: [0.4, 2.5, -1.2],
    fov: 35,
  },
};

export interface CollectionMeta {
  id: string;
  index: number;
  name: string;
  summary: string;
}

export const BLENDER_COLLECTIONS: CollectionMeta[] = [
  { id: '01 — Main Terrain', index: 1, name: '01 — Main Terrain', summary: 'Base Himalayan valley floor, soil, pebbles, mud & moss beds' },
  { id: '02 — Mountain 1', index: 2, name: '02 — Mountain 1', summary: 'Left Himalayan peak with jagged granite cliffs, crevices & talus' },
  { id: '03 — Mountain 2', index: 3, name: '03 — Mountain 2', summary: 'Right Himalayan peak with asymmetric strata & weathered rock' },
  { id: '04 — Circular Road', index: 4, name: '04 — Circular Road', summary: 'One continuous oval loop road wrapping both mountains with banking' },
  { id: '05 — Vegetation', index: 5, name: '05 — Vegetation', summary: 'Chir pines, silver firs, spruces, shrubs, ferns, roots & grass' },
  { id: '06 — Guardrails and Signs', index: 6, name: '06 — Guardrails and Signs', summary: 'W-beam crash barriers, road studs, blind-turn & chevron signs' },
  { id: '07 — Road A System', index: 7, name: '07 — Road A System', summary: 'Road A ultrasonic pole, HC-SR04 sensor, red LED & 5V buzzer' },
  { id: '08 — Road B System', index: 8, name: '08 — Road B System', summary: 'Road B ultrasonic pole, HC-SR04 sensor, red LED & 5V buzzer' },
  { id: '09 — Vehicles', index: 9, name: '09 — Vehicles', summary: 'Blue car (Road A) & red car (Road B) traveling opposite directions' },
  { id: '10 — Ultrasonic Waves', index: 10, name: '10 — Ultrasonic Waves', summary: 'Subtle cyan ultrasonic pulses emitted when vehicles enter range' },
  { id: '11 — Electronics', index: 11, name: '11 — Electronics', summary: 'Two independent Arduino UNO circuits, 220Ω resistors & DuPont wires' },
  { id: '12 — Dashboard', index: 12, name: '12 — Dashboard', summary: 'Automotive engineering live telemetry panel, title plaque & schematic' },
  { id: '13 — Cameras', index: 13, name: '13 — Cameras', summary: '7 photography-grade cameras with realistic focal lengths & framing' },
  { id: '14 — Lighting', index: 14, name: '14 — Lighting', summary: 'Daylight, Overcast & Golden Hour Himalayan studio lighting rigs' },
];

export const LOOP_CONTROL_POINTS: THREE.Vector3[] = [
  new THREE.Vector3(0.0,  1.28,  0.48),  // t=0.00 Central Blind Turn Apex
  new THREE.Vector3(1.55, 1.06,  1.65),  // t=0.07 Road B blind-turn approach
  new THREE.Vector3(3.55, 0.84,  2.42),  // t=0.14 Road B front sensor zone
  new THREE.Vector3(5.85, 0.96,  2.05),  // t=0.21 Road B outer approach
  new THREE.Vector3(7.35, 1.38,  0.35),  // t=0.29 East outer flank around Mountain 2
  new THREE.Vector3(7.15, 1.92, -2.05),  // t=0.36 North-east ridge bend
  new THREE.Vector3(4.95, 2.28, -3.95),  // t=0.43 Behind Mountain 2
  new THREE.Vector3(2.25, 2.42, -4.35),  // t=0.47 High mountain pass East
  new THREE.Vector3(0.0,  2.12, -3.72),  // t=0.50 Back saddle pass between M1 & M2
  new THREE.Vector3(-2.25, 2.42, -4.35), // t=0.53 High mountain pass West
  new THREE.Vector3(-4.95, 2.28, -3.95), // t=0.57 Behind Mountain 1
  new THREE.Vector3(-7.15, 1.92, -2.05), // t=0.64 North-west ridge bend
  new THREE.Vector3(-7.35, 1.38,  0.35), // t=0.71 West outer flank around Mountain 1
  new THREE.Vector3(-5.85, 0.96,  2.05), // t=0.79 Road A outer approach
  new THREE.Vector3(-3.55, 0.84,  2.42), // t=0.86 Road A front sensor zone
  new THREE.Vector3(-1.55, 1.06,  1.65), // t=0.93 Road A blind-turn approach
];

export function createClosedRoadCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(LOOP_CONTROL_POINTS, true, 'centripetal', 0.48);
}

export const MOUNTAIN_CENTERS = {
  m1: { x: -3.45, z: -1.35 },
  m2: { x: 3.45, z: -1.35 },
  saddle: { x: 0.0, z: -1.25 },
} as const;

export type LightingMode = 'daylight' | 'overcast' | 'goldenHour';

export interface SimulationControlsState {
  playing: boolean;
  lightingMode: LightingMode;
  sensorAEnabled: boolean;
  sensorBEnabled: boolean;
  detectionRangeCm: number;
  showWaves: boolean;
  manualLedA: boolean;
  manualLedB: boolean;
  manualBuzzerA: boolean;
  manualBuzzerB: boolean;
  soundEnabled: boolean;
}

export interface SimulationTelemetry {
  roadADetected: boolean;
  roadBDetected: boolean;
  roadADistanceCm: number;
  roadBDistanceCm: number;
  sensorAActive: boolean;
  sensorBActive: boolean;
  ledAOn: boolean;
  ledBOn: boolean;
  buzzerAActive: boolean;
  buzzerBActive: boolean;
  vehiclesInZoneCount: number;
  overallStatus: 'ALL CLEAR' | 'SINGLE APPROACH ALERT' | 'DUAL BLIND-TURN ALERT' | 'MANUAL TEST ALERT';
  roadACarT: number;
  roadBCarT: number;
}

export const WIRING_SPEC = {
  roadA: [
    { component: 'HC-SR04 TRIG', pin: 'D2', color: '#38bdf8' },
    { component: 'HC-SR04 ECHO', pin: 'D3', color: '#facc15' },
    { component: 'Red LED (220Ω)', pin: 'D9', color: '#ef4444' },
    { component: '5V Active Buzzer', pin: 'D8', color: '#f97316' },
  ],
  roadB: [
    { component: 'HC-SR04 TRIG', pin: 'D4', color: '#38bdf8' },
    { component: 'HC-SR04 ECHO', pin: 'D5', color: '#facc15' },
    { component: 'Red LED (220Ω)', pin: 'D7', color: '#ef4444' },
    { component: '5V Active Buzzer', pin: 'D8', color: '#f97316' },
  ],
} as const;
