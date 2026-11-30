// Receives contact form submissions and stores them for the private dashboard.
const crypto = require('crypto');
const { cmd, clientIp, body, short } = require('./_lib');

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'method_not_allowed' });
  const b = body(req);
  if (b._honey) return res.status(200).json({ success: true }); // bots: pretend success

  const name = clean(b.name, 80), email = clean(b.email, 120), company = clean(b.company, 80), message = clean(b.message, 4000);
  if (name.length < 2 || message.length < 10 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return res.status(400).json({ success: false, error: 'invalid' });
  }
  try {
    const key = 'bb:rate:' + short(clientIp(req));
    const n = await cmd(['INCR', key]);
    if (n === 1) await cmd(['EXPIRE', key, '3600']);
    if (n > 5) return res.status(429).json({ success: false, error: 'rate_limited' });
    if ((await cmd(['HLEN', 'bb:messages'])) >= 2000) return res.status(507).json({ success: false, error: 'inbox_full' });
    const id = Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
    await cmd(['HSET', 'bb:messages', id, JSON.stringify({ id, name, email, company, message, at: new Date().toISOString(), read: false })]);
    return res.status(200).json({ success: true });
  } catch (e) {
    return res.status(500).json({ success: false, error: e.message === 'storage_not_configured' ? 'not_configured' : 'server_error' });
  }
};
