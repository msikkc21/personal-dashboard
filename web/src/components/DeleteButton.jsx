import { Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

// Klik dua kali untuk menghapus, tanpa dialog browser.
export default function DeleteButton({ label, onConfirm }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return undefined;
    const timer = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <button
      type="button"
      className={`btn shrink-0 px-2 py-1 ${armed ? 'border-red-500 text-red-400' : 'text-neutral-400'}`}
      aria-label={armed ? `Yakin hapus ${label}` : `Hapus ${label}`}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
    >
      <Trash2 size={14} aria-hidden />
      {armed && 'Hapus?'}
    </button>
  );
}
