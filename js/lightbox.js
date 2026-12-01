// Лайтбокс иллюстраций кейса на нативном <dialog>:
// фокус-трап, Esc и возврат фокуса браузер даёт сам, JS только открывает и закрывает.
export function initLightbox(root = document) {
  const SKIP = /emoji|avatar|__icon|cover__/;
  const imgs = [...root.querySelectorAll(".case img")]
    .filter((i) => !i.closest(".cover") && !SKIP.test(i.className));
  // диалог от прошлой страницы (клиентский переход) убираем, чтобы не копился
  document.querySelectorAll("dialog.lbox").forEach((d) => d.remove());
  if (!imgs.length || typeof HTMLDialogElement === "undefined") return;

  const dlg = document.createElement("dialog");
  dlg.className = "lbox";
  dlg.setAttribute("aria-label", "Просмотр иллюстрации");
  dlg.innerHTML = `<button class="lbox__close" type="button" aria-label="Закрыть">×</button><img class="lbox__img" alt="">`;
  document.body.append(dlg);

  const big = dlg.querySelector(".lbox__img");
  let opener = null;

  for (const img of imgs) {
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.setAttribute("aria-label", `Открыть изображение: ${img.alt || "иллюстрация"}`);
    const open = () => {
      opener = img;
      big.src = img.currentSrc || img.src;
      big.alt = img.alt || "";
      dlg.showModal();
    };
    img.addEventListener("click", open);
    img.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
    });
  }

  dlg.addEventListener("click", (e) => {
    if (e.target === dlg || e.target.closest(".lbox__close")) dlg.close();
  });
  dlg.addEventListener("close", () => {
    big.removeAttribute("src");
    if (opener) opener.focus();
  });
}
