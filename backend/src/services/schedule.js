const prisma = require('../lib/prisma');
const v = require('../lib/validate');
const { HttpError } = require('../lib/http');

const KINDS = ['WORK', 'REST', 'OTHER'];
const MAX_BLOCKS = 30;
const DAY_MIN = 1440;
// Blok boleh lewat tengah malam (tidur), tapi tidak sepanjang ini: biasanya itu jam yang tertukar.
const MAX_OVERNIGHT = 14 * 60;

const pad = (n) => String(n).padStart(2, '0');

// Tanggal menurut jam server (V110 memakai Asia/Jakarta).
const localDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function day(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) v.fail('Tanggal harus berformat YYYY-MM-DD');
  const d = new Date(`${value}T00:00:00`);
  if (Number.isNaN(d.getTime()) || localDay(d) !== value) v.fail('Tanggal tidak valid');
  return value;
}

function minutes(value, field) {
  if (!Number.isInteger(value) || value < 0 || value > DAY_MIN) v.fail(`${field} harus menit antara 0 dan ${DAY_MIN}`);
  return value;
}

function block(input) {
  const startMin = minutes(input.startMin, 'startMin');
  const endMin = minutes(input.endMin, 'endMin');
  // endMin lebih kecil dari startMin berarti selesai keesokan harinya.
  if (endMin === startMin || startMin === DAY_MIN) v.fail('Jam mulai dan selesai tidak boleh sama');
  if (endMin < startMin && DAY_MIN - startMin + endMin > MAX_OVERNIGHT) v.fail('Jam selesai harus setelah jam mulai');
  return {
    title: v.text(input.title, 'title', 100),
    startMin,
    endMin,
    kind: v.oneOf(input.kind ?? 'WORK', 'kind', KINDS),
  };
}

const segments = (b) => (b.endMin > b.startMin ? [[b.startMin, b.endMin]] : [[b.startMin, DAY_MIN], [0, b.endMin]]);
const overlaps = (a, b) => segments(a).some(([s1, e1]) => segments(b).some(([s2, e2]) => s1 < e2 && s2 < e1));

function checkNoOverlap(blocks) {
  blocks.forEach((current, i) => {
    const clash = blocks.slice(0, i).find((other) => overlaps(other, current));
    if (clash) throw new HttpError(409, `"${current.title}" bertumpuk dengan "${clash.title}"`);
  });
}

const order = { orderBy: [{ startMin: 'asc' }, { id: 'asc' }] };

const routine = () => prisma.scheduleBlock.findMany({ where: { date: null }, ...order });

// Jadwal khusus tanggal itu kalau ada, kalau tidak rutin.
async function effective(date) {
  const special = date ? await prisma.scheduleBlock.findMany({ where: { date }, ...order }) : [];
  if (special.length) return { date, source: 'DAY', blocks: special };
  return { date: date || null, source: 'ROUTINE', blocks: await routine() };
}

async function addRoutine(input) {
  const data = block(input);
  const existing = await routine();
  checkNoOverlap([...existing, data]);
  return prisma.scheduleBlock.create({ data });
}

async function updateRoutine(id, input) {
  const current = await prisma.scheduleBlock.findFirst({ where: { id, date: null } });
  if (!current) throw new HttpError(404, 'Data tidak ditemukan');
  const data = block({ ...current, ...input });
  const others = (await routine()).filter((b) => b.id !== id);
  checkNoOverlap([...others, data]);
  return prisma.scheduleBlock.update({ where: { id }, data });
}

async function removeRoutine(id) {
  const { count } = await prisma.scheduleBlock.deleteMany({ where: { id, date: null } });
  if (!count) throw new HttpError(404, 'Data tidak ditemukan');
}

// Satu set utuh untuk satu tanggal; menggantikan yang lama.
async function saveDay(date, inputs) {
  if (date < localDay(new Date(Date.now() - 24 * 3600 * 1000))) v.fail('Tanggal itu sudah lewat');
  if (!Array.isArray(inputs) || !inputs.length || inputs.length > MAX_BLOCKS) v.fail(`blocks harus berisi 1 sampai ${MAX_BLOCKS} blok`);
  const blocks = inputs.map(block);
  checkNoOverlap(blocks);
  await prisma.$transaction([
    prisma.scheduleBlock.deleteMany({ where: { date } }),
    prisma.scheduleBlock.createMany({ data: blocks.map((b) => ({ ...b, date })) }),
  ]);
  return effective(date);
}

const removeDay = (date) => prisma.scheduleBlock.deleteMany({ where: { date } });

// Jadwal tanggal yang sudah lewat tidak berguna lagi.
const cleanup = (now = new Date()) =>
  prisma.scheduleBlock.deleteMany({ where: { date: { not: null, lt: localDay(new Date(now - 24 * 3600 * 1000)) } } });

const ABOUT = 'about';

async function getAbout() {
  const row = await prisma.setting.findUnique({ where: { key: ABOUT } });
  return { value: row?.value || '' };
}

async function setAbout(value) {
  if (typeof value !== 'string' || value.length > 2000) v.fail('Teks maksimal 2000 karakter');
  const text = value.trim();
  if (!text) await prisma.setting.deleteMany({ where: { key: ABOUT } });
  else await prisma.setting.upsert({ where: { key: ABOUT }, create: { key: ABOUT, value: text }, update: { value: text } });
  return { value: text };
}

module.exports = {
  KINDS, MAX_BLOCKS, day, block, minutes, overlaps, localDay, routine, effective, addRoutine, updateRoutine,
  removeRoutine, saveDay, removeDay, cleanup, getAbout, setAbout,
};
