import { SPECIES_3D_SPECS, type Species3DSpec } from './flowerSpecs';
import type { ExtractedPhotoPalette } from './photoTo3D';

export type DynamicArchetype =
  | 'daisy'
  | 'radial'
  | 'cup'
  | 'star'
  | 'bell'
  | 'orchid'
  | 'pea'
  | 'layered'
  | 'cluster'
  | 'spiky'
  | 'succulent'
  | 'lotus'
  | 'bract';

export type LeafShape = 'lance' | 'ovate' | 'linear' | 'lobed' | 'round';
export type LeafArrangement = 'basal' | 'opposite' | 'alternate' | 'whorled';
export type CenterType = 'stamenRing' | 'discFloret' | 'column' | 'pistilCluster' | 'cone';

export interface DynamicFlowerParams {
  archetype: DynamicArchetype;
  petalCount: number;
  petalRows: number;
  petalLength: number;
  petalWidth: number;
  petalPointedness: number;
  petalCupDepth: number;
  petalCurlOut: number;
  petalRuffle: number;
  petalNotch: boolean;
  stemHeight: number;
  stemThickness: number;
  stemCurve: number;
  leafCount: number;
  leafLength: number;
  leafWidth: number;
  leafShape: LeafShape;
  leafArrangement: LeafArrangement;
  centerType: CenterType;
  centerColor: string;
  centerAccentColor: string;
  centerRadius: number;
  stemColor: string;
  leafColor: string;
  plinthColor: string;
  tiltAngle: number;
  petalRoughness: number;
  closedAngle: number;
  openAngle: number;
  seed: number;
  matchedFamily: string | null;
  colorCue: string | null;
}

export interface Botanical3DInput {
  id: string;
  scientificName: string;
  commonName?: string | null;
  wfoId?: string | null;
  family?: string | null;
  order?: string | null;
  genus?: string | null;
  description?: string | null;
  country?: string | null;
  continent?: string | null;
  climate?: string | null;
  color?: string | null;
  customPalette?: ExtractedPhotoPalette | null;
  model3D?: {
    available?: boolean;
    assetType?: 'procedural' | 'glb' | 'gltf' | null;
    assetId?: string | null;
  } | null;
}

export interface ResolvedFlower3D {
  spec: Species3DSpec;
  isApproximation: boolean;
  source: 'dedicated' | 'dynamic';
  sourceLabel: string;
  approximationBasis: string;
  cacheKey: string;
}

interface ColorPalette {
  name: string;
  base: string;
  tip: string;
  vein: string;
  sheen: string;
  center: string;
  centerAccent: string;
}

const PALETTES: Record<string, ColorPalette> = {
  white: {
    name: 'white',
    base: '#dcd7cd',
    tip: '#f7f5f0',
    vein: '#999488',
    sheen: '#ffffff',
    center: '#d9a520',
    centerAccent: '#7d5a12',
  },
  cream: {
    name: 'cream',
    base: '#ede4cb',
    tip: '#faf5e6',
    vein: '#c2b38c',
    sheen: '#fff8e8',
    center: '#c98e1e',
    centerAccent: '#6b4910',
  },
  yellow: {
    name: 'yellow',
    base: '#f0cf4a',
    tip: '#fae982',
    vein: '#b88d16',
    sheen: '#fff3a8',
    center: '#6d4714',
    centerAccent: '#c4861f',
  },
  gold: {
    name: 'gold',
    base: '#d9991e',
    tip: '#f7d25b',
    vein: '#99640b',
    sheen: '#ffe899',
    center: '#593610',
    centerAccent: '#b87616',
  },
  orange: {
    name: 'orange',
    base: '#d6601c',
    tip: '#f7a23b',
    vein: '#94370a',
    sheen: '#ffd08f',
    center: '#6b2e0e',
    centerAccent: '#e0a92b',
  },
  coral: {
    name: 'coral',
    base: '#d96452',
    tip: '#f5a190',
    vein: '#963526',
    sheen: '#ffcfc4',
    center: '#d49d20',
    centerAccent: '#6e3b17',
  },
  red: {
    name: 'red',
    base: '#a3242b',
    tip: '#de4d4f',
    vein: '#661116',
    sheen: '#f59e9f',
    center: '#c9931c',
    centerAccent: '#4a1b14',
  },
  crimson: {
    name: 'crimson',
    base: '#7a1524',
    tip: '#c43248',
    vein: '#470913',
    sheen: '#e68c9a',
    center: '#cfa129',
    centerAccent: '#401116',
  },
  pink: {
    name: 'pink',
    base: '#e39ab4',
    tip: '#f7d5e1',
    vein: '#b05678',
    sheen: '#ffe8f0',
    center: '#d9a426',
    centerAccent: '#804056',
  },
  rose: {
    name: 'rose',
    base: '#c95e83',
    tip: '#edadc3',
    vein: '#8c2f50',
    sheen: '#ffd1e1',
    center: '#d99e21',
    centerAccent: '#733043',
  },
  magenta: {
    name: 'magenta',
    base: '#9c2d73',
    tip: '#d96ab0',
    vein: '#631547',
    sheen: '#f2aed9',
    center: '#d6a424',
    centerAccent: '#5e1d42',
  },
  purple: {
    name: 'purple',
    base: '#684096',
    tip: '#ad89d9',
    vein: '#3f2063',
    sheen: '#dac2f5',
    center: '#dba928',
    centerAccent: '#4e2d6e',
  },
  lavender: {
    name: 'lavender',
    base: '#9e87c9',
    tip: '#d5c7ed',
    vein: '#695194',
    sheen: '#ebe4fa',
    center: '#d9a929',
    centerAccent: '#634f82',
  },
  blue: {
    name: 'blue',
    base: '#386ea8',
    tip: '#8fc0f0',
    vein: '#1d4570',
    sheen: '#c4e0fa',
    center: '#dfa624',
    centerAccent: '#284569',
  },
  sky: {
    name: 'sky',
    base: '#66a1d4',
    tip: '#bfdcf5',
    vein: '#356c9c',
    sheen: '#e0f0ff',
    center: '#d9a626',
    centerAccent: '#456885',
  },
  violet: {
    name: 'violet',
    base: '#4e358f',
    tip: '#987ad6',
    vein: '#2c195c',
    sheen: '#cbbaf0',
    center: '#dba924',
    centerAccent: '#3c2569',
  },
  green: {
    name: 'green',
    base: '#65915b',
    tip: '#a9cc9f',
    vein: '#3d6136',
    sheen: '#d6ebd1',
    center: '#c9a632',
    centerAccent: '#405936',
  },
  burgundy: {
    name: 'burgundy',
    base: '#5e1a2e',
    tip: '#9c3a57',
    vein: '#360c18',
    sheen: '#cc7c94',
    center: '#c79726',
    centerAccent: '#3b1520',
  },
};

const DEFAULT_FALLBACK_PALETTE_KEYS = [
  'pink',
  'lavender',
  'cream',
  'yellow',
  'blue',
  'coral',
  'rose',
  'sky',
  'purple',
  'orange',
  'white',
  'gold',
];

interface FamilyMorphologyRule {
  archetype: DynamicArchetype;
  petalCount: [number, number];
  petalRows: number;
  petalLength: [number, number];
  petalWidth: [number, number];
  petalPointedness: number;
  petalCupDepth: number;
  petalCurlOut: number;
  petalRuffle: number;
  petalNotch?: boolean;
  stemHeight: [number, number];
  stemThickness: number;
  leafCount: [number, number];
  leafShape: LeafShape;
  leafArrangement: LeafArrangement;
  centerType: CenterType;
  centerRadius: number;
  tiltAngle: number;
  petalRoughness: number;
  closedAngle: number;
  openAngle: number;
  preferredPalettes: string[];
}

const FAMILY_RULES: Record<string, FamilyMorphologyRule> = {
  asteraceae: {
    archetype: 'daisy',
    petalCount: [12, 20],
    petalRows: 1,
    petalLength: [0.95, 1.28],
    petalWidth: [0.22, 0.34],
    petalPointedness: 1.55,
    petalCupDepth: 0.04,
    petalCurlOut: 0.14,
    petalRuffle: 0.01,
    stemHeight: [1.45, 1.85],
    stemThickness: 0.055,
    leafCount: [4, 7],
    leafShape: 'lance',
    leafArrangement: 'alternate',
    centerType: 'discFloret',
    centerRadius: 0.38,
    tiltAngle: 0.22,
    petalRoughness: 0.56,
    closedAngle: 0.72,
    openAngle: 1.46,
    preferredPalettes: ['yellow', 'white', 'purple', 'pink', 'orange', 'gold'],
  },
  fabaceae: {
    archetype: 'pea',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.95, 1.2],
    petalWidth: [0.58, 0.76],
    petalPointedness: 1.05,
    petalCupDepth: 0.18,
    petalCurlOut: 0.16,
    petalRuffle: 0.02,
    stemHeight: [1.45, 1.8],
    stemThickness: 0.052,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'alternate',
    centerType: 'column',
    centerRadius: 0.14,
    tiltAngle: 0.12,
    petalRoughness: 0.48,
    closedAngle: 0.32,
    openAngle: 0.88,
    preferredPalettes: ['purple', 'pink', 'yellow', 'blue', 'white', 'red'],
  },
  orchidaceae: {
    archetype: 'orchid',
    petalCount: [6, 6],
    petalRows: 2,
    petalLength: [0.9, 1.25],
    petalWidth: [0.34, 0.52],
    petalPointedness: 1.45,
    petalCupDepth: 0.1,
    petalCurlOut: 0.22,
    petalRuffle: 0.025,
    stemHeight: [1.5, 1.9],
    stemThickness: 0.046,
    leafCount: [2, 4],
    leafShape: 'lance',
    leafArrangement: 'basal',
    centerType: 'column',
    centerRadius: 0.14,
    tiltAngle: 0,
    petalRoughness: 0.38,
    closedAngle: 0.72,
    openAngle: 1.38,
    preferredPalettes: ['purple', 'pink', 'white', 'lavender', 'magenta', 'yellow'],
  },
  rosaceae: {
    archetype: 'layered',
    petalCount: [5, 8],
    petalRows: 2,
    petalLength: [0.95, 1.25],
    petalWidth: [0.76, 0.98],
    petalPointedness: 0.92,
    petalCupDepth: 0.22,
    petalCurlOut: 0.14,
    petalRuffle: 0.03,
    petalNotch: true,
    stemHeight: [1.45, 1.85],
    stemThickness: 0.06,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'alternate',
    centerType: 'stamenRing',
    centerRadius: 0.2,
    tiltAngle: 0.16,
    petalRoughness: 0.46,
    closedAngle: 0.38,
    openAngle: 1.05,
    preferredPalettes: ['pink', 'rose', 'white', 'red', 'cream', 'coral'],
  },
  lamiaceae: {
    archetype: 'spiky',
    petalCount: [5, 6],
    petalRows: 1,
    petalLength: [0.42, 0.56],
    petalWidth: [0.22, 0.3],
    petalPointedness: 1.2,
    petalCupDepth: 0.08,
    petalCurlOut: 0.12,
    petalRuffle: 0.01,
    stemHeight: [1.75, 2.25],
    stemThickness: 0.055,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'opposite',
    centerType: 'cone',
    centerRadius: 0.18,
    tiltAngle: 0.05,
    petalRoughness: 0.55,
    closedAngle: 0.4,
    openAngle: 1.05,
    preferredPalettes: ['lavender', 'purple', 'blue', 'pink', 'magenta', 'red'],
  },
  proteaceae: {
    archetype: 'bract',
    petalCount: [10, 14],
    petalRows: 2,
    petalLength: [1.15, 1.42],
    petalWidth: [0.36, 0.48],
    petalPointedness: 1.55,
    petalCupDepth: 0.12,
    petalCurlOut: 0.1,
    petalRuffle: 0.01,
    stemHeight: [1.35, 1.65],
    stemThickness: 0.095,
    leafCount: [4, 6],
    leafShape: 'lance',
    leafArrangement: 'alternate',
    centerType: 'cone',
    centerRadius: 0.56,
    tiltAngle: 0.08,
    petalRoughness: 0.6,
    closedAngle: 0.32,
    openAngle: 0.85,
    preferredPalettes: ['pink', 'orange', 'red', 'cream', 'coral', 'gold'],
  },
  apiaceae: {
    archetype: 'cluster',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.34, 0.46],
    petalWidth: [0.22, 0.3],
    petalPointedness: 1.1,
    petalCupDepth: 0.05,
    petalCurlOut: 0.08,
    petalRuffle: 0.01,
    stemHeight: [1.65, 2.05],
    stemThickness: 0.058,
    leafCount: [3, 5],
    leafShape: 'lobed',
    leafArrangement: 'basal',
    centerType: 'pistilCluster',
    centerRadius: 0.09,
    tiltAngle: 0.06,
    petalRoughness: 0.52,
    closedAngle: 0.55,
    openAngle: 1.28,
    preferredPalettes: ['white', 'cream', 'yellow', 'pink', 'green'],
  },
  araliaceae: {
    archetype: 'cluster',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.32, 0.44],
    petalWidth: [0.2, 0.28],
    petalPointedness: 1.25,
    petalCupDepth: 0.04,
    petalCurlOut: 0.08,
    petalRuffle: 0,
    stemHeight: [1.6, 1.95],
    stemThickness: 0.062,
    leafCount: [4, 5],
    leafShape: 'lobed',
    leafArrangement: 'alternate',
    centerType: 'pistilCluster',
    centerRadius: 0.09,
    tiltAngle: 0.04,
    petalRoughness: 0.5,
    closedAngle: 0.52,
    openAngle: 1.22,
    preferredPalettes: ['cream', 'white', 'green', 'yellow'],
  },
  rubiaceae: {
    archetype: 'cluster',
    petalCount: [4, 5],
    petalRows: 1,
    petalLength: [0.38, 0.5],
    petalWidth: [0.22, 0.3],
    petalPointedness: 1.35,
    petalCupDepth: 0.06,
    petalCurlOut: 0.14,
    petalRuffle: 0.01,
    stemHeight: [1.45, 1.8],
    stemThickness: 0.056,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'opposite',
    centerType: 'stamenRing',
    centerRadius: 0.09,
    tiltAngle: 0.12,
    petalRoughness: 0.46,
    closedAngle: 0.48,
    openAngle: 1.24,
    preferredPalettes: ['white', 'pink', 'red', 'coral', 'yellow'],
  },
  verbenaceae: {
    archetype: 'cluster',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.36, 0.46],
    petalWidth: [0.24, 0.32],
    petalPointedness: 1.05,
    petalCupDepth: 0.05,
    petalCurlOut: 0.12,
    petalRuffle: 0.01,
    stemHeight: [1.5, 1.85],
    stemThickness: 0.054,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'opposite',
    centerType: 'stamenRing',
    centerRadius: 0.08,
    tiltAngle: 0.1,
    petalRoughness: 0.5,
    closedAngle: 0.5,
    openAngle: 1.24,
    preferredPalettes: ['purple', 'pink', 'orange', 'yellow', 'lavender', 'red'],
  },
  apocynaceae: {
    archetype: 'star',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [1.0, 1.3],
    petalWidth: [0.46, 0.64],
    petalPointedness: 1.45,
    petalCupDepth: 0.09,
    petalCurlOut: 0.22,
    petalRuffle: 0.02,
    stemHeight: [1.45, 1.8],
    stemThickness: 0.058,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'opposite',
    centerType: 'stamenRing',
    centerRadius: 0.18,
    tiltAngle: 0.18,
    petalRoughness: 0.4,
    closedAngle: 0.52,
    openAngle: 1.38,
    preferredPalettes: ['pink', 'white', 'cream', 'magenta', 'yellow', 'purple'],
  },
  solanaceae: {
    archetype: 'bell',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.95, 1.2],
    petalWidth: [0.58, 0.72],
    petalPointedness: 1.28,
    petalCupDepth: 0.16,
    petalCurlOut: 0.24,
    petalRuffle: 0.02,
    stemHeight: [1.45, 1.8],
    stemThickness: 0.058,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'alternate',
    centerType: 'stamenRing',
    centerRadius: 0.16,
    tiltAngle: 0.34,
    petalRoughness: 0.46,
    closedAngle: 0.32,
    openAngle: 0.92,
    preferredPalettes: ['purple', 'white', 'blue', 'yellow', 'pink', 'red'],
  },
  convolvulaceae: {
    archetype: 'bell',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [1.05, 1.32],
    petalWidth: [0.7, 0.85],
    petalPointedness: 0.98,
    petalCupDepth: 0.2,
    petalCurlOut: 0.26,
    petalRuffle: 0.02,
    stemHeight: [1.4, 1.7],
    stemThickness: 0.052,
    leafCount: [3, 5],
    leafShape: 'round',
    leafArrangement: 'alternate',
    centerType: 'stamenRing',
    centerRadius: 0.15,
    tiltAngle: 0.28,
    petalRoughness: 0.4,
    closedAngle: 0.3,
    openAngle: 0.88,
    preferredPalettes: ['purple', 'blue', 'pink', 'white', 'sky'],
  },
  campanulaceae: {
    archetype: 'bell',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.95, 1.25],
    petalWidth: [0.56, 0.72],
    petalPointedness: 1.38,
    petalCupDepth: 0.18,
    petalCurlOut: 0.22,
    petalRuffle: 0.015,
    stemHeight: [1.5, 1.9],
    stemThickness: 0.048,
    leafCount: [4, 6],
    leafShape: 'lance',
    leafArrangement: 'alternate',
    centerType: 'stamenRing',
    centerRadius: 0.14,
    tiltAngle: 0.55,
    petalRoughness: 0.44,
    closedAngle: 0.28,
    openAngle: 0.82,
    preferredPalettes: ['blue', 'purple', 'lavender', 'violet', 'white'],
  },
  ericaceae: {
    archetype: 'bell',
    petalCount: [5, 6],
    petalRows: 1,
    petalLength: [0.82, 1.05],
    petalWidth: [0.5, 0.66],
    petalPointedness: 1.15,
    petalCupDepth: 0.16,
    petalCurlOut: 0.18,
    petalRuffle: 0.01,
    stemHeight: [1.45, 1.78],
    stemThickness: 0.06,
    leafCount: [5, 7],
    leafShape: 'ovate',
    leafArrangement: 'alternate',
    centerType: 'stamenRing',
    centerRadius: 0.14,
    tiltAngle: 0.42,
    petalRoughness: 0.45,
    closedAngle: 0.26,
    openAngle: 0.78,
    preferredPalettes: ['pink', 'white', 'rose', 'red', 'purple', 'magenta'],
  },
  cactaceae: {
    archetype: 'succulent',
    petalCount: [10, 14],
    petalRows: 2,
    petalLength: [0.82, 1.1],
    petalWidth: [0.36, 0.48],
    petalPointedness: 1.35,
    petalCupDepth: 0.16,
    petalCurlOut: 0.14,
    petalRuffle: 0.02,
    stemHeight: [1.1, 1.38],
    stemThickness: 0.26,
    leafCount: [0, 0],
    leafShape: 'linear',
    leafArrangement: 'basal',
    centerType: 'stamenRing',
    centerRadius: 0.22,
    tiltAngle: 0.08,
    petalRoughness: 0.36,
    closedAngle: 0.34,
    openAngle: 1.02,
    preferredPalettes: ['magenta', 'pink', 'yellow', 'orange', 'white', 'red'],
  },
  crassulaceae: {
    archetype: 'succulent',
    petalCount: [5, 6],
    petalRows: 1,
    petalLength: [0.68, 0.9],
    petalWidth: [0.32, 0.44],
    petalPointedness: 1.48,
    petalCupDepth: 0.1,
    petalCurlOut: 0.14,
    petalRuffle: 0,
    stemHeight: [1.05, 1.38],
    stemThickness: 0.09,
    leafCount: [8, 12],
    leafShape: 'round',
    leafArrangement: 'basal',
    centerType: 'pistilCluster',
    centerRadius: 0.14,
    tiltAngle: 0.08,
    petalRoughness: 0.42,
    closedAngle: 0.42,
    openAngle: 1.18,
    preferredPalettes: ['pink', 'yellow', 'cream', 'coral', 'white', 'red'],
  },
  aizoaceae: {
    archetype: 'succulent',
    petalCount: [16, 22],
    petalRows: 2,
    petalLength: [0.85, 1.12],
    petalWidth: [0.16, 0.24],
    petalPointedness: 1.68,
    petalCupDepth: 0.06,
    petalCurlOut: 0.14,
    petalRuffle: 0,
    stemHeight: [0.95, 1.2],
    stemThickness: 0.08,
    leafCount: [6, 10],
    leafShape: 'linear',
    leafArrangement: 'basal',
    centerType: 'discFloret',
    centerRadius: 0.24,
    tiltAngle: 0.12,
    petalRoughness: 0.34,
    closedAngle: 0.56,
    openAngle: 1.38,
    preferredPalettes: ['magenta', 'pink', 'orange', 'yellow', 'purple', 'white'],
  },
  brassicaceae: {
    archetype: 'star',
    petalCount: [4, 4],
    petalRows: 1,
    petalLength: [0.86, 1.12],
    petalWidth: [0.48, 0.66],
    petalPointedness: 0.96,
    petalCupDepth: 0.08,
    petalCurlOut: 0.14,
    petalRuffle: 0.02,
    stemHeight: [1.45, 1.85],
    stemThickness: 0.048,
    leafCount: [4, 6],
    leafShape: 'lobed',
    leafArrangement: 'alternate',
    centerType: 'stamenRing',
    centerRadius: 0.15,
    tiltAngle: 0.16,
    petalRoughness: 0.48,
    closedAngle: 0.58,
    openAngle: 1.34,
    preferredPalettes: ['yellow', 'white', 'purple', 'lavender', 'pink'],
  },
  geraniaceae: {
    archetype: 'radial',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.9, 1.16],
    petalWidth: [0.64, 0.84],
    petalPointedness: 0.92,
    petalCupDepth: 0.12,
    petalCurlOut: 0.16,
    petalRuffle: 0.025,
    petalNotch: true,
    stemHeight: [1.4, 1.78],
    stemThickness: 0.055,
    leafCount: [4, 6],
    leafShape: 'lobed',
    leafArrangement: 'basal',
    centerType: 'stamenRing',
    centerRadius: 0.17,
    tiltAngle: 0.18,
    petalRoughness: 0.46,
    closedAngle: 0.52,
    openAngle: 1.25,
    preferredPalettes: ['pink', 'magenta', 'purple', 'red', 'white', 'rose'],
  },
  malvaceae: {
    archetype: 'cup',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [1.15, 1.45],
    petalWidth: [0.96, 1.2],
    petalPointedness: 0.88,
    petalCupDepth: 0.22,
    petalCurlOut: 0.16,
    petalRuffle: 0.05,
    stemHeight: [1.5, 1.85],
    stemThickness: 0.068,
    leafCount: [4, 6],
    leafShape: 'lobed',
    leafArrangement: 'alternate',
    centerType: 'column',
    centerRadius: 0.16,
    tiltAngle: 0.18,
    petalRoughness: 0.44,
    closedAngle: 0.36,
    openAngle: 1.12,
    preferredPalettes: ['pink', 'red', 'coral', 'yellow', 'white', 'purple'],
  },
  passifloraceae: {
    archetype: 'star',
    petalCount: [10, 10],
    petalRows: 2,
    petalLength: [1.0, 1.22],
    petalWidth: [0.32, 0.42],
    petalPointedness: 1.5,
    petalCupDepth: 0.06,
    petalCurlOut: 0.16,
    petalRuffle: 0.015,
    stemHeight: [1.45, 1.78],
    stemThickness: 0.055,
    leafCount: [3, 5],
    leafShape: 'lobed',
    leafArrangement: 'alternate',
    centerType: 'column',
    centerRadius: 0.28,
    tiltAngle: 0.16,
    petalRoughness: 0.4,
    closedAngle: 0.62,
    openAngle: 1.44,
    preferredPalettes: ['purple', 'blue', 'white', 'red', 'magenta'],
  },
  caryophyllaceae: {
    archetype: 'star',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.9, 1.15],
    petalWidth: [0.46, 0.62],
    petalPointedness: 1.18,
    petalCupDepth: 0.08,
    petalCurlOut: 0.16,
    petalRuffle: 0.05,
    petalNotch: true,
    stemHeight: [1.5, 1.88],
    stemThickness: 0.044,
    leafCount: [4, 6],
    leafShape: 'linear',
    leafArrangement: 'opposite',
    centerType: 'stamenRing',
    centerRadius: 0.14,
    tiltAngle: 0.14,
    petalRoughness: 0.46,
    closedAngle: 0.54,
    openAngle: 1.32,
    preferredPalettes: ['pink', 'white', 'rose', 'red', 'magenta'],
  },
  gentianaceae: {
    archetype: 'star',
    petalCount: [5, 6],
    petalRows: 1,
    petalLength: [0.95, 1.24],
    petalWidth: [0.48, 0.62],
    petalPointedness: 1.45,
    petalCupDepth: 0.14,
    petalCurlOut: 0.14,
    petalRuffle: 0.01,
    stemHeight: [1.35, 1.72],
    stemThickness: 0.05,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'opposite',
    centerType: 'stamenRing',
    centerRadius: 0.15,
    tiltAngle: 0.12,
    petalRoughness: 0.4,
    closedAngle: 0.34,
    openAngle: 1.08,
    preferredPalettes: ['blue', 'violet', 'purple', 'white', 'yellow'],
  },
  primulaceae: {
    archetype: 'radial',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.82, 1.06],
    petalWidth: [0.62, 0.78],
    petalPointedness: 0.94,
    petalCupDepth: 0.1,
    petalCurlOut: 0.12,
    petalRuffle: 0.02,
    petalNotch: true,
    stemHeight: [1.28, 1.62],
    stemThickness: 0.048,
    leafCount: [5, 7],
    leafShape: 'ovate',
    leafArrangement: 'basal',
    centerType: 'stamenRing',
    centerRadius: 0.16,
    tiltAngle: 0.18,
    petalRoughness: 0.5,
    closedAngle: 0.48,
    openAngle: 1.28,
    preferredPalettes: ['yellow', 'pink', 'purple', 'red', 'cream', 'magenta'],
  },
  acanthaceae: {
    archetype: 'spiky',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.46, 0.62],
    petalWidth: [0.24, 0.32],
    petalPointedness: 1.25,
    petalCupDepth: 0.09,
    petalCurlOut: 0.12,
    petalRuffle: 0.01,
    stemHeight: [1.65, 2.1],
    stemThickness: 0.058,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'opposite',
    centerType: 'cone',
    centerRadius: 0.18,
    tiltAngle: 0.06,
    petalRoughness: 0.52,
    closedAngle: 0.38,
    openAngle: 1.0,
    preferredPalettes: ['purple', 'red', 'orange', 'pink', 'blue', 'yellow'],
  },
  plantaginaceae: {
    archetype: 'spiky',
    petalCount: [4, 5],
    petalRows: 1,
    petalLength: [0.4, 0.54],
    petalWidth: [0.2, 0.28],
    petalPointedness: 1.2,
    petalCupDepth: 0.08,
    petalCurlOut: 0.1,
    petalRuffle: 0,
    stemHeight: [1.7, 2.15],
    stemThickness: 0.052,
    leafCount: [4, 7],
    leafShape: 'lance',
    leafArrangement: 'basal',
    centerType: 'cone',
    centerRadius: 0.16,
    tiltAngle: 0.04,
    petalRoughness: 0.54,
    closedAngle: 0.36,
    openAngle: 0.96,
    preferredPalettes: ['blue', 'purple', 'pink', 'lavender', 'white', 'yellow'],
  },
  scrophulariaceae: {
    archetype: 'spiky',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.44, 0.58],
    petalWidth: [0.24, 0.32],
    petalPointedness: 1.15,
    petalCupDepth: 0.1,
    petalCurlOut: 0.12,
    petalRuffle: 0.015,
    stemHeight: [1.7, 2.15],
    stemThickness: 0.055,
    leafCount: [4, 6],
    leafShape: 'lance',
    leafArrangement: 'alternate',
    centerType: 'cone',
    centerRadius: 0.17,
    tiltAngle: 0.06,
    petalRoughness: 0.5,
    closedAngle: 0.38,
    openAngle: 1.02,
    preferredPalettes: ['purple', 'yellow', 'pink', 'orange', 'red', 'lavender'],
  },
  myrtaceae: {
    archetype: 'radial',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.68, 0.88],
    petalWidth: [0.48, 0.62],
    petalPointedness: 0.98,
    petalCupDepth: 0.12,
    petalCurlOut: 0.14,
    petalRuffle: 0.02,
    stemHeight: [1.45, 1.8],
    stemThickness: 0.068,
    leafCount: [5, 8],
    leafShape: 'lance',
    leafArrangement: 'opposite',
    centerType: 'stamenRing',
    centerRadius: 0.3,
    tiltAngle: 0.14,
    petalRoughness: 0.48,
    closedAngle: 0.54,
    openAngle: 1.32,
    preferredPalettes: ['white', 'cream', 'pink', 'red', 'yellow'],
  },
  euphorbiaceae: {
    archetype: 'bract',
    petalCount: [5, 8],
    petalRows: 1,
    petalLength: [0.85, 1.15],
    petalWidth: [0.54, 0.72],
    petalPointedness: 1.22,
    petalCupDepth: 0.08,
    petalCurlOut: 0.16,
    petalRuffle: 0.02,
    stemHeight: [1.38, 1.75],
    stemThickness: 0.072,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'alternate',
    centerType: 'pistilCluster',
    centerRadius: 0.24,
    tiltAngle: 0.12,
    petalRoughness: 0.5,
    closedAngle: 0.52,
    openAngle: 1.3,
    preferredPalettes: ['green', 'yellow', 'red', 'coral', 'cream'],
  },
  boraginaceae: {
    archetype: 'star',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.82, 1.05],
    petalWidth: [0.48, 0.62],
    petalPointedness: 1.18,
    petalCupDepth: 0.08,
    petalCurlOut: 0.14,
    petalRuffle: 0.015,
    stemHeight: [1.42, 1.75],
    stemThickness: 0.05,
    leafCount: [4, 6],
    leafShape: 'lance',
    leafArrangement: 'alternate',
    centerType: 'stamenRing',
    centerRadius: 0.16,
    tiltAngle: 0.18,
    petalRoughness: 0.5,
    closedAngle: 0.54,
    openAngle: 1.34,
    preferredPalettes: ['blue', 'sky', 'purple', 'white', 'pink'],
  },
  oleaceae: {
    archetype: 'star',
    petalCount: [4, 6],
    petalRows: 1,
    petalLength: [0.82, 1.05],
    petalWidth: [0.34, 0.46],
    petalPointedness: 1.4,
    petalCupDepth: 0.06,
    petalCurlOut: 0.16,
    petalRuffle: 0.01,
    stemHeight: [1.5, 1.85],
    stemThickness: 0.062,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'opposite',
    centerType: 'stamenRing',
    centerRadius: 0.13,
    tiltAngle: 0.16,
    petalRoughness: 0.42,
    closedAngle: 0.56,
    openAngle: 1.38,
    preferredPalettes: ['white', 'cream', 'yellow', 'lavender', 'purple'],
  },
  ranunculaceae: {
    archetype: 'cup',
    petalCount: [5, 8],
    petalRows: 2,
    petalLength: [0.98, 1.24],
    petalWidth: [0.66, 0.86],
    petalPointedness: 0.96,
    petalCupDepth: 0.22,
    petalCurlOut: 0.12,
    petalRuffle: 0.025,
    stemHeight: [1.45, 1.85],
    stemThickness: 0.052,
    leafCount: [3, 5],
    leafShape: 'lobed',
    leafArrangement: 'basal',
    centerType: 'stamenRing',
    centerRadius: 0.22,
    tiltAngle: 0.18,
    petalRoughness: 0.34,
    closedAngle: 0.36,
    openAngle: 1.04,
    preferredPalettes: ['yellow', 'white', 'purple', 'blue', 'pink', 'red'],
  },
  papaveraceae: {
    archetype: 'cup',
    petalCount: [4, 6],
    petalRows: 1,
    petalLength: [1.18, 1.45],
    petalWidth: [1.05, 1.32],
    petalPointedness: 0.88,
    petalCupDepth: 0.26,
    petalCurlOut: 0.14,
    petalRuffle: 0.065,
    stemHeight: [1.65, 2.05],
    stemThickness: 0.055,
    leafCount: [3, 4],
    leafShape: 'lobed',
    leafArrangement: 'basal',
    centerType: 'stamenRing',
    centerRadius: 0.24,
    tiltAngle: 0.22,
    petalRoughness: 0.48,
    closedAngle: 0.4,
    openAngle: 1.08,
    preferredPalettes: ['red', 'orange', 'yellow', 'blue', 'pink', 'white'],
  },
  liliaceae: {
    archetype: 'star',
    petalCount: [6, 6],
    petalRows: 2,
    petalLength: [1.22, 1.52],
    petalWidth: [0.46, 0.62],
    petalPointedness: 1.42,
    petalCupDepth: 0.14,
    petalCurlOut: 0.34,
    petalRuffle: 0.025,
    stemHeight: [1.6, 1.98],
    stemThickness: 0.06,
    leafCount: [4, 7],
    leafShape: 'lance',
    leafArrangement: 'alternate',
    centerType: 'stamenRing',
    centerRadius: 0.2,
    tiltAngle: 0.26,
    petalRoughness: 0.38,
    closedAngle: 0.38,
    openAngle: 1.15,
    preferredPalettes: ['white', 'orange', 'pink', 'yellow', 'red', 'cream'],
  },
  iridaceae: {
    archetype: 'cup',
    petalCount: [6, 6],
    petalRows: 2,
    petalLength: [1.18, 1.44],
    petalWidth: [0.56, 0.72],
    petalPointedness: 1.24,
    petalCupDepth: 0.18,
    petalCurlOut: 0.26,
    petalRuffle: 0.03,
    stemHeight: [1.32, 1.75],
    stemThickness: 0.056,
    leafCount: [6, 8],
    leafShape: 'linear',
    leafArrangement: 'basal',
    centerType: 'stamenRing',
    centerRadius: 0.18,
    tiltAngle: 0.08,
    petalRoughness: 0.42,
    closedAngle: 0.28,
    openAngle: 0.88,
    preferredPalettes: ['purple', 'violet', 'blue', 'yellow', 'orange', 'white'],
  },
  amaryllidaceae: {
    archetype: 'star',
    petalCount: [6, 6],
    petalRows: 2,
    petalLength: [1.1, 1.38],
    petalWidth: [0.46, 0.62],
    petalPointedness: 1.35,
    petalCupDepth: 0.14,
    petalCurlOut: 0.24,
    petalRuffle: 0.02,
    stemHeight: [1.55, 1.92],
    stemThickness: 0.062,
    leafCount: [4, 6],
    leafShape: 'linear',
    leafArrangement: 'basal',
    centerType: 'stamenRing',
    centerRadius: 0.22,
    tiltAngle: 0.22,
    petalRoughness: 0.4,
    closedAngle: 0.4,
    openAngle: 1.18,
    preferredPalettes: ['white', 'yellow', 'pink', 'red', 'cream', 'coral'],
  },
  nymphaeaceae: {
    archetype: 'lotus',
    petalCount: [10, 12],
    petalRows: 3,
    petalLength: [1.18, 1.48],
    petalWidth: [0.48, 0.66],
    petalPointedness: 1.45,
    petalCupDepth: 0.16,
    petalCurlOut: 0.22,
    petalRuffle: 0.015,
    stemHeight: [1.28, 1.52],
    stemThickness: 0.075,
    leafCount: [2, 2],
    leafShape: 'round',
    leafArrangement: 'basal',
    centerType: 'discFloret',
    centerRadius: 0.3,
    tiltAngle: 0,
    petalRoughness: 0.44,
    closedAngle: 0.38,
    openAngle: 1.1,
    preferredPalettes: ['pink', 'white', 'blue', 'yellow', 'cream'],
  },
  nelumbonaceae: {
    archetype: 'lotus',
    petalCount: [10, 12],
    petalRows: 3,
    petalLength: [1.2, 1.5],
    petalWidth: [0.58, 0.78],
    petalPointedness: 1.25,
    petalCupDepth: 0.18,
    petalCurlOut: 0.24,
    petalRuffle: 0.015,
    stemHeight: [1.4, 1.65],
    stemThickness: 0.078,
    leafCount: [2, 2],
    leafShape: 'round',
    leafArrangement: 'basal',
    centerType: 'discFloret',
    centerRadius: 0.34,
    tiltAngle: 0,
    petalRoughness: 0.46,
    closedAngle: 0.36,
    openAngle: 1.08,
    preferredPalettes: ['pink', 'white', 'cream', 'yellow'],
  },
  magnoliaceae: {
    archetype: 'cup',
    petalCount: [9, 12],
    petalRows: 2,
    petalLength: [1.25, 1.5],
    petalWidth: [0.62, 0.78],
    petalPointedness: 1.22,
    petalCupDepth: 0.2,
    petalCurlOut: 0.16,
    petalRuffle: 0.015,
    stemHeight: [1.55, 1.85],
    stemThickness: 0.088,
    leafCount: [4, 5],
    leafShape: 'ovate',
    leafArrangement: 'alternate',
    centerType: 'cone',
    centerRadius: 0.22,
    tiltAngle: 0.14,
    petalRoughness: 0.36,
    closedAngle: 0.3,
    openAngle: 1.04,
    preferredPalettes: ['white', 'cream', 'pink', 'magenta', 'purple'],
  },
  fagaceae: {
    archetype: 'spiky',
    petalCount: [4, 5],
    petalRows: 1,
    petalLength: [0.34, 0.44],
    petalWidth: [0.18, 0.24],
    petalPointedness: 1.2,
    petalCupDepth: 0.05,
    petalCurlOut: 0.08,
    petalRuffle: 0,
    stemHeight: [1.55, 1.9],
    stemThickness: 0.072,
    leafCount: [4, 6],
    leafShape: 'lobed',
    leafArrangement: 'alternate',
    centerType: 'cone',
    centerRadius: 0.16,
    tiltAngle: 0.1,
    petalRoughness: 0.65,
    closedAngle: 0.4,
    openAngle: 1.0,
    preferredPalettes: ['green', 'cream', 'yellow', 'gold'],
  },
  betulaceae: {
    archetype: 'spiky',
    petalCount: [4, 4],
    petalRows: 1,
    petalLength: [0.32, 0.42],
    petalWidth: [0.18, 0.24],
    petalPointedness: 1.25,
    petalCupDepth: 0.04,
    petalCurlOut: 0.06,
    petalRuffle: 0,
    stemHeight: [1.55, 1.88],
    stemThickness: 0.068,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'alternate',
    centerType: 'cone',
    centerRadius: 0.16,
    tiltAngle: 0.1,
    petalRoughness: 0.66,
    closedAngle: 0.38,
    openAngle: 0.96,
    preferredPalettes: ['cream', 'green', 'gold', 'yellow'],
  },
  anacardiaceae: {
    archetype: 'cluster',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.34, 0.44],
    petalWidth: [0.22, 0.28],
    petalPointedness: 1.15,
    petalCupDepth: 0.05,
    petalCurlOut: 0.1,
    petalRuffle: 0,
    stemHeight: [1.52, 1.86],
    stemThickness: 0.065,
    leafCount: [4, 6],
    leafShape: 'lance',
    leafArrangement: 'alternate',
    centerType: 'pistilCluster',
    centerRadius: 0.09,
    tiltAngle: 0.1,
    petalRoughness: 0.52,
    closedAngle: 0.5,
    openAngle: 1.22,
    preferredPalettes: ['cream', 'green', 'yellow', 'pink', 'white'],
  },
  sapindaceae: {
    archetype: 'cluster',
    petalCount: [4, 5],
    petalRows: 1,
    petalLength: [0.36, 0.46],
    petalWidth: [0.22, 0.3],
    petalPointedness: 1.18,
    petalCupDepth: 0.06,
    petalCurlOut: 0.1,
    petalRuffle: 0.01,
    stemHeight: [1.55, 1.9],
    stemThickness: 0.064,
    leafCount: [4, 5],
    leafShape: 'lobed',
    leafArrangement: 'opposite',
    centerType: 'stamenRing',
    centerRadius: 0.09,
    tiltAngle: 0.12,
    petalRoughness: 0.5,
    closedAngle: 0.48,
    openAngle: 1.22,
    preferredPalettes: ['cream', 'white', 'green', 'yellow', 'pink'],
  },
  rhamnaceae: {
    archetype: 'cluster',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.32, 0.42],
    petalWidth: [0.2, 0.26],
    petalPointedness: 1.2,
    petalCupDepth: 0.05,
    petalCurlOut: 0.08,
    petalRuffle: 0,
    stemHeight: [1.5, 1.84],
    stemThickness: 0.06,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'alternate',
    centerType: 'stamenRing',
    centerRadius: 0.08,
    tiltAngle: 0.1,
    petalRoughness: 0.52,
    closedAngle: 0.5,
    openAngle: 1.22,
    preferredPalettes: ['cream', 'white', 'blue', 'yellow', 'green'],
  },
  ebenaceae: {
    archetype: 'bell',
    petalCount: [4, 5],
    petalRows: 1,
    petalLength: [0.76, 0.96],
    petalWidth: [0.46, 0.6],
    petalPointedness: 1.15,
    petalCupDepth: 0.15,
    petalCurlOut: 0.18,
    petalRuffle: 0.01,
    stemHeight: [1.48, 1.8],
    stemThickness: 0.066,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'alternate',
    centerType: 'stamenRing',
    centerRadius: 0.13,
    tiltAngle: 0.42,
    petalRoughness: 0.48,
    closedAngle: 0.28,
    openAngle: 0.78,
    preferredPalettes: ['cream', 'white', 'yellow', 'green'],
  },
  moraceae: {
    archetype: 'cluster',
    petalCount: [4, 4],
    petalRows: 1,
    petalLength: [0.3, 0.4],
    petalWidth: [0.2, 0.26],
    petalPointedness: 1.1,
    petalCupDepth: 0.06,
    petalCurlOut: 0.06,
    petalRuffle: 0,
    stemHeight: [1.48, 1.82],
    stemThickness: 0.068,
    leafCount: [4, 6],
    leafShape: 'lobed',
    leafArrangement: 'alternate',
    centerType: 'pistilCluster',
    centerRadius: 0.1,
    tiltAngle: 0.08,
    petalRoughness: 0.62,
    closedAngle: 0.42,
    openAngle: 1.0,
    preferredPalettes: ['green', 'cream', 'yellow'],
  },
  cannabaceae: {
    archetype: 'spiky',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.34, 0.44],
    petalWidth: [0.2, 0.26],
    petalPointedness: 1.25,
    petalCupDepth: 0.05,
    petalCurlOut: 0.08,
    petalRuffle: 0,
    stemHeight: [1.65, 2.0],
    stemThickness: 0.06,
    leafCount: [4, 6],
    leafShape: 'lobed',
    leafArrangement: 'opposite',
    centerType: 'cone',
    centerRadius: 0.15,
    tiltAngle: 0.06,
    petalRoughness: 0.62,
    closedAngle: 0.38,
    openAngle: 0.96,
    preferredPalettes: ['green', 'cream', 'yellow'],
  },
  pittosporaceae: {
    archetype: 'star',
    petalCount: [5, 5],
    petalRows: 1,
    petalLength: [0.82, 1.08],
    petalWidth: [0.36, 0.48],
    petalPointedness: 1.32,
    petalCupDepth: 0.1,
    petalCurlOut: 0.2,
    petalRuffle: 0.01,
    stemHeight: [1.48, 1.82],
    stemThickness: 0.06,
    leafCount: [5, 7],
    leafShape: 'ovate',
    leafArrangement: 'whorled',
    centerType: 'stamenRing',
    centerRadius: 0.15,
    tiltAngle: 0.22,
    petalRoughness: 0.44,
    closedAngle: 0.44,
    openAngle: 1.18,
    preferredPalettes: ['cream', 'white', 'yellow', 'purple', 'burgundy'],
  },
  celastraceae: {
    archetype: 'cluster',
    petalCount: [4, 5],
    petalRows: 1,
    petalLength: [0.34, 0.44],
    petalWidth: [0.22, 0.28],
    petalPointedness: 1.15,
    petalCupDepth: 0.05,
    petalCurlOut: 0.08,
    petalRuffle: 0,
    stemHeight: [1.48, 1.8],
    stemThickness: 0.06,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'opposite',
    centerType: 'pistilCluster',
    centerRadius: 0.09,
    tiltAngle: 0.1,
    petalRoughness: 0.5,
    closedAngle: 0.52,
    openAngle: 1.24,
    preferredPalettes: ['green', 'cream', 'white', 'pink', 'yellow'],
  },
  capparaceae: {
    archetype: 'radial',
    petalCount: [4, 4],
    petalRows: 1,
    petalLength: [0.95, 1.22],
    petalWidth: [0.64, 0.82],
    petalPointedness: 0.96,
    petalCupDepth: 0.12,
    petalCurlOut: 0.18,
    petalRuffle: 0.03,
    stemHeight: [1.45, 1.8],
    stemThickness: 0.06,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'alternate',
    centerType: 'stamenRing',
    centerRadius: 0.28,
    tiltAngle: 0.18,
    petalRoughness: 0.44,
    closedAngle: 0.52,
    openAngle: 1.28,
    preferredPalettes: ['white', 'pink', 'cream', 'purple', 'lavender'],
  },
  polygonaceae: {
    archetype: 'cluster',
    petalCount: [5, 6],
    petalRows: 1,
    petalLength: [0.34, 0.46],
    petalWidth: [0.22, 0.3],
    petalPointedness: 1.1,
    petalCupDepth: 0.06,
    petalCurlOut: 0.08,
    petalRuffle: 0,
    stemHeight: [1.55, 1.9],
    stemThickness: 0.052,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'alternate',
    centerType: 'pistilCluster',
    centerRadius: 0.09,
    tiltAngle: 0.1,
    petalRoughness: 0.52,
    closedAngle: 0.48,
    openAngle: 1.18,
    preferredPalettes: ['pink', 'white', 'cream', 'rose', 'red'],
  },
  bromeliaceae: {
    archetype: 'spiky',
    petalCount: [6, 8],
    petalRows: 2,
    petalLength: [0.62, 0.84],
    petalWidth: [0.26, 0.34],
    petalPointedness: 1.6,
    petalCupDepth: 0.08,
    petalCurlOut: 0.16,
    petalRuffle: 0.01,
    stemHeight: [1.85, 2.3],
    stemThickness: 0.085,
    leafCount: [10, 14],
    leafShape: 'linear',
    leafArrangement: 'basal',
    centerType: 'cone',
    centerRadius: 0.22,
    tiltAngle: 0.04,
    petalRoughness: 0.46,
    closedAngle: 0.38,
    openAngle: 1.02,
    preferredPalettes: ['red', 'orange', 'yellow', 'pink', 'purple', 'gold'],
  },
  default: {
    archetype: 'radial',
    petalCount: [5, 8],
    petalRows: 1,
    petalLength: [0.95, 1.28],
    petalWidth: [0.54, 0.78],
    petalPointedness: 1.15,
    petalCupDepth: 0.14,
    petalCurlOut: 0.16,
    petalRuffle: 0.025,
    stemHeight: [1.45, 1.85],
    stemThickness: 0.058,
    leafCount: [4, 6],
    leafShape: 'ovate',
    leafArrangement: 'alternate',
    centerType: 'stamenRing',
    centerRadius: 0.2,
    tiltAngle: 0.18,
    petalRoughness: 0.48,
    closedAngle: 0.46,
    openAngle: 1.18,
    preferredPalettes: DEFAULT_FALLBACK_PALETTE_KEYS,
  },
};

const ORDER_FALLBACK_FAMILY: Record<string, string> = {
  asterales: 'asteraceae',
  fabales: 'fabaceae',
  asparagales: 'orchidaceae',
  rosales: 'rosaceae',
  lamiales: 'lamiaceae',
  proteales: 'proteaceae',
  apiales: 'apiaceae',
  gentianales: 'apocynaceae',
  solanales: 'solanaceae',
  ericales: 'ericaceae',
  caryophyllales: 'caryophyllaceae',
  brassicales: 'brassicaceae',
  geraniales: 'geraniaceae',
  malvales: 'malvaceae',
  malpighiales: 'passifloraceae',
  ranunculales: 'ranunculaceae',
  liliales: 'liliaceae',
  nymphaeales: 'nymphaeaceae',
  magnoliales: 'magnoliaceae',
  fagales: 'fagaceae',
  sapindales: 'sapindaceae',
  myrtales: 'myrtaceae',
  saxifragales: 'crassulaceae',
  boraginales: 'boraginaceae',
  poales: 'bromeliaceae',
};

const PLINTH_BY_CONTINENT: Record<string, string> = {
  Africa: '#6b6358',
  Asia: '#525b56',
  Europe: '#5e605c',
  'North America': '#635c54',
  'South America': '#4f5a51',
  Oceania: '#6a5d52',
};

const STEM_TONES = ['#385940', '#3f6348', '#46694a', '#35543e', '#4b6b4c'];
const LEAF_TONES = ['#3e6648', '#466f51', '#4c7554', '#395e44', '#507856'];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rangeInt(rng: () => number, min: number, max: number): number {
  if (max <= min) return min;
  return min + Math.floor(rng() * (max - min + 1));
}

function rangeFloat(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

const COLOR_TEXT_PATTERNS: Array<{ pattern: RegExp; key: string }> = [
  { pattern: /\b(crimson|scarlet|carmine|vermilion)\b/i, key: 'crimson' },
  { pattern: /\b(burgundy|maroon|wine-red|dark red)\b/i, key: 'burgundy' },
  { pattern: /\b(magenta|fuchsia|cerise)\b/i, key: 'magenta' },
  { pattern: /\b(lavender|lilac|mauve)\b/i, key: 'lavender' },
  { pattern: /\b(violet|indigo)\b/i, key: 'violet' },
  { pattern: /\b(sky[- ]blue|pale blue|light blue|azure|cerulean)\b/i, key: 'sky' },
  { pattern: /\b(coral|salmon|peach)\b/i, key: 'coral' },
  { pattern: /\b(gold|golden|amber)\b/i, key: 'gold' },
  { pattern: /\b(cream|ivory|off-white|creamy)\b/i, key: 'cream' },
  { pattern: /\b(purple|plum)\b/i, key: 'purple' },
  { pattern: /\b(orange|tangerine|apricot)\b/i, key: 'orange' },
  { pattern: /\b(yellow|lemon|butter)\b/i, key: 'yellow' },
  { pattern: /\b(rose|rosy|deep pink)\b/i, key: 'rose' },
  { pattern: /\b(pink|blush)\b/i, key: 'pink' },
  { pattern: /\b(blue|cobalt|sapphire)\b/i, key: 'blue' },
  { pattern: /\b(red|ruby|blood)\b/i, key: 'red' },
  { pattern: /\b(white|snow|silver)\b/i, key: 'white' },
  { pattern: /\b(green|chartreuse|lime)\b/i, key: 'green' },
];

const EPITHET_COLOR_PATTERNS: Array<{ pattern: RegExp; key: string }> = [
  { pattern: /\b(alb[au]|albid|candid|nival|nive|leuc)/i, key: 'white' },
  { pattern: /\b(lute|flav|xanth|sulfu|citrin)/i, key: 'yellow' },
  { pattern: /\b(aure|chrys)/i, key: 'gold' },
  { pattern: /\b(rubr|ruber|coccine|sanguine|punice|erythr|kermes)/i, key: 'red' },
  { pattern: /\b(purpur|porphyr)/i, key: 'purple' },
  { pattern: /\b(violace|viol[ae])/i, key: 'violet' },
  { pattern: /\b(caerule|coerule|azure|cyane)/i, key: 'blue' },
  { pattern: /\b(rose|incarnat)/i, key: 'pink' },
  { pattern: /\b(auranti)/i, key: 'orange' },
  { pattern: /\b(virid|chlor)/i, key: 'green' },
  { pattern: /\b(ochroleuc|crem)/i, key: 'cream' },
  { pattern: /\b(atropurpur|sanguin|nigric)/i, key: 'burgundy' },
];

export function extractBotanicalColorCue(input: Botanical3DInput): string | null {
  // 1. Explicit color field (e.g., from legacy Seed Flowers or user submission)
  if (input.color) {
    const normalized = input.color.trim().toLowerCase();
    if (PALETTES[normalized]) return normalized;
    for (const { pattern, key } of COLOR_TEXT_PATTERNS) {
      if (pattern.test(normalized)) return key;
    }
  }

  // 2. Latin specific epithet (high botanical signal for flower color)
  const sciParts = (input.scientificName || '').trim().split(/\s+/);
  const epithet = sciParts.slice(1).join(' ');
  if (epithet) {
    for (const { pattern, key } of EPITHET_COLOR_PATTERNS) {
      if (pattern.test(epithet)) return key;
    }
  }

  // 3. Common name (e.g., "Blue Soldier", "Goldenrod")
  if (input.commonName) {
    for (const { pattern, key } of COLOR_TEXT_PATTERNS) {
      if (pattern.test(input.commonName)) return key;
    }
  }

  // 4. Description sentences mentioning flower/petal/bloom color
  if (input.description) {
    const floralSentences = input.description
      .split(/(?<=[.!?])\s+/)
      .filter((s) => /\b(flowers?|floral|blooms?|blossoms?|petals?|florets?|corollas?|bracts?|inflorescences?)\b/i.test(s));
    const searchTarget = floralSentences.length > 0 ? floralSentences.join(' ') : '';
    if (searchTarget) {
      for (const { pattern, key } of COLOR_TEXT_PATTERNS) {
        if (pattern.test(searchTarget)) return key;
      }
    }
  }

  return null;
}

function getCameraForArchetype(
  archetype: DynamicArchetype,
  stemHeight: number
): { cameraPos: [number, number, number]; target: [number, number, number] } {
  const headY = Math.max(0.95, stemHeight);
  switch (archetype) {
    case 'spiky':
      return { cameraPos: [0.6, headY * 1.45 + 0.85, 7.0], target: [0, headY * 0.68, 0] };
    case 'lotus':
      return { cameraPos: [0.6, 4.7, 6.8], target: [0, 1.0, 0] };
    case 'cluster':
      return { cameraPos: [0.55, headY + 2.8, 6.7], target: [0, headY * 0.78, 0] };
    case 'orchid':
      return { cameraPos: [0.45, headY + 1.45, 6.2], target: [0, headY * 0.84, 0] };
    case 'pea':
      return { cameraPos: [0.52, headY + 1.85, 6.1], target: [0, headY * 0.82, 0] };
    case 'bell':
      return { cameraPos: [0.58, headY + 1.55, 6.2], target: [0, headY * 0.78, 0] };
    case 'succulent':
      return { cameraPos: [0.6, headY + 2.7, 6.5], target: [0, headY * 0.68, 0] };
    case 'bract':
      return { cameraPos: [0.6, headY + 3.0, 7.0], target: [0, headY * 0.82, 0] };
    default:
      return { cameraPos: [0.55, headY + 2.75, 6.6], target: [0, headY * 0.76, 0] };
  }
}

const resolvedCache = new Map<string, ResolvedFlower3D>();
const MAX_CACHE_SIZE = 700;

function computeCacheKey(input: Botanical3DInput): string {
  return [
    input.id || '',
    input.model3D?.assetId || '',
    input.scientificName || '',
    input.commonName || '',
    input.family || '',
    input.order || '',
    input.color || '',
    input.continent || '',
    input.country || '',
    input.customPalette
      ? `${input.customPalette.petalBase}:${input.customPalette.petalTip}:${input.customPalette.centerColor}`
      : '',
    (input.description || '').slice(0, 120),
  ].join('|');
}

export function clearDynamicFlowerCache(): void {
  resolvedCache.clear();
}

export function getDynamicFlowerCacheSize(): number {
  return resolvedCache.size;
}

export function resolveDynamicFlower3D(input: Botanical3DInput): ResolvedFlower3D {
  const cacheKey = computeCacheKey(input);
  const cached = resolvedCache.get(cacheKey);
  if (cached) return cached;

  // 1. Preserve all 12 existing dedicated procedural 3D models untouched
  const dedicatedKey =
    (input.model3D?.assetId && SPECIES_3D_SPECS[input.model3D.assetId] ? input.model3D.assetId : null) ||
    (SPECIES_3D_SPECS[input.id] ? input.id : null);

  if (dedicatedKey) {
    const dedicated = SPECIES_3D_SPECS[dedicatedKey];
    const regionLabel = [input.country, input.climate || input.continent].filter(Boolean).join(' · ');
    const resolved: ResolvedFlower3D = {
      spec: {
        ...dedicated,
        id: dedicated.id,
        commonName: input.commonName || dedicated.commonName,
        scientificName: input.scientificName || dedicated.scientificName,
        accession: input.wfoId || dedicated.accession,
        region: regionLabel || dedicated.region,
        isApproximation: false,
        sourceLabel: 'Curated 3D model',
        approximationBasis: 'Dedicated procedural botanical model matched to this species.',
      },
      isApproximation: false,
      source: 'dedicated',
      sourceLabel: 'Curated 3D model',
      approximationBasis: 'Dedicated procedural botanical model matched to this species.',
      cacheKey,
    };
    if (resolvedCache.size >= MAX_CACHE_SIZE) {
      const oldestKey = resolvedCache.keys().next().value;
      if (oldestKey) resolvedCache.delete(oldestKey);
    }
    resolvedCache.set(cacheKey, resolved);
    return resolved;
  }

  // 2. Synthesize a deterministic, botanically informed procedural approximation
  const seed = hashString(`${input.id}|${input.scientificName}|${input.family || ''}`);
  const rng = makeRng(seed);

  const familyLower = (input.family || '').trim().toLowerCase();
  const orderLower = (input.order || '').trim().toLowerCase();

  let matchedFamily: string | null = null;
  let rule: FamilyMorphologyRule = FAMILY_RULES.default;

  if (familyLower && FAMILY_RULES[familyLower]) {
    matchedFamily = input.family?.trim() || familyLower;
    rule = FAMILY_RULES[familyLower];
  } else if (orderLower && ORDER_FALLBACK_FAMILY[orderLower] && FAMILY_RULES[ORDER_FALLBACK_FAMILY[orderLower]]) {
    matchedFamily = input.order?.trim() || orderLower;
    rule = FAMILY_RULES[ORDER_FALLBACK_FAMILY[orderLower]];
  }

  const colorCue = input.customPalette
    ? input.customPalette.nearestColorName.toLowerCase()
    : extractBotanicalColorCue(input);
  const paletteKey =
    colorCue || rule.preferredPalettes[Math.floor(rng() * rule.preferredPalettes.length)] || 'pink';
  const basePalette = PALETTES[paletteKey] || PALETTES.pink;
  const palette: ColorPalette = input.customPalette
    ? {
        name: input.customPalette.nearestColorName.toLowerCase(),
        base: input.customPalette.petalBase,
        tip: input.customPalette.petalTip,
        vein: input.customPalette.petalVein,
        sheen: input.customPalette.sheenColor,
        center: input.customPalette.centerColor,
        centerAccent: input.customPalette.centerAccentColor,
      }
    : basePalette;

  const stemHeight = Number(rangeFloat(rng, rule.stemHeight[0], rule.stemHeight[1]).toFixed(2));
  const petalCount = rangeInt(rng, rule.petalCount[0], rule.petalCount[1]);
  const petalLength = Number(rangeFloat(rng, rule.petalLength[0], rule.petalLength[1]).toFixed(2));
  const petalWidth = Number(rangeFloat(rng, rule.petalWidth[0], rule.petalWidth[1]).toFixed(2));
  const leafCount = rangeInt(rng, rule.leafCount[0], rule.leafCount[1]);

  const stemColor = STEM_TONES[Math.floor(rng() * STEM_TONES.length)];
  const leafColor = LEAF_TONES[Math.floor(rng() * LEAF_TONES.length)];
  const plinthColor = (input.continent && PLINTH_BY_CONTINENT[input.continent]) || '#595a55';

  const dynamicParams: DynamicFlowerParams = {
    archetype: rule.archetype,
    petalCount,
    petalRows: rule.petalRows,
    petalLength,
    petalWidth,
    petalPointedness: rule.petalPointedness,
    petalCupDepth: rule.petalCupDepth,
    petalCurlOut: rule.petalCurlOut,
    petalRuffle: rule.petalRuffle,
    petalNotch: Boolean(rule.petalNotch),
    stemHeight,
    stemThickness: rule.stemThickness,
    stemCurve: Number(rangeFloat(rng, 0.04, 0.14).toFixed(3)),
    leafCount,
    leafLength: Number(rangeFloat(rng, 0.72, 1.08).toFixed(2)),
    leafWidth: Number(rangeFloat(rng, 0.24, 0.44).toFixed(2)),
    leafShape: rule.leafShape,
    leafArrangement: rule.leafArrangement,
    centerType: rule.centerType,
    centerColor: palette.center,
    centerAccentColor: palette.centerAccent,
    centerRadius: rule.centerRadius,
    stemColor,
    leafColor,
    plinthColor,
    tiltAngle: Number((rule.tiltAngle + rangeFloat(rng, -0.04, 0.04)).toFixed(2)),
    petalRoughness: rule.petalRoughness,
    closedAngle: rule.closedAngle,
    openAngle: rule.openAngle,
    seed,
    matchedFamily,
    colorCue,
  };

  const { cameraPos, target } = getCameraForArchetype(dynamicParams.archetype, stemHeight);

  let approximationBasis: string;
  if (input.customPalette && matchedFamily) {
    approximationBasis = `Instant 3D approximation from uploaded photo palette & ${matchedFamily} morphology`;
  } else if (input.customPalette) {
    approximationBasis = 'Instant 3D approximation from uploaded photo palette';
  } else if (matchedFamily && colorCue) {
    approximationBasis = `Procedural approximation from ${matchedFamily} morphology & ${colorCue} colour cue`;
  } else if (matchedFamily) {
    approximationBasis = `Procedural approximation from ${matchedFamily} floral morphology (palette estimated)`;
  } else if (colorCue) {
    approximationBasis = `Generic botanical approximation using ${colorCue} colour cue`;
  } else {
    approximationBasis = 'Generic botanical approximation — limited species traits available';
  }

  const regionLabel = [input.country, input.climate || input.continent].filter(Boolean).join(' · ') || 'Global record';
  const spec: Species3DSpec = {
    id: input.id || 'unknown-species',
    kind: 'dynamic',
    commonName: input.commonName || input.scientificName || 'Botanical Specimen',
    scientificName: input.scientificName || 'Species undetermined',
    accession: input.wfoId || 'FV-DYN',
    region: regionLabel,
    petalBase: palette.base,
    petalTip: palette.tip,
    petalVein: palette.vein,
    sheenColor: palette.sheen,
    cameraPos,
    target,
    defaultBloom: 0.78,
    isApproximation: true,
    sourceLabel: 'Procedural approximation',
    approximationBasis,
    dynamicParams,
  };

  const resolved: ResolvedFlower3D = {
    spec,
    isApproximation: true,
    source: 'dynamic',
    sourceLabel: 'Procedural approximation',
    approximationBasis,
    cacheKey,
  };

  if (resolvedCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = resolvedCache.keys().next().value;
    if (oldestKey) resolvedCache.delete(oldestKey);
  }
  resolvedCache.set(cacheKey, resolved);
  return resolved;
}
