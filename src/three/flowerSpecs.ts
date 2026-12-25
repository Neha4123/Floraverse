import type { DynamicFlowerParams } from './dynamicFlowerProfile';

export type Species3DKind =
  | 'lotus'
  | 'poppy'
  | 'protea'
  | 'sakura'
  | 'californiaPoppy'
  | 'crocus'
  | 'edelweiss'
  | 'orchid'
  | 'strelitzia'
  | 'waratah'
  | 'puya'
  | 'blueLotus'
  | 'dynamic';

export interface Species3DSpec {
  id: string;
  kind: Species3DKind;
  commonName: string;
  scientificName: string;
  accession: string;
  region: string;
  petalBase: string;
  petalTip: string;
  petalVein: string;
  sheenColor: string;
  cameraPos: [number, number, number];
  target: [number, number, number];
  defaultBloom: number;
  isApproximation?: boolean;
  sourceLabel?: string;
  approximationBasis?: string;
  dynamicParams?: DynamicFlowerParams;
}

export const SPECIES_3D_SPECS: Record<string, Species3DSpec> = {
  'nelumbo-nucifera': {
    id: 'nelumbo-nucifera',
    kind: 'lotus',
    commonName: 'Sacred Lotus',
    scientificName: 'Nelumbo nucifera',
    accession: 'FV-003',
    region: 'South Asia · Aquatic',
    petalBase: '#f7e4ea',
    petalTip: '#cb6890',
    petalVein: '#a2436b',
    sheenColor: '#f5bfd3',
    cameraPos: [0.6, 5.1, 7.4],
    target: [0, 1.05, 0],
    defaultBloom: 0.78,
  },
  'meconopsis-betonicifolia': {
    id: 'meconopsis-betonicifolia',
    kind: 'poppy',
    commonName: 'Himalayan Blue Poppy',
    scientificName: 'Meconopsis betonicifolia',
    accession: 'FV-004',
    region: 'Bhutan · Alpine',
    petalBase: '#3c80c4',
    petalTip: '#9ed3f5',
    petalVein: '#23548c',
    sheenColor: '#c7e8fc',
    cameraPos: [0.5, 4.9, 8.2],
    target: [0, 1.48, 0],
    defaultBloom: 0.76,
  },
  'protea-cynaroides': {
    id: 'protea-cynaroides',
    kind: 'protea',
    commonName: 'King Protea',
    scientificName: 'Protea cynaroides',
    accession: 'FV-002',
    region: 'South Africa · Fynbos',
    petalBase: '#e4c2c4',
    petalTip: '#b43b49',
    petalVein: '#7e1d2a',
    sheenColor: '#f7cbd0',
    cameraPos: [0.6, 4.8, 7.6],
    target: [0, 1.35, 0],
    defaultBloom: 0.72,
  },
  'prunus-serrulata': {
    id: 'prunus-serrulata',
    kind: 'sakura',
    commonName: 'Yoshino Cherry Blossom',
    scientificName: 'Prunus serrulata',
    accession: 'FV-001',
    region: 'Japan · Temperate',
    petalBase: '#fcf1f4',
    petalTip: '#e8a8be',
    petalVein: '#cf829d',
    sheenColor: '#ffdce8',
    cameraPos: [0.5, 3.8, 6.2],
    target: [0, 1.4, 0],
    defaultBloom: 0.8,
  },
  'eschscholzia-californica': {
    id: 'eschscholzia-californica',
    kind: 'californiaPoppy',
    commonName: 'California Poppy',
    scientificName: 'Eschscholzia californica',
    accession: 'FV-005',
    region: 'United States · Mediterranean',
    petalBase: '#e87918',
    petalTip: '#ffbe2e',
    petalVein: '#c4520c',
    sheenColor: '#ffd97d',
    cameraPos: [0.5, 4.3, 6.4],
    target: [0, 1.25, 0],
    defaultBloom: 0.78,
  },
  'crocus-sativus': {
    id: 'crocus-sativus',
    kind: 'crocus',
    commonName: 'Saffron Crocus',
    scientificName: 'Crocus sativus',
    accession: 'FV-006',
    region: 'Greece · Mediterranean',
    petalBase: '#6b429c',
    petalTip: '#b48ce0',
    petalVein: '#462370',
    sheenColor: '#d9c2f5',
    cameraPos: [0.55, 4.1, 6.2],
    target: [0, 1.2, 0],
    defaultBloom: 0.7,
  },
  'leontopodium-nivale': {
    id: 'leontopodium-nivale',
    kind: 'edelweiss',
    commonName: 'Alpine Edelweiss',
    scientificName: 'Leontopodium nivale',
    accession: 'FV-007',
    region: 'Switzerland · Alpine',
    petalBase: '#e6e4de',
    petalTip: '#f9f8f4',
    petalVein: '#a8a69e',
    sheenColor: '#ffffff',
    cameraPos: [0.5, 4.6, 6.4],
    target: [0, 1.2, 0],
    defaultBloom: 0.85,
  },
  'dendrophylax-lindenii': {
    id: 'dendrophylax-lindenii',
    kind: 'orchid',
    commonName: 'Ghost Orchid',
    scientificName: 'Dendrophylax lindenii',
    accession: 'FV-008',
    region: 'Cuba · Tropical',
    petalBase: '#e8f0e8',
    petalTip: '#ffffff',
    petalVein: '#9db8a4',
    sheenColor: '#edf7ef',
    cameraPos: [0.4, 3.0, 6.4],
    target: [0, 1.45, 0],
    defaultBloom: 0.82,
  },
  'strelitzia-reginae': {
    id: 'strelitzia-reginae',
    kind: 'strelitzia',
    commonName: 'Bird of Paradise',
    scientificName: 'Strelitzia reginae',
    accession: 'FV-009',
    region: 'South Africa · Subtropical',
    petalBase: '#cf6818',
    petalTip: '#f5a524',
    petalVein: '#994309',
    sheenColor: '#ffd485',
    cameraPos: [0.7, 3.5, 6.8],
    target: [0.15, 1.65, 0],
    defaultBloom: 0.75,
  },
  'telopea-speciosissima': {
    id: 'telopea-speciosissima',
    kind: 'waratah',
    commonName: 'New South Wales Waratah',
    scientificName: 'Telopea speciosissima',
    accession: 'FV-010',
    region: 'Australia · Temperate',
    petalBase: '#8c1f24',
    petalTip: '#d94545',
    petalVein: '#611115',
    sheenColor: '#f29b9b',
    cameraPos: [0.55, 4.4, 6.6],
    target: [0, 1.3, 0],
    defaultBloom: 0.78,
  },
  'puya-raimondii': {
    id: 'puya-raimondii',
    kind: 'puya',
    commonName: 'Queen of the Andes',
    scientificName: 'Puya raimondii',
    accession: 'FV-011',
    region: 'Peru · Alpine',
    petalBase: '#c29e29',
    petalTip: '#f0d86e',
    petalVein: '#8a6f17',
    sheenColor: '#faeba0',
    cameraPos: [0.6, 3.6, 7.6],
    target: [0, 1.85, 0],
    defaultBloom: 0.8,
  },
  'nymphaea-caerulea': {
    id: 'nymphaea-caerulea',
    kind: 'blueLotus',
    commonName: 'Blue Lotus of the Nile',
    scientificName: 'Nymphaea caerulea',
    accession: 'FV-012',
    region: 'Egypt · Arid',
    petalBase: '#e4eef7',
    petalTip: '#4d82ba',
    petalVein: '#2c5987',
    sheenColor: '#b7d7f5',
    cameraPos: [0.6, 4.9, 6.8],
    target: [0, 1.0, 0],
    defaultBloom: 0.8,
  },
};

export const HERO_SPECIES_IDS = [
  'nelumbo-nucifera',
  'meconopsis-betonicifolia',
  'protea-cynaroides',
  'prunus-serrulata',
  'crocus-sativus',
] as const;

export function getSpecies3DSpec(flowerId: string, fallbackColor?: string): Species3DSpec {
  const existing = SPECIES_3D_SPECS[flowerId];
  if (existing) return existing;

  const colorPalette: Record<string, { base: string; tip: string; vein: string }> = {
    Pink: { base: '#f7e4ea', tip: '#d16d96', vein: '#a3446c' },
    Red: { base: '#e0a2a2', tip: '#b83232', vein: '#7a1919' },
    Blue: { base: '#b8d7f2', tip: '#3675b5', vein: '#1d4c7d' },
    Yellow: { base: '#faf0b4', tip: '#cfa21d', vein: '#94700c' },
    Orange: { base: '#f7cf9e', tip: '#d9691e', vein: '#94400a' },
    Purple: { base: '#d9c6ed', tip: '#7448a8', vein: '#4a2575' },
    White: { base: '#efede8', tip: '#ffffff', vein: '#b5b2a8' },
  };
  const palette = (fallbackColor && colorPalette[fallbackColor]) || colorPalette.Pink;

  return {
    id: flowerId,
    kind: 'poppy',
    commonName: 'Botanical Specimen',
    scientificName: 'Flora incognita',
    accession: 'FC',
    region: 'Community Record',
    petalBase: palette.base,
    petalTip: palette.tip,
    petalVein: palette.vein,
    sheenColor: palette.base,
    cameraPos: [0.5, 4.6, 7.2],
    target: [0, 1.35, 0],
    defaultBloom: 0.78,
  };
}
