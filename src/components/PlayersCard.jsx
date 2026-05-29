import { useState, useRef, useMemo, useEffect } from 'react';

export default function PlayersCard({
  teamName,
  players,
  onChange,
  onAddToRoster,
  roster = [],
  otherTeamNames = [],
}) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const [editingIdx, setEditingIdx] = useState(null);
  const [editingValue, setEditingValue] = useState('');
  const wrapperRef = useRef(null);

  const takenNames = useMemo(
    () => new Set([...players, ...otherTeamNames].map((n) => n.trim().toLowerCase()).filter(Boolean)),
    [players, otherTeamNames],
  );

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return roster
      .filter((p) => !takenNames.has(p.name.toLowerCase()))
      .filter((p) => (q ? p.name.toLowerCase().includes(q) : true))
      .slice(0, 8);
  }, [roster, takenNames, query]);

  const typedIsNew =
    query.trim().length > 0 &&
    !suggestions.some((s) => s.name.toLowerCase() === query.trim().toLowerCase()) &&
    !takenNames.has(query.trim().toLowerCase());

  const dropdownItems = typedIsNew
    ? [...suggestions, { id: '__new__', name: query.trim(), isNew: true }]
    : suggestions;

  const showDropdown = focused && dropdownItems.length > 0;

  useEffect(() => {
    setHighlighted(0);
  }, [query, focused]);

  useEffect(() => {
    if (!focused) return undefined;
    const onDocClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [focused]);

  const addPlayer = (name) => {
    const trimmed = name.trim();
    if (!trimmed || takenNames.has(trimmed.toLowerCase())) return;
    onChange([...players, trimmed]);
    onAddToRoster?.(trimmed);
    setQuery('');
    setFocused(false);
  };

  const removeAt = (i) => {
    if (editingIdx === i) setEditingIdx(null);
    onChange(players.filter((_, idx) => idx !== i));
  };

  const startEdit = (i) => {
    setEditingIdx(i);
    setEditingValue(players[i]);
  };

  const commitEdit = () => {
    if (editingIdx === null) return;
    const trimmed = editingValue.trim();
    if (trimmed && trimmed.toLowerCase() !== players[editingIdx].toLowerCase()) {
      const duplicate = players.some(
        (p, i) => i !== editingIdx && p.toLowerCase() === trimmed.toLowerCase(),
      );
      if (duplicate) return;
      const next = [...players];
      next[editingIdx] = trimmed;
      onChange(next);
    }
    setEditingIdx(null);
  };

  const onSearchKeyDown = (e) => {
    if (!showDropdown) {
      if (e.key === 'Enter' && query.trim()) { e.preventDefault(); addPlayer(query); }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlighted((h) => (h + 1) % dropdownItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlighted((h) => (h - 1 + dropdownItems.length) % dropdownItems.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      addPlayer(dropdownItems[highlighted].name);
    } else if (e.key === 'Escape') {
      setFocused(false);
      setQuery('');
    }
  };

  return (
    <div className="card team-section">
      <h3>
        {teamName} Players
        {players.length > 0 && (
          <span style={{ color: 'var(--text-dim)', fontWeight: 400, marginLeft: 6 }}>
            ({players.length})
          </span>
        )}
      </h3>

      <div className="autocomplete" ref={wrapperRef} style={{ marginBottom: 12 }}>
        <input
          type="text"
          placeholder="Search or type a player name…"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setFocused(true); }}
          onFocus={() => setFocused(true)}
          onKeyDown={onSearchKeyDown}
        />
        {showDropdown && (
          <div className="autocomplete-suggestions" role="listbox">
            {dropdownItems.map((item, i) => (
              <div
                key={item.id}
                role="option"
                aria-selected={i === highlighted}
                className={`autocomplete-suggestion${i === highlighted ? ' highlighted' : ''}${item.isNew ? ' new-player' : ''}`}
                onMouseDown={(e) => { e.preventDefault(); addPlayer(item.name); }}
                onMouseEnter={() => setHighlighted(i)}
              >
                {item.isNew ? `+ Add "${item.name}"` : item.name}
              </div>
            ))}
          </div>
        )}
      </div>

      {players.length === 0 ? (
        <p className="players-empty">No players added yet</p>
      ) : (
        <div className="added-players-list">
          {players.map((name, i) => (
            <div key={i} className="added-player-row">
              {editingIdx === i ? (
                <>
                  <input
                    autoFocus
                    type="text"
                    value={editingValue}
                    onChange={(e) => setEditingValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitEdit();
                      if (e.key === 'Escape') setEditingIdx(null);
                    }}
                    style={{ flex: 1 }}
                  />
                  <button className="player-action-btn" onClick={commitEdit}>Save</button>
                  <button className="player-action-btn" onClick={() => setEditingIdx(null)}>✕</button>
                </>
              ) : (
                <>
                  <span className="added-player-num">{i + 1}</span>
                  <span className="added-player-name">{name}</span>
                  <button className="player-action-btn" onClick={() => startEdit(i)}>✎</button>
                  <button className="player-action-btn danger" onClick={() => removeAt(i)}>✕</button>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
