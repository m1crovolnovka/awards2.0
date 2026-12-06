/** Cartoon SVG icons — consistent style, no emoji */

export function TrophyIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden>
      <ellipse cx="32" cy="58" rx="14" ry="3" fill="#0b1024" opacity="0.35" />
      <path d="M22 48h20l-2 6H24l-2-6Z" fill="#FFC857" />
      <path d="M20 14h24v12c0 8-5 14-12 14s-12-6-12-14V14Z" fill="url(#g-gold)" />
      <path d="M20 14h-8c0 10 4 16 10 18" stroke="#FFC857" strokeWidth="4" strokeLinecap="round" />
      <path d="M44 14h8c0 10-4 16-10 18" stroke="#FFC857" strokeWidth="4" strokeLinecap="round" />
      <circle cx="32" cy="28" r="5" fill="#fff" opacity="0.35" />
      <defs>
        <linearGradient id="g-gold" x1="20" y1="14" x2="44" y2="40">
          <stop stopColor="#FFE29A" />
          <stop offset="1" stopColor="#FFC857" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function RocketIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden>
      <path d="M32 8c10 8 14 22 12 34l-8 2-4-10-4 10-8-2C18 30 22 16 32 8Z" fill="#FF465F" />
      <circle cx="32" cy="26" r="5" fill="#63C9FF" />
      <path d="M20 42l-6 10 10-4" fill="#FFC857" />
      <path d="M44 42l6 10-10-4" fill="#FFC857" />
      <path d="M28 48c1 4 3 8 4 10 1-2 3-6 4-10" fill="#FF8700" />
    </svg>
  );
}

export function TeamIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden>
      <circle cx="22" cy="22" r="8" fill="#63C9FF" />
      <circle cx="42" cy="22" r="8" fill="#397BFF" />
      <circle cx="32" cy="28" r="9" fill="#FFC857" />
      <path d="M8 52c2-10 10-14 18-14" stroke="#63C9FF" strokeWidth="8" strokeLinecap="round" />
      <path d="M56 52c-2-10-10-14-18-14" stroke="#397BFF" strokeWidth="8" strokeLinecap="round" />
      <path d="M18 54c3-10 10-14 14-14s11 4 14 14" stroke="#FFC857" strokeWidth="9" strokeLinecap="round" />
    </svg>
  );
}

export function StarIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden>
      <path
        d="M32 8l6.5 14.5L54 25l-12 10.5L45 52 32 43.5 19 52l3-16.5L10 25l15.5-2.5L32 8Z"
        fill="#FFC857"
      />
      <path d="M32 18l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1 3-7Z" fill="#fff" opacity="0.35" />
    </svg>
  );
}

export function HandshakeIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden>
      <path d="M8 30l14-10 10 8 10-8 14 10-8 8-8-4-8 6-8-6-8 4-8-8Z" fill="#FF465F" />
      <path d="M22 28l10 8 10-8" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
      <circle cx="18" cy="24" r="3" fill="#FFC857" />
      <circle cx="46" cy="24" r="3" fill="#63C9FF" />
    </svg>
  );
}

export function FlagIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden>
      <rect x="12" y="10" width="4" height="44" rx="2" fill="#B9C4E8" />
      <g>
        {[0, 1, 2, 3].map((r) =>
          [0, 1, 2, 3, 4].map((c) => (
            <rect
              key={`${r}-${c}`}
              x={18 + c * 7}
              y={12 + r * 7}
              width="7"
              height="7"
              fill={(r + c) % 2 === 0 ? '#fff' : '#1a1a1a'}
            />
          )),
        )}
      </g>
    </svg>
  );
}

const ICONS = [TrophyIcon, RocketIcon, TeamIcon, StarIcon, HandshakeIcon, FlagIcon] as const;

export function NominationThemeIcon({ index, className = 'theme-icon' }: { index: number; className?: string }) {
  const Icon = ICONS[index % ICONS.length];
  return <Icon className={className} />;
}