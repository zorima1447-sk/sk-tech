# SK Tech

Free online tools website: calculators, file converters, PDF tools, and app downloads.
Sab files user ke apne browser mein process hoti hain — server par upload nahi hotin.

## Tools
- **Calculators:** Stock Profit/Loss (PSX: commission, sales tax, CGT, break-even), Stock Average, Zakat, Loan EMI, Percentage
- **Converters:** Image (JPG/PNG/WEBP + resize), PDF → Excel, Excel/CSV → PDF, Images → PDF, PDF → JPG/PNG
- **PDF Tools:** PDF Editor (text, signature/image, white-out, rotate, delete pages), Merge & Split
- **Universal converter:** Word, Excel, PDF, PowerPoint, TXT, CSV, HTML, JSON, Markdown, images — any to any (+ 24 SEO pages like Word to PDF)
- **Units & Currency:** 12 unit converters (tola, seer, maund, marla, kanal…) and currency with today's rates
- **Software:** Windows `.exe`, Android `.apk`, iPhone (Add to Home Screen)

## Vercel par lagana (pehli baar)
1. vercel.com → **Add New… → Project** → GitHub se `sk-tech` repository **Import** karein.
2. Framework: **Vite** (khud pehchan lega). Build command `npm run build`, output `dist`.
3. **Deploy** dabayein. Website `https://<naam>.vercel.app` par aa jayegi.

## Settings (Vercel → Project → Settings → Environment Variables)
| Naam | Kya hai |
|---|---|
| `SITE_URL` | (Optional) Website ka address. Na dein to Vercel ka asli production address khud lag jata hai — domain kharidne ke baad bhi. |
| `CONTACT_EMAIL` | (Optional) Contact email — default `info@sktraderpk.com` |
| `ADSENSE_CLIENT` | AdSense approval ke baad: `ca-pub-xxxxxxxxxxxxxxxx` — ads aur `ads.txt` khud lag jayenge |
| `VITE_EXE_URL` | Windows installer (.exe) ka download link |
| `VITE_APK_URL` | Android (.apk) ka download link |

Setting badalne ke baad **Redeploy** karein.

## Apps (.exe aur .apk)
`main` par har push ke baad GitHub Actions (**Build apps**) dono files banata hai aur **Releases** mein daal deta hai:
- Windows: `SK-Tech-Setup.exe` (`desktop/`, Electron)
- Android: `SK-Tech.apk` (`mobile/`, Capacitor)

Website ke download buttons ke liye repository **public** honi chahiye (private repository ki release files sirf aap download kar sakte hain), phir Vercel mein:
`VITE_EXE_URL = https://github.com/zorima1447-sk/sk-tech/releases/latest/download/SK-Tech-Setup.exe`
`VITE_APK_URL = https://github.com/zorima1447-sk/sk-tech/releases/latest/download/SK-Tech.apk`

**Android signing key (zaroori, ek dafa):** bina key ke har build nayi "debug" key se sign hota hai, aur naya version purane ke upar install nahi hota. Key ke liye GitHub → Settings → Secrets and variables → Actions mein `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` daalein. Key file ko kabhi gum na karein.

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
