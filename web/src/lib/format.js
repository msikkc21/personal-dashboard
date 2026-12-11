export const rupiah = (n) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

export const clock = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

export const shortDate = (value) => new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

export const source = (t) => (t.toAccountName ? `${t.accountName} → ${t.toAccountName}` : t.accountName);

export const ACCOUNT_KINDS = { SPENDING: 'Operasional', SAVINGS: 'Tabungan' };
export const MODES = { FOCUS: 'Fokus', SHORT_BREAK: 'Istirahat pendek', LONG_BREAK: 'Istirahat panjang' };
export const STATUSES = { IDLE: 'Siap', RUNNING: 'Berjalan', PAUSED: 'Dijeda' };
export const CATEGORIES = { THESIS: 'Skripsi', DEV: 'Dev', PERSONAL: 'Pribadi', OTHER: 'Lainnya' };
export const PRIORITIES = { HIGH: 'Tinggi', MEDIUM: 'Sedang', LOW: 'Rendah' };
export const PRIORITY_COLOR = { HIGH: 'bg-amber-400', MEDIUM: 'bg-cyan-400', LOW: 'bg-neutral-500' };
export const PERIODS = { WEEKLY: 'Minggu ini', MONTHLY: 'Bulan ini' };

export const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const toMin = (value) => {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
};
export const localDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const KINDS = { WORK: 'Kerja', REST: 'Santai', OTHER: 'Lainnya' };
export const KIND_COLOR = { WORK: 'bg-cyan-400', REST: 'bg-emerald-400', OTHER: 'bg-neutral-500' };

// Blok dengan jam selesai lebih kecil dari jam mulai berlanjut ke hari berikutnya.
const since = (from, to) => (to - from + 1440) % 1440;
export const blockLength = (b) => since(b.startMin, b.endMin);
export const blockElapsed = (b, minute) => since(b.startMin, minute);
export const minutesUntil = (b, minute) => since(minute, b.startMin);
