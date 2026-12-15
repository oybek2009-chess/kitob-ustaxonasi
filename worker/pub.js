// Ochiq kutubxona: e'lon qilingan kitoblar (Cloudflare D1)
const SITE = 'https://oybek2009-chess.github.io/kitob-ustaxonasi/';
const MAX_PUB = 1900000;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rid = n => { const a = crypto.getRandomValues(new Uint8Array(n)); return [...a].map(x => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join(''); };
const who = async (req, env) => {
  const ip = req.headers.get('cf-connecting-ip') || 'anon';
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode((env.SALT || 'kitob-ustaxona') + ip));
  return [...new Uint8Array(d)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
};
const LIST_COLS = 'id,title,author,genre,lang,annotation,tagline,look,words,chapters,likes,created,updated';

export async function handlePub(req, env, url, cors, json, allowed) {
  const p = url.pathname;
  if (!env.DB) return json({ error: 'no_db' }, 503, cors);

  // Telegram va boshqalar uchun chiroyli oldindan ko'rinish + saytga yo'naltirish
  let m = p.match(/^\/b\/([a-z0-9]{6,12})$/);
  if (m && req.method === 'GET') {
    const b = await env.DB.prepare('SELECT id,title,author,annotation,tagline,cover IS NOT NULL AS hc FROM books WHERE id=? AND hidden=0').bind(m[1]).first();
    const to = SITE + '#o/' + m[1];
    if (!b) return Response.redirect(SITE, 302);
    const img = url.origin + '/pub/' + b.id + '/cover.jpg';
    const desc = (b.tagline || b.annotation || '').slice(0, 200);
    return new Response(`<!DOCTYPE html><html lang="uz"><head><meta charset="utf-8"><title>${esc(b.title)} — Kitob ustaxonasi</title>
<meta property="og:type" content="book"><meta property="og:title" content="${esc(b.title)}${b.author ? ' — ' + esc(b.author) : ''}">
<meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(to)}">
${b.hc ? `<meta property="og:image" content="${esc(img)}"><meta name="twitter:card" content="summary_large_image">` : ''}
<meta http-equiv="refresh" content="0;url=${esc(to)}"></head><body><a href="${esc(to)}">${esc(b.title)}</a><script>location.replace(${JSON.stringify(to)})</script></body></html>`,
      { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
  }

  m = p.match(/^\/pub\/([a-z0-9]{6,12})\/cover\.jpg$/);
  if (m && req.method === 'GET') {
    const r = await env.DB.prepare('SELECT cover FROM books WHERE id=? AND hidden=0').bind(m[1]).first();
    if (!r || !r.cover || !/^data:image\/(jpeg|png);base64,/.test(r.cover)) return new Response('not found', { status: 404, headers: cors });
    const [h, d] = r.cover.split(',');
    const bin = Uint8Array.from(atob(d), c => c.charCodeAt(0));
    return new Response(bin, { headers: { ...cors, 'content-type': h.includes('png') ? 'image/png' : 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
  }

  if (p === '/pub' && req.method === 'GET') {
    const sort = url.searchParams.get('sort') === 'top' ? 'likes DESC, created DESC' : 'created DESC';
    const g = url.searchParams.get('g') || '', q = (url.searchParams.get('q') || '').slice(0, 60);
    const lim = Math.min(48, Math.max(1, +url.searchParams.get('limit') || 24)), off = Math.max(0, +url.searchParams.get('offset') || 0);
    let sql = `SELECT ${LIST_COLS}, cover IS NOT NULL AS hc FROM books WHERE hidden=0`; const args = [];
    if (g) { sql += ' AND genre=?'; args.push(g); }
    if (q) { sql += ' AND (title LIKE ? OR author LIKE ?)'; args.push('%' + q + '%', '%' + q + '%'); }
    sql += ` ORDER BY ${sort} LIMIT ? OFFSET ?`; args.push(lim, off);
    const r = await env.DB.prepare(sql).bind(...args).all();
    return json({ books: r.results || [] }, 200, { ...cors, 'cache-control': 'public, max-age=30' });
  }

  m = p.match(/^\/pub\/([a-z0-9]{6,12})$/);
  if (m && req.method === 'GET') {
    const r = await env.DB.prepare(`SELECT ${LIST_COLS}, body, cover IS NOT NULL AS hc FROM books WHERE id=? AND hidden=0`).bind(m[1]).first();
    if (!r) return json({ error: 'not_found' }, 404, cors);
    let body = {}; try { body = JSON.parse(r.body || '{}'); } catch {}
    delete r.body;
    return json({ book: { ...r, ...body } }, 200, cors);
  }

  // Quyidagilar faqat saytning o'zidan
  if (!allowed) return json({ error: 'origin' }, 403, cors);

  if (p === '/pub' && req.method === 'POST') {
    if (env.LIMITER) { const { success } = await env.LIMITER.limit({ key: 'pub:' + (await who(req, env)) }); if (!success) return json({ error: 'slow_down' }, 429, cors); }
    const raw = await req.text();
    if (raw.length > MAX_PUB) return json({ error: 'too_large' }, 413, cors);
    let d; try { d = JSON.parse(raw); } catch { return json({ error: 'bad_json' }, 400, cors); }
    const b = d.book || {};
    const plan = (Array.isArray(b.plan) ? b.plan : []).slice(0, 60).map(c => ({ title: String(c.title || '').slice(0, 200) }));
    const ch = {}; let words = 0;
    plan.forEach((_, i) => { const t = String((b.ch || {})[i] || '').slice(0, 120000); ch[i] = t; words += (t.match(/\S+/g) || []).length; });
    if (!b.title || !plan.length || words < 200) return json({ error: 'too_short' }, 400, cors);
    const ill = {}; for (const k of Object.keys(b.ill || {})) if (/^data:image\/jpeg;base64,/.test(b.ill[k]) && b.ill[k].length < 140000) ill[k] = b.ill[k];
    const body = JSON.stringify({ subtitle: String(b.subtitle || '').slice(0, 300), plan, ch, ill, epigraph: b.epigraph || null, dedication: String(b.dedication || '').slice(0, 500), unit: String(b.unit || 'bob').slice(0, 20), kind: String(b.kind || '').slice(0, 20) });
    if (body.length > MAX_PUB) return json({ error: 'too_large' }, 413, cors);
    const cover = typeof b.cover === 'string' && /^data:image\/jpeg;base64,/.test(b.cover) && b.cover.length < 400000 ? b.cover : null;
    const lk = b.look || {}, hx = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : '';
    const look = JSON.stringify({ cst: String(lk.cst || '').slice(0, 20), bg: hx(lk.bg), fg: hx(lk.fg), accent: hx(lk.accent) });
    const now = Date.now();
    const vals = [String(b.title).slice(0, 200), String(b.author || '').slice(0, 120), String(b.genre || '').slice(0, 40), String(b.lang || '').slice(0, 40), String(b.annotation || '').slice(0, 1500), String(b.tagline || '').slice(0, 300), look, cover, body, words, plan.length];
    if (d.id && d.token) {
      const ex = await env.DB.prepare('SELECT token FROM books WHERE id=?').bind(d.id).first();
      if (ex && ex.token === d.token) {
        await env.DB.prepare('UPDATE books SET title=?,author=?,genre=?,lang=?,annotation=?,tagline=?,look=?,cover=?,body=?,words=?,chapters=?,updated=? WHERE id=?').bind(...vals, now, d.id).run();
        return json({ id: d.id, token: d.token, updated: true }, 200, cors);
      }
    }
    const id = rid(8), token = rid(24);
    await env.DB.prepare('INSERT INTO books (id,token,title,author,genre,lang,annotation,tagline,look,cover,body,words,chapters,created,updated) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id, token, ...vals, now, now).run();
    return json({ id, token }, 200, cors);
  }

  m = p.match(/^\/pub\/([a-z0-9]{6,12})\/(like|report|delete)$/);
  if (m && req.method === 'POST') {
    const [, id, act] = m;
    if (act === 'delete') {
      let d = {}; try { d = await req.json(); } catch {}
      const r = await env.DB.prepare('DELETE FROM books WHERE id=? AND token=?').bind(id, String(d.token || '')).run();
      await env.DB.prepare('DELETE FROM likes WHERE book=?').bind(id).run();
      return json({ deleted: !!(r.meta && r.meta.changes) }, 200, cors);
    }
    const w = await who(req, env);
    const tbl = act === 'like' ? 'likes' : 'reports';
    const ins = await env.DB.prepare(`INSERT OR IGNORE INTO ${tbl} (book, who) VALUES (?, ?)`).bind(id, w).run();
    if (ins.meta && ins.meta.changes) {
      if (act === 'like') await env.DB.prepare('UPDATE books SET likes=likes+1 WHERE id=?').bind(id).run();
      else await env.DB.prepare('UPDATE books SET reports=reports+1, hidden=CASE WHEN reports+1>=3 THEN 1 ELSE hidden END WHERE id=?').bind(id).run();
    }
    const r = await env.DB.prepare('SELECT likes FROM books WHERE id=?').bind(id).first();
    return json({ ok: true, likes: r ? r.likes : 0, already: !(ins.meta && ins.meta.changes) }, 200, cors);
  }
  return null;
}
