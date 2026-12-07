// Dicek ke Wikiquote (Des 2026): tiap kutipan punya karya sumber. Selain yang berbahasa
// Indonesia, teksnya terjemahan bebas. Tambah hanya kutipan yang sumbernya jelas.
const wq = (page) => `https://en.wikiquote.org/wiki/${page}`;
const idwq = (page) => `https://id.wikiquote.org/wiki/${page}`;

export const QUOTES = [
  ['Seorang terpelajar harus juga belajar berlaku adil sudah sejak dalam pikiran.', 'Pramoedya Ananta Toer', 'Bumi Manusia', idwq('Pramoedya_Ananta_Toer')],
  ['Perjalanan seribu li dimulai dari satu langkah.', 'Lao Tzu', 'Tao Te Ching, bab 64', wq('Laozi')],
  ['Bukan karena sulit kita tidak berani; karena kita tidak berani, semuanya jadi sulit.', 'Seneca', 'Surat 104', wq('Seneca_the_Younger')],
  ['Berhentilah berdebat tentang orang baik itu seperti apa. Jadilah orangnya.', 'Marcus Aurelius', 'Meditations X.16', wq('Marcus_Aurelius')],
  ['Belajar tanpa berpikir itu sia-sia; berpikir tanpa belajar itu berbahaya.', 'Konfusius', 'Analects II.15', wq('Confucius')],
  ['Dalam pengamatan, keberuntungan hanya berpihak pada pikiran yang siap.', 'Louis Pasteur', 'Kuliah di Lille, 1854', wq('Louis_Pasteur')],
  ['Kerja yang baik lebih berharga daripada kata-kata yang baik.', 'Benjamin Franklin', "Poor Richard's Almanack", wq('Benjamin_Franklin')],
  ['Tetapkan dulu kamu ingin menjadi apa, lalu lakukan apa yang perlu.', 'Epictetus', 'Discourses III.23', wq('Epictetus')],
  ['Kita adalah apa yang kita lakukan berulang-ulang.', 'Will Durant', 'The Story of Philosophy, 1926', wq('Will_Durant')],
  ['Jenius adalah satu persen inspirasi dan sembilan puluh sembilan persen keringat.', 'Thomas Edison', "Harper's Monthly, 1932", wq('Thomas_Edison')],
  ['Yang menghalangi jalan akan menjadi jalan.', 'Marcus Aurelius', 'Meditations V.20', wq('Marcus_Aurelius')],
  ['Selagi kita menunda, hidup terus berlalu.', 'Seneca', 'Surat 1', wq('Seneca_the_Younger')],
  ['Pendidikan adalah senjata paling ampuh yang bisa kita pakai untuk mengubah dunia.', 'Nelson Mandela', 'Pidato di Boston, 1990', wq('Nelson_Mandela')],
  ['Jika aku bisa melihat lebih jauh, itu karena aku berdiri di bahu para raksasa.', 'Isaac Newton', 'Surat kepada Hooke', wq('Isaac_Newton')],
  ['Orang boleh pandai setinggi langit, tapi selama ia tidak menulis, ia akan hilang dari sejarah.', 'Pramoedya Ananta Toer', 'Rumah Kaca', idwq('Pramoedya_Ananta_Toer')],
  ['Orang tidak melihat apa yang sudah dikerjakan, hanya apa yang masih harus dikerjakan.', 'Marie Curie', 'Surat kepada saudaranya, 1894', wq('Marie_Curie')],
  ['Tidak ada yang lebih melelahkan daripada tugas yang terus menggantung tak selesai.', 'William James', 'Surat kepada Stumpf, 1886', wq('William_James')],
  ['Jangan sekali-kali meninggalkan sejarah.', 'Soekarno', 'Pidato Proklamasi 1966', idwq('Soekarno')],
  ['Bukan sedikit waktu yang kita punya, tetapi banyak yang kita sia-siakan.', 'Seneca', 'De Brevitate Vitae', wq('Seneca_the_Younger')],
];

// Satu kutipan per tanggal lokal, berganti saat tengah malam.
export function quoteOfDay(date) {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
  return QUOTES[day % QUOTES.length];
}
