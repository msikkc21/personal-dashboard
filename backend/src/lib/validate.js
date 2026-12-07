const { HttpError } = require('./http');

const MAX_AMOUNT = 9999999999.99; // Decimal(12,2)

function fail(message) {
  throw new HttpError(400, message);
}

function id(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 2147483647) fail('ID tidak valid');
  return n;
}

function text(value, field, max = 191) {
  if (typeof value !== 'string' || !value.trim()) fail(`${field} wajib diisi`);
  if (value.trim().length > max) fail(`${field} maksimal ${max} karakter`);
  return value.trim();
}

function oneOf(value, field, allowed) {
  if (!allowed.includes(value)) fail(`${field} harus salah satu dari: ${allowed.join(', ')}`);
  return value;
}

function amount(value, field = 'amount') {
  const n = typeof value === 'number' ? Math.round(value * 100) / 100 : NaN;
  if (!(n > 0 && n <= MAX_AMOUNT)) fail(`${field} harus angka lebih dari 0`);
  return n;
}

function balance(value, field) {
  return value === 0 ? 0 : amount(value, field);
}

function date(value, field) {
  if (value === null || value === '') return null;
  const d = new Date(value);
  if (typeof value !== 'string' || Number.isNaN(d.getTime())) fail(`${field} bukan tanggal yang valid`);
  return d;
}

module.exports = { fail, id, text, oneOf, amount, balance, date };
