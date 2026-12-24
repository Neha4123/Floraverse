export const REGIONS = [
  'East Asia',
  'South Asia',
  'Europe',
  'North America',
  'South America',
  'Africa',
  'Oceania',
] as const;

export const CLIMATES = [
  'Tropical',
  'Subtropical',
  'Temperate',
  'Mediterranean',
  'Alpine',
  'Arid',
] as const;

export const COLORS = [
  'Pink',
  'Red',
  'Blue',
  'Yellow',
  'Orange',
  'Purple',
  'White',
] as const;

export const FLOWER_TYPES = [
  'Tree Blossom',
  'Shrub',
  'Aquatic',
  'Perennial',
  'Wildflower',
  'Bulb',
  'Orchid',
] as const;

export const CONSERVATION_STATUSES = [
  'Least Concern',
  'Near Threatened',
  'Vulnerable',
  'Endangered',
  'Cultivated',
] as const;

export type Region = (typeof REGIONS)[number];
export type Climate = (typeof CLIMATES)[number];
export type FlowerColor = (typeof COLORS)[number];
export type FlowerType = (typeof FLOWER_TYPES)[number];
export type ConservationStatus = (typeof CONSERVATION_STATUSES)[number];
export type SubmissionStatus = 'pending' | 'needs_correction' | 'approved' | 'rejected';

export type BotanicalPlateMotif =
  | 'edelweiss'
  | 'orchid'
  | 'strelitzia'
  | 'waratah'
  | 'puya'
  | 'blueLotus';

export interface FlowerSpecimen {
  id: string;
  accessionNumber: string;
  commonName: string;
  scientificName: string;
  family: string;
  description: string;
  country: string;
  region: Region;
  climate: Climate;
  color: FlowerColor;
  flowerType: FlowerType;
  bloomSeason: string;
  bloomMonths: number[]; // 1-12
  habitat: string;
  elevation: string;
  conservationStatus: ConservationStatus;
  culturalNote: string;
  imageUrl?: string;
  model3DUrl?: string;
  plateMotif?: BotanicalPlateMotif;
  plateAccentHex?: string;
  latitude: number;
  longitude: number;
  source?: 'curated' | 'community';
  createdBy?: string;
}

export interface FlowerSubmission {
  id: string;
  commonName: string;
  scientificName: string;
  family: string;
  description: string;
  country: string;
  region: Region;
  climate: Climate;
  color: FlowerColor;
  flowerType: FlowerType;
  locationName: string;
  imageUrl: string;
  model3DUrl?: string;
  latitude: number;
  longitude: number;
  status: SubmissionStatus;
  submittedBy: string;
  submitterName: string;
  reviewNotes?: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
  isLocalDemo?: boolean;
}

export type UserRole = 'user' | 'member' | 'admin';
export type AccountStatus = 'active' | 'suspended';

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  bio?: string;
  location?: string;
  photoURL?: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  severity: 'info' | 'warning' | 'security';
  createdAt: string;
  source?: 'firestore' | 'server';
}

export interface SiteSettingsRecord {
  siteName: string;
  requireEmailVerification: boolean;
  autoApproveSubmissions: boolean;
  allowUser3DUploads: boolean;
  maxPhotoSizeMB: number;
  maxModelSizeMB: number;
  announcement: string;
  defaultImportBatchSize: number;
  categories?: string[];
  flowerTypes?: string[];
  updatedAt: string;
  updatedBy: string;
}

export interface FlowerFilters {
  search: string;
  country: string;
  climate: string;
  color: string;
  flowerType: string;
  region: string;
}

export type AppRoute =
  | 'home'
  | 'encyclopedia'
  | 'atlas'
  | 'detail'
  | 'submit'
  | 'profile'
  | 'login'
  | 'admin'
  | 'privacy'
  | 'terms'
  | 'contact'
  | 'not-found';

export const COLOR_SWATCHES: Record<FlowerColor, string> = {
  Pink: '#d98ca3',
  Red: '#b8423e',
  Blue: '#4b86b8',
  Yellow: '#c9a12d',
  Orange: '#cf742c',
  Purple: '#7a59a8',
  White: '#e6e4de',
};
