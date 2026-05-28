import { useEffect, useMemo, useRef, useState } from 'react';

// Text input with a roster-driven suggestions dropdown.
// Suggestions are roster entries whose name contains the current input (case-insensitive),
// minus anything in `excludeNames` (used to prevent picking the same player twice across teams).
//
// Showing suggestions on focus (even with an empty query) lets the user browse the roster
// without typing — a small but meaningful time saver.
export default function PlayerNameInput({
  value,
  onChange,
  placeholder,
  roster = [],
  excludeNames = [],
}) {
  const [focused, setFocused] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const wrapperRef = useRef(null);

  const exclude = useMemo(() => {
    const set = new Set(excludeNames.map((n) => n.trim().toLowerCase()).filter(Boolean));
    // Don't exclude the input's own current value — user should be able to re-pick it.
    set.delete((value || '').trim().toLowerCase());
    return set;
  }, [excludeNames, value]);

  const suggestions = useMemo(() => {
    const query = (value || '').trim().toLowerCase();
    return roster
      .filter((p) => !exclude.has(p.name.toLowerCase()))
      .filter((p) => (query ? p.name.toLowerCase().includes(query) : true))
      .slice(0, 8);
  }, [roster, exclude, value]);

  const showDropdown = focused && suggestions.length > 0;

  useEffect(() => {
    setHighlighted(0);
  }, [value, focused]);

  // Close when clicking outside.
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

  const pick = (name) => {
    onChange(name);
    setFocused(false);
  };

  const onKeyDown = (e) => {
    if (!showDropdown) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlighted((h) => (h + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlighted((h) => (h - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(suggestions[highlighted].name);
    } else if (e.key === 'Escape') {
      setFocused(false);
    }
  };

  return (
    <div className="autocomplete" ref={wrapperRef}>
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onKeyDown={onKeyDown}
      />
      {showDropdown && (
        <div className="autocomplete-suggestions" role="listbox">
          {suggestions.map((s, i) => (
            <div
              key={s.id}
              role="option"
              aria-selected={i === highlighted}
              className={`autocomplete-suggestion${i === highlighted ? ' highlighted' : ''}`}
              onMouseDown={(e) => {
                // mousedown (not click) so it fires before the input's blur.
                e.preventDefault();
                pick(s.name);
              }}
              onMouseEnter={() => setHighlighted(i)}
            >
              {s.name}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
