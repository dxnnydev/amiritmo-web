// A Mi Ritmo website. Plain JavaScript, no dependencies.
// The only thing this script stores is the cookie choice (see /cookies/).
// The demo, the ambient preview and every other interaction live in memory
// and are gone on reload.

const motion = matchMedia("(prefers-reduced-motion: no-preference)");
const canAnimate = () => motion.matches;

// Restarts a CSS animation class on an element.
function replay(element, className) {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}

/* ------------------------------------------------------------------ */
/* Cookie preference                                                  */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/* Copy the support address (account deletion page)                  */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/* Screenshot lightbox                                                */
/* ------------------------------------------------------------------ */

// Each capture is a plain link to its image file, so without JavaScript the
// browser opens the image directly. A capture linked twice is listed once.
const lightbox = document.querySelector("#lightbox");
if (typeof lightbox?.showModal === "function") {
  const links = [...document.querySelectorAll(".zoom-link")];
  const captures = [];
  links.forEach((link) => {
    const url = link.getAttribute("href");
    if (captures.some((capture) => capture.url === url)) return;
    captures.push({
      url,
      title: link.dataset.title,
      alt: link.querySelector("img").alt,
      caption: link.closest("figure")?.querySelector("figcaption")?.textContent ?? "",
    });
  });

  const image = lightbox.querySelector("#lightbox-image");
  const title = lightbox.querySelector("#lightbox-title");
  const count = lightbox.querySelector("#lightbox-count");
  const caption = lightbox.querySelector("#lightbox-caption");
  const original = lightbox.querySelector("#lightbox-original");
  const status = lightbox.querySelector("#lightbox-status");
  let current = 0;
  let lightboxOpener = null;

  const showCapture = (index) => {
    current = (index + captures.length) % captures.length;
    const capture = captures[current];
    image.src = capture.url;
    original.href = capture.url;
    image.alt = capture.alt;
    title.textContent = capture.title;
    count.textContent = `${current + 1} de ${captures.length}`;
    caption.textContent = capture.caption;
    if (canAnimate()) replay(image, "is-changing");
  };

  const step = (delta) => {
    showCapture(current + delta);
    status.textContent = `${title.textContent}, captura ${count.textContent}.`;
  };

  links.forEach((link) => {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      lightboxOpener = link;
      status.textContent = "";
      showCapture(captures.findIndex((capture) => capture.url === link.getAttribute("href")));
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

/* ------------------------------------------------------------------ */
/* Header state, back-to-top ring and current section in the nav      */
/* ------------------------------------------------------------------ */

const header = document.querySelector(".site-header");
const toTop = document.querySelector("#to-top");
let scrollQueued = false;

function onScroll() {
  scrollQueued = false;
  const y = window.scrollY;
  header?.classList.toggle("is-scrolled", y > 8);
  if (toTop) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const progress = max > 0 ? Math.min(1, y / max) : 0;
    toTop.style.setProperty("--scroll-offset", String(100 - progress * 100));
    toTop.classList.toggle("is-visible", y > 600);
  }
}

window.addEventListener("scroll", () => {
  if (!scrollQueued) {
    scrollQueued = true;
    requestAnimationFrame(onScroll);
  }
}, { passive: true });
onScroll();

// The nav link of the section that crosses the middle of the viewport.
const navLinks = [...document.querySelectorAll('.site-nav a[href^="#"]')];
const navTargets = navLinks
  .map((link) => [link, document.getElementById(link.getAttribute("href").slice(1))])
  .filter(([, section]) => section);

function updateCurrentSection() {
  const middle = window.innerHeight / 2;
  navTargets.forEach(([link, section]) => {
    const box = section.getBoundingClientRect();
    link.classList.toggle("is-current", box.top <= middle && box.bottom > middle);
  });
}

if (navTargets.length) {
  window.addEventListener("scroll", () => requestAnimationFrame(updateCurrentSection), { passive: true });
  updateCurrentSection();
}

/* ------------------------------------------------------------------ */
/* Scroll reveal and play-once effects                                */
/* ------------------------------------------------------------------ */

// Only content that starts below the fold is hidden, so nothing that is
// already on screen flashes. With reduced motion nothing is hidden.
const firstView = new Map();
const revealObserver = "IntersectionObserver" in window
  ? new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      revealObserver.unobserve(entry.target);
      firstView.get(entry.target)?.();
      firstView.delete(entry.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: .05 })
  : null;

function belowFold(element) {
  return element.getBoundingClientRect().top > window.innerHeight * .92;
}

// Runs fn the first time the element scrolls into view. Returns false when
// the effect should be skipped (already visible, no observer, reduced motion).
function onFirstView(element, fn) {
  if (!revealObserver || !canAnimate() || !belowFold(element)) return false;
  firstView.set(element, fn);
  revealObserver.observe(element);
  return true;
}

document.querySelectorAll(".no-grid, .stat-grid").forEach((group) => {
  [...group.children].forEach((child, index) => child.style.setProperty("--delay", `${index * 90}ms`));
});

document.querySelectorAll(".reveal").forEach((element) => {
  const pending = onFirstView(element, () => {
    element.classList.remove("reveal-pending");
    element.classList.add("is-visible");
  });
  if (pending) element.classList.add("reveal-pending");
});

const ribbon = document.querySelector(".ribbon");
if (ribbon) {
  ribbon.querySelectorAll("li").forEach((item, index) => item.style.setProperty("--i", String(index)));
  onFirstView(ribbon, () => ribbon.classList.add("is-playing"));
}

// Counters show their final value in the HTML and only count up when animated.
document.querySelectorAll(".count[data-count]").forEach((counter) => {
  const target = Number(counter.dataset.count);
  onFirstView(counter, () => {
    const start = performance.now();
    const duration = 1100;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      counter.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) requestAnimationFrame(tick);
    };
    counter.textContent = "0";
    requestAnimationFrame(tick);
  });
});

/* ------------------------------------------------------------------ */
/* Illustrative consistency map (invented data, decorative)           */
/* ------------------------------------------------------------------ */

const heatmap = document.querySelector("#heatmap");
if (heatmap) {
  let seed = 7;
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const cells = document.createDocumentFragment();
  for (let col = 0; col < 16; col += 1) {
    for (let row = 0; row < 7; row += 1) {
      const cell = document.createElement("i");
      const chance = .3 + .6 * (col / 15);
      const level = random() < chance ? Math.min(4, 1 + Math.floor(random() * (2 + col / 5))) : 0;
      if (level) cell.className = `l${level}`;
      cell.style.setProperty("--col", String(col));
      cell.style.setProperty("--row", String(row));
      cells.append(cell);
    }
  }
  heatmap.append(cells);
  onFirstView(heatmap, () => heatmap.classList.add("is-playing"));
}

/* ------------------------------------------------------------------ */
/* Hero: idea shuffle and screenshot tilt                             */
/* ------------------------------------------------------------------ */

const ideaWord = document.querySelector("#idea-word");
if (ideaWord) {
  const ideas = [
    "leer", "estudiar", "practicar un idioma", "escribir", "organizar tu espacio",
    "practicar una habilidad", "aprender algo nuevo", "repasar apuntes", "planificar tu día",
    "practicar un instrumento", "dibujar o crear algo", "escuchar un pódcast",
    "pasar un rato sin pantallas", "regar las plantas",
  ];
  let index = 0;
  ideaWord.closest(".idea").hidden = false;
  document.querySelector("#idea-button").addEventListener("click", () => {
    let next = index;
    while (next === index) next = Math.floor(Math.random() * ideas.length);
    index = next;
    ideaWord.textContent = ideas[index];
    if (canAnimate()) replay(ideaWord, "is-swapping");
  });
}

const stage = document.querySelector("#hero-stage");
const tilt = document.querySelector("#hero-tilt");
if (stage && tilt && matchMedia("(hover: hover) and (pointer: fine)").matches) {
  stage.addEventListener("pointermove", (event) => {
    if (!canAnimate()) return;
    const box = stage.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - .5;
    const y = (event.clientY - box.top) / box.height - .5;
    tilt.classList.add("is-tilting");
    tilt.style.setProperty("--ry", `${(x * 12).toFixed(2)}deg`);
    tilt.style.setProperty("--rx", `${(-y * 9).toFixed(2)}deg`);
  });
  stage.addEventListener("pointerleave", () => {
    tilt.classList.remove("is-tilting");
    tilt.style.setProperty("--rx", "0deg");
    tilt.style.setProperty("--ry", "0deg");
  });
}

/* ------------------------------------------------------------------ */
/* Tour tabs (WAI-ARIA tabs with automatic activation)                */
/* ------------------------------------------------------------------ */

const tour = document.querySelector(".tour");
if (tour) {
  const tablist = tour.querySelector('[role="tablist"]');
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));

  const select = (index, focus) => {
    tabs.forEach((tab, i) => {
      const selected = i === index;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[i].hidden = !selected;
    });
    if (focus) tabs[index].focus();
    if (canAnimate()) replay(panels[index], "is-entering");
  };

  tour.classList.add("is-enhanced");
  tablist.hidden = false;
  panels.forEach((panel, i) => {
    panel.hidden = i !== 0;
    panel.tabIndex = 0;
  });

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => select(index, false));
    tab.addEventListener("keydown", (event) => {
      let next = null;
      if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
      else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = tabs.length - 1;
      if (next === null) return;
      event.preventDefault();
      select(next, true);
    });
  });
}

/* ------------------------------------------------------------------ */
/* Ambient preview (not saved)                                        */
/* ------------------------------------------------------------------ */

const ambientPicker = document.querySelector("#ambient-picker");
if (ambientPicker) {
  ambientPicker.hidden = false;
  const buttons = [...ambientPicker.querySelectorAll("[data-ambient]")];
  buttons.forEach((button) => {
    button.addEventListener("click", (event) => {
      const ambient = button.dataset.ambient;
      buttons.forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
      if (ambient === "forest") delete document.documentElement.dataset.ambient;
      else document.documentElement.dataset.ambient = ambient;

      if (canAnimate()) {
        const box = button.getBoundingClientRect();
        const x = event.clientX || box.left + box.width / 2;
        const y = event.clientY || box.top + box.height / 2;
        const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        const ripple = document.createElement("span");
        ripple.className = "ambient-ripple";
        ripple.setAttribute("aria-hidden", "true");
        ripple.style.setProperty("--x", `${x}px`);
        ripple.style.setProperty("--y", `${y}px`);
        ripple.style.setProperty("--s", String(reach / 10));
        ripple.addEventListener("animationend", () => ripple.remove());
        document.body.append(ripple);
      }
    });
  });
}

/* ------------------------------------------------------------------ */
/* Closing logo: tap to grow the sprout again                         */
/* ------------------------------------------------------------------ */

const growLogo = document.querySelector("#grow-logo");
if (growLogo) {
  growLogo.addEventListener("click", () => replay(growLogo, "is-growing"));
  onFirstView(growLogo, () => growLogo.classList.add("is-growing"));
}

/* ------------------------------------------------------------------ */
/* Interactive demo of the Hoy screen                                 */
/* ------------------------------------------------------------------ */

const demo = document.querySelector("#demo-phone");
if (demo) {
  // The app's catalog (data/model/Habits.kt), with its icons and colors.
  const catalog = [
    { id: "read", name: "Leer", icon: "book", color: "sage" },
    { id: "study", name: "Estudiar", icon: "pencil", color: "clay" },
    { id: "language", name: "Practicar un idioma", icon: "speech", color: "ocean" },
    { id: "write", name: "Escribir", icon: "pencil", color: "clay" },
    { id: "organize", name: "Organizar mi espacio", icon: "home", color: "sage" },
    { id: "practice", name: "Practicar una habilidad", icon: "sprout", color: "gold" },
    { id: "tasks", name: "Completar tareas pendientes", icon: "check", color: "gold" },
    { id: "learn", name: "Aprender algo nuevo", icon: "bulb", color: "plum" },
    { id: "review", name: "Repasar apuntes", icon: "book", color: "jade" },
    { id: "plan", name: "Planificar mi día", icon: "calendar", color: "slate" },
    { id: "instrument", name: "Practicar un instrumento", icon: "music", color: "rose" },
    { id: "create", name: "Dibujar o crear algo", icon: "brush", color: "rose" },
    { id: "listen", name: "Escuchar un pódcast", icon: "headphones", color: "ocean" },
    { id: "unplug", name: "Un rato sin pantallas", icon: "moon", color: "plum" },
  ];
  const byId = new Map(catalog.map((habit) => [habit.id, habit]));
  const initial = ["read", "study", "language", "unplug"];
  const maxHabits = 6;

  // Invented history for the six days before today, so streaks can grow.
  const history = new Map(catalog.map((habit, i) => {
    const days = Array.from({ length: 6 }, (_, d) => ((i * 7 + d * 3) % 5) > 2);
    return [habit.id, days];
  }));
  history.set("read", [false, false, true, false, true, true]);
  history.set("study", [true, false, true, true, false, false]);
  history.set("language", [false, false, false, false, false, false]);

  const list = demo.querySelector("#habit-list");
  const pickerList = document.querySelector("#picker-list");
  const ringFill = demo.querySelector("#ring-fill");
  const ringSprout = demo.querySelector("#ring-sprout");
  const card = demo.querySelector("#progress-card");
  const burst = demo.querySelector("#burst");
  const doneCount = demo.querySelector("#done-count");
  const totalCount = demo.querySelector("#total-count");
  const message = demo.querySelector("#progress-message");
  const statusRegion = document.querySelector("#demo-status");
  const toast = demo.querySelector("#toast");
  const toastText = demo.querySelector("#toast-text");
  const toastUndo = demo.querySelector("#toast-undo");
  const favicon = document.querySelector("#favicon");

  let selected = [...initial];
  const done = new Set();
  const rows = new Map();
  const chips = new Map();
  let wasComplete = false;
  let touched = false;
  let toastTimer = 0;
  let lastToggle = null;

  // Date and greeting, like the app.
  const now = new Date();
  const date = new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long" }).format(now);
  demo.querySelector("#demo-date").textContent = date.charAt(0).toUpperCase() + date.slice(1);
  const hour = now.getHours();
  demo.querySelector("#demo-greeting").textContent =
    hour >= 6 && hour < 12 ? "Buenos días" : hour >= 12 && hour < 20 ? "Buenas tardes" : "Buenas noches";

  const svgIcon = (name) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "icon");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `#i-${name}`);
    svg.append(use);
    return svg;
  };

  const span = (className, text = "") => {
    const element = document.createElement("span");
    element.className = className;
    element.textContent = text;
    return element;
  };

  const streakBefore = (id) => {
    const days = history.get(id);
    let streak = 0;
    for (let i = days.length - 1; i >= 0 && days[i]; i -= 1) streak += 1;
    return streak;
  };

  const statusText = (id) => {
    const previous = streakBefore(id);
    if (done.has(id)) return previous > 0 ? `Hecho · ${previous + 1} días seguidos` : "Hecho hoy";
    if (previous > 0) return `Pendiente · ${previous} ${previous === 1 ? "día seguido" : "días seguidos"}`;
    return "Pendiente · Empieza hoy";
  };

  function buildRow(habit) {
    const item = document.createElement("li");
    item.className = `habit c-${habit.color}`;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "habit-row";
    button.setAttribute("aria-pressed", "false");

    const icon = span("habit-icon");
    icon.append(svgIcon(habit.icon));

    const text = span("habit-text");
    const week = span("habit-week");
    week.setAttribute("aria-hidden", "true");
    history.get(habit.id).forEach((on) => {
      const dot = document.createElement("i");
      if (on) dot.className = "on";
      week.append(dot);
    });
    const today = document.createElement("i");
    today.className = "today";
    week.append(today);
    text.append(span("habit-name", habit.name), span("habit-status"), week);

    const check = span("habit-check");
    check.setAttribute("aria-hidden", "true");
    check.append(svgIcon("tick"));

    button.append(icon, text, check);
    item.append(button);
    attachSwipe(item, button, habit.id);
    button.addEventListener("click", () => {
      if (button.dataset.swiped) {
        delete button.dataset.swiped;
        return;
      }
      toggle(habit.id);
    });
    return { item, button, status: text.querySelector(".habit-status"), today };
  }

  function updateRow(id) {
    const row = rows.get(id);
    const isDone = done.has(id);
    row.button.setAttribute("aria-pressed", String(isDone));
    row.status.textContent = statusText(id);
    row.today.classList.toggle("on", isDone);
  }

  // Swipe right to mark, as in the app. Vertical scrolling still works.
  function attachSwipe(item, button, id) {
    let startX = 0;
    let startY = 0;
    let dragging = false;
    let pointer = null;
    let offset = 0;

    const reset = () => {
      dragging = false;
      pointer = null;
      button.classList.remove("is-dragging");
      button.style.removeProperty("transform");
      item.style.setProperty("--swipe", "0");
    };

    button.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      pointer = event.pointerId;
      startX = event.clientX;
      startY = event.clientY;
      offset = 0;
    });

    button.addEventListener("pointermove", (event) => {
      if (event.pointerId !== pointer) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (!dragging) {
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
        dragging = true;
        button.setPointerCapture(pointer);
        button.classList.add("is-dragging");
      }
      offset = Math.max(0, Math.min(110, dx > 70 ? 70 + (dx - 70) * .35 : dx));
      button.style.transform = `translateX(${offset}px)`;
      item.style.setProperty("--swipe", String(Math.min(1, offset / 70) * .9));
    });

    const finish = (event) => {
      if (event.pointerId !== pointer) return;
      if (dragging) {
        button.dataset.swiped = "true";
        if (offset >= 60) toggle(id);
        // A click may not follow (pointer moved off the row), so clear the flag soon.
        setTimeout(() => delete button.dataset.swiped, 0);
      }
      reset();
    };
    button.addEventListener("pointerup", finish);
    button.addEventListener("pointercancel", reset);
  }

  function renderList() {
    const wanted = new Set(selected);
    rows.forEach((row, id) => {
      if (wanted.has(id)) return;
      rows.delete(id);
      done.delete(id);
      if (canAnimate()) {
        row.item.classList.add("is-leaving");
        row.item.addEventListener("animationend", () => row.item.remove(), { once: true });
      } else {
        row.item.remove();
      }
    });
    selected.forEach((id) => {
      if (rows.has(id)) return;
      const row = buildRow(byId.get(id));
      rows.set(id, row);
      if (touched && canAnimate()) row.item.classList.add("is-new");
      list.append(row.item);
      updateRow(id);
    });
    chips.forEach((chip, id) => chip.setAttribute("aria-pressed", String(wanted.has(id))));
    updateProgress();
  }

  function progressMessage(count, total) {
    if (count === 0) return "Empieza con uno. Sin prisa.";
    if (count === total) return "¡Día completo! Bien hecho.";
    if (total - count === 1) return "Te falta uno. Vas muy bien.";
    if (count * 2 === total) return "Vas por la mitad.";
    if (count * 2 > total) return "Más de la mitad. Sigue así.";
    return "Buen comienzo.";
  }

  function updateProgress() {
    const total = selected.length;
    const count = selected.filter((id) => done.has(id)).length;
    const ratio = total ? count / total : 0;
    const complete = total > 0 && count === total;

    if (doneCount.textContent !== String(count) && canAnimate()) replay(doneCount, "is-bumping");
    doneCount.textContent = String(count);
    totalCount.textContent = String(total);
    message.textContent = progressMessage(count, total);
    ringFill.style.setProperty("--ring-offset", String(100 - ratio * 100));
    card.classList.toggle("is-empty", count === 0);
    ringSprout.style.setProperty("--sprout-scale", String(.55 + ratio * .45));

    if (touched && favicon) {
      const quarter = complete ? 4 : Math.min(3, Math.floor(ratio * 4));
      favicon.href = `assets/favicon-${quarter}.svg`;
    }

    if (complete && !wasComplete && touched) celebrate();
    wasComplete = complete;
  }

  function celebrate() {
    if (!canAnimate()) return;
    replay(card, "is-complete");
    burst.replaceChildren();
    for (let i = 0; i < 18; i += 1) {
      const leaf = document.createElement("span");
      leaf.className = "burst-leaf";
      const angle = (i / 18) * Math.PI * 2 + Math.random() * .4;
      const distance = 70 + Math.random() * 90;
      leaf.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
      leaf.style.setProperty("--dy", `${Math.sin(angle) * distance * .7}px`);
      leaf.style.setProperty("--r", `${Math.round(Math.random() * 540 - 270)}deg`);
      leaf.style.animationDelay = `${Math.round(Math.random() * 120)}ms`;
      burst.append(leaf);
    }
    setTimeout(() => burst.replaceChildren(), 1500);
  }

  function showToast(text) {
    toastText.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 5000);
  }

  function hideToast() {
    if (toast.contains(document.activeElement)) {
      const row = lastToggle && rows.get(lastToggle);
      (row ? row.button : list).focus({ preventScroll: true });
    }
    toast.hidden = true;
    clearTimeout(toastTimer);
  }

  toast.addEventListener("pointerenter", () => clearTimeout(toastTimer));
  toast.addEventListener("pointerleave", () => { toastTimer = setTimeout(hideToast, 2500); });
  toast.addEventListener("focusin", () => clearTimeout(toastTimer));

  function toggle(id, fromUndo = false) {
    if (!rows.has(id)) return;
    touched = true;
    if (done.has(id)) done.delete(id);
    else done.add(id);
    lastToggle = id;
    updateRow(id);
    updateProgress();

    const habit = byId.get(id);
    const total = selected.length;
    const count = selected.filter((key) => done.has(key)).length;
    const state = done.has(id) ? "hecho hoy" : "pendiente";
    statusRegion.textContent = `${habit.name}: ${state}. ${count} de ${total} completados.${count === total ? " ¡Día completo!" : ""}`;

    if (fromUndo) hideToast();
    else showToast(done.has(id) ? `${habit.name}: hecho` : `${habit.name}: pendiente`);
  }

  toastUndo.addEventListener("click", () => {
    if (lastToggle) toggle(lastToggle, true);
  });

  // Practice picker.
  const picker = document.querySelector("#demo-picker");
  catalog.forEach((habit) => {
    const item = document.createElement("li");
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `chip c-${habit.color}`;
    chip.append(svgIcon(habit.icon), document.createTextNode(habit.name));
    chip.addEventListener("click", () => {
      const isSelected = selected.includes(habit.id);
      if (!isSelected && selected.length >= maxHabits) {
        statusRegion.textContent = "En la demostración puedes elegir hasta seis prácticas. Quita una para agregar otra.";
        if (canAnimate()) replay(chip, "is-shaking");
        return;
      }
      if (isSelected && selected.length === 1) {
        statusRegion.textContent = "Deja al menos una práctica en la lista.";
        if (canAnimate()) replay(chip, "is-shaking");
        return;
      }
      touched = true;
      selected = isSelected ? selected.filter((id) => id !== habit.id) : [...selected, habit.id];
      renderList();
      statusRegion.textContent = isSelected
        ? `${habit.name} se quitó de la lista. Quedan ${selected.length}.`
        : `${habit.name} se agregó a la lista. Ahora hay ${selected.length}.`;
    });
    chips.set(habit.id, chip);
    item.append(chip);
    pickerList.append(item);
  });
  picker.hidden = false;

  demo.querySelector("#demo-reset").addEventListener("click", () => {
    done.clear();
    selected = [...initial];
    hideToast();
    rows.forEach((row, id) => updateRow(id));
    renderList();
    // Restore the original order.
    selected.forEach((id) => list.append(rows.get(id).item));
    wasComplete = false;
    touched = false;
    if (favicon) favicon.href = "assets/favicon.svg";
    statusRegion.textContent = "La demostración empezó de nuevo.";
  });

  demo.hidden = false;
  renderList();
}
