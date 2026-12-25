import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Layers,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FlowerSpecimen } from '../types/flower';
import type { BotanicalSpecies } from '../types/botanical';
import { getSpecies3DSpec, HERO_SPECIES_IDS, Species3DSpec } from '../three/flowerSpecs';
import { resolveDynamicFlower3D } from '../three/dynamicFlowerProfile';
import type { ExtractedPhotoPalette } from '../three/photoTo3D';
import { detectSoftwareGl, detectWebGLSupport } from '../utils/webgl';
import { FlowerImage } from './FlowerImage';

const LazyFlower3D = lazy(() => import('./Flower3D'));

interface Flower3DViewerProps {
  variant: 'hero' | 'detail';
  theme: 'light' | 'dark';
  flower?: FlowerSpecimen;
  botanicalSpecies?: BotanicalSpecies;
  customPalette?: ExtractedPhotoPalette | null;
  allFlowers?: FlowerSpecimen[];
  initialSpeciesId?: string;
}

function ViewerLoader({ theme }: { theme: 'light' | 'dark' }) {
  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center gap-3 ${
        theme === 'dark' ? 'bg-[#141a17] text-[#939d97]' : 'bg-[#f2eee7] text-[#68706b]'
      }`}
      role="status"
      aria-live="polite"
    >
      <Loader2 className="w-6 h-6 animate-spin text-[#1f4e3d] dark:text-[#79b89f]" />
      <span className="text-xs font-mono tracking-wide">Loading 3D specimen…</span>
    </div>
  );
}

export function Flower3DViewer({
  variant,
  theme,
  flower,
  botanicalSpecies,
  customPalette = null,
  allFlowers = [],
  initialSpeciesId,
}: Flower3DViewerProps) {
  const isHero = variant === 'hero';

  const heroSpecs = useMemo(
    () => HERO_SPECIES_IDS.map((id) => getSpecies3DSpec(id)),
    []
  );

  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string>(() => {
    if (!isHero && botanicalSpecies) return botanicalSpecies.id;
    if (!isHero && flower) return flower.id;
    return initialSpeciesId && HERO_SPECIES_IDS.includes(initialSpeciesId as (typeof HERO_SPECIES_IDS)[number])
      ? initialSpeciesId
      : HERO_SPECIES_IDS[0];
  });

  // Sync detail viewer when user selects a different flower monograph
  useEffect(() => {
    if (!isHero && botanicalSpecies) {
      setSelectedSpeciesId(botanicalSpecies.id);
    } else if (!isHero && flower) {
      setSelectedSpeciesId(flower.id);
    }
  }, [isHero, botanicalSpecies, flower]);

  const activeSpec: Species3DSpec = useMemo(() => {
    if (!isHero && botanicalSpecies) {
      return resolveDynamicFlower3D({
        ...botanicalSpecies,
        customPalette,
      }).spec;
    }
    if (!isHero && flower) {
      return resolveDynamicFlower3D({
        id: flower.id,
        scientificName: flower.scientificName,
        commonName: flower.commonName,
        wfoId: flower.accessionNumber,
        family: flower.family,
        description: flower.description,
        country: flower.country,
        climate: flower.climate,
        color: flower.color,
        customPalette,
      }).spec;
    }
    return {
      ...getSpecies3DSpec(selectedSpeciesId),
      isApproximation: false,
      sourceLabel: 'Curated 3D model',
    };
  }, [isHero, botanicalSpecies, flower, customPalette, selectedSpeciesId]);

  const fallbackFlower: FlowerSpecimen | undefined = useMemo(() => {
    if (!isHero && botanicalSpecies) {
      const mappedRegion: FlowerSpecimen['region'] =
        botanicalSpecies.continent === 'Asia' ? 'East Asia' : botanicalSpecies.continent;
      const cue = (activeSpec.dynamicParams?.colorCue || '').toLowerCase();
      const mappedColor: FlowerSpecimen['color'] =
        cue === 'blue' || cue === 'sky' ? 'Blue' :
        cue === 'orange' || cue === 'coral' ? 'Orange' :
        cue === 'purple' || cue === 'lavender' || cue === 'violet' ? 'Purple' :
        cue === 'red' || cue === 'crimson' || cue === 'burgundy' ? 'Red' :
        cue === 'white' || cue === 'cream' ? 'White' :
        cue === 'yellow' || cue === 'gold' ? 'Yellow' :
        'Pink';
      return {
        id: botanicalSpecies.id,
        accessionNumber: botanicalSpecies.wfoId,
        commonName: botanicalSpecies.commonName || botanicalSpecies.scientificName,
        scientificName: botanicalSpecies.scientificName,
        family: botanicalSpecies.family,
        description: botanicalSpecies.description || '',
        country: botanicalSpecies.country,
        region: mappedRegion,
        climate: 'Temperate',
        color: mappedColor,
        flowerType: 'Perennial',
        bloomSeason: 'Seasonal',
        bloomMonths: [],
        habitat: '',
        elevation: '',
        conservationStatus: 'Least Concern',
        culturalNote: '',
        imageUrl: botanicalSpecies.photo?.url,
        plateAccentHex: activeSpec.petalTip,
        latitude: botanicalSpecies.latitude ?? 0,
        longitude: botanicalSpecies.longitude ?? 0,
      };
    }
    if (!isHero && flower) return flower;
    return allFlowers.find((f) => f.id === activeSpec.id) || allFlowers[0];
  }, [isHero, botanicalSpecies, flower, allFlowers, activeSpec.id, activeSpec.dynamicParams?.colorCue, activeSpec.petalTip]);

  const [bloom, setBloom] = useState<number>(activeSpec.defaultBloom);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [controlsOpen, setControlsOpen] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'3d' | 'plate'>('3d');
  const [webglState, setWebglState] = useState<'checking' | 'supported' | 'unsupported'>('checking');
  const [isSoftwareGl, setIsSoftwareGl] = useState<boolean>(false);
  const [zoomAction, setZoomAction] = useState<{ seq: number; factor: number }>({
    seq: 0,
    factor: 1,
  });
  const [resetSeq, setResetSeq] = useState<number>(0);

  useEffect(() => {
    const supported = detectWebGLSupport();
    if (!supported) {
      setWebglState('unsupported');
      return;
    }
    setIsSoftwareGl(detectSoftwareGl());
    setWebglState('supported');
  }, []);

  useEffect(() => {
    setBloom(activeSpec.defaultBloom);
    setViewMode('3d');
  }, [activeSpec.id, activeSpec.defaultBloom]);

  const triggerZoom = (factor: number) => {
    setZoomAction((prev) => ({ seq: prev.seq + 1, factor }));
  };

  const triggerReset = () => {
    setBloom(activeSpec.defaultBloom);
    setResetSeq((s) => s + 1);
  };

  const showFallback = webglState === 'unsupported' || viewMode === 'plate';

  return (
    <div
      className={`relative w-full overflow-hidden border border-[#e4dfd6] dark:border-[#28302b] flex flex-col ${
        isHero ? 'min-h-[400px] sm:min-h-[470px] lg:min-h-[530px] h-full' : ''
      } ${theme === 'dark' ? 'bg-[#141a17]' : 'bg-[#f2eee7]'}`}
      data-testid="flower-3d-viewport"
      data-model={activeSpec.id}
      data-bloom={bloom.toFixed(2)}
      data-mode={showFallback ? 'fallback' : 'webgl'}
      data-source={activeSpec.isApproximation ? 'approximation' : 'dedicated'}
      data-archetype={activeSpec.dynamicParams?.archetype || activeSpec.kind}
    >
      {/* Top plate header bar — keeps the WebGL canvas 100% unobstructed */}
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#faf8f4] dark:bg-[#0f1311] border-b border-[#e4dfd6] dark:border-[#28302b]">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className="font-serif text-sm sm:text-[15px] font-medium text-[#1a1d1b] dark:text-[#f1efe9] truncate">
              {activeSpec.commonName}
            </span>
            <span className="font-mono text-[10px] text-[#68706b] dark:text-[#939d97] tabular-nums shrink-0">
              {activeSpec.accession}
            </span>
            {!isHero && (
              <span
                title={activeSpec.approximationBasis || activeSpec.sourceLabel}
                className={`text-[10px] font-mono px-1.5 py-0.5 border shrink-0 ${
                  activeSpec.isApproximation
                    ? 'border-[#d6cec0] dark:border-[#39423c] text-[#5c5548] dark:text-[#c7c0b2] bg-[#f4f0e8] dark:bg-[#19201c]'
                    : 'border-[#b9d4c7] dark:border-[#355a4a] text-[#1f4e3d] dark:text-[#79b89f] bg-[#edf5f1] dark:bg-[#15241d]'
                }`}
              >
                {activeSpec.isApproximation ? 'Approximation' : 'Curated 3D'}
              </span>
            )}
          </div>
          <p className="text-[11px] italic text-[#4c534f] dark:text-[#c2c8c3] truncate">
            {activeSpec.scientificName} · {activeSpec.region}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isHero && webglState === 'supported' && fallbackFlower && (
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === '3d' ? 'plate' : '3d'))}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium bg-transparent text-[#1a1d1b] dark:text-[#f1efe9] border border-[#e4dfd6] dark:border-[#28302b] hover:border-[#1f4e3d] dark:hover:border-[#79b89f] transition-colors cursor-pointer"
              aria-label={viewMode === '3d' ? 'View reference plate' : 'Return to 3D model'}
            >
              {viewMode === '3d' ? (
                <>
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Plate</span>
                </>
              ) : (
                <>
                  <Layers className="w-3.5 h-3.5" />
                  <span>3D Model</span>
                </>
              )}
            </button>
          )}

          {!showFallback && (
            <button
              type="button"
              onClick={() => setControlsOpen((o) => !o)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-transparent text-[#4c534f] dark:text-[#c2c8c3] hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] border border-[#e4dfd6] dark:border-[#28302b] transition-colors cursor-pointer"
              aria-expanded={controlsOpen}
              aria-label={controlsOpen ? 'Hide controls' : 'Show controls'}
            >
              <span className="hidden sm:inline">{controlsOpen ? 'Hide controls' : 'Show controls'}</span>
              {controlsOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* WebGL Canvas or Static Fallback */}
      <div
        className={`relative w-full ${
          isHero ? 'flex-1 min-h-[260px]' : 'h-[300px] sm:h-[340px] shrink-0'
        }`}
      >
        {webglState === 'checking' ? (
          <ViewerLoader theme={theme} />
        ) : showFallback ? (
          <div className="w-full h-full relative">
            {fallbackFlower ? (
              <FlowerImage flower={fallbackFlower} />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-[#68706b] dark:text-[#939d97]">
                Interactive 3D view requires WebGL support.
              </div>
            )}
            {webglState === 'unsupported' && (
              <div className="absolute top-3 left-3 px-2.5 py-1 text-[11px] font-mono bg-[#faf8f4]/95 dark:bg-[#0f1311]/94 text-[#4c534f] dark:text-[#c2c8c3] border border-[#e4dfd6] dark:border-[#28302b]">
                WebGL unavailable · Reference plate
              </div>
            )}
          </div>
        ) : (
          <Suspense fallback={<ViewerLoader theme={theme} />}>
            <LazyFlower3D
              spec={activeSpec}
              bloom={bloom}
              autoRotate={autoRotate}
              isSoftwareGl={isSoftwareGl}
              theme={theme}
              zoomAction={zoomAction}
              resetSeq={resetSeq}
              onContextLost={() => setWebglState('unsupported')}
            />
          </Suspense>
        )}
      </div>

      {/* Collapsible bottom dock (solid translucent, zero backdrop-blur) */}
      {!showFallback && controlsOpen && (
        <div className="bg-[#faf8f4]/96 dark:bg-[#0f1311]/95 border-t border-[#e4dfd6] dark:border-[#28302b] px-3.5 py-2.5 space-y-2.5">
          {/* Species switcher only in Hero conservatory mode */}
          {isHero && (
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Select 3D botanical specimen"
            >
              {heroSpecs.map((item) => {
                const selected = item.id === activeSpec.id;
                const shortLabel = item.commonName
                  .replace('Yoshino Cherry Blossom', 'Cherry Blossom')
                  .replace('Himalayan Blue Poppy', 'Blue Poppy');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedSpeciesId(item.id)}
                    aria-pressed={selected}
                    className={`px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      selected
                        ? 'bg-[#1f4e3d] border-[#1f4e3d] text-white dark:bg-[#79b89f] dark:border-[#79b89f] dark:text-[#0f1311]'
                        : 'bg-transparent border-[#e4dfd6] dark:border-[#28302b] text-[#4c534f] dark:text-[#c2c8c3] hover:border-[#1f4e3d] dark:hover:border-[#79b89f]'
                    }`}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>
          )}

          {/* Bloom + Zoom / Rotation / Reset toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2.5 text-[11px] text-[#4c534f] dark:text-[#c2c8c3] min-w-[155px] flex-1 max-w-[260px]">
              <span className="font-medium shrink-0">Bloom</span>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.02}
                value={bloom}
                onChange={(e) => setBloom(Number(e.target.value))}
                aria-label="Adjust petal bloom openness"
                className="w-full accent-[#1f4e3d] dark:accent-[#79b89f] cursor-pointer"
              />
              <span className="font-mono tabular-nums text-[10px] w-8 text-right shrink-0">
                {Math.round(bloom * 100)}%
              </span>
            </label>

            <div className="flex items-center gap-1" role="group" aria-label="3D viewer camera controls">
              <button
                type="button"
                onClick={() => triggerZoom(0.8)}
                aria-label="Zoom in"
                title="Zoom in"
                className="w-8 h-8 inline-flex items-center justify-center border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] hover:border-[#1f4e3d] dark:hover:border-[#79b89f] transition-colors cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => triggerZoom(1.25)}
                aria-label="Zoom out"
                title="Zoom out"
                className="w-8 h-8 inline-flex items-center justify-center border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] hover:border-[#1f4e3d] dark:hover:border-[#79b89f] transition-colors cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setAutoRotate((r) => !r)}
                aria-label={autoRotate ? 'Pause rotation' : 'Resume rotation'}
                aria-pressed={autoRotate}
                title={autoRotate ? 'Pause idle rotation' : 'Resume idle rotation'}
                className={`w-8 h-8 inline-flex items-center justify-center border transition-colors cursor-pointer ${
                  autoRotate
                    ? 'border-[#1f4e3d] text-[#1f4e3d] dark:border-[#79b89f] dark:text-[#79b89f]'
                    : 'border-[#e4dfd6] dark:border-[#28302b] text-[#4c534f] dark:text-[#c2c8c3]'
                }`}
              >
                {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={triggerReset}
                aria-label="Reset camera"
                title="Reset view"
                className="w-8 h-8 inline-flex items-center justify-center border border-[#e4dfd6] dark:border-[#28302b] text-[#4c534f] dark:text-[#c2c8c3] hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] hover:border-[#1f4e3d] dark:hover:border-[#79b89f] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#68706b] dark:text-[#939d97]">
            <span className="hidden sm:inline">
              Drag 360° · Scroll/pinch to zoom
            </span>
            {activeSpec.isApproximation && activeSpec.approximationBasis && (
              <span className="text-[#5c5548] dark:text-[#c7c0b2]">
                {activeSpec.approximationBasis}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
