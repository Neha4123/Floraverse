import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { AppRoute } from '../types/flower';
import type { BotanicalSpecies, BotanicalStats } from '../types/botanical';
import { fetchBotanicalStats, fetchSpeciesPage } from '../lib/botanicalApi';
import { SpeciesPhoto } from './SpeciesPhoto';
import { Flower3DViewer } from './Flower3DViewer';
import { TiltFlowerCard } from './TiltFlowerCard';
import { FlowerLogo } from './FlowerLogo';

interface HomeViewProps {
  theme: 'light' | 'dark';
  onNavigate: (route: AppRoute) => void;
  onSelectSpecies: (species: BotanicalSpecies) => void;
  onSelectContinent: (continent: string) => void;
}

export function HomeView({
  theme,
  onNavigate,
  onSelectSpecies,
  onSelectContinent,
}: HomeViewProps) {
  const [stats, setStats] = useState<BotanicalStats | null>(null);
  const [featured, setFeatured] = useState<BotanicalSpecies[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchBotanicalStats()
      .then((s) => {
        if (!cancelled) setStats(s);
      })
      .catch(() => {
        // Non-fatal; summary numbers populate when API responds
      });

    fetchSpeciesPage({ hasPhoto: 'true', has3D: 'true', sort: 'name_asc', page: 1, pageSize: 6 })
      .then(async (res) => {
        if (cancelled) return;
        if (res.items.length >= 6) {
          setFeatured(res.items.slice(0, 6));
          return;
        }
        const extra = await fetchSpeciesPage({
          hasPhoto: 'true',
          sort: 'recent',
          page: 1,
          pageSize: 6,
        });
        if (!cancelled) {
          const seen = new Set(res.items.map((x) => x.id));
          setFeatured([...res.items, ...extra.items.filter((x) => !seen.has(x.id))].slice(0, 6));
        }
      })
      .catch(() => {
        // Non-fatal
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 pt-7 sm:pt-14 pb-8 space-y-16 sm:space-y-20">
      {/* Split Hero: Editorial headline + Interactive 3D botanical viewport */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        <div className="lg:col-span-5 flex flex-col justify-between py-1 sm:py-2 space-y-7 sm:space-y-10">
          <div className="space-y-6">
            <p className="inline-flex items-start sm:items-center gap-2 text-xs font-mono tracking-widest uppercase text-[#68706b] dark:text-[#939d97] leading-relaxed">
              <FlowerLogo size={16} className="mt-[2px] sm:mt-0" />
              <span>Floraverse · World Flora Online · GBIF Atlas</span>
            </p>
            <h1 className="font-serif text-[clamp(2.35rem,4.2vw,3.85rem)] font-medium leading-[1.08] tracking-tight text-[#1a1d1b] dark:text-[#f1efe9]">
              Discover the living flora of every latitude
            </h1>
            <p className="text-base leading-relaxed text-[#4c534f] dark:text-[#c2c8c3] max-w-md">
              Explore accepted flowering plant species verified against World Flora Online, map native GBIF occurrences across six continents, and inspect optional 3D botanical models alongside licensed photographs.
            </p>

            <div className="flex flex-wrap items-center gap-5 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('encyclopedia')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium bg-[#1f4e3d] text-white hover:bg-[#183d30] dark:bg-[#79b89f] dark:text-[#0f1311] dark:hover:bg-[#9bc0b0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Explore encyclopedia
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('atlas')}
                className="text-sm font-medium text-[#1a1d1b] dark:text-[#f1efe9] border-b border-[#b9b2a7] dark:border-[#3e4842] hover:border-[#1f4e3d] dark:hover:border-[#79b89f] pb-0.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Open world atlas
              </button>
            </div>
          </div>

          <div className="border-t border-[#e4dfd6] dark:border-[#28302b] pt-5 flex items-start justify-between gap-6 text-xs text-[#68706b] dark:text-[#939d97]">
            <div>
              <div className="font-medium text-[#1a1d1b] dark:text-[#f1efe9]">Interactive 3D conservatory</div>
              <p className="mt-1 leading-relaxed">
                Drag to rotate 360°, zoom for petal-vein detail, or adjust bloom openness. Verified optional 3D models are linked directly to accepted World Flora Online species records.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex">
          <Flower3DViewer
            variant="hero"
            theme={theme}
            initialSpeciesId="nelumbo-nucifera"
          />
        </div>
      </section>

      {/* Live Indexed Database Summary Strip */}
      <section
        className="border-y border-[#e4dfd6] dark:border-[#28302b] py-7 grid grid-cols-2 md:grid-cols-4 gap-8"
        aria-label="Global botanical archive summary"
      >
        <div>
          <div className="font-serif text-3xl font-medium text-[#1a1d1b] dark:text-[#f1efe9] tabular-nums">
            {stats ? stats.totalSpecies.toLocaleString() : '—'}
          </div>
          <div className="mt-1 text-xs text-[#68706b] dark:text-[#939d97]">Indexed Angiosperms</div>
        </div>
        <div>
          <div className="font-serif text-3xl font-medium text-[#1a1d1b] dark:text-[#f1efe9] tabular-nums">
            {stats ? stats.countriesCovered.toLocaleString() : '—'}
          </div>
          <div className="mt-1 text-xs text-[#68706b] dark:text-[#939d97]">Countries covered</div>
        </div>
        <div>
          <div className="font-serif text-3xl font-medium text-[#1a1d1b] dark:text-[#f1efe9] tabular-nums">
            {stats ? stats.photosAvailable.toLocaleString() : '—'}
          </div>
          <div className="mt-1 text-xs text-[#68706b] dark:text-[#939d97]">Verified photographs</div>
        </div>
        <div>
          <div className="font-serif text-3xl font-medium text-[#1a1d1b] dark:text-[#f1efe9] tabular-nums">
            {stats ? stats.models3DAvailable.toLocaleString() : '—'}
          </div>
          <div className="mt-1 text-xs text-[#68706b] dark:text-[#939d97]">Optional 3D models</div>
        </div>
      </section>

      {/* Featured Verified Specimens */}
      {featured.length > 0 && (
        <section className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div className="space-y-2">
              <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                Featured verified species
              </h2>
              <p className="text-sm text-[#4c534f] dark:text-[#c2c8c3] max-w-lg">
                Accepted species cross-referenced between World Flora Online 2026-12 and GBIF occurrences with licensed photography and optional 3D geometry.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('encyclopedia')}
              className="text-sm font-medium text-[#1f4e3d] dark:text-[#79b89f] hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              Browse all {stats ? stats.totalSpecies.toLocaleString() : ''} species
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10">
            {featured.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => onSelectSpecies(sp)}
                className="group text-left flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f4e3d]"
              >
                <TiltFlowerCard className="aspect-[4/3] w-full overflow-hidden border border-[#e4dfd6] dark:border-[#28302b]">
                  <SpeciesPhoto species={sp} imgClassName="group-hover:scale-[1.03]" />
                </TiltFlowerCard>
                <div className="pt-4 space-y-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-serif text-lg font-medium text-[#1a1d1b] dark:text-[#f1efe9] group-hover:text-[#1f4e3d] dark:group-hover:text-[#79b89f] transition-colors truncate">
                      {sp.commonName || sp.scientificName}
                    </h3>
                    <span className="font-mono text-[10px] text-[#68706b] dark:text-[#939d97] tabular-nums shrink-0">
                      {sp.wfoId}
                    </span>
                  </div>
                  <p className="text-xs italic text-[#4c534f] dark:text-[#c2c8c3] truncate">
                    {sp.scientificName} · {sp.family}
                  </p>
                  <p className="text-xs text-[#68706b] dark:text-[#939d97] pt-0.5 truncate">
                    {sp.country} · {sp.continent}
                    {sp.model3D.available ? ' · Curated 3D' : ''}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Continental Exploration Index */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 border-t border-[#e4dfd6] dark:border-[#28302b] pt-14">
        <div className="lg:col-span-4 space-y-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            Explore by continent
          </h2>
          <p className="text-sm leading-relaxed text-[#4c534f] dark:text-[#c2c8c3]">
            Select any inhabited continent to open the interactive world atlas filtered to verified GBIF occurrence records.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('submit')}
            className="text-sm font-medium text-[#1f4e3d] dark:text-[#79b89f] border-b border-[#1f4e3d] dark:border-[#79b89f] pb-0.5 cursor-pointer"
          >
            Contribute a regional sighting
          </button>
        </div>

        <div className="lg:col-span-8 divide-y divide-[#e4dfd6] dark:divide-[#28302b] border-y border-[#e4dfd6] dark:border-[#28302b]">
          {(stats?.byContinent || []).map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => onSelectContinent(item.value)}
              className="w-full py-4 px-2 flex items-center justify-between gap-4 text-left hover:bg-[#f2efe9] dark:hover:bg-[#171e1a] transition-colors cursor-pointer group"
            >
              <div className="font-serif text-lg text-[#1a1d1b] dark:text-[#f1efe9] group-hover:text-[#1f4e3d] dark:group-hover:text-[#79b89f] transition-colors">
                {item.value}
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <span className="font-mono text-xs text-[#4c534f] dark:text-[#c2c8c3] tabular-nums">
                  {item.count.toLocaleString()} {item.count === 1 ? 'species' : 'species'}
                </span>
                <ArrowRight className="w-4 h-4 text-[#68706b] dark:text-[#939d97] group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
