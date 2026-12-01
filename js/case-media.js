// Поведение кейса на уже собранном HTML: кривая пути в «Джорни» и видео в мокапах.
// Живёт отдельно от js/case-blocks.js, чтобы страница кейса не тянула 26 КБ рендер-функций,
// нужных только build.mjs.

export function curve(pts) {        // Catmull-Rom → кубические Безье
  let d = `M${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(2)} ${c1[1].toFixed(2)} ${c2[0].toFixed(2)} ${c2[1].toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return d;
}

// Мобильная кривая пути: рисуется по реальным позициям эмодзи (работает при любой высоте карточек)
export function initJourneys(root = document) {
  const offs = [];   // снять слушатели, когда страница уходит без перезагрузки
  root.querySelectorAll(".jsteps").forEach((ol) => {
    const svg = ol.querySelector(".jv"); if (!svg) return;
    const draw = () => {
      const on = getComputedStyle(ol.querySelector(".jstep__emoji") || ol).display !== "none";
      svg.style.display = on ? "block" : "none"; if (!on) return;
      const o = ol.getBoundingClientRect();
      const pts = [...ol.querySelectorAll(".jstep__emoji")].map((e) => { const r = e.getBoundingClientRect(); return [r.left - o.left + r.width / 2, r.top - o.top + r.height / 2]; });
      svg.setAttribute("viewBox", `0 0 ${o.width} ${o.height}`); svg.setAttribute("width", o.width); svg.setAttribute("height", o.height);
      svg.firstElementChild.setAttribute("d", curve(pts));
    };
    draw();
    if ("ResizeObserver" in window) { const ro = new ResizeObserver(draw); ro.observe(ol); offs.push(() => ro.disconnect()); }
    ol.querySelectorAll("img").forEach((i) => i.addEventListener("load", draw));
    window.addEventListener("resize", draw);
    offs.push(() => window.removeEventListener("resize", draw));
  });
  return () => offs.forEach((off) => off());
}

// Видео в мокапах: без preload и без автозапуска вне экрана — играем только когда блок в кадре
export function initVideos(root = document) {
  const vids = [...root.querySelectorAll("video[data-autoplay]")];
  if (!vids.length) return () => {};
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    vids.forEach((v) => { v.removeAttribute("data-autoplay"); v.controls = true; v.preload = "metadata"; });
    return () => {};
  }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target;
      if (e.isIntersecting) { v.preload = "auto"; v.play().catch(() => {}); }
      else v.pause();
    }
  }, { rootMargin: "200px 0px" });
  vids.forEach((v) => io.observe(v));
  return () => io.disconnect();
}
