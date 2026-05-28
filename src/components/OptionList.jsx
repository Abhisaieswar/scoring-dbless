// Generic radio-style picker. Each option = { key, label, disabled?, hint? }.
export default function OptionList({ options, value, onChange }) {
  return (
    <div className="option-list">
      {options.map((opt) => {
        const isSelected = value === opt.key;
        return (
          <div
            key={opt.key}
            className={`option-row${isSelected ? ' selected' : ''}`}
            style={opt.disabled ? { opacity: 0.4, pointerEvents: 'none' } : undefined}
            onClick={() => !opt.disabled && onChange(opt.key)}
          >
            <span>{opt.label}</span>
            {opt.hint && (
              <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-dim)' }}>
                {opt.hint}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
