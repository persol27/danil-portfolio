// Сборка страниц кейсов: данные из data/cases/<slug>.js → готовый HTML.
// Без зависимостей: node build.mjs. Запускать после правок контента кейсов.
import { writeFileSync, existsSync } from "node:fs";
import { PROJECTS } from "./data/projects.js";
import { esc, navHTML, footerHTML } from "./js/common.js";
import { renderCover, renderSection, setBase } from "./js/case-blocks.js";

const BASE = "../../";
const SITE = "https://frvsv.github.io/portfolio";
setBase(BASE);

const text = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

function alsoNav(p) {
  const i = PROJECTS.findIndex((x) => x.slug === p.slug);
  const prev = PROJECTS[(i - 1 + PROJECTS.length) % PROJECTS.length];
  const next = PROJECTS[(i + 1) % PROJECTS.length];
  const link = (pr, label) =>
    `<a href="${BASE}projects/${esc(pr.slug)}/"><span class="label">${label}</span><div class="also__t">${esc(pr.title)}</div></a>`;
  const two = PROJECTS.length <= 2;
  return `<nav class="wrap also" aria-label="Другие проекты"><div class="also__grid${two ? " also__grid--one" : ""}">
    ${two ? link(next, "Другой проект →") : link(prev, "← Предыдущий проект") + link(next, "Следующий проект →")}
  </div></nav>`;
}

function page(p, data) {
  const c = data.cover;
  const title = `${p.title} — Данил Сафин`;
  const desc = text(c.tagline || p.summary || "");
  const themeStyle = data.theme
    ? ` style="${Object.entries(data.theme).map(([k, v]) => `--${k}:${esc(v)}`).join(";")}"`
    : "";
  const body = `<div class="case${data.compact ? " case--compact" : ""}"${themeStyle}><div class="wrap">
${renderCover(c)}
${data.sections.map(renderSection).join("")}
</div></div>${alsoNav(p)}`;
  const preload = c.image ? `<link rel="preload" as="image" href="${BASE}${esc(c.image.src)}" fetchpriority="high">` : "";
  const ogImage = `${SITE}/${esc(c.image ? c.image.src : p.cover)}`;
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:type" content="article">
  <meta property="og:image" content="${ogImage}">
  <meta property="og:url" content="${SITE}/projects/${esc(p.slug)}/">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#fafaf8">
  <link rel="canonical" href="${SITE}/projects/${esc(p.slug)}/">
  <link rel="icon" href="${BASE}favicon.svg" type="image/svg+xml">
  <link rel="preload" href="${BASE}assets/fonts/onest-cyrillic-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${BASE}assets/fonts/onest-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  ${preload}
  <link rel="stylesheet" href="${BASE}css/style.css">
  <link rel="stylesheet" href="${BASE}css/case.css">
</head>
<body id="top" data-slug="${esc(p.slug)}">
  <a class="skip" href="#main">Перейти к содержимому</a>
  <header class="nav" id="nav">${navHTML(BASE)}</header>
  <main id="main" data-prerendered="true">${body}</main>
  <footer id="footer">${footerHTML()}</footer>
  <script type="module" src="${BASE}js/case.js"></script>
</body>
</html>
`;
}

let n = 0;
for (const p of PROJECTS) {
  if (!p.hasCase) continue;
  const file = `./data/cases/${p.slug}.js`;
  if (!existsSync(file)) { console.warn(`нет данных для ${p.slug}, пропускаю`); continue; }
  const data = (await import(file)).default;
  writeFileSync(`./projects/${p.slug}/index.html`, page(p, data));
  console.log(`✓ projects/${p.slug}/index.html`);
  n++;
}
console.log(`готово: ${n} страниц`);
