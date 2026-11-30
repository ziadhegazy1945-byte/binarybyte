// Website content: public read, password-protected write.
// Stores edited text/settings and portfolio projects so changes go live without redeploying.
const { cmd, requireAdmin, body } = require('./_lib');

const str = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, max);
const parse = (raw, fallback) => { try { const v = JSON.parse(raw); return v == null ? fallback : v; } catch (e) { return fallback; } };

function cleanContent(c) {
  c = c && typeof c === 'object' ? c : {};
  const out = { text: {}, special: {} };
  const t = c.text && typeof c.text === 'object' ? c.text : {};
  for (const k of Object.keys(t).slice(0, 400)) {
    if (/^[a-z0-9_-]{1,30}\.\d{1,3}\.[a-z0-9]{1,8}$/.test(k) && typeof t[k] === 'string') out.text[k] = str(t[k], 2000).trim();
  }
  const s = c.special && typeof c.special === 'object' ? c.special : {};
  if (s.title) out.special.title = str(s.title, 120).trim();
  if (s.description) out.special.description = str(s.description, 300).trim();
  if (s.handle) out.special.handle = str(s.handle, 60).trim();
  if (s.email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.email) && s.email.length <= 120) out.special.email = s.email;
  if (s.instagram && /^https:\/\/[^\s]+$/i.test(s.instagram) && s.instagram.length <= 300) out.special.instagram = s.instagram;
  for (const k of ['electric', 'baby']) if (s[k] && /^#[0-9a-f]{6}$/i.test(s[k])) out.special[k] = s[k];
  if (Array.isArray(c.faq)) out.faq = c.faq.slice(0, 20).map((x) => ({ q: str(x && x.q, 200).trim(), a: str(x && x.a, 1200).trim() })).filter((x) => x.q && x.a);
  if (Array.isArray(c.tech)) out.tech = c.tech.slice(0, 40).map((x) => str(x, 40).trim()).filter(Boolean);
  if (out.faq && !out.faq.length) delete out.faq;
  if (out.tech && !out.tech.length) delete out.tech;
  return out;
}

const img = (v) => { v = String(v || ''); return /^(https:\/\/[^\s]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/.test(v) && v.length <= 400000 ? v : ''; };
const url = (v) => { v = String(v || '').trim(); return /^https?:\/\/[^\s]+$/i.test(v) && v.length <= 300 ? v : ''; };

function cleanProjects(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 60).map((p) => ({
    id: str(p && p.id, 40).replace(/[^a-z0-9]/gi, '') || Date.now().toString(36),
    title: str(p && p.title, 80).trim(), category: str(p && p.category, 40).trim(), year: str(p && p.year, 4).trim(),
    description: str(p && p.description, 240).trim(), link: url(p && p.link), image: img(p && p.image)
  })).filter((p) => p.title.length >= 2);
}

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=30');
      let c, p;
      try { [c, p] = await Promise.all([cmd(['GET', 'bb:content']), cmd(['GET', 'bb:projects'])]); }
      catch (e) { return res.status(200).json({ content: {}, projects: [] }); }
      return res.status(200).json({ content: parse(c, {}), projects: parse(p, []) });
    }
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
    if (!(await requireAdmin(req, res))) return;
    const b = body(req);
    if (b.content !== undefined) {
      const c = JSON.stringify(cleanContent(b.content));
      if (c.length > 300000) return res.status(413).json({ error: 'too_large' });
      await cmd(['SET', 'bb:content', c]);
    }
    if (b.projects !== undefined) {
      const p = JSON.stringify(cleanProjects(b.projects));
      if (p.length > 900000) return res.status(413).json({ error: 'too_large' });
      await cmd(['SET', 'bb:projects', p]);
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: e.message === 'storage_not_configured' ? 'storage_not_configured' : 'server_error' });
  }
};
