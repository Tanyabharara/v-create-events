// Couple-facing dashboard logic.
// Session token in localStorage. On load: validate via /me; if good, fetch
// wedding/bookings/messages and render. If not, show login overlay.

(function () {
  const TOKEN_KEY = "vce_couple_token";
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  let token = localStorage.getItem(TOKEN_KEY) || "";

  // ---------- Utils ----------

  function esc(s) {
    if (s == null) return "";
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function inr(n) {
    return "₹" + Number(n || 0).toLocaleString("en-IN");
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  }

  function fmtDateTime(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  }

  function bind(name) {
    return $(`[data-bind="${name}"]`);
  }

  function bindAll(name) {
    return $$(`[data-bind="${name}"]`);
  }

  // ---------- API ----------

  async function api(path, opts = {}) {
    const resp = await fetch(`${window.RV_API_BASE}${path}`, {
      ...opts,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(opts.headers || {}),
      },
    });
    if (resp.status === 401) {
      logout();
      throw new Error("Session expired");
    }
    if (!resp.ok) {
      let detail = `HTTP ${resp.status}`;
      try {
        const j = await resp.json();
        if (j.detail) detail = j.detail;
      } catch (_) {}
      const err = new Error(detail);
      err.status = resp.status;
      throw err;
    }
    return resp.status === 204 ? null : resp.json();
  }

  // ---------- Auth UI ----------

  function showLogin() {
    $("#auth-overlay").hidden = false;
    $("#app").hidden = true;
  }

  function showApp() {
    $("#auth-overlay").hidden = true;
    $("#app").hidden = false;
    loadDashboard();
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    token = "";
    showLogin();
  }

  function setError(msg) {
    $("#auth-error").textContent = msg || "";
  }

  $("#show-login").addEventListener("click", () => {
    $("#login-form").hidden = false;
    $("#signup-form").hidden = true;
    $("#show-login").classList.add("text-primary", "border-primary");
    $("#show-login").classList.remove("text-on-surface-variant", "border-transparent");
    $("#show-signup").classList.add("text-on-surface-variant", "border-transparent");
    $("#show-signup").classList.remove("text-primary", "border-primary");
    setError("");
  });

  $("#show-signup").addEventListener("click", () => {
    $("#login-form").hidden = true;
    $("#signup-form").hidden = false;
    $("#show-signup").classList.add("text-primary", "border-primary");
    $("#show-signup").classList.remove("text-on-surface-variant", "border-transparent");
    $("#show-login").classList.add("text-on-surface-variant", "border-transparent");
    $("#show-login").classList.remove("text-primary", "border-primary");
    setError("");
  });

  $("#login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    setError("");
    const data = Object.fromEntries(new FormData(e.target).entries());
    try {
      const resp = await fetch(`${window.RV_API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!resp.ok) {
        const j = await resp.json().catch(() => ({}));
        throw new Error(j.detail || `HTTP ${resp.status}`);
      }
      const out = await resp.json();
      token = out.token;
      localStorage.setItem(TOKEN_KEY, token);
      showApp();
    } catch (err) {
      setError(err.message);
    }
  });

  $("#signup-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    setError("");
    const data = Object.fromEntries(new FormData(e.target).entries());
    if (!data.phone) delete data.phone;
    try {
      const resp = await fetch(`${window.RV_API_BASE}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!resp.ok) {
        const j = await resp.json().catch(() => ({}));
        throw new Error(j.detail || `HTTP ${resp.status}`);
      }
      const out = await resp.json();
      token = out.token;
      localStorage.setItem(TOKEN_KEY, token);
      showApp();
    } catch (err) {
      setError(err.message);
    }
  });

  $("#logout-btn").addEventListener("click", logout);

  // ---------- Dashboard rendering ----------

  async function loadDashboard() {
    try {
      const user = await api("/me");
      renderUser(user);
    } catch (err) {
      return; // logout already happened via 401
    }

    let wedding = null;
    try {
      wedding = await api("/me/wedding");
    } catch (err) {
      if (err.status === 404) {
        $("#no-wedding-banner").hidden = false;
        renderTimeline(null);
        renderBookings(null);
        renderUpcoming(null);
        renderBudget(null);
        renderActiveTheme(null);
        loadMessages(); // chat still works without a wedding row? Actually no — messages need wedding_id.
        return;
      }
      console.error(err);
      return;
    }
    $("#no-wedding-banner").hidden = true;
    renderWedding(wedding);
    renderActiveTheme(wedding.active_theme);

    try {
      const bookingsResp = await api("/me/wedding/bookings");
      renderBookings(bookingsResp.bookings);
      renderUpcoming(bookingsResp.bookings);
      renderBudget(wedding, bookingsResp);
      renderTimeline({ wedding, bookings: bookingsResp.bookings });
    } catch (err) {
      console.error("bookings load failed:", err);
    }

    loadMessages();
  }

  function renderUser(user) {
    bind("user-name").textContent = user.name;
    bind("user-email").textContent = user.email;
  }

  function renderWedding(w) {
    const partner = w.partner_name ? ` & ${w.partner_name}` : "";
    const dateStr = w.wedding_date ? ` • ${fmtDate(w.wedding_date)}` : "";
    bind("couple-line").textContent = `${getUserNamePlaceholder()}${partner}${dateStr}`;
    bind("planner-name").textContent = w.lead_planner_name || "Your Planner";
  }

  // After renderUser runs, user-name span has the user's name — read it back for the couple line
  function getUserNamePlaceholder() {
    return bind("user-name").textContent || "You";
  }

  function renderActiveTheme(theme) {
    const container = bind("active-theme-container");
    if (!theme) {
      container.hidden = true;
      return;
    }
    container.hidden = false;
    const img = bind("theme-img");
    if (theme.image_url) {
      img.src = theme.image_url;
      img.alt = theme.name;
      img.style.display = "";
    } else {
      img.style.display = "none";
    }
    bind("theme-name").textContent = theme.name;
    bind("theme-desc").textContent = theme.description;
  }

  function renderBookings(bookings) {
    const container = bind("bookings");
    if (!bookings || !bookings.length) {
      container.innerHTML = `<div class="text-center text-on-surface-variant py-stack-md col-span-full">No bookings yet. Your planner will add these as you confirm services.</div>`;
      return;
    }
    container.innerHTML = bookings.map((b) => {
      const statusBadge = {
        confirmed: '<span class="bg-secondary-container text-on-secondary-container px-3 py-1 rounded-full text-caption font-label-md">Confirmed</span>',
        pending: '<span class="bg-tertiary-container text-on-tertiary-container px-3 py-1 rounded-full text-caption font-label-md">Pending</span>',
        cancelled: '<span class="bg-error-container text-error px-3 py-1 rounded-full text-caption font-label-md">Cancelled</span>',
      }[b.status] || "";
      return `
        <div class="bg-surface-container-lowest rounded-xl overflow-hidden shadow-[0_4px_20px_rgba(45,41,38,0.04)] border border-outline-variant/20">
          <div class="p-stack-md">
            <div class="flex justify-between items-start mb-2">
              <h3 class="font-headline-md text-headline-md text-on-surface">${esc(b.name)}</h3>
              ${statusBadge}
            </div>
            <p class="font-body-md text-body-md text-on-surface-variant mb-4">${esc(b.description || "—")}</p>
            <div class="flex justify-between items-center pt-stack-sm border-t border-outline-variant/20">
              <span class="text-primary font-label-md">${inr(b.price_inr)}</span>
              <span class="text-xs text-on-surface-variant capitalize">${esc(b.booking_type)}</span>
            </div>
          </div>
        </div>`;
    }).join("");
  }

  function renderUpcoming(bookings) {
    const list = bind("upcoming");
    const upcoming = (bookings || [])
      .filter((b) => b.scheduled_at && new Date(b.scheduled_at) >= new Date())
      .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at))
      .slice(0, 5);
    if (!upcoming.length) {
      list.innerHTML = `<li class="text-on-surface-variant text-sm">No upcoming events scheduled yet.</li>`;
      return;
    }
    list.innerHTML = upcoming.map((b) => {
      const d = new Date(b.scheduled_at);
      const month = d.toLocaleString("en-IN", { month: "short" });
      const day = d.getDate();
      return `
        <li class="flex gap-4">
          <div class="bg-secondary-container text-on-secondary-container w-12 h-12 rounded-lg flex flex-col items-center justify-center shrink-0">
            <span class="text-[10px] uppercase font-bold">${month}</span>
            <span class="font-bold">${day}</span>
          </div>
          <div>
            <p class="font-label-md text-label-md">${esc(b.name)}</p>
            <p class="text-caption text-on-surface-variant">${esc(b.description || "")}</p>
          </div>
        </li>`;
    }).join("");
  }

  function renderBudget(wedding, bookingsResp) {
    if (!wedding) {
      bind("budget-spent").textContent = "₹0";
      bind("budget-total").textContent = "—";
      bind("budget-bar").style.width = "0%";
      return;
    }
    const spent = bookingsResp ? bookingsResp.total_spent_inr : 0;
    const total = wedding.total_budget_inr || 0;
    bind("budget-spent").textContent = inr(spent);
    bind("budget-total").textContent = inr(total);
    const pct = total > 0 ? Math.min(100, (spent / total) * 100) : 0;
    bind("budget-bar").style.width = `${pct}%`;
  }

  const STAGES = [
    { key: "profile", label: "Profile", icon: "check_circle" },
    { key: "services", label: "Services", icon: "celebration" },
    { key: "attire", label: "Attire", icon: "checkroom" },
    { key: "tasting", label: "Tasting", icon: "restaurant" },
  ];

  function renderTimeline(ctx) {
    const container = bind("timeline-stages");
    const wedding = ctx?.wedding;
    const bookings = ctx?.bookings || [];

    const states = {
      profile: wedding && wedding.wedding_date ? "done" : "active",
      services: bookings.some((b) => b.status === "confirmed") ? "done" : (bookings.length ? "active" : "pending"),
      attire: "pending",
      tasting: "pending",
    };

    container.innerHTML = STAGES.map((s) => {
      const state = states[s.key];
      const ring = state === "done"
        ? `<div class="w-10 h-10 rounded-full bg-secondary-container flex items-center justify-center text-on-secondary-container shadow-md"><span class="material-symbols-outlined" style="font-variation-settings: 'FILL' 1;">${s.icon}</span></div>`
        : state === "active"
        ? `<div class="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-on-primary shadow-lg ring-4 ring-primary-fixed"><span class="material-symbols-outlined" style="font-variation-settings: 'FILL' 1;">${s.icon}</span></div>`
        : `<div class="w-10 h-10 rounded-full border-2 border-outline-variant flex items-center justify-center text-outline-variant"><span class="material-symbols-outlined">${s.icon}</span></div>`;
      const labelCls = state === "active" ? "text-primary font-bold" : state === "done" ? "text-on-surface" : "text-on-surface-variant";
      return `
        <div class="flex flex-col items-center gap-2 bg-background z-10 px-2">
          ${ring}
          <span class="font-label-md text-label-md ${labelCls}">${s.label}</span>
        </div>`;
    }).join("");

    const done = Object.values(states).filter((s) => s === "done").length;
    const pct = Math.round((done / STAGES.length) * 100);
    bind("progress-label").textContent = `${pct}% Complete`;
  }

  // ---------- Chat ----------

  async function loadMessages() {
    const box = $("#chat-box");
    try {
      const msgs = await api("/me/wedding/messages");
      renderMessages(msgs);
    } catch (err) {
      if (err.status === 404) {
        box.innerHTML = `<div class="text-center text-on-surface-variant text-sm">Send your first message to your planner — they'll reply here.</div>`;
        return;
      }
      box.innerHTML = `<div class="text-center text-error text-sm">${esc(err.message)}</div>`;
    }
  }

  function renderMessages(msgs) {
    const box = $("#chat-box");
    if (!msgs.length) {
      box.innerHTML = `<div class="text-center text-on-surface-variant text-sm">No messages yet. Say hello to your planner.</div>`;
      return;
    }
    box.innerHTML = msgs.map((m) => {
      const isCouple = m.sender_role === "couple";
      const cls = isCouple
        ? "bg-primary-container text-on-primary-container p-3 rounded-lg rounded-tr-none self-end max-w-[85%] text-body-md shadow-sm"
        : "bg-surface-container-high p-3 rounded-lg rounded-tl-none self-start max-w-[85%] text-body-md shadow-sm";
      return `<div class="${cls}">${esc(m.body)}</div>`;
    }).join("");
    box.scrollTop = box.scrollHeight;
  }

  $("#chat-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = $("#chat-input");
    const body = input.value.trim();
    if (!body) return;
    $("#chat-send").disabled = true;
    try {
      await api("/me/wedding/messages", { method: "POST", body: JSON.stringify({ body }) });
      input.value = "";
      await loadMessages();
    } catch (err) {
      alert(err.message);
    } finally {
      $("#chat-send").disabled = false;
    }
  });

  // ---------- Boot ----------

  if (token) {
    api("/me").then(showApp).catch(() => logout());
  } else {
    showLogin();
  }
})();
