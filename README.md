# SK Tech

Free online tools website: calculators, file converters, PDF tools, and app downloads.
Sab files user ke apne browser mein process hoti hain — server par upload nahi hotin.

## Tools (version 1)
- **Calculators:** Stock Profit/Loss (PSX: commission, sales tax, CGT, break-even), Stock Average, Zakat, Loan EMI, Percentage
- **Converters:** Image (JPG/PNG/WEBP + resize), PDF → Excel, Excel/CSV → PDF, Images → PDF, PDF → JPG/PNG
- **PDF Tools:** PDF Editor (text, signature/image, white-out, rotate, delete pages), Merge & Split
- **Software:** install as app on Windows / Android / iPhone (PWA). `.exe` / `.apk` download buttons show automatically once their links are set.

## Vercel par lagana (pehli baar)
1. vercel.com → **Add New… → Project** → GitHub se `sk-tech` repository **Import** karein.
2. Framework: **Vite** (khud pehchan lega). Build command `npm run build`, output `dist`.
3. **Deploy** dabayein. Website `https://<naam>.vercel.app` par aa jayegi.

## Settings (Vercel → Project → Settings → Environment Variables)
| Naam | Kya hai |
|---|---|
| `SITE_URL` | (Optional) Website ka address. Na dein to Vercel ka asli production address khud lag jata hai — domain kharidne ke baad bhi. |
| `CONTACT_EMAIL` | Contact page par dikhne wala email |
| `ADSENSE_CLIENT` | AdSense approval ke baad: `ca-pub-xxxxxxxxxxxxxxxx` — ads aur `ads.txt` khud lag jayenge |
| `VITE_EXE_URL` | Windows installer (.exe) ka download link |
| `VITE_APK_URL` | Android (.apk) ka download link |

Setting badalne ke baad **Redeploy** karein.

## Google par lana
1. https://search.google.com/search-console → website add karein → verify.
2. **Sitemaps** mein `sitemap.xml` submit karein (khud banta hai).

## Naya tool add karna
1. `calculators/`, `converters/` ya `pdf-tools/` mein nayi `.html` page (koi bhi maujooda page copy karein).
2. Us ka code `src/tools/` mein.
3. Category page (`index.html`) par tile add karein. Sitemap khud update ho jata hai.

## Local chalana
```
npm install
npm run dev
```
