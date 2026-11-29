import { defineConfig, loadEnv } from "vite";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve, relative, sep } from "node:path";

// Every .html file in the project (except partials / node_modules / dist) is a page.
function findPages(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (["node_modules", "dist", "partials", "public", ".git", "src", "desktop", "mobile", "scripts", ".github"].includes(name)) continue;
    const p = resolve(dir, name);
    if (statSync(p).isDirectory()) findPages(p, out);
    else if (name.endsWith(".html")) out.push(p);
  }
  return out;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // Website address for canonical links and the sitemap. On Vercel the real
  // production domain is used automatically (also after a custom domain is added).
  const prod = env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "";
  const SITE_URL = (env.SITE_URL || prod || "https://sk-tech-five.vercel.app").replace(/\/$/, "");
  // APP_BUILD=1: build for the Windows / Android apps (no ads; links point at .html files)
  const APP = env.APP_BUILD === "1";
  const ADSENSE = APP ? "" : env.ADSENSE_CLIENT || ""; // e.g. ca-pub-1234567890123456
  const EMAIL = env.CONTACT_EMAIL || "info@sktraderpk.com";
  const contact = EMAIL
    ? `<div class="card"><p>📧 Email: <a href="mailto:${EMAIL}">${EMAIL}</a></p><p class="small muted">We usually reply within 2 working days.</p></div>`
    : `<div class="card"><p>📧 Our contact email is coming soon.</p></div>`;
  const root = process.cwd();
  const pages = findPages(root);
  const part = (n) => readFileSync(resolve(root, "partials", n), "utf8");

  const urlFor = (file) => {
    let p = "/" + relative(root, file).split(sep).join("/");
    p = p.replace(/index\.html$/, "").replace(/\.html$/, "");
    return p === "/" ? "/" : p.replace(/\/$/, "");
  };

  const adsHead = ADSENSE
    ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE}" crossorigin="anonymous"></script>`
    : "";
  const adSlot = ADSENSE
    ? `<div class="ad-slot"><ins class="adsbygoogle" style="display:block" data-ad-client="${ADSENSE}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>`
    : "";

  return {
    build: {
      rollupOptions: { input: Object.fromEntries(pages.map((f) => [relative(root, f), f])) },
      chunkSizeWarningLimit: 2000,
    },
    plugins: [
      {
        name: "sk-partials",
        transformIndexHtml: {
          order: "pre",
          handler(html, ctx) {
            const url = urlFor(ctx.filename);
            const out = html
              .replace("<!--#head-->", part("head.html"))
              .replace("<!--#header-->", part("header.html"))
              .replace("<!--#footer-->", part("footer.html"))
              .replaceAll("<!--#ad-->", adSlot)
              .replace("<!--#contact-->", contact)
              .replaceAll("%EMAIL%", EMAIL)
              .replace("<!--#converter-tiles-->", part("converter-tiles.html"))
              .replace("<!--#adsense-->", adsHead)
              .replaceAll("%SITE_URL%", SITE_URL)
              .replaceAll("%PAGE_URL%", SITE_URL + (url === "/" ? "/" : url))
              .replaceAll("%YEAR%", String(new Date().getFullYear()));
            if (!APP) return out;
            // inside the apps there is no web server with clean URLs: link to the real files
            const known = new Set(pages.map(urlFor));
            return out.replace(/href="(\/[^"#?.]*)"/g, (m, u) => {
              const clean = u === "/" ? "/" : u.replace(/\/$/, "");
              if (!known.has(clean)) return m;
              const isDir = pages.some((f) => urlFor(f) === clean && f.endsWith("index.html"));
              return `href="${clean === "/" ? "/index.html" : isDir ? clean + "/index.html" : clean + ".html"}"`;
            });
          },
        },
        generateBundle() {
          if (APP) return; // sitemap / robots / ads.txt are only for the website
          const today = new Date().toISOString().slice(0, 10);
          const urls = pages.map(urlFor).sort();
          this.emitFile({
            type: "asset", fileName: "sitemap.xml",
            source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
              urls.map((u) => `  <url><loc>${SITE_URL}${u === "/" ? "/" : u}</loc><lastmod>${today}</lastmod></url>`).join("\n") +
              `\n</urlset>\n`,
          });
          this.emitFile({ type: "asset", fileName: "robots.txt",
            source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n` });
          if (ADSENSE) {
            this.emitFile({ type: "asset", fileName: "ads.txt",
              source: `google.com, ${ADSENSE.replace("ca-", "")}, DIRECT, f08c47fec0942fa0\n` });
          }
        },
      },
    ],
  };
});
