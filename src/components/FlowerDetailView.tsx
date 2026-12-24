import { useEffect, useState } from 'react';
import { ArrowLeft, Bookmark, Box, Columns2, ExternalLink, Image as ImageIcon, Loader2, MapPin } from 'lucide-react';
import type { BotanicalSpecies, LiveOccurrenceSummary } from '../types/botanical';
import { fetchSpeciesDetail, fetchSpeciesOccurrences, trackAnalyticsEvent } from '../lib/botanicalApi';
import { formatCoordinates } from '../utils/catalog';
import { SpeciesPhoto } from './SpeciesPhoto';
import { Flower3DViewer } from './Flower3DViewer';
import { TiltFlowerCard } from './TiltFlowerCard';

interface FlowerDetailViewProps {
  speciesId: string;
  initialSpecies?: BotanicalSpecies | null;
  theme: 'light' | 'dark';
  isSaved: boolean;
  onToggleFavorite: (speciesId: string) => void;
  onBack: () => void;
  onSelectSpecies: (species: BotanicalSpecies) => void;
}

type ViewMode = '2d' | '3d' | 'both';

export function FlowerDetailView({
  speciesId,
  initialSpecies = null,
  theme,
  isSaved,
  onToggleFavorite,
  onBack,
  onSelectSpecies,
}: FlowerDetailViewProps) {
  const [species, setSpecies] = useState<BotanicalSpecies | null>(initialSpecies);
  const [related, setRelated] = useState<BotanicalSpecies[]>([]);
  const [loading, setLoading] = useState(!initialSpecies || initialSpecies.id !== speciesId);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('2d');
  const [occurrences, setOccurrences] = useState<LiveOccurrenceSummary | null>(null);
  const [occLoading, setOccLoading] = useState(false);
  const [occError, setOccError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchSpeciesDetail(speciesId)
      .then((res) => {
        if (cancelled) return;
        setSpecies(res.item);
        setRelated(res.related);
        setViewMode(res.item.model3D.available ? '3d' : '2d');
        trackAnalyticsEvent({
          eventType: 'flower_view',
          label: res.item.commonName || res.item.scientificName,
          country: res.item.country,
          continent: res.item.continent,
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load species monograph.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [speciesId]);

  useEffect(() => {
    if (!species || species.id !== speciesId || typeof species.gbifTaxonKey !== 'number') {
      setOccurrences(null);
      setOccError('');
      return;
    }
    let cancelled = false;
    setOccLoading(true);
    setOccError('');
    fetchSpeciesOccurrences(speciesId)
      .then((data) => {
        if (!cancelled) setOccurrences(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setOccError(err instanceof Error ? err.message : 'Live GBIF occurrence data is temporarily unavailable.');
        }
      })
      .finally(() => {
        if (!cancelled) setOccLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [speciesId, species]);

  if (loading && !species) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-24 flex flex-col items-center justify-center gap-3 text-sm text-[#68706b] dark:text-[#939d97]">
        <Loader2 className="w-6 h-6 animate-spin text-[#1f4e3d] dark:text-[#79b89f]" />
        Loading verified botanical record…
      </div>
    );
  }

  if (error || !species) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-[#4c534f] dark:text-[#c2c8c3] hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to encyclopedia
        </button>
        <div className="border border-[#c98882] bg-[#fbf1f0] dark:bg-[#2a1716] p-6 text-sm text-[#7a241e] dark:text-[#f0bab5]">
          {error || 'Species record could not be found.'}
        </div>
      </div>
    );
  }

  const has3D = Boolean(species.model3D.available && species.model3D.assetId);
  const title = species.commonName || species.scientificName;

  const render3DPanel = () => {
    if (!has3D) {
      return (
        <div className="aspect-[4/3] w-full border border-[#e4dfd6] dark:border-[#28302b] bg-[#f2eee7] dark:bg-[#141a17] flex flex-col items-center justify-center p-8 text-center space-y-2">
          <Box className="w-7 h-7 text-[#68706b] dark:text-[#939d97] opacity-60" aria-hidden="true" />
          <p className="font-serif text-base text-[#1a1d1b] dark:text-[#f1efe9]">
            No verified 3D model available yet
          </p>
          <p className="text-xs text-[#68706b] dark:text-[#939d97] max-w-xs leading-relaxed">
            Floraverse only attaches 3D models that are explicitly matched to a species record. Administrators can assign or manage an optional model in the curation dashboard.
          </p>
        </div>
      );
    }

    return (
      <Flower3DViewer
        variant="detail"
        theme={theme}
        initialSpeciesId={species.model3D.assetId || species.id}
        flower={{
          id: species.model3D.assetId || species.id,
          accessionNumber: species.wfoId,
          commonName: title,
          scientificName: species.scientificName,
          family: species.family,
          description: species.description || '',
          country: species.country,
          region: 'Africa',
          climate: 'Temperate',
          color: 'Pink',
          flowerType: 'Perennial',
          bloomSeason: 'Seasonal',
          bloomMonths: [],
          habitat: '',
          elevation: '',
          conservationStatus: 'Least Concern',
          culturalNote: '',
          imageUrl: species.photo?.url,
          latitude: species.latitude ?? 0,
          longitude: species.longitude ?? 0,
        }}
      />
    );
  };

  const render2DPanel = () => (
    <div className="aspect-[4/3] w-full border border-[#e4dfd6] dark:border-[#28302b] overflow-hidden">
      <SpeciesPhoto species={species} showAttribution />
    </div>
  );

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 pt-10 sm:pt-12 pb-12 space-y-14">
      {/* Action bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e4dfd6] dark:border-[#28302b] pb-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#4c534f] dark:text-[#c2c8c3] hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to encyclopedia
        </button>

        <div className="flex items-center gap-3">
          {/* 2D / 3D / Both viewer mode toggle */}
          <div
            className="inline-flex border border-[#e4dfd6] dark:border-[#28302b] bg-[#faf8f4] dark:bg-[#141a17]"
            role="group"
            aria-label="Viewer display mode"
          >
            {([
              { id: '2d', label: '2D', icon: ImageIcon },
              { id: '3d', label: '3D', icon: Box },
              { id: 'both', label: 'Both', icon: Columns2 },
            ] as const).map(({ id, label, icon: Icon }) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setViewMode(id);
                    if (id === '2d' || id === '3d') {
                      trackAnalyticsEvent({
                        eventType: id === '3d' ? 'viewer_3d' : 'viewer_2d',
                        label: species.commonName || species.scientificName,
                      });
                    }
                  }}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311]'
                      : 'text-[#4c534f] dark:text-[#c2c8c3] hover:text-[#1a1d1b] dark:hover:text-[#f1efe9]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onToggleFavorite(species.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isSaved
                ? 'bg-[#1f4e3d] border-[#1f4e3d] text-white dark:bg-[#79b89f] dark:border-[#79b89f] dark:text-[#0f1311]'
                : 'border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] hover:bg-white dark:hover:bg-[#1a221d]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" fill={isSaved ? 'currentColor' : 'none'} />
            {isSaved ? 'Saved' : 'Save'}
          </button>
        </div>
      </div>

      {/* Monograph Layout */}
      <article className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <figure className={`${viewMode === 'both' ? 'lg:col-span-12' : 'lg:col-span-6'} space-y-3`}>
          {viewMode === '2d' && render2DPanel()}
          {viewMode === '3d' && render3DPanel()}
          {viewMode === 'both' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {render2DPanel()}
              {render3DPanel()}
            </div>
          )}
          <figcaption className="text-xs font-serif italic text-[#68706b] dark:text-[#939d97] flex flex-wrap items-center justify-between gap-2">
            <span>
              {species.wfoId} — {species.scientificName}
              {species.authorship ? ` ${species.authorship}` : ''}
            </span>
            {species.latitude !== null && species.longitude !== null && (
              <span className="font-mono not-italic tabular-nums">
                {formatCoordinates(species.latitude, species.longitude)}
              </span>
            )}
          </figcaption>
        </figure>

        <div className={`${viewMode === 'both' ? 'lg:col-span-12' : 'lg:col-span-6'} space-y-7`}>
          <header className="space-y-2">
            <p className="font-mono text-xs text-[#68706b] dark:text-[#939d97] tabular-nums">
              {species.wfoId} · Accepted · {species.phylum} · {species.continent}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-medium text-[#1a1d1b] dark:text-[#f1efe9] leading-[1.1]">
              {title}
            </h1>
            <p className="font-serif italic text-lg text-[#4c534f] dark:text-[#c2c8c3]">
              {species.scientificName}
              {species.authorship ? ` ${species.authorship}` : ''}
            </p>
          </header>

          {species.description ? (
            <div className="space-y-2">
              <p className="text-[15px] leading-[1.75] text-[#2f3531] dark:text-[#d5dad6] max-w-[68ch]">
                {species.description}
              </p>
              {species.descriptionSourceUrl && (
                <a
                  href={species.descriptionSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-[#1f4e3d] dark:text-[#79b89f] hover:underline"
                >
                  Source summary (Wikipedia)
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          ) : (
            <p className="text-sm italic text-[#68706b] dark:text-[#939d97] border-y border-[#e4dfd6] dark:border-[#28302b] py-3">
              No verified prose description has been retrieved for this taxon yet. Taxonomic classification and geographic occurrence below come directly from World Flora Online and GBIF.
            </p>
          )}

          {/* Taxonomy & Distribution Table */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 border-t border-[#e4dfd6] dark:border-[#28302b] text-sm">
            {[
              ['Kingdom', species.kingdom],
              ['Phylum / Group', species.phylum],
              ['Order', species.order || 'Unassigned'],
              ['Family', species.family],
              ['Genus', species.genus],
              ['Primary country', species.country],
              ['Continent', species.continent],
              ['3D model status', has3D ? `Available (${species.model3D.assetType})` : 'Not yet assigned'],
            ].map(([label, value]) => (
              <div
                key={label}
                className="py-3 pr-4 border-b border-[#e4dfd6] dark:border-[#28302b] flex flex-col gap-0.5"
              >
                <dt className="text-xs text-[#68706b] dark:text-[#939d97]">{label}</dt>
                <dd className="font-medium text-[#1a1d1b] dark:text-[#f1efe9]">{value}</dd>
              </div>
            ))}
          </dl>

          {/* Sources & Licensing */}
          <div className="border-t border-[#e4dfd6] dark:border-[#28302b] pt-5 space-y-2.5 text-xs text-[#4c534f] dark:text-[#c2c8c3]">
            <h2 className="font-serif text-base font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Taxonomic sources & licensing
            </h2>
            <p>Data license: {species.license}</p>
            {species.photo && (
              <p>
                Photograph credit: {species.photo.attribution} · {species.photo.license}{' '}
                <a
                  href={species.photo.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#1f4e3d] dark:text-[#79b89f] underline ml-1"
                >
                  Original record
                </a>
              </p>
            )}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <a
                href={species.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#1f4e3d] dark:text-[#79b89f] hover:underline font-medium"
              >
                World Flora Online ({species.wfoId})
                <ExternalLink className="w-3 h-3" />
              </a>
              {species.gbifSourceUrl && (
                <a
                  href={species.gbifSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#1f4e3d] dark:text-[#79b89f] hover:underline font-medium"
                >
                  GBIF Taxon ({species.gbifTaxonKey})
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </div>
      </article>

      {/* Live Public GBIF Occurrences (no API key required) */}
      {typeof species.gbifTaxonKey === 'number' && (
        <section className="space-y-6 border-t border-[#e4dfd6] dark:border-[#28302b] pt-12">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div className="space-y-1">
              <p className="font-mono text-[11px] uppercase tracking-widest text-[#68706b] dark:text-[#939d97]">
                Public GBIF API v1 · Read-only open data
              </p>
              <h2 className="font-serif text-2xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                Live geographic occurrences
              </h2>
            </div>
            {occurrences?.sourceUrl?.startsWith('https://') && (
              <a
                href={occurrences.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1f4e3d] dark:text-[#79b89f] hover:underline"
              >
                Explore on GBIF
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {occLoading ? (
            <div className="py-8 flex items-center gap-2 text-xs text-[#68706b] dark:text-[#939d97]">
              <Loader2 className="w-4 h-4 animate-spin text-[#1f4e3d] dark:text-[#79b89f]" />
              Querying live georeferenced observations from api.gbif.org/v1…
            </div>
          ) : occError ? (
            <p className="text-xs text-[#68706b] dark:text-[#939d97] border border-[#e4dfd6] dark:border-[#28302b] bg-[#f5f2ec] dark:bg-[#141a17] p-4">
              {occError}
            </p>
          ) : occurrences ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-6 space-y-5">
                <div>
                  <div className="font-serif text-3xl font-medium text-[#1a1d1b] dark:text-[#f1efe9] tabular-nums">
                    {occurrences.totalOccurrences.toLocaleString()}
                  </div>
                  <div className="text-xs text-[#68706b] dark:text-[#939d97] mt-0.5">
                    Georeferenced present records in GBIF
                  </div>
                </div>

                {occurrences.countries.length > 0 && (
                  <div className="space-y-2.5 border-t border-[#e4dfd6] dark:border-[#28302b] pt-4">
                    <h3 className="text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                      Top documented countries / codes
                    </h3>
                    <div className="space-y-2">
                      {occurrences.countries.slice(0, 8).map((c) => {
                        const maxCountry = Math.max(1, occurrences.countries[0]?.count || 1);
                        const pct = Math.max(4, Math.round((c.count / maxCountry) * 100));
                        return (
                          <div key={c.value} className="space-y-1 text-xs">
                            <div className="flex justify-between gap-2">
                              <span className="text-[#1a1d1b] dark:text-[#f1efe9] font-medium">{c.value}</span>
                              <span className="font-mono tabular-nums text-[#68706b] dark:text-[#939d97]">
                                {c.count.toLocaleString()}
                              </span>
                            </div>
                            <div className="h-1.5 w-full bg-[#efeae2] dark:bg-[#232c27] overflow-hidden">
                              <div
                                className="h-full bg-[#1f4e3d] dark:bg-[#79b89f]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-6 space-y-4">
                <h3 className="text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                  Recent verified observation records
                </h3>
                {occurrences.recentSamples.length === 0 ? (
                  <p className="text-xs text-[#68706b] dark:text-[#939d97]">
                    No recent sample records with coordinates were returned.
                  </p>
                ) : (
                  <div className="divide-y divide-[#e4dfd6] dark:divide-[#28302b] text-xs">
                    {occurrences.recentSamples.map((rec) => {
                      const safeUrl = rec.sourceUrl.startsWith('https://') ? rec.sourceUrl : null;
                      return (
                        <div key={rec.key} className="py-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-0.5 min-w-0">
                            <div className="font-medium text-[#1a1d1b] dark:text-[#f1efe9] inline-flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-[#1f4e3d] dark:text-[#79b89f] shrink-0" />
                              <span>{rec.country}</span>
                              {rec.continent && (
                                <span className="text-[#68706b] dark:text-[#939d97] font-normal">
                                  · {rec.continent}
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-[11px] text-[#68706b] dark:text-[#939d97] tabular-nums">
                              {formatCoordinates(rec.latitude, rec.longitude)}
                              {rec.eventDate ? ` · ${rec.eventDate}` : ''}
                              {` · ${rec.license}`}
                            </div>
                          </div>
                          {safeUrl && (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#1f4e3d] dark:text-[#79b89f] hover:underline whitespace-nowrap shrink-0"
                            >
                              Record #{rec.key}
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </section>
      )}

      {/* Related Taxa */}
      {related.length > 0 && (
        <section className="space-y-6 border-t border-[#e4dfd6] dark:border-[#28302b] pt-12">
          <h2 className="font-serif text-2xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            Related species in {species.family} & {species.continent}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {related.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSpecies(item)}
                className="group text-left space-y-3 cursor-pointer"
              >
                <TiltFlowerCard className="aspect-[4/3] w-full border border-[#e4dfd6] dark:border-[#28302b] overflow-hidden">
                  <SpeciesPhoto species={item} imgClassName="group-hover:scale-[1.03]" />
                </TiltFlowerCard>
                <div>
                  <h3 className="font-serif text-lg font-medium text-[#1a1d1b] dark:text-[#f1efe9] group-hover:text-[#1f4e3d] dark:group-hover:text-[#79b89f] transition-colors truncate">
                    {item.commonName || item.scientificName}
                  </h3>
                  <p className="text-xs italic text-[#68706b] dark:text-[#939d97] truncate">
                    {item.scientificName} · {item.country}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
