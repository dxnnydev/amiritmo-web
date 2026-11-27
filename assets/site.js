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
