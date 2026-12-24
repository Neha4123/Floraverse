import { useState } from 'react';
import { FlowerSpecimen } from '../types/flower';
import { BotanicalPlate } from './BotanicalPlate';

interface FlowerImageProps {
  flower: Pick<
    FlowerSpecimen,
    'commonName' | 'scientificName' | 'accessionNumber' | 'imageUrl' | 'plateMotif' | 'plateAccentHex'
  >;
  className?: string;
  imgClassName?: string;
}

export function FlowerImage({ flower, className = '', imgClassName = '' }: FlowerImageProps) {
  const [failed, setFailed] = useState(false);

  if (!flower.imageUrl || failed) {
    return (
      <div className={`w-full h-full ${className}`}>
        <BotanicalPlate
          motif={flower.plateMotif || 'edelweiss'}
          accentHex={flower.plateAccentHex || '#4c8671'}
          title={flower.commonName}
          scientificName={flower.scientificName}
          accessionNumber={flower.accessionNumber}
        />
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#efeae2] dark:bg-[#1a211d] ${className}`}>
      <img
        src={flower.imageUrl}
        alt={`${flower.commonName} (${flower.scientificName})`}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover transition-transform duration-500 ease-out ${imgClassName}`}
      />
    </div>
  );
}
