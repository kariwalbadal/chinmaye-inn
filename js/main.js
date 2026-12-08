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

  // Stay CTAs are real links to the booking engine (so the address is in the
  // page itself); the click still opens the dialog, exactly as a button did.
  document.querySelectorAll(".js-book").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      openBooking(btn.dataset.purpose, btn.dataset.room || "");
    });
    if (btn.tagName === "A") {
      btn.addEventListener("keydown", (e) => {
        if (e.key === " " || e.key === "Spacebar") { e.preventDefault(); btn.click(); }
      });
    }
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

/* ---------- live rates: strip + per-room prices (inn) ----------
   The hotel's STAAH booking engine is the only source of truth. On every
   visit the page asks the engine directly, so a price, an "only N left"
   or a "sold out" is shown only while the engine itself is saying it.
   assets/rates.json — a snapshot scripts/fetch-rates.mjs saves a few
   times a day — supplies the OTA comparison and stands in when the engine
   can't be reached. A snapshot can be hours old, so it is shown with its
   time and is never allowed to say "sold out" or "only N left". */
const rateStrip = document.getElementById("rate-strip");
if (rateStrip) {
  const inr = (n) => "₹" + n.toLocaleString("en-IN");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* Public client-side identifiers of the booking engine page (not
     secrets) — the same ones scripts/fetch-rates.mjs uses. If STAAH ever
     rotates them, update both (see scripts/RATES-RUNBOOK.md). */
  const ENGINE = {
    url: "https://csbe.staah.net/?RequestType=bedataguest&JDRN=Y",
    key: "cPPq1uh0xD6BpfDFpGWEx9fxnDOUA3Y25RdigC0X",
    propertyId: ((CONFIG.staahUrl || "").match(/[?&]propertyId=([^&#]+)/) || [])[1],
    /* website room card → STAAH RoomIDs it stands for (cheapest one is shown) */
    cards: {
      business: { 142868: "Business Class Room", 142869: "Business Twin Bed Room" },
      executive: { 142870: "Executive Class Room", 142871: "Executive Twin Bed Room" },
      deluxe: { 142872: "Deluxe Suite" },
    },
  };
  const roomIds = Object.values(ENGINE.cards).flatMap((names) => Object.keys(names));
  const istToday = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  const plusDays = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  const timedJson = (url, init, ms) => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), ms);
    return fetch(url, { ...init, signal: ctl.signal })
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .finally(() => clearTimeout(timer));
  };

  /* One night, straight from the engine (2 adults, 1 night, before tax —
     the engine's own display basis). Per card:
       rate set      → on sale right now
       soldOut true  → the engine lists every room of that card with no availability
       neither       → the engine didn't say, so the page won't either */
  const engineNight = (ci) =>
    timedJson(ENGINE.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Api-Key": ENGINE.key },
      body: JSON.stringify({
        Product: "no", PropertyId: ENGINE.propertyId, CheckInDate: ci, CheckOutDate: plusDays(ci, 1),
        JDRN: "Y", Country: "IN", DeviceType: "desktop", RoomID: roomIds.join(","), Lang: "EN",
        Rooms: [{ Adult: 2, Children: [] }],
      }),
    }, 8000).then((be) => {
      const list = be && be.Product && be.Product[0] && be.Product[0].Rooms;
      if (!Array.isArray(list)) throw new Error("engine reply not understood");
      const byId = {};
      list.forEach((r) => {
        const inv = Number(r.MinInventory) || 0;
        let best = null;
        (r.RatePlans || []).forEach((plan) => {
          const n = plan.Rates && plan.Rates[0] && plan.Rates[0].Dates && plan.Rates[0].Dates[ci];
          const rate = n ? Math.round(parseFloat(n.RateBeforeTax)) : 0;
          if (!(rate > 0)) return;
          const rack = Math.round(rate + (parseFloat(n.Savings) || 0));
          if (!best || rate < best.rate) best = { rate, rack };
        });
        byId[r.RoomId] = inv > 0 && best ? { ...best, left: inv } : { none: inv <= 0 };
      });
      const out = {};
      Object.entries(ENGINE.cards).forEach(([key, names]) => {
        const ids = Object.keys(names);
        const offers = ids.filter((id) => byId[id] && byId[id].rate).map((id) => ({ id, ...byId[id] }));
        if (offers.length) {
          const c = offers.reduce((a, b) => (b.rate < a.rate ? b : a));
          out[key] = { rate: c.rate, rack: c.rack > c.rate ? c.rack : null, left: c.left, roomName: names[c.id] };
        } else {
          out[key] = { rate: null, soldOut: ids.every((id) => byId[id] && byId[id].none) };
        }
      });
      return out;
    });

  /* Tonight if the engine is selling tonight; otherwise — only when the
     engine says tonight is full — the first night it will sell (a full
     house can run for days: a wedding block, a festival). Resolves to
     null whenever the engine didn't give a clear answer. */
  const anyOpen = (rooms) => Object.values(rooms).some((r) => r.rate);
  const allSoldOut = (rooms) => Object.values(rooms).every((r) => r.soldOut);
  async function engineRates() {
    if (!BOOKING.staahActive("stay") || !ENGINE.propertyId) return null;
    const today = istToday();
    const tonight = await engineNight(today);
    if (anyOpen(tonight)) return { night: "tonight", checkin: today, rooms: tonight };
    if (!allSoldOut(tonight)) return null;
    const batches = [[1]];
    for (let n = 2; n <= 30; n += 7) batches.push(Array.from({ length: Math.min(7, 31 - n) }, (_, i) => n + i));
    for (const batch of batches) {
      const found = await Promise.all(batch.map((n) => engineNight(plusDays(today, n))));
      const i = found.findIndex(anyOpen);
      if (i > -1)
        return { night: batch[i] === 1 ? "tomorrow" : "future", checkin: plusDays(today, batch[i]), rooms: found[i] };
    }
    return { night: "tonight", checkin: today, rooms: tonight }; // nothing on sale for a month
  }

  /* a snapshot is usable for 36 h, and never for a night that has already passed */
  const usable = (snap) =>
    snap && snap.updated && (Date.now() - new Date(snap.updated).getTime()) / 36e5 <= 36 &&
    (!snap.checkin || snap.checkin >= istToday());

  /* engine answer → the same shape as rates.json, OTA comparison borrowed
     from the snapshot only when it is about the same night */
  const fromEngine = (live, snap) => {
    const sellable = Object.values(live.rooms).filter((r) => r.rate);
    const lead = sellable.length ? sellable.reduce((a, b) => (b.rate < a.rate ? b : a)) : null;
    const sameNight = usable(snap) && snap.checkin === live.checkin;
    return {
      live: true,
      updated: new Date().toISOString(),
      night: live.night,
      checkin: live.checkin,
      rooms: live.rooms,
      direct: lead ? lead.rate : null,
      strikethrough: lead ? lead.rack : null,
      roomName: lead ? lead.roomName : null,
      available: Boolean(lead),
      otas: sameNight ? snap.otas : [],
      otaRoomKey: sameNight ? snap.otaRoomKey : null,
    };
  };

  /* what the page says before any rate arrives — restored on every render */
  const cards = [...document.querySelectorAll(".room-rate[data-rate-key]")].map((p) => ({ p, html: p.innerHTML }));
  const footnote = document.getElementById("rate-note");
  const footnoteHtml = footnote ? footnote.innerHTML : "";
  const el = (id) => document.getElementById(id);

  function render(d) {
    const live = d.live === true;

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
          .replaceAll("{checkin}", d.checkin || istToday())
          .replaceAll("{checkout}", "")
          .replaceAll("{adults}", "2")
      : null;
    const engineLink = (text) => (engineUrl ? `<a href="${engineUrl}" target="_blank" rel="noopener">${text}</a>` : "");

    /* per-room card prices (cheapest rate for each room type) */
    document.querySelectorAll(".room-otas").forEach((n) => n.remove());
    cards.forEach(({ p, html }) => {
      p.innerHTML = html;
      p.classList.remove("live");
      const r = (d.rooms || {})[p.dataset.rateKey];
      if (!r) return;
      if (r.rate) {
        p.classList.add("live");
        p.innerHTML =
          night + " " + (r.rack ? `<s>${inr(r.rack)}</s> ` : "") +
          `<strong>${inr(r.rate)}</strong><span>/night</span>` +
          (live && r.left > 0 && r.left <= 5 ? `<em class="room-left">${"only " + r.left + " left"}</em>` : "");
      } else if (live && r.soldOut) {
        /* the engine itself says so, right now — still hand off to it, where other dates are open */
        p.classList.add("live");
        p.insertAdjacentHTML(
          "beforeend",
          `<em class="room-left">sold out ${night}` + (engineUrl ? " · " + engineLink("see other dates") : "") + "</em>"
        );
      } else if (engineUrl) {
        /* not known for certain — say nothing about stock, let the engine answer */
        p.insertAdjacentHTML("beforeend", `<em class="room-left">${engineLink("check availability")}</em>`);
      }
      /* the OTA comparison speaks for one room type — show it on that card */
      if (p.dataset.rateKey === d.otaRoomKey && otaHtml)
        p.insertAdjacentHTML("afterend", `<span class="room-otas">This room on OTAs ${night}: ${otaHtml}</span>`);
    });

    if (!d.direct || !d.available) {
      rateStrip.hidden = true;
      if (footnote) footnote.innerHTML = footnoteHtml;
      return;
    }
    el("rs-direct").textContent = inr(d.direct);
    el("rs-strike").textContent = d.strikethrough && d.strikethrough > d.direct ? inr(d.strikethrough) : "";
    const bestOta = otaList.length ? Math.min(...otaList.map((o) => o.rate)) : 0;
    const savePct = bestOta > d.direct ? Math.round((1 - d.direct / bestOta) * 100) : 0;
    el("rs-save").textContent = savePct > 0 ? "Save " + savePct + "% direct" : "";
    const cheapestEverywhere = otaList.length && otaList.every((o) => o.rate > d.direct);
    el("rs-otas").innerHTML = otaHtml
      ? `Elsewhere ${night}: ` + otaHtml + (cheapestEverywhere ? ` — <strong>cheapest right here</strong>` : "")
      : "";
    const t = new Date(d.updated);
    el("rs-note").textContent =
      `${Night} · ${d.roomName} · checked ${t.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} IST via our booking engine`;
    const label = rateStrip.querySelector(".rate-strip-label");
    if (label)
      label.textContent = future
        ? (live ? `Next open date: ${Night} · direct rate` : `${Night} · direct rate`)
        : `${Night}’s direct rate · official website`;
    rateStrip.hidden = false;

    /* the tariff footnote can speak in the present tense now */
    if (footnote)
      footnote.innerHTML =
        (live
          ? future
            ? `The rates above are our live rates for ${night}, our next open date, straight from our booking engine`
            : `The rates above are ${night}’s live rates, straight from our booking engine`
          : future
            ? `The rates above are our rates for ${night}, as last checked with our booking engine`
            : `The rates above are ${night}’s rates, as last checked with our booking engine`) +
        (cheapestEverywhere ? " — lower than every OTA" : "") +
        '. Group or wedding booking? <a href="https://wa.me/918877222233?text=Hello%20Chinmaye%20Inn!%20Could%20you%20share%20today%27s%20best%20direct%20rate%3F" rel="noopener">WhatsApp the desk</a> — quick replies.';
  }

  /* Engine first. If it hasn't answered within 4 s, show the snapshot
     meanwhile and switch to the engine's answer if it still arrives. */
  const snapshot = timedJson("/assets/rates.json", { cache: "no-cache" }, 6000).catch(() => null);
  const engine = Promise.all([engineRates().catch(() => null), snapshot])
    .then(([live, snap]) => (live ? fromEngine(live, snap) : null));
  const patience = new Promise((resolve) => setTimeout(resolve, 4000, null));
  Promise.race([engine, patience])
    .then(async (first) => {
      if (first) return render(first);
      const snap = await snapshot;
      if (usable(snap)) render(snap);
      const late = await engine;
      if (late) render(late);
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
