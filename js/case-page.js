import { glueDom } from "./typo.js";
// Страница кейса: берёт slug из <body data-slug>, собирает содержимое из
// data/projects.js (шапка, соседние проекты) и data/cases/<slug>.js.
// Вызывается и при обычной загрузке, и при клиентском переходе (js/router.js).
import { PROJECTS } from "../data/projects.js";
import { esc, renderNav, renderFooter, reveal } from "./common.js";
import { initJourneys, initVideos } from "./case-media.js";
import { initLightbox } from "./lightbox.js";

const BASE = "../../";

export async function initCase() {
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

  const prerendered = main.dataset.prerendered === "true";
  if (!prerendered) await build();
  markHero();
  const stopJourneys = initJourneys();
  const stopVideos = initVideos();
  initLightbox();
  reveal();
  // На собранных build.mjs страницах типографика уже расставлена сборкой —
  // повторный обход всего DOM был бы чистой работой впустую, склеиваем только шапку и подвал.
  if (prerendered) {
    const head = document.querySelector("header"), foot = document.querySelector("footer");
    if (head) glueDom(head);
    if (foot) glueDom(foot);
  } else {
    glueDom();
  }

  return () => {
    stopJourneys();
    stopVideos();
    // останавливаем видео, чтобы звук не доигрывал с прошлой страницы
    document.querySelectorAll("video").forEach((v) => { try { v.pause(); } catch (e) { /* noop */ } });
  };

  async function build() {
    if (!p) { main.innerHTML = `<div class="wrap case-end"><p>Проект не найден.</p></div>${also}`; return; }
    document.title = `${p.title} — Данил Сафин`;
    if (p.hasCase) {
      try {
        const [{ renderCover, renderSection, setBase }, data] = await Promise.all([
          import("./case-blocks.js"),
          import(`../data/cases/${slug}.js`),
        ]);
        setBase(BASE);
        main.innerHTML = `<div class="case"><div class="wrap">
        ${renderCover(data.default.cover)}
        ${data.default.sections.map(renderSection).join("")}
      </div></div>${also}`;
        const d = data.default;
        if (d.compact) main.querySelector(".case").classList.add("case--compact");
        if (d.theme) { const el = main.querySelector(".case"); for (const [k, v] of Object.entries(d.theme)) el.style.setProperty("--" + k, v); }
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
}

// Изображение-«герой» кейса получает имя для View Transition: обложка карточки
// на главной перетекает в обложку кейса.
function markHero() {
  const main = document.getElementById("main");
  const img = main.querySelector(".cover__phone, .cover__img");
  const slug = document.body.dataset.slug;
  if (img && slug) img.style.viewTransitionName = `cover-${slug}`;
}
