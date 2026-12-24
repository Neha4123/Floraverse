import {
  FlowerFilters,
  FlowerSpecimen,
  Region,
  REGIONS,
} from '../types/flower';

export const EMPTY_FILTERS: FlowerFilters = {
  search: '',
  country: 'All',
  climate: 'All',
  color: 'All',
  flowerType: 'All',
  region: 'All',
};

export function filterFlowers(
  flowers: readonly FlowerSpecimen[],
  filters: FlowerFilters
): FlowerSpecimen[] {
  const query = filters.search.trim().toLowerCase();

  return flowers.filter((flower) => {
    if (query.length > 0) {
      const haystack = [
        flower.commonName,
        flower.scientificName,
        flower.family,
        flower.country,
        flower.region,
        flower.climate,
        flower.flowerType,
        flower.description,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }

    if (filters.country !== 'All' && flower.country !== filters.country) {
      return false;
    }
    if (filters.climate !== 'All' && flower.climate !== filters.climate) {
      return false;
    }
    if (filters.color !== 'All' && flower.color !== filters.color) {
      return false;
    }
    if (filters.flowerType !== 'All' && flower.flowerType !== filters.flowerType) {
      return false;
    }
    if (filters.region !== 'All' && flower.region !== filters.region) {
      return false;
    }

    return true;
  });
}

export function getUniqueCountries(flowers: readonly FlowerSpecimen[]): string[] {
  return Array.from(new Set(flowers.map((f) => f.country))).sort((a, b) =>
    a.localeCompare(b)
  );
}

export function countActiveFilters(filters: FlowerFilters): number {
  let count = 0;
  if (filters.search.trim().length > 0) count += 1;
  if (filters.country !== 'All') count += 1;
  if (filters.climate !== 'All') count += 1;
  if (filters.color !== 'All') count += 1;
  if (filters.flowerType !== 'All') count += 1;
  if (filters.region !== 'All') count += 1;
  return count;
}

export interface RegionSummary {
  region: Region;
  count: number;
  countries: string[];
  featuredName: string;
}

export function summarizeRegions(flowers: readonly FlowerSpecimen[]): RegionSummary[] {
  return REGIONS.map((region) => {
    const matches = flowers.filter((f) => f.region === region);
    const countries = Array.from(new Set(matches.map((f) => f.country))).sort();
    return {
      region,
      count: matches.length,
      countries,
      featuredName: matches[0]?.commonName ?? 'Catalog open',
    };
  });
}

export function getRelatedFlowers(
  target: FlowerSpecimen,
  allFlowers: readonly FlowerSpecimen[],
  limit = 3
): FlowerSpecimen[] {
  return allFlowers
    .filter((candidate) => candidate.id !== target.id)
    .map((candidate) => {
      let score = 0;
      if (candidate.region === target.region) score += 3;
      if (candidate.climate === target.climate) score += 2;
      if (candidate.flowerType === target.flowerType) score += 2;
      if (candidate.color === target.color) score += 1;
      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score || a.candidate.commonName.localeCompare(b.candidate.commonName))
    .slice(0, limit)
    .map((entry) => entry.candidate);
}

export function formatCoordinates(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}° ${latDir}, ${Math.abs(lng).toFixed(2)}° ${lngDir}`;
}
