// Kitob ustaxonasi: bepul umumiy AI uchun Cloudflare Worker.
// Gemini kaliti Cloudflare'da yashirin saqlanadi (GEMINI_KEY) va brauzerga hech qachon chiqmaydi.
// Zaxira tartibi: so'ralgan Gemini modeli -> boshqa Gemini modellari -> Cloudflare Workers AI.

import { handlePub } from './pub.js';

const ALLOWED_ORIGINS = ['https://oybek2009-chess.github.io'];
const MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest'];
// Gemini zaxiralari: band, topilmadi yoki javob bermasa, keyingisi sinaladi
const GEMINI_CHAIN = {
  'gemini-flash-latest': ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'],
  'gemini-flash-lite-latest': ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-2.0-flash-lite', 'gemini-flash-latest', 'gemini-2.0-flash'],
};
// Oxirgi zaxira: Cloudflare'ning o'z AI modellari (kalit kerak emas, kunlik bepul limit bor)
const CF_MODELS = ['@cf/google/gemma-3-12b-it', '@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/meta/llama-3.1-8b-instruct'];
// Muqova rasmlari: Cloudflare Workers AI rasm modellari (kalit kerak emas)
const IMG_MODELS = [
  { id: '@cf/black-forest-labs/flux-1-schnell', input: p => ({ prompt: p, steps: 8 }) },
  { id: '@cf/leonardo/lucid-origin', input: p => ({ prompt: p, width: 832, height: 1248 }) },
  { id: '@cf/leonardo/phoenix-1.0', input: p => ({ prompt: p, width: 832, height: 1248 }) },
  { id: '@cf/black-forest-labs/flux-2-klein-4b', input: p => ({ prompt: p }) },
];
const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const MAX_BODY = 600000;
const HEAD_TIMEOUT = 15000; // javob boshlanishini kutish (ms)
// Yaqinda ishlamagan modellar bir necha daqiqa chetlab o'tiladi (har so'rovda kutmaslik uchun)
const DOWN = new Map();
const SKIP_MS = 5 * 60 * 1000;
const isDown = m => (DOWN.get(m) || 0) > Date.now();

const json = (obj, status, headers) =>
  new Response(JSON.stringify(obj), { status, headers: { ...headers, 'content-type': 'application/json' } });

const withTimeout = async (url, init, ms) => {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...init, signal: ctl.signal }); }
  catch { return null; }
  finally { clearTimeout(t); }
};

// Workers AI oqimini Gemini SSE ko'rinishiga o'giradi (sayt bir xil formatni o'qiydi)
const cfToGemini = stream => {
  const enc = new TextEncoder(), dec = new TextDecoder();
  let buf = '';
  const out = text => enc.encode('data: ' + JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text }] } }] }) + '\n\n');
  return stream.pipeThrough(new TransformStream({
    transform(chunk, ctl) {
      buf += dec.decode(chunk, { stream: true });
      let k;
      while ((k = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, k).trim(); buf = buf.slice(k + 1);
        if (!line.startsWith('data:')) continue;
        const d = line.slice(5).trim();
        if (!d || d === '[DONE]') continue;
        try { const j = JSON.parse(d); const t = j.response ?? j.choices?.[0]?.delta?.content; if (t) ctl.enqueue(out(t)); } catch {}
      }
    },
    flush(ctl) {
      ctl.enqueue(enc.encode('data: ' + JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: '' }] }, finishReason: 'STOP' }] }) + '\n\n'));
    },
  }));
};

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const allowed = ALLOWED_ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    const cors = {
      'access-control-allow-origin': allowed ? origin : ALLOWED_ORIGINS[0],
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'content-type',
      'access-control-expose-headers': 'retry-after, x-free-limit, x-model',
      'access-control-max-age': '86400',
      vary: 'origin',
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const url = new URL(req.url);
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/health'))
      return json({ ok: true, service: 'kitob-ai', key: !!env.GEMINI_KEY, backup: !!env.AI }, 200, cors);

    if (url.pathname === '/pub' || url.pathname.startsWith('/pub/') || url.pathname.startsWith('/b/')) {
      const r = await handlePub(req, env, url, cors, json, allowed);
      if (r) return r;
      return json({ error: 'not_found' }, 404, cors);
    }

    if (req.method === 'POST' && url.pathname === '/tts') {
      if (!allowed) return json({ error: 'origin' }, 403, cors);
      if (!env.GEMINI_KEY) return json({ error: 'no_tts' }, 503, cors);
      if (env.LIMITER) {
        const { success } = await env.LIMITER.limit({ key: 'tts:' + (req.headers.get('cf-connecting-ip') || 'anon') });
        if (!success) return json({ error: 'slow_down' }, 429, { ...cors, 'retry-after': '30' });
      }
      let body; try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400, cors); }
      const text = String(body && body.text || '').slice(0, 1500).trim();
      const voice = /^[A-Z][a-z]+$/.test(body && body.voice || '') ? body.voice : 'Kore';
      if (!text) return json({ error: 'empty' }, 400, cors);
      const errs = [];
      for (const tm of ['gemini-2.5-flash-preview-tts']) {
        if (DOWN.get(tm) > Date.now()) continue;
        try {
          const g = await withTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${tm}:generateContent`, {
            method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
            body: JSON.stringify({ contents: [{ parts: [{ text: String(body.style || 'Read this book passage aloud as a warm, expressive audiobook narrator') + ':\n\n' + text }] }],
              generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } }),
          }, 200000);
          if (!g) { errs.push(tm + ': timeout'); continue; }
          const j = await g.json().catch(() => ({}));
          const part = (((j.candidates || [])[0] || {}).content || {}).parts?.find(x => x.inlineData && x.inlineData.data);
          if (g.ok && part) {
            const rate = +((part.inlineData.mimeType || '').match(/rate=(\d+)/) || [])[1] || 24000;
            return json({ audio: part.inlineData.data, rate, model: tm }, 200, cors);
          }
          errs.push(tm + ': ' + g.status + ' ' + String(j.error && j.error.message || 'no audio').slice(0, 140));
          if (g.status === 429) return json({ error: 'free_limit', detail: errs }, 429, { ...cors, 'x-free-limit': '1' });
          DOWN.set(tm, Date.now() + (g.status === 404 || g.status === 400 ? 6 * 3600e3 : 2 * 60e3));
        } catch (e) { errs.push(tm + ': ' + String(e && e.message || e).slice(0, 100)); }
      }
      return json({ error: 'tts_failed', detail: errs }, 503, cors);
    }

    if (req.method === 'POST' && url.pathname === '/image') {
      if (!allowed) return json({ error: 'origin' }, 403, cors);
      if (env.LIMITER) {
        const { success } = await env.LIMITER.limit({ key: 'img:' + (req.headers.get('cf-connecting-ip') || 'anon') });
        if (!success) return json({ error: 'slow_down' }, 429, { ...cors, 'retry-after': '30' });
      }
      let body; try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400, cors); }
      const prompt = String(body && body.prompt || '').slice(0, 1800).trim();
      if (prompt.length < 10) return json({ error: 'empty' }, 400, cors);
      const errs = [], wide = body.shape === 'wide';
      const W = wide ? 1024 : 832, H = wide ? 640 : 1248;
      // 1) Cloudflare Workers AI (kunlik bepul limit bor)
      for (const mdl of (env.AI && !(DOWN.get('cf-img') > Date.now()) ? IMG_MODELS : [])) {
        try {
          const r = await env.AI.run(mdl.id, mdl.input(prompt));
          let data, type = 'image/jpeg';
          if (r && typeof r.image === 'string') data = r.image;
          else if (r instanceof ReadableStream) { data = b64(await new Response(r).arrayBuffer()); type = 'image/png'; }
          else if (r instanceof ArrayBuffer || ArrayBuffer.isView(r)) { data = b64(r.buffer || r); type = 'image/png'; }
          if (data && data.length > 1000) return json({ image: `data:${type};base64,${data}`, model: mdl.id }, 200, cors);
        } catch (e) {
          const msg = String(e && e.message || e);
          errs.push(mdl.id.split('/').pop() + ': ' + msg.slice(0, 160));
          if (/4006|daily free allocation/.test(msg)) { DOWN.set('cf-img', Date.now() + 30 * 60e3); break; }
        }
      }
      // 2) Gemini rasm modellari (kalit orqali)
      for (const gm of (env.GEMINI_KEY ? ['gemini-2.5-flash-image', 'gemini-2.0-flash-preview-image-generation'] : [])) {
        if (DOWN.get(gm) > Date.now()) continue;
        try {
          const g = await withTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${gm}:generateContent`, {
            method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
            body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt + (wide ? ' Wide horizontal 16:10 image.' : ' Tall vertical 2:3 image.') }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }),
          }, 60000);
          const j = await g.json().catch(() => ({}));
          const part = (((j.candidates || [])[0] || {}).content || {}).parts?.find(x => x.inlineData && x.inlineData.data);
          if (g.ok && part) return json({ image: `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`, model: gm }, 200, cors);
          errs.push(gm + ': ' + g.status + ' ' + String(j.error && j.error.message || 'no image').slice(0, 120));
          DOWN.set(gm, Date.now() + (g.status === 429 ? 10 * 60e3 : g.status === 404 || g.status === 400 ? 6 * 3600e3 : 2 * 60e3));
        } catch (e) { errs.push(gm + ': ' + String(e && e.message || e).slice(0, 100)); }
      }
      return json({ error: 'image_failed', detail: errs }, 503, cors);
    }

    const m = url.pathname.match(/^\/gemini\/([\w.-]+)$/);
    if (req.method !== 'POST' || !m) return json({ error: 'not_found' }, 404, cors);
    if (!allowed) return json({ error: 'origin' }, 403, cors);
    if (!MODELS.includes(m[1])) return json({ error: 'model' }, 400, cors);

    if (env.LIMITER) {
      const ip = req.headers.get('cf-connecting-ip') || 'anon';
      const { success } = await env.LIMITER.limit({ key: ip });
      if (!success) return json({ error: 'slow_down' }, 429, { ...cors, 'retry-after': '30' });
    }

    const raw = await req.text();
    if (raw.length > MAX_BODY) return json({ error: 'too_large' }, 413, cors);
    let inBody;
    try { inBody = JSON.parse(raw); } catch { return json({ error: 'bad_json' }, 400, cors); }
    const contents = (Array.isArray(inBody.contents) ? inBody.contents : []).slice(0, 4).map(c => ({
      role: c && c.role === 'model' ? 'model' : 'user',
      parts: (Array.isArray(c && c.parts) ? c.parts : []).filter(p => p && typeof p.text === 'string').map(p => ({ text: p.text })),
    }));
    if (!contents.length || !contents[0].parts.length) return json({ error: 'empty' }, 400, cors);
    const gc = inBody.generationConfig || {};
    const wantJson = gc.responseMimeType === 'application/json';
    const generationConfig = { maxOutputTokens: Math.min(+gc.maxOutputTokens || 8192, 32768) };
    if (wantJson) generationConfig.responseMimeType = 'application/json';

    const h = new Headers(cors);
    h.set('cache-control', 'no-store');
    h.set('content-type', 'text/event-stream; charset=utf-8');
    let quota = false;

    // 1) Gemini modellari navbat bilan
    if (env.GEMINI_KEY) {
      const chain = GEMINI_CHAIN[m[1]];
      const live = chain.filter(x => !isDown(x));
      for (const model of live.length ? live : chain) {
        const g = await withTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
          body: JSON.stringify({ contents, generationConfig }),
        }, HEAD_TIMEOUT);
        if (g && g.ok) { DOWN.delete(model); h.set('x-model', model); return new Response(g.body, { status: 200, headers: h }); }
        if (!g || g.status >= 500 || g.status === 404) DOWN.set(model, Date.now() + SKIP_MS);
        if (g && g.status === 429) quota = true;
        if (g && g.status === 400) {
          const t = await g.text();
          // Model topilmasa yoki qo'llamasa keyingisiga o'tamiz, boshqa 400 xatolar qaytariladi
          if (/not found|not supported|unsupported|model/i.test(t)) DOWN.set(model, Date.now() + 60 * 60 * 1000);
          else return json({ error: 'upstream', status: 400, detail: t.slice(0, 400) }, 400, cors);
        } else if (g) { try { await g.body?.cancel(); } catch {} }
      }
    }

    // 2) Cloudflare Workers AI (oxirgi zaxira)
    if (env.AI) {
      const prompt = contents.map(c => c.parts.map(p => p.text).join('\n')).join('\n\n');
      for (const model of CF_MODELS) {
        try {
          const stream = await env.AI.run(model, {
            messages: [
              { role: 'system', content: "Sen o'zbek tilida yaxshi yozadigan yordamchisan. Foydalanuvchi qaysi tilni so'rasa, shu tilda yoz." + (wantJson ? ' Javob faqat bitta to\'g\'ri JSON obyekt bo\'lsin, boshqa matnsiz.' : '') },
              { role: 'user', content: prompt },
            ],
            stream: true,
            max_tokens: Math.min(generationConfig.maxOutputTokens, 8192),
          });
          h.set('x-model', model);
          return new Response(cfToGemini(stream), { status: 200, headers: h });
        } catch {}
      }
    }

    if (quota) { h.set('x-free-limit', '1'); return json({ error: 'free_limit' }, 429, Object.fromEntries(h)); }
    return json({ error: 'all_busy' }, 503, cors);
  },
};
