const ICONS = ['🏆', '🚀', '👥', '⭐', '🤝', '🏁', '⚡', '🎯'] as const;

export function NomIcon({ index }: { index: number }) {
  const icon = ICONS[index % ICONS.length];
  return (
    <div className="nom-icon-badge" aria-hidden>
      {icon}
    </div>
  );
}