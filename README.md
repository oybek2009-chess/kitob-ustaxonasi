# Kitob ustaxonasi

Kitob ustaxonasi badiiy kitob yaratish uchun bir sahifali veb-ilova. Siz janrni tanlab, g'oyangizni yozasiz, kitobni esa sun'iy intellekt yozadi.

## Imkoniyatlar

- **30 ta badiiy janr:** roman, to'plam, she'riyat va pyesa turlari. Ular orasida detektiv, fentezi, tarixiy roman, distopiya, urush romani, doston va boshqalar bor.
- **Batafsil sozlamalar:** har bir janrning 6–8 ta o'z sozlamasi bor. Qo'shimcha 14 ta kengaytirilgan sozlama ham bor: syujet, qahramonlar, antagonist, final va boshqalar. Bundan tashqari hikoyachi, ohang, sur'at, uslub, hajm, til va AI sifatini tanlash mumkin.
- **Professional sifat nazorati:** AI avval rejani yozadi, so'ng muharrir uni mantiq va izchillik bo'yicha tekshiradi. Har bir bo'lak yozilgach, muharrir mantiq va uslubni tuzatadi, korrektor esa imlo, grammatika va tinish belgilarini tekshiradi. Yozilgan boblarni "Imlo va mantiqni tekshirish" tugmasi bilan qayta tekshirtirish mumkin.
- **6 ta sayt mavzusi:** Asl, Olov, Qizil portfolio, Bordo nafis, Noir gazeta va Glitch. Mavzu palitra tugmasi yoki T tugmasi bilan almashtiriladi. Kutubxona sahifasi har bir mavzuda o'z bezaklariga ega.
- **Kitob hajmi:** 60, 120, 200 yoki 300 bet. Odatiy hajm taxminan 200 bet (~50 000 so'z). Uzun boblar bir necha bo'lakda yoziladi, to'xtab qolsa davom ettirish mumkin.
- **O'qish sahifasi:** rim raqamli bob boshlanishi, bet raqamlari, Oq, Qog'oz va Tun fonlari, harf o'lchami, "Diqqat" rejimi va ← → bilan sahifa almashtirish.
- **Jonli ko'rinish:** g'oya va sozlamalarni kiritayotganingizda muqova, kitob hajmi va bet soni shu zahoti ko'rinib turadi.
- **To'liq kitob:** quyidagi qismlar tayyorlanadi:
  - reja;
  - muqova;
  - titul;
  - mualliflik huquqi sahifasi (ISBN, UDK, litsenziya);
  - bag'ishlov va epigraf;
  - mundarija;
  - boblar;
  - orqa muqova.
- **Kutubxona:** kitoblar javonda turadi. Qidiruv, filtrlar va muqovalar ko'rinishi bor.
- **Eksport:** PDF (tayyor A5 kitob fayli: muqova, mundarija, bet raqamlari, rasmlar), Word (.docx, A5 kitob sahifalari, rasmlar va bet raqamlari bilan), PowerPoint (.pptx, muqova, qahramonlar va har bir bob slaydi bilan kitob taqdimoti), EPUB va FB2 (elektron kitob o'quvchilar uchun), HTML, TXT va Markdown. Kitobni Telegram orqali ulashish mumkin.
- **Zaxira:** barcha kitoblarni bitta faylga yuklab olib, boshqa qurilmada tiklash mumkin. Kitoblar brauzerning IndexedDB xotirasida saqlanadi.
- **Ovozli o'qish:** bobni brauzer ovoz chiqarib o'qib beradi (o'zbekcha ovoz Microsoft Edge'da bor).
- **AI yordamchi:** matndan bo'lakni belgilab, uni qayta yozdirish, kengaytirish, dialog qo'shish, qisqartirish yoki imlosini tuzatish mumkin.
- **Qahramonlar va olam:** ismlar, joylar va faktlar bir sahifada turadi; AI har bir bobni shularga tayanib yozadi.
- **Lotin ↔ kirill:** tayyor kitobning boshqa alifbodagi nusxasini yaratadi.
- **Ilova:** saytni telefon yoki kompyuterga ilova sifatida o'rnatish mumkin, yozilgan kitoblar internetsiz ham ochiladi.
- **AI muqova va rasmlar:** muqovani va har bir bob uchun illyustratsiyani AI chizadi (Cloudflare FLUX, limit tugasa Pollinations).
- **Ochiq kutubxona:** kitobni saytda hamma uchun e'lon qilish, o'qish, layk bosish, shikoyat qilish va kitobni o'z kutubxonangizga saqlash. Har bir kitobning Telegram'da muqova bilan ochiladigan havolasi bor.
- **Muharrir bilan suhbat:** kitob haqida AI muharrir bilan gaplashasiz; u bobni qayta yozishni yoki faktlar daftariga yozib qo'yishni taklif qiladi.
- **Davomi va tarjima:** bitta tugma bilan kitobning 2-qismini boshlash yoki uni 13 tildan biriga bob-bob tarjima qilish mumkin.
- **Audio fayl (sinov):** bobni Gemini ovozi bilan WAV faylga aylantirish.
- **Uzoq yozishda:** ekran o'chmaydi, sahifa nomida jarayon ko'rinadi, tugaganda bildirishnoma keladi, sahifa yopilib qolsa keyingi safar davom ettirish taklif qilinadi.
- **Yozish statistikasi:** bugun yozilgan so'zlar, ketma-ket kunlar seriyasi va 14 kunlik grafik.

## Ishga tushirish

`index.html` faylini brauzerda oching yoki saytni istalgan statik hostingga joylang (GitHub Pages, Cloudflare Pages). Server kerak emas.

Sayt manzili: https://oybek2009-chess.github.io/kitob-ustaxonasi/

AI avtomatik ulangan: sayt bepul umumiy Gemini AI bilan Cloudflare Worker orqali ishlaydi (kod va yo'riqnoma `worker/` papkasida). Uning kunlik limiti barcha foydalanuvchilar uchun umumiy.

Xohlagan foydalanuvchi yuqoridagi **AI** tugmasini bosib, o'z API kalitini ulashi mumkin:

- **Claude** (eng sifatli, pullik): kalitni [platform.claude.com](https://platform.claude.com/settings/keys) saytidan olasiz.
- **Gemini** (kaliti bepul, kunlik limiti bor): kalitni [aistudio.google.com](https://aistudio.google.com/apikey) saytidan olasiz.

Kalit faqat foydalanuvchining brauzerida saqlanadi va faqat tanlangan AI xizmatiga yuboriladi. Kitoblar ham shu brauzerda saqlanadi.

## Mualliflik huquqi

© 2026 Kitob ustaxonasi. Barcha huquqlar himoyalangan.

Aloqa:

- Telegram: [@x3_stone](https://t.me/x3_stone)
- Gmail: pb8074485@gmail.com
- Telefon: +998 93 283 81 33
