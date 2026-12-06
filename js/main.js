/* Chinmaye Hotels — shared interactions (all pages).
   Booking integration point: js/booking-config.js (generated from .env)
   decides per property whether the enquiry modal hands off to the
   STAAH booking engine or to WhatsApp. */

const PROPERTY = window.PROPERTY || "inn";
const CONFIG = (window.CHINMAYE_CONFIG || {})[PROPERTY] || {};

const BOOKING = {
  phone: "+918877222233",
  whatsapp: "918877222233",
  purposeLabels: {
    stay: "book a room",
    dine: "reserve a table at Kesaria",
    event: "plan an event",
  },
  buildMessage({ purpose, room, date, guests, name }) {
    const at = CONFIG.name ? ` at ${CONFIG.name}` : "";
    const what = room && purpose === "stay" ? `book the ${room}` : this.purposeLabels[purpose] + at;
    const when = date ? ` for ${date}` : "";
    const who = guests ? `, ${guests} guest${guests > 1 ? "s" : ""}` : "";
    const sign = name ? ` — ${name}` : "";
    return `Hello ${CONFIG.name || "Chinmaye"}! I'd like to ${what}${when}${who}.${sign}`;
  },
  staahActive(purpose) {
    return purpose === "stay" && CONFIG.staahEnabled && CONFIG.staahUrl;
  },
  submitEnquiry(data) {
    if (this.staahActive(data.purpose)) {
      const checkout = data.date
        ? new Date(new Date(data.date).getTime() + 864e5).toISOString().slice(0, 10)
        : "";
      const url = CONFIG.staahUrl
        .replaceAll("{checkin}", data.date || "")
        .replaceAll("{checkout}", checkout)
        .replaceAll("{adults}", data.guests || "2");
      window.open(url, "_blank", "noopener");
      return;
    }
    const url = `https://wa.me/${this.whatsapp}?text=${encodeURIComponent(this.buildMessage(data))}`;
    window.open(url, "_blank", "noopener");
  },
};

/* when STAAH is live for stays, room CTAs shouldn't promise WhatsApp */
if (BOOKING.staahActive("stay")) {
  document.querySelectorAll(".js-book").forEach((b) => {
    if (/whatsapp/i.test(b.textContent)) b.textContent = "Book online";
  });
}

/* ---------- header state ---------- */
const header = document.querySelector(".site-header");
if (header) {
  const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 24);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
}

/* ---------- full-screen menu ---------- */
const menuToggle = document.querySelector(".menu-toggle");
const menuOverlay = document.getElementById("menu-overlay");
if (menuToggle && menuOverlay) {
  const setMenu = (open) => {
    document.body.classList.toggle("menu-open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    if (open) menuOverlay.hidden = false;
    else setTimeout(() => { if (!document.body.classList.contains("menu-open")) menuOverlay.hidden = true; }, 500);
  };
  menuToggle.addEventListener("click", () => setMenu(!document.body.classList.contains("menu-open")));
  menuOverlay.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.body.classList.contains("menu-open")) setMenu(false);
  });
}

/* ---------- deferred hero slides ---------- */
window.addEventListener("load", () => {
  document.querySelectorAll(".hero-slide[data-src]").forEach((img) => {
    if (img.dataset.srcset) {
      img.srcset = img.dataset.srcset;
      img.removeAttribute("data-srcset");
    }
    img.src = img.dataset.src;
    img.removeAttribute("data-src");
  });
});

/* ---------- lazy walkthrough video ---------- */
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
document.querySelectorAll(".video-card video[data-src]").forEach((video) => {
  const conn = navigator.connection || {};
  if (reduceMotion || conn.saveData) return; // poster only
  const load = () => {
    video.src = video.dataset.src;
    video.removeAttribute("data-src");
    video.muted = true;
    video.play().catch(() => {});
  };
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { load(); io.disconnect(); } });
    }, { rootMargin: "200px" });
    io.observe(video);
  } else load();
});

/* ---------- scroll reveals ---------- */
const revealables = document.querySelectorAll("[data-reveal]");
if (reduceMotion || !("IntersectionObserver" in window)) {
  revealables.forEach((el) => el.classList.add("in"));
} else if (revealables.length) {
  const pending = new Set(revealables);
  const show = (el) => { el.classList.add("in"); pending.delete(el); };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { show(entry.target); io.unobserve(entry.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  revealables.forEach((el, i) => {
    el.style.transitionDelay = `${(i % 4) * 0.08}s`;
    io.observe(el);
  });
  // Fast scrolls can jump past the observer window — sweep anything
  // already above the reveal line so no section is left blank.
  let sweepScheduled = false;
  const sweep = () => {
    sweepScheduled = false;
    const line = window.innerHeight * 0.92;
    pending.forEach((el) => {
      if (el.getBoundingClientRect().top < line) { show(el); io.unobserve(el); }
    });
  };
  window.addEventListener("scroll", () => {
    if (!sweepScheduled && pending.size) { sweepScheduled = true; setTimeout(sweep, 150); }
  }, { passive: true });
}

/* ---------- enquiry modal ---------- */
const modal = document.getElementById("booking-modal");
const form = document.getElementById("booking-form");
if (modal && form) {
  const dateInput = form.querySelector('input[name="date"]');
  const submitBtn = form.querySelector(".bm-submit");
  const secureNote = form.querySelector(".bm-secure");
  let pendingRoom = "";

  const refreshMode = () => {
    const purpose = form.querySelector('input[name="purpose"]:checked').value;
    const staah = BOOKING.staahActive(purpose);
    submitBtn.textContent = staah ? "Continue to secure booking" : "Send on WhatsApp";
    if (secureNote) {
      secureNote.hidden = !staah;
      if (staah) secureNote.textContent = `You'll finish on our secure booking page — it will show ${CONFIG.name}.`;
    }
  };

  function openBooking(purpose = "stay", room = "") {
    pendingRoom = room;
    const radio = form.querySelector(`input[name="purpose"][value="${purpose}"]`);
    if (radio) radio.checked = true;
    dateInput.min = new Date().toISOString().slice(0, 10);
    if (!dateInput.value) dateInput.value = dateInput.min;
    refreshMode();
    modal.showModal();
  }

  document.querySelectorAll(".js-book").forEach((btn) => {
    btn.addEventListener("click", () => openBooking(btn.dataset.purpose, btn.dataset.room || ""));
  });
  document.querySelectorAll(".js-book-link").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      openBooking(a.dataset.purpose, a.dataset.room || "");
    });
  });
  form.querySelectorAll('input[name="purpose"]').forEach((r) => r.addEventListener("change", refreshMode));
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.close("cancel"); });

  form.addEventListener("submit", (e) => {
    if (e.submitter && e.submitter.value === "cancel") return;
    if (!form.reportValidity()) { e.preventDefault(); return; }
    BOOKING.submitEnquiry({
      purpose: form.querySelector('input[name="purpose"]:checked').value,
      room: pendingRoom,
      date: dateInput.value,
      guests: form.querySelector('input[name="guests"]').value,
      name: form.querySelector('input[name="name"]').value.trim(),
    });
  });
}

/* ---------- live rates: strip + per-room prices (inn) ---------- */
const rateStrip = document.getElementById("rate-strip");
if (rateStrip) {
  const inr = (n) => "₹" + n.toLocaleString("en-IN");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  fetch("/assets/rates.json", { cache: "no-cache" })
    .then((r) => r.json())
    .then((d) => {
      const ageH = (Date.now() - new Date(d.updated).getTime()) / 36e5;
      if (ageH > 36) return; // stale — leave the static page as-is

      /* the feed quotes tonight, tomorrow, or — when the house is full for a
         run of nights — the next night that is actually open, named outright */
      const nightDate = d.checkin ? new Date(d.checkin + "T00:00:00+05:30") : null;
      const future = d.night !== "tonight" && d.night !== "tomorrow" && nightDate;
      const night = future
        ? nightDate.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" })
        : d.night === "tomorrow" ? "tomorrow" : "tonight";
      const Night = future ? night : night[0].toUpperCase() + night.slice(1);

      const otaList = (d.otas || []).filter((o) => o.rate > 0);
      const otaHtml = otaList.slice(0, 3).map((o) => `${esc(o.name)} <s>${inr(o.rate)}</s>`).join(" · ");
      const engineUrl = BOOKING.staahActive("stay")
        ? CONFIG.staahUrl
            .replaceAll("{checkin}", d.checkin || new Date().toISOString().slice(0, 10))
            .replaceAll("{checkout}", "")
            .replaceAll("{adults}", "2")
        : null;

      /* per-room card prices (cheapest live rate for each room type) */
      document.querySelectorAll(".room-rate[data-rate-key]").forEach((p) => {
        const r = (d.rooms || {})[p.dataset.rateKey];
        if (!r) return;
        p.classList.add("live");
        if (r.rate) {
          p.innerHTML =
            night + " " + (r.rack ? `<s>${inr(r.rack)}</s> ` : "") +
            `<strong>${inr(r.rate)}</strong><span>/night</span>` +
            (r.left > 0 && r.left <= 5 ? `<em class="room-left">${"only " + r.left + " left"}</em>` : "");
        } else {
          /* sold out tonight — still hand off to the engine, where other dates are open */
          p.insertAdjacentHTML(
            "beforeend",
            `<em class="room-left">sold out ${night}` +
              (engineUrl ? ` · <a href="${engineUrl}" target="_blank" rel="noopener">see other dates</a>` : "") +
              "</em>"
          );
        }
        /* the OTA comparison speaks for one room type — show it on that card */
        if (p.dataset.rateKey === d.otaRoomKey && otaHtml)
          p.insertAdjacentHTML("afterend", `<span class="room-otas">This room on OTAs ${night}: ${otaHtml}</span>`);
      });

      if (!d.direct || !d.available) return;
      document.getElementById("rs-direct").textContent = inr(d.direct);
      if (d.strikethrough && d.strikethrough > d.direct)
        document.getElementById("rs-strike").textContent = inr(d.strikethrough);
      if (d.savingsPct)
        document.getElementById("rs-save").textContent = "Save " + d.savingsPct + "% direct";
      const cheapestEverywhere = otaList.length && otaList.every((o) => o.rate > d.direct);
      document.getElementById("rs-otas").innerHTML = otaHtml
        ? `Elsewhere ${night}: ` + otaHtml + (cheapestEverywhere ? ` — <strong>cheapest right here</strong>` : "")
        : "";
      const t = new Date(d.updated);
      document.getElementById("rs-note").textContent =
        `${Night} · ${d.roomName} · checked ${t.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} IST via our booking engine`;
      const label = rateStrip.querySelector(".rate-strip-label");
      if (label)
        label.textContent = future
          ? `Next open date: ${Night} · direct rate`
          : `${Night}’s direct rate · official website`;
      rateStrip.hidden = false;

      /* the tariff footnote can speak in the present tense now */
      const note = document.getElementById("rate-note");
      if (note)
        note.innerHTML =
          (future
            ? `The rates above are our live rates for ${night}, our next open date, straight from our booking engine`
            : `The rates above are ${night}’s live rates, straight from our booking engine`) +
          (cheapestEverywhere ? " — lower than every OTA" : "") +
          '. Group or wedding booking? <a href="https://wa.me/918877222233?text=Hello%20Chinmaye%20Inn!%20Could%20you%20share%20today%27s%20best%20direct%20rate%3F" rel="noopener">WhatsApp the desk</a> — quick replies.';
    })
    .catch(() => {});
}

/* ---------- STAAH SwiftBook date-search bar (lazy) ----------
   The vendor script must carry id="propInfo" (it reads its own query
   string from that element). It is injected only when the Stay section
   is close, so it never competes with the hero for bandwidth. */
const availBox = document.getElementById("avail");
const availHost = availBox && availBox.querySelector(".Configure-quickBook-Widget[data-widget-src]");
if (availHost) {
  const reveal = () => { if (availHost.childElementCount) { availBox.hidden = false; return true; } return false; };
  const loadWidget = () => {
    if (document.getElementById("propInfo")) return;
    new MutationObserver((_, mo) => { if (reveal()) mo.disconnect(); })
      .observe(availHost, { childList: true });
    const s = document.createElement("script");
    s.id = "propInfo";
    s.src = availHost.dataset.widgetSrc;
    s.async = true;
    document.body.appendChild(s);
  };
  const staySection = document.getElementById("stay");
  if ("IntersectionObserver" in window && staySection) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); loadWidget(); }
    }, { rootMargin: "800px 0px" });
    io.observe(staySection);
  } else {
    window.addEventListener("load", loadWidget);
  }
}
