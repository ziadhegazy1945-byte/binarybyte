// Password-protected inbox API for the private dashboard.
const { cmd, requireAdmin, body } = require('./_lib');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  try {
    if (!(await requireAdmin(req, res))) return;
    if (req.method === 'POST') {
      const b = body(req), id = String(b.id || '');
      if (!/^[a-z0-9]{6,40}$/.test(id)) return res.status(400).json({ error: 'bad_id' });
      if (b.action === 'delete') {
        await cmd(['HDEL', 'bb:messages', id]);
      } else if (b.action === 'read' || b.action === 'unread') {
        const raw = await cmd(['HGET', 'bb:messages', id]);
        if (raw) { const rec = JSON.parse(raw); rec.read = b.action === 'read'; await cmd(['HSET', 'bb:messages', id, JSON.stringify(rec)]); }
      } else return res.status(400).json({ error: 'bad_action' });
      return res.status(200).json({ ok: true });
    }
    const flat = (await cmd(['HGETALL', 'bb:messages'])) || [];
    const messages = [];
    for (let i = 1; i < flat.length; i += 2) { try { messages.push(JSON.parse(flat[i])); } catch (e) {} }
    messages.sort((a, b) => (a.at < b.at ? 1 : -1));
    return res.status(200).json({ messages });
  } catch (e) {
    return res.status(500).json({ error: e.message === 'storage_not_configured' ? 'storage_not_configured' : 'server_error' });
  }
};
