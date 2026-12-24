import { BotanicalPlateMotif } from '../types/flower';

interface BotanicalPlateProps {
  motif?: BotanicalPlateMotif;
  accentHex?: string;
  title: string;
  scientificName: string;
  accessionNumber?: string;
  className?: string;
}

export function BotanicalPlate({
  motif = 'edelweiss',
  accentHex = '#4c8671',
  title,
  scientificName,
  accessionNumber,
  className = '',
}: BotanicalPlateProps) {
  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-[#f3efe7] dark:bg-[#19201c] flex flex-col justify-between p-5 select-none ${className}`}
      role="img"
      aria-label={`Archival botanical plate illustration of ${title} (${scientificName})`}
    >
      <div className="flex items-center justify-between text-[11px] font-mono tracking-wider text-[#68706b] dark:text-[#939d97] tabular-nums">
        <span>{accessionNumber || 'PLATE'}</span>
        <span>Herbarium Study</span>
      </div>

      <svg
        viewBox="0 0 240 160"
        className="w-full flex-1 max-h-[78%] mx-auto"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="120" cy="80" r="62" stroke={accentHex} strokeOpacity="0.16" strokeWidth="1" />
        <circle
          cx="120"
          cy="80"
          r="46"
          stroke={accentHex}
          strokeOpacity="0.12"
          strokeWidth="0.75"
          strokeDasharray="3 4"
        />

        {motif === 'edelweiss' && (
          <g transform="translate(120 76)">
            <path d="M0 12 L0 64" stroke="#5c6b63" strokeWidth="2" strokeLinecap="round" />
            <path d="M0 44 C-18 42 -26 52 -32 60" stroke="#5c6b63" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M0 48 C18 46 26 56 30 64" stroke="#5c6b63" strokeWidth="1.5" strokeLinecap="round" />
            {[0, 40, 80, 120, 160, 200, 240, 280, 320].map((deg) => (
              <g key={deg} transform={`rotate(${deg})`}>
                <path
                  d="M0 0 C-7 -16 -5 -36 0 -46 C5 -36 7 -16 0 0Z"
                  fill="#faf8f3"
                  fillOpacity="0.92"
                  stroke={accentHex}
                  strokeWidth="1.2"
                />
                <path d="M0 -6 L0 -36" stroke={accentHex} strokeOpacity="0.35" strokeWidth="0.8" />
              </g>
            ))}
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <circle
                key={`c-${deg}`}
                cx={Math.cos((deg * Math.PI) / 180) * 6}
                cy={Math.sin((deg * Math.PI) / 180) * 6}
                r="3.2"
                fill="#c9a12d"
              />
            ))}
            <circle cx="0" cy="0" r="3.5" fill="#b48a1e" />
          </g>
        )}

        {motif === 'orchid' && (
          <g transform="translate(120 74)">
            <path d="M-40 58 C-28 24 -12 8 0 0" stroke="#4f7a6d" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M0 0 C-14 -14 -24 -34 -16 -44 C-8 -36 -2 -20 0 0Z" fill="#fbfaf7" stroke={accentHex} strokeWidth="1.2" />
            <path d="M0 0 C14 -14 24 -34 16 -44 C8 -36 2 -20 0 0Z" fill="#fbfaf7" stroke={accentHex} strokeWidth="1.2" />
            <path d="M0 0 C-26 -4 -46 6 -44 18 C-30 16 -14 8 0 0Z" fill="#f7f5f0" stroke={accentHex} strokeWidth="1.2" />
            <path d="M0 0 C26 -4 46 6 44 18 C30 16 14 8 0 0Z" fill="#f7f5f0" stroke={accentHex} strokeWidth="1.2" />
            <path d="M0 2 C-10 18 -34 38 -36 62 C-18 46 -6 24 0 10 C6 24 18 46 36 62 C34 38 10 18 0 2Z" fill="#ffffff" stroke={accentHex} strokeWidth="1.3" />
            <ellipse cx="0" cy="2" rx="6" ry="4" fill="#c9d7cb" stroke={accentHex} strokeWidth="0.9" />
          </g>
        )}

        {motif === 'strelitzia' && (
          <g transform="translate(120 86)">
            <path d="M-12 58 L-4 4" stroke="#4c6b58" strokeWidth="4" strokeLinecap="round" />
            <path d="M-6 6 C14 -2 40 -10 56 -8 C36 6 12 10 -6 6Z" fill="#4f6d5d" stroke="#2f4a3b" strokeWidth="1.2" />
            <path d="M-4 4 C-8 -22 -16 -42 -10 -56 C0 -36 2 -16 -4 4Z" fill="#cf742c" stroke="#8e4a18" strokeWidth="1.1" />
            <path d="M2 2 C6 -22 10 -46 20 -58 C18 -34 12 -14 2 2Z" fill="#df8837" stroke="#8e4a18" strokeWidth="1.1" />
            <path d="M10 0 C18 -18 32 -36 46 -44 C34 -24 22 -10 10 0Z" fill="#c96523" stroke="#8e4a18" strokeWidth="1.1" />
            <path d="M4 2 C16 -10 30 -24 38 -30 C26 -8 16 2 4 2Z" fill="#3a6399" stroke="#203b60" strokeWidth="1.1" />
          </g>
        )}

        {motif === 'waratah' && (
          <g transform="translate(120 82)">
            <path d="M0 16 L0 62" stroke="#4a5e4e" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M0 44 C-18 38 -30 40 -40 48 C-26 52 -12 50 0 44Z" fill="#526c56" stroke="#364a39" strokeWidth="1.1" />
            <path d="M0 48 C18 42 30 44 40 52 C26 56 12 54 0 48Z" fill="#526c56" stroke="#364a39" strokeWidth="1.1" />
            {[-72, -52, -32, -12, 12, 32, 52, 72].map((deg) => (
              <path
                key={deg}
                transform={`rotate(${deg})`}
                d="M0 10 C-9 -10 -7 -30 0 -42 C7 -30 9 -10 0 10Z"
                fill="#b8423e"
                fillOpacity="0.88"
                stroke="#7d2523"
                strokeWidth="1"
              />
            ))}
            <ellipse cx="0" cy="-6" rx="22" ry="20" fill="#a2312e" stroke="#6f1f1d" strokeWidth="1.2" />
            {[-12, -4, 4, 12].map((dx) => (
              <g key={dx}>
                <path d={`M${dx} -12 Q${dx * 1.2} -24 ${dx * 0.8} -30`} stroke="#f0cbc5" strokeWidth="1.4" strokeLinecap="round" />
                <circle cx={dx * 0.8} cy="-30" r="1.8" fill="#f7e3de" />
              </g>
            ))}
          </g>
        )}

        {motif === 'puya' && (
          <g transform="translate(120 132)">
            {[-58, -42, -26, -10, 10, 26, 42, 58].map((deg) => (
              <path
                key={deg}
                transform={`rotate(${deg})`}
                d="M0 0 C-3 -18 -2 -34 0 -44 C2 -34 3 -18 0 0Z"
                fill="#7d8f7e"
                stroke="#49594b"
                strokeWidth="0.9"
              />
            ))}
            <path d="M0 -8 L0 -106" stroke="#8a7c38" strokeWidth="4" strokeLinecap="round" />
            {[0, 1, 2, 3, 4, 5, 6, 7].map((tier) => {
              const y = -28 - tier * 10;
              const w = 16 - tier * 1.4;
              return (
                <g key={tier}>
                  <ellipse cx={-w * 0.6} cy={y} rx="4" ry="2.6" fill="#d9b74a" stroke="#8c7120" strokeWidth="0.8" />
                  <ellipse cx={w * 0.6} cy={y} rx="4" ry="2.6" fill="#d9b74a" stroke="#8c7120" strokeWidth="0.8" />
                  <ellipse cx="0" cy={y - 3} rx="3.5" ry="2.6" fill="#e6cc6e" stroke="#8c7120" strokeWidth="0.8" />
                </g>
              );
            })}
            <circle cx="0" cy="-108" r="4" fill="#e6cc6e" stroke="#8c7120" strokeWidth="0.9" />
          </g>
        )}

        {motif === 'blueLotus' && (
          <g transform="translate(120 92)">
            <ellipse cx="0" cy="34" rx="52" ry="8" fill="#89a8ba" fillOpacity="0.28" />
            <path d="M-38 24 C-18 14 18 14 38 24" stroke="#4f748c" strokeWidth="1" strokeOpacity="0.5" />
            {[-68, -46, -24, 0, 24, 46, 68].map((deg) => (
              <path
                key={deg}
                transform={`rotate(${deg})`}
                d="M0 14 C-9 -10 -7 -36 0 -52 C7 -36 9 -10 0 14Z"
                fill={Math.abs(deg) === 68 ? '#c7dced' : Math.abs(deg) === 0 ? '#6f9ec4' : '#96bad8'}
                stroke="#355b7a"
                strokeWidth="1.1"
              />
            ))}
            {[-10, -5, 0, 5, 10].map((dx) => (
              <line key={dx} x1={dx * 0.6} y1="10" x2={dx * 1.4} y2="-10" stroke="#c9a12d" strokeWidth="2" strokeLinecap="round" />
            ))}
            <ellipse cx="0" cy="11" rx="14" ry="5" fill="#4f7868" stroke="#2c4f41" strokeWidth="1" />
          </g>
        )}
      </svg>

      <div className="flex items-end justify-between gap-2 border-t border-[#e4dfd6] dark:border-[#2c352f] pt-2.5">
        <span className="font-serif text-xs italic text-[#4c534f] dark:text-[#c2c8c3] truncate">
          {scientificName}
        </span>
        <span className="text-[11px] text-[#68706b] dark:text-[#939d97] shrink-0">Plate</span>
      </div>
    </div>
  );
}
