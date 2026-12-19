import { useMemo, useState } from 'react';
import { AuthImage } from './AuthImage';
import type { NomineeAdminView } from '../types';

export function NomineePicker({
  nominees,
  selectedIds,
  onChange,
}: {
  nominees: NomineeAdminView[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
}) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return nominees;
    return nominees.filter(
      (n) => n.name.toLowerCase().includes(q) || n.reportName.toLowerCase().includes(q),
    );
  }, [nominees, query]);

  const toggle = (id: number) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  const selectVisible = () => {
    const ids = new Set(selectedIds);
    for (const n of filtered) ids.add(n.id);
    onChange([...ids]);
  };

  return (
    <div className="field">
      <div className="nominee-picker-head">
        <label>Номинанты</label>
        <span className="nominee-picker-count">Выбрано: {selectedIds.length}</span>
      </div>
      <div className="nominee-picker-toolbar">
        <input
          type="search"
          placeholder="Поиск по имени…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Поиск номинантов"
        />
        <button className="btn btn-ghost btn-compact" type="button" onClick={selectVisible}>
          Выбрать в списке
        </button>
        <button
          className="btn btn-ghost btn-compact"
          type="button"
          onClick={() => onChange([])}
          disabled={selectedIds.length === 0}
        >
          Сбросить
        </button>
      </div>
      <div className="checkbox-list nominee-pick-list">
        {filtered.map((n) => {
          const checked = selectedIds.includes(n.id);
          return (
            <label key={n.id} className={`nominee-pick-row ${checked ? 'picked' : ''}`}>
              <input type="checkbox" checked={checked} onChange={() => toggle(n.id)} />
              <span className="nominee-pick-avatar">
                <AuthImage src={n.imageUrl} alt={n.name} />
              </span>
              <span className="nominee-pick-name">{n.name}</span>
            </label>
          );
        })}
        {filtered.length === 0 && (
          <p className="field-hint" style={{ margin: '0.5rem 0.25rem' }}>
            Ничего не найдено. Измените запрос или добавьте номинантов на вкладке «Номинанты».
          </p>
        )}
      </div>
    </div>
  );
}