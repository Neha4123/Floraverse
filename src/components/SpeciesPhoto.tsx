import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import type { BotanicalSpecies } from '../types/botanical';

interface SpeciesPhotoProps {
  species: Pick<BotanicalSpecies, 'scientificName' | 'commonName' | 'wfoId' | 'family' | 'photo'>;
  className?: string;
  imgClassName?: string;
  showAttribution?: boolean;
}

export function SpeciesPhoto({
  species,
  className = '',
  imgClassName = '',
  showAttribution = false,
}: SpeciesPhotoProps) {
  const [failed, setFailed] = useState(false);
  const photo = species.photo;

  if (!photo || failed) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center p-5 text-center bg-[#f2eee7] dark:bg-[#161e1a] text-[#68706b] dark:text-[#939d97] ${className}`}
        role="img"
        aria-label={`No verified photograph available for ${species.scientificName}`}
      >
        <ImageOff className="w-6 h-6 opacity-55 mb-2.5" aria-hidden="true" />
        <p className="font-serif italic text-sm text-[#1a1d1b] dark:text-[#f1efe9] max-w-[90%] truncate">
          {species.scientificName}
        </p>
        <p className="text-[11px] mt-1 font-mono">
          {species.family} · {species.wfoId}
        </p>
        <p className="text-[11px] mt-2 text-[#68706b] dark:text-[#86918a]">
          No verified photograph available
        </p>
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#efeae2] dark:bg-[#1a211d] ${className}`}>
      <img
        src={photo.url}
        alt={
          species.commonName
            ? `${species.commonName} (${species.scientificName})`
            : species.scientificName
        }
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover transition-transform duration-500 ease-out ${imgClassName}`}
      />
      {showAttribution && (
        <div className="absolute bottom-0 inset-x-0 bg-[#0f1311]/78 text-[#f1efe9] px-3 py-1.5 text-[10px] leading-snug flex flex-wrap items-center justify-between gap-2">
          <span className="truncate">
            Photo: {photo.attribution} · {photo.license}
          </span>
          <a
            href={photo.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-[#9bc0b0] shrink-0"
          >
            Source
          </a>
        </div>
      )}
    </div>
  );
}
