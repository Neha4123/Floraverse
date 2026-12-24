import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDedupIndex,
  clampPagination,
  isAllowedExternalUrl,
  isDuplicateSpecies,
  isSafeCoordinate,
  normalizeContinent,
  normalizeLicenseLabel,
  normalizeScientificName,
  slugifySpeciesId,
} from './botanicalUtils.ts';
import type { BotanicalSpecies } from '../src/types/botanical.ts';

test('normalizeScientificName extracts canonical binomial and trims authorship', () => {
  assert.equal(normalizeScientificName('Nelumbo nucifera Gaertn.'), 'Nelumbo nucifera');
  assert.equal(normalizeScientificName('  protea   CYNAROIDES (L.) L. '), 'Protea cynaroides');
  assert.equal(slugifySpeciesId('Prunus serrulata Lindl.'), 'prunus-serrulata');
});

test('normalizeContinent maps GBIF continent enums to inhabited continents', () => {
  assert.equal(normalizeContinent('NORTH_AMERICA'), 'North America');
  assert.equal(normalizeContinent('SOUTH_AMERICA'), 'South America');
  assert.equal(normalizeContinent('OCEANIA'), 'Oceania');
  assert.equal(normalizeContinent('AUSTRALIA'), 'Oceania');
  assert.equal(normalizeContinent('AFRICA'), 'Africa');
  assert.equal(normalizeContinent('ANTARCTICA'), null);
});

test('normalizeLicenseLabel converts Creative Commons URLs into concise attribution labels', () => {
  assert.equal(
    normalizeLicenseLabel('http://creativecommons.org/publicdomain/zero/1.0/legalcode'),
    'CC0 1.0'
  );
  assert.equal(
    normalizeLicenseLabel('https://creativecommons.org/licenses/by-nc/4.0/'),
    'CC BY-NC 4.0'
  );
  assert.equal(
    normalizeLicenseLabel('http://creativecommons.org/licenses/by-sa/4.0/legalcode'),
    'CC BY-SA 4.0'
  );
});

test('isAllowedExternalUrl rejects javascript and data URLs', () => {
  assert.equal(isAllowedExternalUrl('https://upload.wikimedia.org/test.jpg'), true);
  assert.equal(isAllowedExternalUrl('/src/assets/images/flower.jpg'), true);
  assert.equal(isAllowedExternalUrl('http://insecure.example.com/img.jpg'), false);
  assert.equal(isAllowedExternalUrl('javascript:alert(1)'), false);
  assert.equal(isAllowedExternalUrl('data:image/svg+xml;base64,abc'), false);
});

test('clampPagination bounds page and pageSize safely', () => {
  assert.deepEqual(clampPagination('0', '500'), { page: 1, pageSize: 100, offset: 0 });
  assert.deepEqual(clampPagination('3', '24'), { page: 3, pageSize: 24, offset: 48 });
  assert.deepEqual(clampPagination('abc', '-5'), { page: 1, pageSize: 1, offset: 0 });
});

test('isSafeCoordinate rejects out-of-range and NaN coordinates', () => {
  assert.equal(isSafeCoordinate(27.51, 90.43), true);
  assert.equal(isSafeCoordinate(95, 10), false);
  assert.equal(isSafeCoordinate(10, Number.NaN), false);
});

test('deduplication catches matching WFO IDs, GBIF taxon keys, and normalized scientific names', () => {
  const existing: BotanicalSpecies[] = [
    {
      id: 'nelumbo-nucifera',
      wfoId: 'wfo-0000382378',
      gbifTaxonKey: 2882449,
      scientificName: 'Nelumbo nucifera',
      authorship: 'Gaertn.',
      commonName: 'Sacred Lotus',
      kingdom: 'Plantae',
      phylum: 'Angiosperms',
      order: 'Proteales',
      family: 'Nelumbonaceae',
      genus: 'Nelumbo',
      taxonomicStatus: 'accepted',
      nativeDistribution: ['India'],
      country: 'India',
      countryCode: 'IN',
      continent: 'Asia',
      continents: ['Asia'],
      latitude: 22.5,
      longitude: 88.3,
      occurrenceCount: 1200,
      description: null,
      descriptionSourceUrl: null,
      sourceUrl: 'https://wfoplantlist.org/taxon/wfo-0000382378',
      gbifSourceUrl: 'https://www.gbif.org/species/2882449',
      license: 'CC0 1.0',
      photo: null,
      model3D: { available: false, assetType: null, assetId: null },
      sources: ['WFO Plant List 2026-12'],
      importedAt: '2026-12-23T00:00:00.000Z',
      updatedAt: '2026-12-23T00:00:00.000Z',
    },
  ];
  const idx = buildDedupIndex(existing);
  assert.equal(
    isDuplicateSpecies({ wfoId: 'wfo-0000382378', gbifTaxonKey: 999, scientificName: 'Other sp' }, idx),
    true
  );
  assert.equal(
    isDuplicateSpecies({ wfoId: 'wfo-0000000001', gbifTaxonKey: 2882449, scientificName: 'Other sp' }, idx),
    true
  );
  assert.equal(
    isDuplicateSpecies({ wfoId: 'wfo-0000000002', gbifTaxonKey: 777, scientificName: 'nelumbo nucifera Gaertn.' }, idx),
    true
  );
  assert.equal(
    isDuplicateSpecies({ wfoId: 'wfo-0000000003', gbifTaxonKey: 778, scientificName: 'Rosa canina' }, idx),
    false
  );
});
