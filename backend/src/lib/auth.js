const crypto = require('crypto');

const digest = (value) => crypto.createHash('sha256').update(String(value)).digest();

function requireToken(token) {
  const expected = digest(token);
  return (req, res, next) => {
    const header = req.get('authorization') || '';
    // EventSource tidak bisa mengirim header, jadi hanya /events yang boleh lewat query.
    const given = header.startsWith('Bearer ') ? header.slice(7) : req.path === '/events' ? req.query.token : '';
    if (given && crypto.timingSafeEqual(digest(given), expected)) return next();
    res.status(401).json({ error: 'Token salah atau belum diisi' });
  };
}

module.exports = { requireToken };
