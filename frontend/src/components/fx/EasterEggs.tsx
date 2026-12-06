/**
 * Hidden group-chat easter eggs for background atmosphere.
 * Replace phrases when the real chat analytics report is provided.
 */
const EGGS = [
  { text: '«кто на пары?»', top: '12%', left: '6%', rotate: -8 },
  { text: 'дедлайн вчера', top: '28%', right: '5%', rotate: 6 },
  { text: 'лаба горит 🔥', bottom: '34%', left: '8%', rotate: -4 },
  { text: 'топ тема: сессия', top: '58%', right: '10%', rotate: 9 },
  { text: '«я в дисе»', bottom: '18%', right: '14%', rotate: -7 },
  { text: 'премия группы', top: '72%', left: '18%', rotate: 3 },
];

export function EasterEggs() {
  return (
    <div className="easter-eggs" aria-hidden>
      {EGGS.map((egg) => (
        <span
          key={egg.text}
          className="easter-egg"
          style={{
            top: egg.top,
            left: egg.left,
            right: egg.right,
            bottom: egg.bottom,
            transform: `rotate(${egg.rotate}deg)`,
          }}
        >
          {egg.text}
        </span>
      ))}
    </div>
  );
}