import test from 'node:test';
import assert from 'node:assert/strict';
import { extractFloralPaletteFromPixels } from './photoTo3D';
import { resolveDynamicFlower3D, clearDynamicFlowerCache } from './dynamicFlowerProfile';

function createSyntheticFlowerImage(
  petalRgb: [number, number, number],
  centerRgb: [number, number, number],
  bgRgb: [number, number, number] = [40, 90, 42]
) {
  const width = 40;
  const height = 40;
  const data = new Uint8ClampedArray(width * height * 4);
  const cx = width / 2;
  const cy = height / 2;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dist = Math.hypot(x - cx, y - cy);
      const idx = (y * width + x) * 4;
      const rgb = dist < 5 ? centerRgb : dist < 14 ? petalRgb : bgRgb;
      data[idx] = rgb[0];
      data[idx + 1] = rgb[1];
      data[idx + 2] = rgb[2];
      data[idx + 3] = 255;
    }
  }
  return { data, width, height };
}

test('extractFloralPaletteFromPixels extracts vivid petal and distinct center colors while ignoring green background', () => {
  const { data, width, height } = createSyntheticFlowerImage([228, 120, 32], [110, 40, 12]);
  const palette = extractFloralPaletteFromPixels(data, width, height);

  assert.ok(palette, 'Expected non-null extracted palette');
  assert.equal(palette.nearestColorName, 'Orange');
  assert.equal(palette.usedFoliageFallback, false);
  assert.match(palette.petalBase, /^#[0-9a-f]{6}$/i);
  assert.match(palette.petalTip, /^#[0-9a-f]{6}$/i);
  assert.match(palette.centerColor, /^#[0-9a-f]{6}$/i);
});

test('extractFloralPaletteFromPixels detects purple and white blossoms accurately', () => {
  const purpleImg = createSyntheticFlowerImage([124, 62, 184], [220, 175, 42]);
  const purplePalette = extractFloralPaletteFromPixels(purpleImg.data, purpleImg.width, purpleImg.height);
  assert.ok(purplePalette);
  assert.equal(purplePalette.nearestColorName, 'Purple');

  const whiteImg = createSyntheticFlowerImage([246, 245, 240], [218, 165, 32]);
  const whitePalette = extractFloralPaletteFromPixels(whiteImg.data, whiteImg.width, whiteImg.height);
  assert.ok(whitePalette);
  assert.equal(whitePalette.nearestColorName, 'White');
});

test('resolveDynamicFlower3D applies custom photo-extracted palette and labels basis clearly', () => {
  clearDynamicFlowerCache();
  const { data, width, height } = createSyntheticFlowerImage([205, 42, 62], [235, 190, 45]);
  const palette = extractFloralPaletteFromPixels(data, width, height);
  assert.ok(palette);

  const resolved = resolveDynamicFlower3D({
    id: 'uploaded-red-rose-preview',
    scientificName: 'Rosa unknown',
    commonName: 'Garden Rose',
    family: 'Rosaceae',
    customPalette: palette,
  });

  assert.equal(resolved.isApproximation, true);
  assert.equal(resolved.spec.petalBase, palette.petalBase);
  assert.equal(resolved.spec.petalTip, palette.petalTip);
  assert.equal(resolved.spec.dynamicParams?.centerColor, palette.centerColor);
  assert.match(resolved.approximationBasis, /uploaded photo palette/i);
});
