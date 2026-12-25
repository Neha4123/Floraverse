export interface FlowerLogoProps {
  size?: number;
  className?: string;
  /** Accessible label used when rendered without adjacent "Floraverse" text. */
  title?: string;
  /** Set to false when rendered standalone so screen readers announce it. */
  decorative?: boolean;
}

const PETAL_ANGLES = [0, 60, 120, 180, 240, 300] as const;

// Slightly elongated rounded botanical petal pointing straight up from (32, 32).
// Inner base stops at y=24.8 (r=7.2) to leave a crisp gap around the golden center (r=5.0).
const PETAL_PATH =
  'M32 4.5 C36.9 4.5 38.9 11.4 37.6 17.5 C36.6 22.1 34.1 24.3 32 24.8 C29.9 24.3 27.4 22.1 26.4 17.5 C25.1 11.4 27.1 4.5 32 4.5 Z';

export function FlowerLogo({
  size = 24,
  className = '',
  title = 'Floraverse',
  decorative = true,
}: FlowerLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : title}
      aria-hidden={decorative ? true : undefined}
      className={`shrink-0 ${className}`.trim()}
    >
      {!decorative && <title>{title}</title>}
      <g className="fill-[#1B5E45] dark:fill-[#42C98B] transition-colors duration-200">
        {PETAL_ANGLES.map((angle) => (
          <path
            key={angle}
            d={PETAL_PATH}
            transform={angle === 0 ? undefined : `rotate(${angle} 32 32)`}
          />
        ))}
      </g>
      <circle
        cx="32"
        cy="32"
        r="5"
        className="fill-[#D4A017] dark:fill-[#FFD700] transition-colors duration-200"
      />
    </svg>
  );
}
