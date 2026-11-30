// Shared helpers for the API (files starting with "_" are not exposed as routes).
const crypto = require('crypto');

async function cmd(args) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('storage_not_configured');
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(args)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error || 'redis_error');
  return j.result;
}

function clientIp(req) {
  const f = req.headers['x-forwarded-for'];
  return (f ? String(f).split(',')[0] : (req.socket && req.socket.remoteAddress) || 'unknown').trim();
}

const digest = (s) => crypto.createHash('sha256').update(String(s)).digest();
const short = (s) => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 16);

// Checks the ADMIN_PASSWORD header. Locks an IP out for 15 minutes after 5 wrong tries.
// Returns true when allowed; otherwise sends the response and returns false.
async function requireAdmin(req, res) {
  const admin = process.env.ADMIN_PASSWORD;
  if (!admin) { res.status(500).json({ error: 'not_configured' }); return false; }
  const failKey = 'bb:fail:' + short(clientIp(req));
  const fails = Number(await cmd(['GET', failKey])) || 0;
  if (fails >= 5) { res.status(429).json({ error: 'locked' }); return false; }
  const given = req.headers['x-admin-password'] || '';
  if (!crypto.timingSafeEqual(digest(given), digest(admin))) {
    const n = await cmd(['INCR', failKey]);
    if (n === 1) await cmd(['EXPIRE', failKey, '900']);
    res.status(401).json({ error: 'unauthorized' });
    return false;
  }
  if (fails) await cmd(['DEL', failKey]);
  return true;
}

function body(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  return b && typeof b === 'object' ? b : {};
}

module.exports = { cmd, clientIp, requireAdmin, body, short };
