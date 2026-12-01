// Главная страница: карточки проектов, контакты, появление блоков и 3D-объект.
// Вызывается и при обычной загрузке, и при клиентском переходе (js/router.js).
import { glueDom } from "./typo.js";
import { PROJECTS, PROFILE } from "../data/projects.js";
import { esc, renderNav, renderFooter, reveal } from "./common.js";
import { initHero3D } from "./hero3d.js";

export function initHome() {
  renderNav("");
  renderFooter("");

  // Карточки проектов — из data/projects.js
  const list = document.getElementById("project-list");
  list.innerHTML = PROJECTS.map((p) => {
    const soon = p.status !== "ready";
    const media = p.cover
      ? `<picture>${p.coverM ? `<source media="(max-width: 760px)" srcset="${esc(p.coverMSet || p.coverM)}" sizes="92vw" width="${p.coverMW || 1440}" height="${p.coverMH || 1800}">` : ""}<img src="${esc(p.cover)}"${p.coverSet ? ` srcset="${esc(p.coverSet)}" sizes="(min-width: 1560px) 1368px, 92vw"` : ""} alt="${esc(p.coverAlt || p.title)}" width="${p.coverW || 3000}" height="${p.coverH || 1691}" loading="lazy" decoding="async" style="view-transition-name:cover-${esc(p.slug)}"></picture>`
      : `<span class="card__soon" aria-hidden="true">${esc(p.title)}</span>`;
    return `
  <a class="card reveal ${soon ? "card--soon" : ""}" href="projects/${esc(p.slug)}/" aria-label="${esc(p.title)}: ${soon ? "кейс в подготовке" : "открыть кейс"}">
    <div class="card__media" style="background:${esc(p.coverBg || "var(--bg-2)")}">
      ${media}
      ${soon ? `<span class="card__badge">Скоро</span>` : ""}
    </div>
    <div class="card__foot">
      <div>
        <h3 class="card__title">${esc(p.title)}</h3>
      </div>
      <p class="card__cap">${esc(p.caption)}</p>
      <span class="card__go">${soon ? "Страница проекта" : "Открыть кейс"}<i aria-hidden="true"><svg class="card__arrow" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M4 12h15M13 6l6 6-6 6"/></svg></i></span>
    </div>
  </a>`;
  }).join("");

  // Контакты
  document.querySelectorAll("[data-email]").forEach((a) => { a.href = "mailto:" + PROFILE.email; if (a.dataset.email === "text") a.textContent = PROFILE.email; });
  document.querySelectorAll("[data-tel]").forEach((a) => { a.href = "tel:" + PROFILE.phone.replace(/[^+\d]/g, ""); a.textContent = PROFILE.phone; });
  document.querySelectorAll("[data-tg]").forEach((a) => { a.href = "https://t.me/" + PROFILE.telegram; a.textContent = "@" + PROFILE.telegram; });
  document.querySelectorAll("[data-cv]").forEach((a) => { a.href = PROFILE.cv; });

  reveal();
  glueDom();

  const hero = document.querySelector(".hero");
  const canvas = document.getElementById("hero-canvas");
  const stopHero = hero && canvas ? initHero3D(hero, canvas) : null;

  return () => { if (typeof stopHero === "function") stopHero(); };
}
