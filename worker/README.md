# Bepul umumiy AI (Cloudflare Worker)

Bu Worker saytga bepul Gemini AI'ni beradi. Gemini kaliti Cloudflare'da yashirin saqlanadi, brauzerga va GitHub'ga hech qachon chiqmaydi. Worker faqat `oybek2009-chess.github.io` saytidan kelgan so'rovlarni o'tkazadi.

## 1. Bepul Gemini kalitini olish
1. https://aistudio.google.com/apikey saytiga Google hisobingiz bilan kiring.
2. **Create API key** tugmasini bosing va kalitni nusxalang.
3. Shu Google loyihasida **to'lovni (billing) yoqmang**. To'lov yoqilmasa, limit tugaganda pul yechilmaydi: AI shunchaki ertasigacha to'xtaydi.

## 2. Worker'ni yaratish (brauzerda)
1. https://dash.cloudflare.com saytida ro'yxatdan o'ting yoki kiring.
2. Chap menyuda **Workers & Pages** (yoki **Compute**) bo'limini oching, so'ng **Create** → **Worker** → **Hello World**.
3. Nomiga `kitob-ai` deb yozing va **Deploy** tugmasini bosing.
4. **Edit code** tugmasini bosing. Ichidagi hamma kodni o'chirib, `worker.js` fayli matnini qo'ying va **Deploy** tugmasini bosing.

## 3. Kalitni yashirin sozlamaga qo'yish
1. Worker sahifasida **Settings** → **Variables and Secrets** → **Add**.
2. Type: **Secret**, Name: `GEMINI_KEY`, Value: Gemini kalitingiz.
3. **Deploy** (yoki **Save**) tugmasini bosing.

## 4. Tekshirish
Brauzerda `https://kitob-ai.<sizning-nomingiz>.workers.dev/health` manzilini oching. `"key":true` yozuvi chiqsa, hammasi tayyor.

Shu manzilni (kalitni emas!) sayt kodidagi `FREE_AI` qatoriga yozish kerak.

## Qo'shimcha: daqiqalik cheklov
`wrangler.toml` fayli bitta IP manzildan daqiqasiga 10 tadan ortiq so'rovni to'xtatadi. U faqat terminal orqali joylanganda ishlaydi:

```
npx wrangler login
npx wrangler deploy
npx wrangler secret put GEMINI_KEY
```

Brauzer orqali joylansa, bu cheklov bo'lmaydi, lekin Google'ning bepul kunlik limiti baribir ishlaydi.

Eslatma: Gemini'ning bepul tarifida Google so'rovlardan o'z xizmatlarini yaxshilash uchun foydalanishi mumkin.
