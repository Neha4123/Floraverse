import { useEffect, useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
import { ArrowRight, ExternalLink, Loader2, Search } from 'lucide-react';
import {
  CONTINENTS,
  type BotanicalSpecies,
  type SpeciesFacets,
  type SpeciesMapPoint,
} from '../types/botanical';
import { fetchSpeciesDetail, fetchSpeciesFacets, fetchSpeciesMapPoints } from '../lib/botanicalApi';
import { formatCoordinates } from '../utils/catalog';
import { SpeciesPhoto } from './SpeciesPhoto';

interface WorldAtlasViewProps {
  initialContinent?: string;
  onSelectSpecies: (species: BotanicalSpecies) => void;
}

const MAP_WIDTH = 920;
const MAP_HEIGHT = 480;

const CONTINENT_PIN_COLORS: Record<string, string> = {
  Africa: '#c46f3b',
  Asia: '#b84a62',
  Europe: '#4a7bb0',
  'North America': '#2f7a5a',
  'South America': '#8b5ea6',
  Oceania: '#b88f28',
};

export function WorldAtlasView({
  initialContinent = 'All',
  onSelectSpecies,
}: WorldAtlasViewProps) {
  const [selectedContinent, setSelectedContinent] = useState<string>(initialContinent);
  const [selectedFamily, setSelectedFamily] = useState<string>('All');
  const [queryInput, setQueryInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [facets, setFacets] = useState<SpeciesFacets>({ continents: [], countries: [], families: [] });

  const [points, setPoints] = useState<SpeciesMapPoint[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeSpecies, setActiveSpecies] = useState<BotanicalSpecies | null>(null);
  const [loadingMap, setLoadingMap] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setSelectedContinent(initialContinent);
    setSelectedId(null);
  }, [initialContinent]);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(queryInput.trim()), 250);
    return () => window.clearTimeout(t);
  }, [queryInput]);

  useEffect(() => {
    fetchSpeciesFacets()
      .then(setFacets)
      .catch(() => {
        // Non-fatal; filters remain usable
      });
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingMap(true);
    setError('');
    fetchSpeciesMapPoints(
      {
        continent: selectedContinent,
        family: selectedFamily,
        q: debouncedQ || undefined,
      },
      1500
    )
      .then((res) => {
        if (cancelled) return;
        setPoints(res.points);
        setSelectedId((prev) => {
          if (prev && res.points.some((p) => p.id === prev)) return prev;
          return res.points[0]?.id ?? null;
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load map occurrences.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMap(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedContinent, selectedFamily, debouncedQ]);

  useEffect(() => {
    if (!selectedId) {
      setActiveSpecies(null);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    fetchSpeciesDetail(selectedId)
      .then((res) => {
        if (!cancelled) setActiveSpecies(res.item);
      })
      .catch(() => {
        if (!cancelled) setActiveSpecies(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const projection = useMemo(
    () =>
      geoNaturalEarth1()
        .scale(168)
        .translate([MAP_WIDTH / 2, MAP_HEIGHT / 2 + 12]),
    []
  );
  const pathGenerator = useMemo(() => geoPath().projection(projection), [projection]);
  const countriesGeo = useMemo(() => {
    const topo = worldAtlas as unknown as Topology<{ countries: GeometryCollection }>;
    return feature(topo, topo.objects.countries);
  }, []);

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-[#e4dfd6] dark:border-[#28302b] pb-7">
        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-widest text-[#68706b] dark:text-[#939d97]">
            GBIF Occurrence Distribution
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            World flora atlas
          </h1>
          <p className="text-sm text-[#4c534f] dark:text-[#c2c8c3] max-w-2xl">
            Verified flowering plant coordinates projected across all six inhabited continents. Filter by continent, plant family, or species name, then click any pin to inspect taxonomy and attribution.
          </p>
        </div>
        <div className="font-mono text-xs text-[#68706b] dark:text-[#939d97] tabular-nums shrink-0">
          {loadingMap ? 'Mapping occurrences…' : `${points.length.toLocaleString()} mapped species`}
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter map by continent">
          <button
            type="button"
            onClick={() => setSelectedContinent('All')}
            className={`px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedContinent === 'All'
                ? 'bg-[#1f4e3d] text-white border-[#1f4e3d] dark:bg-[#79b89f] dark:text-[#0f1311] dark:border-[#79b89f]'
                : 'border-[#e4dfd6] dark:border-[#28302b] text-[#4c534f] dark:text-[#c2c8c3] hover:bg-[#f2efe9] dark:hover:bg-[#1a221d]'
            }`}
          >
            All continents
          </button>
          {CONTINENTS.map((cont) => {
            const active = selectedContinent === cont;
            const dotColor = CONTINENT_PIN_COLORS[cont];
            return (
              <button
                key={cont}
                type="button"
                onClick={() => setSelectedContinent(cont)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#1f4e3d] text-white border-[#1f4e3d] dark:bg-[#79b89f] dark:text-[#0f1311] dark:border-[#79b89f]'
                    : 'border-[#e4dfd6] dark:border-[#28302b] text-[#4c534f] dark:text-[#c2c8c3] hover:bg-[#f2efe9] dark:hover:bg-[#1a221d]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: active ? 'currentColor' : dotColor }}
                  aria-hidden="true"
                />
                {cont}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-[#68706b] dark:text-[#939d97] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Filter map pins by scientific name, common name, or country..."
              aria-label="Filter map pins"
              className="w-full h-10 pl-10 pr-4 text-xs bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] focus:outline-none focus:border-[#1f4e3d] dark:focus:border-[#79b89f]"
            />
          </div>
          <select
            value={selectedFamily}
            onChange={(e) => setSelectedFamily(e.target.value)}
            aria-label="Filter map by plant family"
            className="w-full h-10 px-3 text-xs bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] focus:outline-none focus:border-[#1f4e3d] dark:focus:border-[#79b89f]"
          >
            <option value="All">All plant families</option>
            {facets.families.slice(0, 120).map((f) => (
              <option key={f.value} value={f.value}>
                {f.value} ({f.count})
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div role="alert" className="border border-[#c98882] bg-[#fbf1f0] dark:bg-[#2a1716] p-4 text-sm text-[#7a241e] dark:text-[#f0bab5]">
          {error}
        </div>
      )}

      {/* Map + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 border border-[#e4dfd6] dark:border-[#28302b] bg-[#eef2f0] dark:bg-[#141c18] overflow-hidden relative">
          {loadingMap && (
            <div className="absolute top-3 right-3 z-10 inline-flex items-center gap-2 px-3 py-1.5 text-[11px] font-mono bg-[#faf8f4]/95 dark:bg-[#0f1311]/95 border border-[#e4dfd6] dark:border-[#28302b] text-[#4c534f] dark:text-[#c2c8c3]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading map data…
            </div>
          )}
          <svg
            viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
            className="w-full h-auto block"
            role="img"
            aria-label="Interactive world map showing GBIF occurrence locations of accepted flowering plant species"
          >
            <g>
              {countriesGeo.features.map((geo, idx) => (
                <path
                  key={geo.id ?? idx}
                  d={pathGenerator(geo) || ''}
                  className="fill-[#d7dfd7] dark:fill-[#2d3e36] stroke-[#faf8f4] dark:stroke-[#101613]"
                  strokeWidth={0.7}
                />
              ))}
            </g>

            <g>
              {points.map((pt) => {
                const coords = projection([pt.longitude, pt.latitude]);
                if (!coords) return null;
                const [cx, cy] = coords;
                const isSelected = selectedId === pt.id;
                const color = CONTINENT_PIN_COLORS[pt.continent] || '#1f4e3d';
                return (
                  <g
                    key={pt.id}
                    transform={`translate(${cx}, ${cy})`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${pt.commonName || pt.scientificName}, ${pt.country}`}
                    onClick={() => setSelectedId(pt.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(pt.id);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    {isSelected && (
                      <circle
                        r={12}
                        fill={color}
                        fillOpacity={0.28}
                        stroke={color}
                        strokeWidth={1.5}
                      />
                    )}
                    <circle
                      r={isSelected ? 6 : pt.has3DModel ? 4.8 : 3.2}
                      fill={color}
                      fillOpacity={isSelected ? 1 : 0.78}
                      className="stroke-white dark:stroke-[#0f1311]"
                      strokeWidth={isSelected ? 1.8 : 0.65}
                    />
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* Selected Species Inspector */}
        <aside className="lg:col-span-4 border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] overflow-hidden">
          {loadingDetail ? (
            <div className="p-12 flex flex-col items-center justify-center gap-2 text-xs text-[#68706b] dark:text-[#939d97]">
              <Loader2 className="w-5 h-5 animate-spin text-[#1f4e3d] dark:text-[#79b89f]" />
              Loading specimen record…
            </div>
          ) : activeSpecies ? (
            <div>
              <div className="aspect-[4/3] w-full border-b border-[#e4dfd6] dark:border-[#28302b]">
                <SpeciesPhoto species={activeSpecies} showAttribution />
              </div>
              <div className="p-5 space-y-4">
                <div>
                  <div className="font-mono text-[10px] text-[#68706b] dark:text-[#939d97] tabular-nums">
                    {activeSpecies.wfoId} · {activeSpecies.continent}
                    {activeSpecies.model3D.available ? ' · 3D available' : ''}
                  </div>
                  <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9] mt-1">
                    {activeSpecies.commonName || activeSpecies.scientificName}
                  </h2>
                  <p className="text-xs italic text-[#4c534f] dark:text-[#c2c8c3]">
                    {activeSpecies.scientificName}
                    {activeSpecies.authorship ? ` ${activeSpecies.authorship}` : ''}
                  </p>
                </div>

                <p className="text-xs text-[#4c534f] dark:text-[#c2c8c3] leading-relaxed line-clamp-3">
                  {activeSpecies.description || `Accepted Angiosperm in family ${activeSpecies.family}, genus ${activeSpecies.genus}.`}
                </p>

                <dl className="divide-y divide-[#e4dfd6] dark:divide-[#28302b] border-y border-[#e4dfd6] dark:border-[#28302b] text-xs">
                  <div className="py-2 flex justify-between gap-2">
                    <dt className="text-[#68706b] dark:text-[#939d97]">Family</dt>
                    <dd className="font-medium text-[#1a1d1b] dark:text-[#f1efe9]">{activeSpecies.family}</dd>
                  </div>
                  <div className="py-2 flex justify-between gap-2">
                    <dt className="text-[#68706b] dark:text-[#939d97]">Country</dt>
                    <dd className="font-medium text-[#1a1d1b] dark:text-[#f1efe9]">{activeSpecies.country}</dd>
                  </div>
                  {activeSpecies.latitude !== null && activeSpecies.longitude !== null && (
                    <div className="py-2 flex justify-between gap-2">
                      <dt className="text-[#68706b] dark:text-[#939d97]">Coordinates</dt>
                      <dd className="font-mono tabular-nums text-[#1a1d1b] dark:text-[#f1efe9]">
                        {formatCoordinates(activeSpecies.latitude, activeSpecies.longitude)}
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="flex items-center gap-3 text-[11px]">
                  <a
                    href={activeSpecies.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#1f4e3d] dark:text-[#79b89f] hover:underline"
                  >
                    WFO record
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  {activeSpecies.gbifSourceUrl && (
                    <a
                      href={activeSpecies.gbifSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#4c534f] dark:text-[#c2c8c3] hover:underline"
                    >
                      GBIF taxon
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onSelectSpecies(activeSpecies)}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-medium bg-[#1f4e3d] text-white hover:bg-[#183d30] dark:bg-[#79b89f] dark:text-[#0f1311] transition-colors cursor-pointer"
                >
                  Open species monograph
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-[#68706b] dark:text-[#939d97]">
              No mapped species match the current filter.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
