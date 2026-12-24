import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_FLOWERS } from '../data/flowers';
import { getSpecies3DSpec, HERO_SPECIES_IDS, SPECIES_3D_SPECS } from './flowerSpecs';

test('every seed flower has a dedicated 3D botanical specification', () => {
  for (const flower of SEED_FLOWERS) {
    const spec = SPECIES_3D_SPECS[flower.id];
    assert.ok(spec, `Missing 3D spec for ${flower.id}`);
    assert.equal(spec.cameraPos.length, 3);
    assert.equal(spec.target.length, 3);
    assert.ok(spec.defaultBloom >= 0 && spec.defaultBloom <= 1);
  }
});

test('all hero featured species exist in SPECIES_3D_SPECS', () => {
  for (const id of HERO_SPECIES_IDS) {
    assert.ok(SPECIES_3D_SPECS[id], `Missing hero 3D species ${id}`);
  }
});

test('getSpecies3DSpec returns valid fallback colored spec for community submissions', () => {
  const spec = getSpecies3DSpec('community-test-flower', 'Purple');
  assert.equal(spec.kind, 'poppy');
  assert.equal(spec.petalTip, '#7448a8');
  assert.equal(spec.cameraPos.length, 3);
});
