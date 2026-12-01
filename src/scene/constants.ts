import * as THREE from 'three';

/**
 * Diorama real-world dimensions: 180 cm x 120 cm x 8 cm
 * Scene unit scale: 1 unit = 10 cm
 */
export const DIORAMA_SCALE = {
  baseLength: 18.0, // 180 cm along X
  baseWidth: 12.0,  // 120 cm along Z
  baseHeight: 0.8,  // 8 cm along Y
  mountainMaxHeight: 7.5, // ~75 cm above base top
  roadWidth: 1.2,   // 12 cm
  baseTopY: 0.4,    // base centered at Y=0, so top surface is +0.4
} as const;

export type CameraPresetId =
  | 'exhibition'
  | 'top'
  | 'electronics'
  | 'blindTurn'
  | 'roadA'
  | 'roadB';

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
    label: 'Camera 1 · Main Exhibition View',
    shortLabel: 'Exhibition View',
    position: [0.6, 11.4, 16.2],
    target: [0, 1.5, 0.4],
    fov: 40,
  },
  top: {
    id: 'top',
    label: 'Camera 2 · Top Road Layout View',
    shortLabel: 'Top View',
    position: [0, 21.5, 0.8],
    target: [0, 0.6, 0.2],
    fov: 38,
  },
  electronics: {
    id: 'electronics',
    label: 'Camera 3 · Electronics Close-Up',
    shortLabel: 'Electronics',
    position: [0, 4.1, 10.6],
    target: [0, 0.85, 4.55],
    fov: 34,
  },
  blindTurn: {
    id: 'blindTurn',
    label: 'Hairpin Blind Turn Focus',
    shortLabel: 'Blind Turn',
    position: [-2.8, 6.2, 4.8],
    target: [0.0, 2.2, -1.6],
    fov: 38,
  },
  roadA: {
    id: 'roadA',
    label: 'Road A Detection Station',
    shortLabel: 'Road A Station',
    position: [-8.2, 4.4, 5.8],
    target: [-5.3, 1.5, 1.2],
    fov: 36,
  },
  roadB: {
    id: 'roadB',
    label: 'Road B Detection Station',
    shortLabel: 'Road B Station',
    position: [8.2, 4.4, 5.8],
    target: [5.3, 1.5, 1.2],
    fov: 36,
  },
};

export interface CollectionMeta {
  id: string;
  index: number;
  name: string;
  summary: string;
}

export const BLENDER_COLLECTIONS: CollectionMeta[] = [
  { id: 'Mountain Terrain', index: 1, name: 'Mountain Terrain', summary: 'Himalayan rocky slopes, central blind-spot cliff, conifers, shrubs & moss' },
  { id: 'Road System', index: 2, name: 'Road System', summary: 'Continuous hairpin road with Road A & B approaches, asphalt markings & guardrails' },
  { id: 'Vehicles', index: 3, name: 'Vehicles', summary: 'Blue miniature car (Road A) & red miniature car (Road B) with active headlights' },
  { id: 'Road A Electronics', index: 4, name: 'Road A Electronics', summary: 'Independent Arduino UNO, HC-SR04 sensor, red LED, 220Ω resistor & 5V buzzer' },
  { id: 'Road B Electronics', index: 5, name: 'Road B Electronics', summary: 'Independent Arduino UNO, HC-SR04 sensor, red LED, 220Ω resistor & 5V buzzer' },
  { id: 'Warning Signs', index: 6, name: 'Warning Signs', summary: 'Indian mountain-road hairpin, blind-turn, speed limit & detection system signs' },
  { id: 'Detection Waves', index: 7, name: 'Detection Waves', summary: 'Translucent cyan ultrasonic wave arcs showing sensor-to-vehicle detection direction' },
  { id: 'Exhibition Base', index: 8, name: 'Exhibition Base', summary: '180 × 120 × 8 cm matte charcoal tabletop base with brushed metal corner trim' },
  { id: 'Information Panels', index: 9, name: 'Information Panels', summary: 'Title plaque, 3 project panels, wiring diagram & prototype navigation display' },
  { id: 'Lighting and Cameras', index: 10, name: 'Lighting and Cameras', summary: 'Studio 3-point key/fill/rim lighting rig, softboxes & 3 saved presentation cameras' },
];

/**
 * Continuous mountain road spline control points.
 * Road A enters from left-front (-6.8, z=+2.8), climbs smoothly around the western slope
 * into the sharp central hairpin blind bend at (0.0, z=-2.6), and exits down the eastern slope
 * as Road B toward right-front (+6.8, z=+2.8).
 */
export const ROAD_CONTROL_POINTS: THREE.Vector3[] = [
  new THREE.Vector3(-7.2, 0.58, 3.05),  // t=0.00 Road A Entrance
  new THREE.Vector3(-5.9, 0.92, 1.45),  // t=0.14 Road A Sensor zone
  new THREE.Vector3(-4.4, 1.50, -0.35), // t=0.28 Road A Approach climb
  new THREE.Vector3(-2.7, 2.08, -2.05), // t=0.40 Pre-bend climb
  new THREE.Vector3(-1.2, 2.38, -2.85), // t=0.47 Hairpin entry
  new THREE.Vector3(0.0,  2.45, -3.02), // t=0.50 Hairpin Apex (blind turn)
  new THREE.Vector3(1.2,  2.38, -2.85), // t=0.53 Hairpin exit
  new THREE.Vector3(2.7,  2.08, -2.05), // t=0.60 Road B descent
  new THREE.Vector3(4.4,  1.50, -0.35), // t=0.72 Road B Approach
  new THREE.Vector3(5.9,  0.92, 1.45),  // t=0.86 Road B Sensor zone
  new THREE.Vector3(7.2,  0.58, 3.05),  // t=1.00 Road B Entrance
];

export function createRoadCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(ROAD_CONTROL_POINTS, false, 'centripetal', 0.45);
}

export interface SimulationTelemetry {
  roadADetected: boolean;
  roadBDetected: boolean;
  roadADistanceCm: number;
  roadBDistanceCm: number;
  roadACarT: number;
  roadBCarT: number;
}

export const WIRING_SPEC = {
  roadA: [
    { component: 'HC-SR04 TRIG', pin: 'D2', color: '#38bdf8' },
    { component: 'HC-SR04 ECHO', pin: 'D3', color: '#facc15' },
    { component: 'Warning Red LED (220Ω)', pin: 'D9', color: '#ef4444' },
    { component: '5V Active Buzzer', pin: 'D8', color: '#f97316' },
  ],
  roadB: [
    { component: 'HC-SR04 TRIG', pin: 'D4', color: '#38bdf8' },
    { component: 'HC-SR04 ECHO', pin: 'D5', color: '#facc15' },
    { component: 'Warning Red LED (220Ω)', pin: 'D7', color: '#ef4444' },
    { component: '5V Active Buzzer', pin: 'D8', color: '#f97316' },
  ],
} as const;
