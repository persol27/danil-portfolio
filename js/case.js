import { glueDom } from "./typo.js";
// Загрузчик страницы кейса: берёт slug из <body data-slug>, собирает страницу из
// data/projects.js (шапка, соседние проекты) и data/cases/<slug>.js (содержимое).
import { PROJECTS } from "../data/projects.js";
import { esc, renderNav, renderFooter, reveal } from "./common.js";
import { renderCover, renderSection, setBase, initJourneys, initVideos } from "./case-blocks.js";
import { initLightbox } from "./lightbox.js";

const BASE = "../../";
setBase(BASE);
renderNav(BASE);
renderFooter(BASE);

const slug = document.body.dataset.slug;
const i = PROJECTS.findIndex((p) => p.slug === slug);
const p = PROJECTS[i];
const main = document.getElementById("main");

// Предыдущий / следующий проект (по кругу)
const prev = PROJECTS[(i - 1 + PROJECTS.length) % PROJECTS.length];
const next = PROJECTS[(i + 1) % PROJECTS.length];
const link = (pr, label) => `<a href="${BASE}projects/${esc(pr.slug)}/"><span class="label">${label}</span><div class="also__t">${esc(pr.title)}</div></a>`;
const two = PROJECTS.length <= 2;   // при двух проектах «предыдущий» и «следующий» совпали бы
const also = `
  <nav class="wrap also" aria-label="Другие проекты">
    <div class="also__grid${two ? " also__grid--one" : ""}">
      ${two ? link(next, "Другой проект →") : link(prev, "← Предыдущий проект") + link(next, "Следующий проект →")}
    </div>
  </nav>`;

async function build() {
  if (!p) { main.innerHTML = `<div class="wrap case-end"><p>Проект не найден.</p></div>${also}`; return; }
  document.title = `${p.title} — Данил Сафин`;
  if (p.hasCase) {
    try {
      const data = (await import(`../data/cases/${slug}.js`)).default;
      main.innerHTML = `<div class="case"><div class="wrap">
        ${renderCover(data.cover)}
        ${data.sections.map(renderSection).join("")}
      </div></div>${also}`;
      if (data.compact) main.querySelector(".case").classList.add("case--compact");
      if (data.theme) { const el = main.querySelector(".case"); for (const [k, v] of Object.entries(data.theme)) el.style.setProperty("--" + k, v); }
      initJourneys();
      initVideos();
      return;
    } catch (e) { console.error("Не удалось загрузить кейс:", e); }
  }
  // Заглушка «Скоро» — для проектов без презентации
  main.innerHTML = `<div class="wrap case-hero">
      <p class="label">${esc(p.category)}</p>
      <h1>${esc(p.title)}</h1>
      <div class="case-hero__grid"><div class="case-hero__sum"><p>${esc(p.summary)}</p></div></div>
      <div class="case-soon"><div class="h2">Скоро</div><p>Презентация этого кейса появится на этой странице.</p></div>
    </div>${also}`;
}
if (main.dataset.prerendered === "true") {
  // HTML уже собран build.mjs — цепляем только поведение
  markHero();
  initJourneys();
  initVideos();
  initLightbox();
} else {
  await build();
  markHero();
  initLightbox();
}
reveal();
glueDom();

// Изображение-«герой» кейса получает имя для cross-document View Transition
function markHero() {
  const img = main.querySelector(".cover__phone, .cover__img");
  const slug = document.body.dataset.slug;
  if (img && slug) img.style.viewTransitionName = `cover-${slug}`;
}
