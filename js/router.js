// Переход между страницами без полной перезагрузки.
// По клику на внутреннюю ссылку достаём нужный HTML, подменяем <main>, <title>,
// метаданные и подключённые стили, заново поднимаем поведение страницы и
// прокручиваем к началу. Плавность даёт View Transitions API, если он есть.
// Любая осечка (fetch, неизвестная страница) — обычная навигация браузера.

const noop = () => {};
const reduceMQ = matchMedia("(prefers-reduced-motion: reduce)");
const FILE_EXT = /\.(pdf|zip|rar|7z|png|jpe?g|webp|avif|gif|svg|mp4|webm|mp3|js|mjs|css|json|txt|woff2?)$/i;

let cleanup = noop;          // снятие слушателей текущей страницы
let token = 0;               // номер текущего перехода, старые ответы отбрасываем
const cache = new Map();     // url → разобранный документ
const inflight = new Map();  // url → промис загрузки: префетч и клик не дублируют запрос
const pageInits = {};        // "home" | "case" → функция инициализации

// --- Загрузка и разбор ------------------------------------------------------

function load(url) {
  if (cache.has(url)) return Promise.resolve(cache.get(url));
  if (inflight.has(url)) return inflight.get(url);
  const job = fetch(url, { credentials: "same-origin", headers: { Accept: "text/html" } })
    .then((r) => {
      if (!r.ok) throw new Error(r.status + " " + url);
      const type = r.headers.get("content-type") || "";
      if (type && !type.includes("text/html")) throw new Error("не HTML: " + type);
      return r.text();
    })
    .then((html) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      // держим немного разобранных страниц, иначе пухнет память; выбрасываем самую старую,
      // а не весь кэш — иначе «назад» на главную каждый раз качает её заново
      if (cache.size >= 6) cache.delete(cache.keys().next().value);
      cache.set(url, doc);
      return doc;
    })
    .finally(() => inflight.delete(url));
  inflight.set(url, job);
  return job;
}

// Подготовка первого экрана: декодируем обложку и прогреваем стили нужной страницы,
// чтобы в снимок перехода и в первую отрисовку не попала пустота.
function warm(doc, url) {
  const jobs = [pageModuleFor(url)];
  for (const l of doc.querySelectorAll('link[rel="stylesheet"]')) {
    jobs.push(fetch(abs(l.getAttribute("href"), url), { credentials: "same-origin" }).catch(noop));
  }
  const img = doc.querySelector("main .cover__phone, main .cover__img, main .card img");
  const src = img && img.getAttribute("src");
  if (src) {
    const pre = new Image();
    pre.src = new URL(src, url).href;
    if (pre.decode) jobs.push(pre.decode().catch(noop));
  }
  // ждём прогрева не дольше 120 мс: дольше — это уже заметная пауза между кликом и анимацией
  return new Promise((resolve) => {
    const t = setTimeout(resolve, 120);
    Promise.all(jobs).then(() => { clearTimeout(t); resolve(); }, () => { clearTimeout(t); resolve(); });
  });
}

// --- Подмена документа ------------------------------------------------------

const abs = (href, base) => { try { return new URL(href, base).href; } catch { return href; } };

function syncAttrs(el, from) {
  for (const a of [...el.attributes]) if (!from.hasAttribute(a.name)) el.removeAttribute(a.name);
  for (const a of [...from.attributes]) if (el.getAttribute(a.name) !== a.value) el.setAttribute(a.name, a.value);
}

// Все <link> в шапке держим с абсолютным href: после клиентского перехода адрес
// документа меняется, и относительный путь начал бы указывать не туда.
const LINK_SEL = 'link[rel="stylesheet"], link[rel="preload"][as="image"]';

function absoluteLinks() {
  for (const l of document.querySelectorAll(LINK_SEL)) {
    const href = l.getAttribute("href");
    if (href && !/^[a-z][a-z\d+.-]*:/i.test(href) && !href.startsWith("//")) l.setAttribute("href", l.href);
  }
}

// Стили добавляем до подмены контента (иначе кейс успеет показаться без case.css),
// а лишние убираем после (иначе на миг «раздевается» уходящая страница).
function addStyles(doc, url) {
  const want = new Map();
  for (const l of doc.querySelectorAll('link[rel="stylesheet"]')) want.set(abs(l.getAttribute("href"), url), l);
  const have = new Set();
  for (const l of document.querySelectorAll('link[rel="stylesheet"]')) have.add(l.getAttribute("href"));
  for (const [href, l] of want) {
    if (have.has(href)) continue;
    const node = document.importNode(l, true);
    node.setAttribute("href", href);
    document.head.append(node);
  }
  return want;
}

function dropStyles(want) {
  for (const l of document.querySelectorAll('link[rel="stylesheet"]')) {
    if (!want.has(l.getAttribute("href"))) l.remove();
  }
}

function syncPreload(doc, url) {
  const pre = doc.querySelector('link[rel="preload"][as="image"]');
  const curPre = document.querySelector('link[rel="preload"][as="image"]');
  const wantHref = pre ? abs(pre.getAttribute("href"), url) : null;
  const haveHref = curPre ? curPre.getAttribute("href") : null;
  if (wantHref === haveHref) return;
  const node = pre ? document.importNode(pre, true) : null;
  if (node) node.setAttribute("href", wantHref);
  if (node && curPre) curPre.replaceWith(node);
  else if (node) document.head.append(node);
  else if (curPre) curPre.remove();
}

function headKey(el) {
  return el.tagName === "LINK"
    ? "link:" + el.getAttribute("rel")
    : "meta:" + (el.getAttribute("property") || el.getAttribute("name"));
}

const HEAD_SEL = 'meta[name="description"], meta[property^="og:"], meta[name^="twitter:"], link[rel="canonical"]';

function syncHead(doc, url) {
  const next = new Map();
  for (const el of doc.head.querySelectorAll(HEAD_SEL)) next.set(headKey(el), el);
  const cur = new Map();
  for (const el of document.head.querySelectorAll(HEAD_SEL)) cur.set(headKey(el), el);
  for (const [k, el] of next) {
    const old = cur.get(k);
    if (old) old.replaceWith(document.importNode(el, true));
    else document.head.append(document.importNode(el, true));
  }
  for (const [k, el] of cur) if (!next.has(k)) el.remove();
  syncPreload(doc, url);
  if (doc.title && doc.title !== document.title) document.title = doc.title;
  document.documentElement.lang = doc.documentElement.lang || "ru";
}

function applyDocument(doc, url) {
  const next = doc.querySelector("main");
  const cur = document.querySelector("main");
  // тело страницы, ссылка «к содержимому» и атрибуты <body> (data-slug у кейсов)
  syncAttrs(document.body, doc.body);
  const skip = doc.querySelector(".skip");
  if (skip) {
    const curSkip = document.querySelector(".skip");
    if (curSkip) curSkip.replaceWith(document.importNode(skip, true));
  }
  const want = addStyles(doc, url);
  syncHead(doc, url);
  cur.replaceWith(document.importNode(next, true));
  dropStyles(want);
}

// --- Инициализация страницы -------------------------------------------------

function initPage() {
  return pageModule().then((init) => init() || noop);
}

// Модуль страницы (js/home.js или js/case-page.js) греем заранее: иначе после подмены
// DOM он догружается и содержимое «доезжает» уже во время перехода.
function pageModule() {
  const isCase = Boolean(document.body.dataset.slug);
  const key = isCase ? "case" : "home";
  if (pageInits[key]) return Promise.resolve(pageInits[key]);
  return import(new URL(isCase ? "./case-page.js" : "./home.js", import.meta.url).href)
    .then((m) => (pageInits[key] = isCase ? m.initCase : m.initHome));
}

// тот же выбор страницы, но для ещё не подменённого документа
function pageModuleFor(url) {
  const isCase = /\/projects\/[^/]+\/?$/.test(new URL(url).pathname);
  const key = isCase ? "case" : "home";
  if (pageInits[key]) return Promise.resolve();
  return import(new URL(isCase ? "./case-page.js" : "./home.js", import.meta.url).href)
    .then((m) => { pageInits[key] = isCase ? m.initCase : m.initHome; });
}

// --- Прокрутка --------------------------------------------------------------

function scrollToTarget(url) {
  const hash = new URL(url).hash;
  if (hash.length > 1) {
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    // behavior: "instant" — иначе глобальный scroll-behavior: smooth заставляет страницу
    // ещё ехать к цели уже после подмены, и это спорит с анимацией появления
    if (el) { el.scrollIntoView({ block: "start", behavior: "instant" }); return; }
  }
  window.scrollTo({ top: 0, behavior: "instant" });
}

// --- Сам переход ------------------------------------------------------------

// Содержимое страницы гасим и поднимаем вручную: один и тот же механизм во всех
// браузерах, без зависимости от поддержки View Transitions. Анимация видна всегда,
// поэтому переход ощущается плавным, а не мгновенной подменой кадра.
const OUT = [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-12px)" }];
// начинаем не с нуля: иначе между исчезновением старой и проявлением новой мелькает пустой фон
const IN = [{ opacity: .15, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }];
let fadeOut = null;

function animateMain(el, frames, opts) {
  if (!el || !el.animate || reduceMQ.matches) return Promise.resolve();
  const anim = el.animate(frames, opts);
  return anim.finished.catch(noop);
}

async function go(url, { push = true, y = 0 } = {}) {
  const my = ++token;
  // старое содержимое гаснет сразу по клику, пока грузится новое
  if (fadeOut) { fadeOut.cancel(); fadeOut = null; }
  const outEl = document.querySelector("main");
  const out = outEl && outEl.animate
    ? (fadeOut = outEl.animate(OUT, { duration: 170, easing: "cubic-bezier(.4, 0, 1, 1)", fill: "forwards" }))
    : null;
  const outDone = out ? out.finished.catch(noop) : Promise.resolve();

  let doc;
  try {
    doc = await load(url);
  } catch (e) {
    console.warn("Клиентский переход не удался, открываю страницу заново:", e);
    location.assign(url);
    return;
  }
  if (my !== token) return;
  if (!doc.querySelector("main")) { location.assign(url); return; }

  await warm(doc, url);
  if (my !== token) return;

  const commit = async () => {
    // адрес меняем до подмены: все относительные пути внутри страницы и в <link>
    // должны считаться уже от нового URL
    if (push) {
      history.replaceState({ ...history.state, scroll: window.scrollY }, "");
      history.pushState({ scroll: y }, "", url);
    }
    cleanup();
    try {
      applyDocument(doc, url);
      cleanup = (await initPage()) || noop;
    } catch (e) {
      console.error("Переход не удался, открываю страницу заново:", e);
      location.assign(url);
      return;
    }
    if (y > 0) window.scrollTo({ top: y, behavior: "instant" }); else scrollToTarget(url);
    // фокус — на новое содержимое, иначе он теряется вместе со старой ссылкой
    const main = document.querySelector("main");
    if (main) { main.setAttribute("tabindex", "-1"); main.focus({ preventScroll: true }); }
  };

  await outDone;
  fadeOut = null;
  await commit();
  const fresh = document.querySelector("main");
  animateMain(fresh, IN, { duration: 380, easing: "cubic-bezier(.22, .61, .36, 1)" });
}

// --- Перехват ссылок --------------------------------------------------------

function isHTMLLink(url, a) {
  if (url.origin !== location.origin) return false;
  if (a.hasAttribute("download") || (a.target && a.target !== "_self")) return false;
  if (a.dataset.noSpa !== undefined) return false;
  if (FILE_EXT.test(url.pathname)) return false;
  return true;
}

function onClick(e) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest("a[href]");
  if (!a) return;
  const url = new URL(a.getAttribute("href"), location.href);
  if (!/^https?:$/.test(url.protocol)) return;
  if (!isHTMLLink(url, a)) return;

  const same = url.pathname === location.pathname && url.search === location.search;
  if (same) {
    // якорь на этой же странице отдаём браузеру, клик по «текущей» — просто вверх
    if (url.hash) return;
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: reduceMQ.matches ? "auto" : "smooth" });
    return;
  }

  e.preventDefault();
  go(url.href);
}

function prefetch(a) {
  if (!a || a.dataset.prefetched) return;
  const url = new URL(a.getAttribute("href"), location.href);
  if (!isHTMLLink(url, a) || cache.has(url.href)) return;
  a.dataset.prefetched = "1";
  load(url.href).catch(noop);
}

function onPointerOver(e) {
  const a = e.target.closest && e.target.closest("a[href]");
  if (a) prefetch(a);
}

function onPop(e) {
  const y = e.state && typeof e.state.scroll === "number" ? e.state.scroll : 0;
  go(location.href, { push: false, y });
}

// --- Запуск -----------------------------------------------------------------

export async function startRouter(init, key) {
  pageInits[key] = init;
  absoluteLinks();                 // <link> в шапке — с абсолютным href
  cleanup = (await init()) || noop;

  // прокрутку восстанавливаем сами — иначе браузер прыгает при «назад»
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

  document.addEventListener("click", onClick);
  document.addEventListener("pointerover", onPointerOver, { passive: true });
  document.addEventListener("focusin", onPointerOver);
  window.addEventListener("popstate", onPop);

  // вторую страницу подтягиваем заранее, чтобы переход был мгновенным
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1200));
  idle(() => {
    if (!pageInits[key === "home" ? "case" : "home"]) {
      import(new URL(key === "home" ? "./case-page.js" : "./home.js", import.meta.url).href).catch(noop);
    }
  });
}
