const storageKey = "amiritmo.cookiePreferences";
const preferenceLifetime = 180 * 24 * 60 * 60 * 1000;
const decisions = ["accepted", "rejected"];
const notice = document.querySelector("#cookie-notice");
const dialog = document.querySelector("#cookie-dialog");
const settingsButton = document.querySelector("#cookie-settings");
const preferenceState = dialog.querySelector("#preference-state");
const announcement = document.querySelector("#cookie-announcement");
const fixedNotice = matchMedia("(min-width: 52rem) and (min-height: 36rem)");

let sessionPreference = null;
let opener = null;

function readPreference() {
  if (sessionPreference) return sessionPreference;

  try {
    const raw = localStorage.getItem(storageKey);
    if (raw === null) return null;

    let saved;
    try {
      saved = JSON.parse(raw);
    } catch {
      saved = null;
    }

    const now = Date.now();
    if (decisions.includes(saved?.decision) && Number.isSafeInteger(saved.timestamp) &&
        saved.timestamp > now - preferenceLifetime && saved.timestamp <= now) {
      return { decision: saved.decision, persisted: true };
    }

    localStorage.removeItem(storageKey);
  } catch {
    // Storage may be unavailable. The site and the notice still work.
  }

  return null;
}

function updateNoticeOffset() {
  const height = fixedNotice.matches && !notice.hidden ? notice.offsetHeight : 0;
  document.documentElement.style.setProperty("--notice-offset", `${height}px`);
}

function refreshNotice() {
  notice.hidden = Boolean(readPreference());
  updateNoticeOffset();
}

function openPreferences(event) {
  opener = event.currentTarget;
  const preference = readPreference();
  if (!preference) {
    preferenceState.textContent = "Aún no has elegido una preferencia.";
  } else {
    const choice = preference.decision === "accepted" ? "Aceptar" : "Rechazar";
    const duration = preference.persisted ? "" : " Tu navegador solo permite mantenerla en esta página.";
    preferenceState.textContent = `Tu elección actual es «${choice}».${duration}`;
  }
  dialog.showModal();
}

function savePreference(event) {
  const decision = event.currentTarget.dataset.decision;
  const selectedInDialog = dialog.open;
  let persisted = false;

  try {
    localStorage.setItem(storageKey, JSON.stringify({ decision, timestamp: Date.now() }));
    sessionPreference = null;
    persisted = true;
  } catch {
    sessionPreference = { decision, persisted: false };
  }

  refreshNotice();
  if (selectedInDialog) dialog.close();

  if (!selectedInDialog || notice.contains(opener)) {
    document.querySelector("#main").focus({ preventScroll: true });
  }

  const choice = decision === "accepted" ? "Aceptar" : "Rechazar";
  announcement.textContent = persisted
    ? `Tu elección «${choice}» se guardó por 180 días.`
    : `Tu elección «${choice}» se aplicó a esta página. Tu navegador no permitió guardarla.`;
}

settingsButton.hidden = false;
refreshNotice();
new ResizeObserver(updateNoticeOffset).observe(notice);
fixedNotice.addEventListener("change", updateNoticeOffset);
window.addEventListener("pageshow", refreshNotice);
window.addEventListener("storage", (event) => {
  if (event.key === storageKey || event.key === null) refreshNotice();
});

document.querySelector("#cookie-configure").addEventListener("click", openPreferences);
settingsButton.addEventListener("click", openPreferences);
dialog.querySelector("#cookie-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => {
  if (opener && !opener.closest("[hidden]")) opener.focus({ preventScroll: true });
});
document.querySelectorAll("[data-decision]").forEach((button) => {
  button.addEventListener("click", savePreference);
});

const copyEmail = document.querySelector("#copy-email");
if (copyEmail) {
  const address = document.querySelector("#contact-email");
  const status = document.querySelector("#copy-email-status");
  copyEmail.hidden = false;

  copyEmail.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(address.textContent);
      status.textContent = "Correo copiado.";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(address);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = "Seleccionamos el correo para que lo copies.";
    }
  });
}

// Screenshot lightbox. Each capture is a plain link to its image file, so
// without JavaScript the browser opens the image directly.
const lightbox = document.querySelector("#lightbox");
if (typeof lightbox?.showModal === "function") {
  const links = [...document.querySelectorAll(".zoom-link")];
  const image = lightbox.querySelector("#lightbox-image");
  const title = lightbox.querySelector("#lightbox-title");
  const count = lightbox.querySelector("#lightbox-count");
  const caption = lightbox.querySelector("#lightbox-caption");
  const original = lightbox.querySelector("#lightbox-original");
  const status = lightbox.querySelector("#lightbox-status");
  let current = 0;
  let lightboxOpener = null;

  const showCapture = (index) => {
    current = (index + links.length) % links.length;
    const link = links[current];
    const source = link.querySelector("img");
    const url = link.getAttribute("href");
    image.src = url;
    original.href = url;
    image.alt = source.alt;
    title.textContent = link.dataset.title;
    count.textContent = `${current + 1} de ${links.length}`;
    caption.textContent = link.closest("figure")?.querySelector("figcaption")?.textContent ?? "";
  };

  const step = (delta) => {
    showCapture(current + delta);
    status.textContent = `${title.textContent}, captura ${count.textContent}.`;
  };

  links.forEach((link, index) => {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      lightboxOpener = link;
      status.textContent = "";
      showCapture(index);
      lightbox.showModal();
    });
  });

  lightbox.querySelector("#lightbox-close").addEventListener("click", () => lightbox.close());
  lightbox.querySelectorAll("[data-step]").forEach((button) => {
    button.addEventListener("click", () => step(Number(button.dataset.step)));
  });

  lightbox.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowLeft") step(-1);
    else if (event.key === "ArrowRight") step(1);
    else return;
    event.preventDefault();
  });

  // A click on the backdrop lands on the dialog element outside its box.
  lightbox.addEventListener("click", (event) => {
    if (event.target !== lightbox) return;
    const box = lightbox.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right &&
      event.clientY >= box.top && event.clientY <= box.bottom;
    if (!inside) lightbox.close();
  });

  lightbox.addEventListener("close", () => {
    lightboxOpener?.focus({ preventScroll: true });
    lightboxOpener = null;
  });
}
