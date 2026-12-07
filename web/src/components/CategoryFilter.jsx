import { useState } from 'react';
import { CATEGORIES } from '../lib/format.js';

const KEY = 'cc-todo-filter';

// Pilihan diingat per perangkat, jadi kiosk tidak balik ke "Semua" setelah reload.
export function useCategoryFilter() {
  const [category, setCategory] = useState(() => {
    const saved = localStorage.getItem(KEY);
    return CATEGORIES[saved] ? saved : 'ALL';
  });
  const select = (value) => {
    localStorage.setItem(KEY, value);
    setCategory(value);
  };
  const filter = (todos) => (category === 'ALL' ? todos : todos.filter((t) => t.category === category));
  return { category, select, filter };
}

export default function CategoryFilter({ todos, category, onSelect }) {
  return (
    <div role="group" aria-label="Filter kategori" className="flex flex-wrap gap-1.5">
      {[['ALL', 'Semua'], ...Object.entries(CATEGORIES)].map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={category === key}
          className={`btn rounded-full px-2.5 py-0.5 text-xs ${category === key ? 'border-cyan-400 text-cyan-300' : 'text-neutral-400'}`}
          onClick={() => onSelect(key)}
        >
          {label} {todos.filter((t) => key === 'ALL' || t.category === key).length}
        </button>
      ))}
    </div>
  );
}
