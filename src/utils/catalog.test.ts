import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countActiveFilters,
  EMPTY_FILTERS,
  filterFlowers,
  formatCoordinates,
  getRelatedFlowers,
  getUniqueCountries,
  summarizeRegions,
} from './catalog';
import { SEED_FLOWERS } from '../data/flowers';

test('filterFlowers returns all flowers with empty filters', () => {
  const result = filterFlowers(SEED_FLOWERS, EMPTY_FILTERS);
  assert.equal(result.length, SEED_FLOWERS.length);
});

test('filterFlowers matches scientific name case-insensitively', () => {
  const result = filterFlowers(SEED_FLOWERS, {
    ...EMPTY_FILTERS,
    search: 'meconopsis',
  });
  assert.equal(result.length, 1);
  assert.equal(result[0].commonName, 'Himalayan Blue Poppy');
});

test('filterFlowers combines country, climate, color, and type filters', () => {
  const result = filterFlowers(SEED_FLOWERS, {
    ...EMPTY_FILTERS,
    country: 'South Africa',
    climate: 'Mediterranean',
    color: 'Red',
    flowerType: 'Shrub',
  });
  assert.equal(result.length, 1);
  assert.equal(result[0].id, 'protea-cynaroides');
});

test('getUniqueCountries returns sorted deduplicated countries', () => {
  const countries = getUniqueCountries(SEED_FLOWERS);
  assert.ok(countries.includes('Japan'));
  assert.ok(countries.includes('South Africa'));
  assert.equal(countries.indexOf('South Africa'), countries.lastIndexOf('South Africa'));
  const sorted = [...countries].sort((a, b) => a.localeCompare(b));
  assert.deepEqual(countries, sorted);
});

test('countActiveFilters counts every non-default filter', () => {
  assert.equal(countActiveFilters(EMPTY_FILTERS), 0);
  assert.equal(
    countActiveFilters({
      ...EMPTY_FILTERS,
      search: 'lotus',
      climate: 'Tropical',
      color: 'Pink',
    }),
    3
  );
});

test('summarizeRegions covers all seven regions with accurate totals', () => {
  const summary = summarizeRegions(SEED_FLOWERS);
  assert.equal(summary.length, 7);
  const total = summary.reduce((sum, item) => sum + item.count, 0);
  assert.equal(total, SEED_FLOWERS.length);
});

test('getRelatedFlowers excludes target flower and respects limit', () => {
  const target = SEED_FLOWERS[0];
  const related = getRelatedFlowers(target, SEED_FLOWERS, 3);
  assert.equal(related.length, 3);
  assert.ok(related.every((f) => f.id !== target.id));
});

test('formatCoordinates formats hemispheres cleanly', () => {
  assert.equal(formatCoordinates(35.01, 135.77), '35.01° N, 135.77° E');
  assert.equal(formatCoordinates(-33.96, -118.4), '33.96° S, 118.40° W');
});
