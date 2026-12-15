// Kitob ustaxonasi: bepul umumiy AI uchun Cloudflare Worker.
// Gemini kaliti Cloudflare'da yashirin saqlanadi (GEMINI_KEY) va brauzerga hech qachon chiqmaydi.

const ALLOWED_ORIGINS = ['https://oybek2009-chess.github.io'];
const MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest'];
const MAX_BODY = 600000; // ~600 KB so'rov

const json = (obj, status, headers) =>
  new Response(JSON.stringify(obj), { status, headers: { ...headers, 'content-type': 'application/json' } });

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const allowed = ALLOWED_ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    const cors = {
      'access-control-allow-origin': allowed ? origin : ALLOWED_ORIGINS[0],
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'content-type',
      'access-control-expose-headers': 'retry-after, x-free-limit',
      'access-control-max-age': '86400',
      vary: 'origin',
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const url = new URL(req.url);
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/health'))
      return json({ ok: true, service: 'kitob-ai', key: !!env.GEMINI_KEY }, 200, cors);

    const m = url.pathname.match(/^\/gemini\/([\w.-]+)$/);
    if (req.method !== 'POST' || !m) return json({ error: 'not_found' }, 404, cors);
    if (!allowed) return json({ error: 'origin' }, 403, cors);
    if (!MODELS.includes(m[1])) return json({ error: 'model' }, 400, cors);
    if (!env.GEMINI_KEY) return json({ error: 'no_key' }, 503, cors);

    // Bir kishi daqiqasiga juda ko'p so'rov yubormasin (LIMITER bog'lamasi ixtiyoriy)
    if (env.LIMITER) {
      const ip = req.headers.get('cf-connecting-ip') || 'anon';
      const { success } = await env.LIMITER.limit({ key: ip });
      if (!success) return json({ error: 'slow_down' }, 429, { ...cors, 'retry-after': '30' });
    }

    const raw = await req.text();
    if (raw.length > MAX_BODY) return json({ error: 'too_large' }, 413, cors);
    let inBody;
    try { inBody = JSON.parse(raw); } catch { return json({ error: 'bad_json' }, 400, cors); }
    // Faqat matn so'rovi o'tadi: boshqa maydonlar (tools va h.k.) olib tashlanadi
    const contents = (Array.isArray(inBody.contents) ? inBody.contents : []).slice(0, 4).map(c => ({
      role: c && c.role === 'model' ? 'model' : 'user',
      parts: (Array.isArray(c && c.parts) ? c.parts : []).filter(p => p && typeof p.text === 'string').map(p => ({ text: p.text })),
    }));
    if (!contents.length || !contents[0].parts.length) return json({ error: 'empty' }, 400, cors);
    const gc = inBody.generationConfig || {};
    const generationConfig = { maxOutputTokens: Math.min(+gc.maxOutputTokens || 8192, 32768) };
    if (gc.responseMimeType === 'application/json') generationConfig.responseMimeType = 'application/json';

    const g = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m[1]}:streamGenerateContent?alt=sse`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
      body: JSON.stringify({ contents, generationConfig }),
    });

    const h = new Headers(cors);
    h.set('cache-control', 'no-store');
    if (g.status === 429) { // Google'ning bepul kunlik limiti tugadi
      h.set('x-free-limit', '1');
      return json({ error: 'free_limit' }, 429, Object.fromEntries(h));
    }
    if (!g.ok) {
      const t = (await g.text()).slice(0, 400);
      // Kalit bilan bog'liq xatolar foydalanuvchiga "kalitingiz noto'g'ri" bo'lib ko'rinmasin
      return json({ error: 'upstream', status: g.status, detail: g.status === 400 ? t : '' }, g.status === 400 ? 400 : 502, Object.fromEntries(h));
    }
    h.set('content-type', g.headers.get('content-type') || 'text/event-stream');
    return new Response(g.body, { status: 200, headers: h });
  },
};
