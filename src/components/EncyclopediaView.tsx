import { useCallback, useEffect, useState } from 'react';
import { Bookmark, Loader2, RotateCcw, Search } from 'lucide-react';
import {
  CONTINENTS,
  type BotanicalSpecies,
  type SpeciesFacets,
  type SpeciesQueryParams,
} from '../types/botanical';
import { fetchSpeciesPage } from '../lib/botanicalApi';
import { SpeciesPhoto } from './SpeciesPhoto';
import { TiltFlowerCard } from './TiltFlowerCard';

interface EncyclopediaViewProps {
  initialContinent?: string;
  onSelectSpecies: (species: BotanicalSpecies) => void;
  favorites: string[];
  onToggleFavorite: (speciesId: string) => void;
}

const PAGE_SIZE = 24;

export function EncyclopediaView({
  initialContinent = 'All',
  onSelectSpecies,
  favorites,
  onToggleFavorite,
}: EncyclopediaViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [continent, setContinent] = useState<string>(initialContinent);
  const [country, setCountry] = useState<string>('All');
  const [family, setFamily] = useState<string>('All');
  const [hasPhoto, setHasPhoto] = useState<'all' | 'true' | 'false'>('all');
  const [has3D, setHas3D] = useState<'all' | 'true' | 'false'>('all');
  const [sort, setSort] = useState<SpeciesQueryParams['sort']>('name_asc');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<BotanicalSpecies[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [facets, setFacets] = useState<SpeciesFacets>({
    continents: [],
    countries: [],
    families: [],
  });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  // Keep continent synchronized if user navigated from homepage region index
  useEffect(() => {
    setContinent(initialContinent);
    setPage(1);
  }, [initialContinent]);

  // Debounce free-text search to avoid excessive API calls while typing
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadPage = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError('');
      try {
        const res = await fetchSpeciesPage(
          {
            q: debouncedQuery || undefined,
            continent,
            country,
            family,
            hasPhoto,
            has3D,
            sort,
            page: targetPage,
            pageSize: PAGE_SIZE,
          },
          !append && targetPage === 1 && facets.families.length === 0
        );
        setItems((prev) => (append ? [...prev, ...res.items] : res.items));
        setTotal(res.total);
        setTotalPages(res.totalPages);
        setHasMore(res.hasMore);
        setPage(res.page);
        if (res.facets) setFacets(res.facets);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load species records from the botanical database.'
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [debouncedQuery, continent, country, family, hasPhoto, has3D, sort, facets.families.length]
  );

  useEffect(() => {
    void loadPage(1, false);
  }, [debouncedQuery, continent, country, family, hasPhoto, has3D, sort]);

  const activeFilterCount =
    (debouncedQuery ? 1 : 0) +
    (continent !== 'All' ? 1 : 0) +
    (country !== 'All' ? 1 : 0) +
    (family !== 'All' ? 1 : 0) +
    (hasPhoto !== 'all' ? 1 : 0) +
    (has3D !== 'all' ? 1 : 0);

  const resetAll = () => {
    setSearchInput('');
    setDebouncedQuery('');
    setContinent('All');
    setCountry('All');
    setFamily('All');
    setHasPhoto('all');
    setHas3D('all');
    setSort('name_asc');
    setPage(1);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-10 space-y-9">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-[#e4dfd6] dark:border-[#28302b] pb-7">
        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-widest text-[#68706b] dark:text-[#939d97]">
            World Flora Online · GBIF Index
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            Flowering plant encyclopedia
          </h1>
          <p className="text-sm text-[#4c534f] dark:text-[#c2c8c3] max-w-2xl">
            Browse accepted Angiosperm species verified against World Flora Online Plant List 2026-12 and geolocated through GBIF occurrence records across all inhabited continents.
          </p>
        </div>
        <div className="font-mono text-xs text-[#68706b] dark:text-[#939d97] tabular-nums shrink-0">
          {loading ? 'Querying index…' : `Showing ${items.length} of ${total.toLocaleString()} species`}
        </div>
      </div>

      {/* Server-side Search & Faceted Filters */}
      <section className="space-y-4" aria-label="Botanical database filters">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="sm:col-span-2 lg:col-span-2 relative">
            <label htmlFor="species-search" className="sr-only">
              Search scientific name, common name, country, continent, or family
            </label>
            <Search className="w-4 h-4 text-[#68706b] dark:text-[#939d97] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="species-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search scientific name, common name, country, or family..."
              className="w-full h-11 pl-10 pr-4 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] placeholder:text-[#868e89] focus:outline-none focus:border-[#1f4e3d] dark:focus:border-[#79b89f]"
            />
          </div>

          <div>
            <label htmlFor="filter-country" className="sr-only">
              Filter by country
            </label>
            <select
              id="filter-country"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] focus:outline-none focus:border-[#1f4e3d] dark:focus:border-[#79b89f]"
            >
              <option value="All">All countries</option>
              {facets.countries.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.value} ({b.count})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-family" className="sr-only">
              Filter by plant family
            </label>
            <select
              id="filter-family"
              value={family}
              onChange={(e) => setFamily(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] focus:outline-none focus:border-[#1f4e3d] dark:focus:border-[#79b89f]"
            >
              <option value="All">All plant families</option>
              {facets.families.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.value} ({b.count})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-sort" className="sr-only">
              Sort species
            </label>
            <select
              id="filter-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as SpeciesQueryParams['sort'])}
              className="w-full h-11 px-3 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] focus:outline-none focus:border-[#1f4e3d] dark:focus:border-[#79b89f]"
            >
              <option value="name_asc">Scientific name (A–Z)</option>
              <option value="name_desc">Scientific name (Z–A)</option>
              <option value="family_asc">Plant family (A–Z)</option>
              <option value="recent">Recently updated</option>
            </select>
          </div>
        </div>

        {/* Continent & Media Availability Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by continent">
            <button
              type="button"
              onClick={() => setContinent('All')}
              className={`px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                continent === 'All'
                  ? 'bg-[#1f4e3d] text-white border-[#1f4e3d] dark:bg-[#79b89f] dark:text-[#0f1311] dark:border-[#79b89f]'
                  : 'border-[#e4dfd6] dark:border-[#28302b] text-[#4c534f] dark:text-[#c2c8c3] hover:border-[#b5aea2] dark:hover:border-[#414c46]'
              }`}
            >
              All continents
            </button>
            {CONTINENTS.map((cont) => {
              const selected = continent === cont;
              const bucket = facets.continents.find((b) => b.value === cont);
              return (
                <button
                  key={cont}
                  type="button"
                  onClick={() => setContinent(selected ? 'All' : cont)}
                  className={`px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    selected
                      ? 'bg-[#1f4e3d] text-white border-[#1f4e3d] dark:bg-[#79b89f] dark:text-[#0f1311] dark:border-[#79b89f]'
                      : 'border-[#e4dfd6] dark:border-[#28302b] text-[#4c534f] dark:text-[#c2c8c3] hover:border-[#b5aea2] dark:hover:border-[#414c46]'
                  }`}
                >
                  {cont}
                  {bucket ? ` (${bucket.count})` : ''}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#4c534f] dark:text-[#c2c8c3]">
              <input
                type="checkbox"
                checked={hasPhoto === 'true'}
                onChange={(e) => setHasPhoto(e.target.checked ? 'true' : 'all')}
                className="accent-[#1f4e3d] dark:accent-[#79b89f]"
              />
              Has verified photo
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#4c534f] dark:text-[#c2c8c3] ml-2">
              <input
                type="checkbox"
                checked={has3D === 'true'}
                onChange={(e) => setHas3D(e.target.checked ? 'true' : 'all')}
                className="accent-[#1f4e3d] dark:accent-[#79b89f]"
              />
              Curated 3D model
            </label>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetAll}
                className="ml-2 inline-flex items-center gap-1 font-medium text-[#1f4e3d] dark:text-[#79b89f] hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset ({activeFilterCount})
              </button>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="border border-[#c98882] bg-[#fbf1f0] dark:bg-[#2a1716] p-4 text-sm text-[#7a241e] dark:text-[#f0bab5]"
        >
          {error}
        </div>
      )}

      {/* Results Grid */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-sm text-[#68706b] dark:text-[#939d97]">
          <Loader2 className="w-6 h-6 animate-spin text-[#1f4e3d] dark:text-[#79b89f]" />
          Loading verified botanical records…
        </div>
      ) : items.length === 0 ? (
        <div className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] py-16 px-6 text-center space-y-4">
          <h2 className="font-serif text-2xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            No matching species found
          </h2>
          <p className="text-sm text-[#4c534f] dark:text-[#c2c8c3] max-w-md mx-auto">
            Try clearing a continent, country, or plant family filter, or search using a broader genus or binomial.
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reset all filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10">
            {items.map((sp) => {
              const isSaved = favorites.includes(sp.id);
              const heading = sp.commonName || sp.scientificName;
              return (
                <article key={sp.id} className="flex flex-col group">
                  <TiltFlowerCard className="relative aspect-[4/3] w-full overflow-hidden border border-[#e4dfd6] dark:border-[#28302b]">
                    <button
                      type="button"
                      onClick={() => onSelectSpecies(sp)}
                      className="w-full h-full block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1f4e3d]"
                      aria-label={`View monograph for ${sp.scientificName}`}
                    >
                      <SpeciesPhoto species={sp} imgClassName="group-hover:scale-[1.03]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(sp.id)}
                      aria-label={isSaved ? `Remove ${sp.scientificName} from saved` : `Save ${sp.scientificName}`}
                      aria-pressed={isSaved}
                      className={`absolute top-3 right-3 w-9 h-9 inline-flex items-center justify-center border transition-colors cursor-pointer ${
                        isSaved
                          ? 'bg-[#1f4e3d] border-[#1f4e3d] text-white dark:bg-[#79b89f] dark:border-[#79b89f] dark:text-[#0f1311]'
                          : 'bg-[#faf8f4]/92 border-[#e4dfd6] text-[#4c534f] hover:text-[#1a1d1b] dark:bg-[#0f1311]/90 dark:border-[#28302b] dark:text-[#c2c8c3]'
                      }`}
                    >
                      <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
                    </button>
                  </TiltFlowerCard>

                  <div className="pt-4 space-y-1 flex-1 flex flex-col">
                    <div className="flex items-baseline justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectSpecies(sp)}
                        className="font-serif text-lg font-medium text-left text-[#1a1d1b] dark:text-[#f1efe9] hover:text-[#1f4e3d] dark:hover:text-[#79b89f] transition-colors cursor-pointer truncate"
                      >
                        {heading}
                      </button>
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
                    <p className="text-sm text-[#4c534f] dark:text-[#c2c8c3] leading-relaxed line-clamp-2 pt-1">
                      {sp.description || `Accepted species in genus ${sp.genus}, family ${sp.family} (World Flora Online ${sp.wfoId}).`}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Server-side Pagination / Lazy Load Controls */}
          <div className="border-t border-[#e4dfd6] dark:border-[#28302b] pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs font-mono text-[#68706b] dark:text-[#939d97] tabular-nums">
              Page {page} of {totalPages} · {items.length} loaded of {total.toLocaleString()} indexed records
            </p>
            <div className="flex items-center gap-3">
              {hasMore && (
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void loadPage(page + 1, true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#1f4e3d] text-white hover:bg-[#183d30] dark:bg-[#79b89f] dark:text-[#0f1311] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                  Load more species
                </button>
              )}
              {page > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    void loadPage(1, false);
                  }}
                  className="px-4 py-2.5 text-xs font-medium border border-[#e4dfd6] dark:border-[#28302b] text-[#4c534f] dark:text-[#c2c8c3] hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer"
                >
                  Back to page 1
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
