class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function errorHandler(err, req, res, next) {
  if (err.code === 'P2025') return res.status(404).json({ error: 'Data tidak ditemukan' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Terjadi kesalahan di server' : err.message });
}

module.exports = { HttpError, asyncHandler, errorHandler };
