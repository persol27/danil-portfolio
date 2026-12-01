// Общие части: шапка, подвал, мелкие утилиты.
import { PROFILE } from "../data/projects.js";

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function navHTML(base = "") {
  return `
    <div class="wrap nav__in">
      <a class="nav__logo" href="${base || "./"}" aria-label="${esc(PROFILE.name)} — на главную">${esc(PROFILE.name)}</a>
      <nav class="nav__links" aria-label="Основная навигация">
        <a class="link" href="${base}#about">Обо мне</a>
        <a class="link" href="${base}#projects">Проекты</a>
        <a class="nav__cta" href="${base}#contact">Связаться</a>
      </nav>
    </div>`;
}

export function footerHTML() {
  return `
    <div class="wrap footer">
      <span>© ${new Date().getFullYear()} ${esc(PROFILE.name)}</span>
      <a class="link" href="#top" onclick="window.scrollTo({top:0});return false;">Наверх ↑</a>
    </div>`;
}

let navScroll = null;

export function renderNav(base = "") {
  const el = document.getElementById("nav");
  if (!el) return;
  el.innerHTML = navHTML(base);
  // при клиентских переходах шапка перерисовывается — слушатель заводим один раз
  if (!navScroll) {
    navScroll = () => el.classList.toggle("is-scrolled", window.scrollY > 8);
    window.addEventListener("scroll", navScroll, { passive: true });
  }
  navScroll();
}

export function renderFooter(base = "") {
  const el = document.getElementById("footer");
  if (!el) return;
  el.innerHTML = footerHTML();
}

// Наблюдатель за появлением блоков один на сайт: при клиентских переходах
// reveal() вызывается снова, но новые IntersectionObserver не плодятся.
let revealIO = null;

export function reveal() {
  if (!("IntersectionObserver" in window)) return;
  document.documentElement.classList.add("reveal-on");
  if (!revealIO) {
    revealIO = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); }
    }), { rootMargin: "0px 0px -8% 0px" });
  }
  document.querySelectorAll(".reveal:not(.in)").forEach((i) => revealIO.observe(i));
}
