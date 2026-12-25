import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { BotanicalSpecies } from '../types/botanical';
import { SPECIES_3D_SPECS } from './flowerSpecs';
import {
  clearDynamicFlowerCache,
  extractBotanicalColorCue,
  getDynamicFlowerCacheSize,
  resolveDynamicFlower3D,
} from './dynamicFlowerProfile';

const HEX_RE = /^#[0-9a-f]{6}$/i;

function loadAllSpecies(): BotanicalSpecies[] {
  const filePath = path.resolve(process.cwd(), 'data/species.json');
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as BotanicalSpecies[];
}

test('all 12 dedicated species preserve their exact curated 3D specs', () => {
  clearDynamicFlowerCache();
  const entries = Object.values(SPECIES_3D_SPECS);
  assert.equal(entries.length, 12);

  for (const dedicated of entries) {
    const resolved = resolveDynamicFlower3D({
      id: dedicated.id,
      scientificName: dedicated.scientificName,
      commonName: dedicated.commonName,
      model3D: { available: true, assetType: 'procedural', assetId: dedicated.id },
    });
    assert.equal(resolved.source, 'dedicated');
    assert.equal(resolved.isApproximation, false);
    assert.equal(resolved.spec.kind, dedicated.kind);
    assert.equal(resolved.spec.petalBase, dedicated.petalBase);
    assert.equal(resolved.spec.petalTip, dedicated.petalTip);
    assert.equal(resolved.sourceLabel, 'Curated 3D model');
  }
});

test('all 523 species in data/species.json resolve to valid 3D profiles without errors', () => {
  clearDynamicFlowerCache();
  const allSpecies = loadAllSpecies();
  assert.ok(allSpecies.length >= 523, `Expected >= 523 species, got ${allSpecies.length}`);

  let dedicatedCount = 0;
  let dynamicCount = 0;
  const archetypesSeen = new Set<string>();

  for (const sp of allSpecies) {
    const resolved = resolveDynamicFlower3D(sp);
    assert.ok(resolved.spec.id, `Missing id for ${sp.scientificName}`);
    assert.match(resolved.spec.petalBase, HEX_RE, `Invalid petalBase for ${sp.id}`);
    assert.match(resolved.spec.petalTip, HEX_RE, `Invalid petalTip for ${sp.id}`);
    assert.match(resolved.spec.petalVein, HEX_RE, `Invalid petalVein for ${sp.id}`);
    assert.match(resolved.spec.sheenColor, HEX_RE, `Invalid sheenColor for ${sp.id}`);
    assert.equal(resolved.spec.cameraPos.length, 3);
    assert.equal(resolved.spec.target.length, 3);
    assert.ok(
      resolved.spec.cameraPos.every((n) => Number.isFinite(n)),
      `Non-finite cameraPos for ${sp.id}`
    );
    assert.ok(resolved.spec.defaultBloom >= 0 && resolved.spec.defaultBloom <= 1);
    assert.ok(resolved.approximationBasis.length > 10);

    if (resolved.source === 'dedicated') {
      dedicatedCount += 1;
      assert.equal(resolved.isApproximation, false);
    } else {
      dynamicCount += 1;
      assert.equal(resolved.isApproximation, true);
      assert.equal(resolved.spec.kind, 'dynamic');
      const p = resolved.spec.dynamicParams;
      assert.ok(p, `Missing dynamicParams for ${sp.id}`);
      assert.ok(p.petalCount >= 3 && p.petalCount <= 24, `Out-of-range petalCount for ${sp.id}: ${p.petalCount}`);
      assert.ok(p.stemHeight >= 0.8 && p.stemHeight <= 2.5, `Out-of-range stemHeight for ${sp.id}`);
      assert.ok(p.petalLength > 0.2 && p.petalLength < 2.0, `Out-of-range petalLength for ${sp.id}`);
      assert.ok(p.petalWidth > 0.1 && p.petalWidth < 1.6, `Out-of-range petalWidth for ${sp.id}`);
      assert.match(p.centerColor, HEX_RE);
      assert.match(p.centerAccentColor, HEX_RE);
      assert.match(p.stemColor, HEX_RE);
      assert.match(p.leafColor, HEX_RE);
      assert.match(p.plinthColor, HEX_RE);
      archetypesSeen.add(p.archetype);
    }
  }

  assert.ok(dedicatedCount >= 10, `Expected >= 10 dedicated models, got ${dedicatedCount}`);
  assert.ok(dynamicCount >= 500, `Expected >= 500 dynamic models, got ${dynamicCount}`);
  assert.ok(
    archetypesSeen.size >= 8,
    `Expected diverse botanical archetypes (>= 8), got ${Array.from(archetypesSeen).join(', ')}`
  );
  assert.ok(getDynamicFlowerCacheSize() > 0);
});

test('non-dedicated family sample (25+ distinct families) produces distinct botanical morphologies', () => {
  clearDynamicFlowerCache();
  const allSpecies = loadAllSpecies();
  const seenFamilies = new Set<string>();
  const sample: BotanicalSpecies[] = [];

  for (const sp of allSpecies) {
    if (SPECIES_3D_SPECS[sp.id]) continue;
    if (!seenFamilies.has(sp.family)) {
      seenFamilies.add(sp.family);
      sample.push(sp);
    }
    if (sample.length >= 30) break;
  }

  assert.ok(sample.length >= 25);
  const archetypes = new Set<string>();
  for (const sp of sample) {
    const resolved = resolveDynamicFlower3D(sp);
    assert.equal(resolved.isApproximation, true);
    assert.ok(resolved.spec.dynamicParams);
    archetypes.add(resolved.spec.dynamicParams.archetype);
  }
  assert.ok(archetypes.size >= 5, `Expected varied archetypes across 30 families, got ${Array.from(archetypes)}`);
});

test('resolution is deterministic and cached across repeated calls', () => {
  clearDynamicFlowerCache();
  const sampleInput = {
    id: 'test-asteraceae-flower',
    scientificName: 'Helianthus annuus',
    commonName: 'Common Sunflower',
    family: 'Asteraceae',
    description: 'Produces large bright yellow flower heads.',
    continent: 'North America',
  };

  const first = resolveDynamicFlower3D(sampleInput);
  const sizeAfterFirst = getDynamicFlowerCacheSize();
  const second = resolveDynamicFlower3D(sampleInput);

  assert.equal(first, second, 'Repeated lookup should hit cache and return same object');
  assert.equal(getDynamicFlowerCacheSize(), sizeAfterFirst);
  assert.equal(first.spec.dynamicParams?.archetype, 'daisy');
  assert.equal(first.spec.dynamicParams?.colorCue, 'yellow');
  assert.equal(first.isApproximation, true);
});

test('extractBotanicalColorCue detects explicit colors, Latin epithets, common names, and floral sentences', () => {
  assert.equal(
    extractBotanicalColorCue({ id: 'a', scientificName: 'Rosa unknown', color: 'Purple' }),
    'purple'
  );
  assert.equal(
    extractBotanicalColorCue({ id: 'b', scientificName: 'Nymphaea alba' }),
    'white'
  );
  assert.equal(
    extractBotanicalColorCue({ id: 'c', scientificName: 'Iris caerulea' }),
    'blue'
  );
  assert.equal(
    extractBotanicalColorCue({ id: 'd', scientificName: 'Coleus kirkii', commonName: 'Blue Soldier' }),
    'blue'
  );
  assert.equal(
    extractBotanicalColorCue({
      id: 'e',
      scientificName: 'Exampleus genericus',
      description: 'It grows in rocky hills. The small fragrant flowers have crimson petals in spring.',
    }),
    'crimson'
  );
  assert.equal(
    extractBotanicalColorCue({
      id: 'f',
      scientificName: 'Exampleus genericus',
      description: 'A shrub with dark green leaves found in coastal dunes.',
    }),
    null
  );
});

test('future/GBIF/user-submitted unknown species with minimal metadata fall back transparently', () => {
  clearDynamicFlowerCache();
  const futureSpecies = resolveDynamicFlower3D({
    id: 'gbif-future-999999',
    scientificName: 'Novusflora mystery',
  });

  assert.equal(futureSpecies.source, 'dynamic');
  assert.equal(futureSpecies.isApproximation, true);
  assert.equal(futureSpecies.spec.kind, 'dynamic');
  assert.equal(futureSpecies.sourceLabel, 'Procedural approximation');
  assert.match(futureSpecies.approximationBasis, /Generic botanical approximation/i);
  assert.ok(futureSpecies.spec.dynamicParams);
});
