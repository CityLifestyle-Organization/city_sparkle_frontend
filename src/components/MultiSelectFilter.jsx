import { useMemo, useRef, useState } from "react";
import { FaChevronDown, FaSearch } from "react-icons/fa";

import useClickOutside from "../hooks/useClickOutside";
import "../assets/CSS/MultiSelectFilter.css";

/**
 * MultiSelectFilter
 * A dropdown where several values can be ticked (used for the Company Category and
 * Reference filters). The page owns the state:
 *   value: string[]                      ticked values
 *   onChange: (string[]) => void
 *   options: { value, label }[]
 *   placeholder: text shown when nothing is ticked (e.g. "All References")
 */
export default function MultiSelectFilter({ value: rawValue = [], onChange, options = [], placeholder = "All", className = "" }) {
  // Always work with an array (an old page may still pass "" / a single string).
  const value = Array.isArray(rawValue) ? rawValue : rawValue ? [rawValue] : [];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef(null);

  useClickOutside(rootRef, () => setOpen(false));

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => String(o.label).toLowerCase().includes(q)) : options;
  }, [options, query]);

  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);

  const buttonText = value.length === 0 ? placeholder : value.length === 1 ? value[0] : `${value.length} selected`;

  return (
    <div
      className={`multiFilter ${className}`}
      ref={rootRef}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        className={`multiFilter__btn ${value.length ? "multiFilter__btn--active" : ""}`}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={value.join(", ")}
      >
        <span className="multiFilter__text">{buttonText}</span>
        {value.length > 1 && <b className="multiFilter__badge">{value.length}</b>}
        <FaChevronDown className="multiFilter__chev" />
      </button>

      {open && (
        <div className="multiFilter__panel">
          {options.length > 6 && (
            <div className="multiFilter__search">
              <FaSearch />
              <input type="text" placeholder="Search..." value={query} onChange={(e) => setQuery(e.target.value)} autoFocus />
            </div>
          )}

          <div className="multiFilter__actions">
            <button type="button" onClick={() => onChange(options.map((o) => o.value))} disabled={!options.length}>
              Select all
            </button>
            <button type="button" onClick={() => onChange([])} disabled={!value.length}>
              Clear
            </button>
          </div>

          <ul className="multiFilter__list" role="listbox" aria-multiselectable="true">
            {visible.length === 0 && <li className="multiFilter__empty">No options</li>}
            {visible.map((o) => (
              <li key={o.value}>
                <label className="multiFilter__item">
                  <input type="checkbox" checked={value.includes(o.value)} onChange={() => toggle(o.value)} />
                  <span>{o.label}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}