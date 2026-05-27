// Admin console logic. Token stored in localStorage. All admin requests send
// "Authorization: Bearer <token>"; a 401 boots the user back to login.

(function () {
  const TOKEN_KEY = "vce_admin_token";
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  let token = localStorage.getItem(TOKEN_KEY) || "";
  let currentTab = "themes";

  // ---------- Auth ----------

  function authHeaders() {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  async function api(path, opts = {}) {
    const resp = await fetch(`${window.RV_API_BASE}${path}`, {
      ...opts,
      headers: { "Content-Type": "application/json", ...authHeaders(), ...(opts.headers || {}) },
    });
    if (resp.status === 401) {
      logout();
      throw new Error("Unauthorized — please sign in again");
    }
    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`HTTP ${resp.status}: ${text}`);
    }
    return resp.status === 204 ? null : resp.json();
  }

  function showApp() {
    $("#login-overlay").hidden = true;
    $("#app").hidden = false;
    loadTab(currentTab);
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    token = "";
    $("#app").hidden = true;
    $("#login-overlay").hidden = false;
    $("#token-input").value = "";
  }

  $("#login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("#login-error").textContent = "";
    token = $("#token-input").value.trim();
    try {
      await api("/admin/leads");
      localStorage.setItem(TOKEN_KEY, token);
      showApp();
    } catch (err) {
      token = "";
      $("#login-error").textContent = "Invalid token. Check backend/.env → ADMIN_TOKEN.";
    }
  });

  $("#logout-btn").addEventListener("click", logout);

  // ---------- Tabs ----------

  $$(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".tab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      $$(".tab-panel").forEach((p) => (p.hidden = true));
      currentTab = btn.dataset.tab;
      $(`#panel-${currentTab}`).hidden = false;
      loadTab(currentTab);
    });
  });

  function loadTab(tab) {
    if (tab === "themes") return loadThemes();
    if (tab === "vendors") return loadVendors();
    if (tab === "leads") return loadLeads();
    if (tab === "newsletter") return loadNewsletter();
  }

  // ---------- Utils ----------

  function esc(s) {
    if (s == null) return "";
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function inr(n) {
    if (n == null) return "—";
    return "₹" + Number(n).toLocaleString("en-IN");
  }

  function fmtDate(iso) {
    const d = new Date(iso);
    return d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  }

  function badge(text, ok = true) {
    const color = ok ? "bg-secondary-container text-on-secondary-container" : "bg-error-container text-error";
    return `<span class="${color} px-2 py-0.5 rounded text-xs">${esc(text)}</span>`;
  }

  function downloadCsv(filename, rows) {
    if (!rows.length) return;
    const headers = Object.keys(rows[0]);
    const escapeCell = (v) => {
      if (v == null) return "";
      const s = String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => escapeCell(r[h])).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ---------- Themes ----------

  let themesCache = [];

  async function loadThemes() {
    const tbody = $("#themes-tbody");
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-on-surface-variant py-8">Loading…</td></tr>`;
    try {
      themesCache = await api("/admin/themes");
      if (!themesCache.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center text-on-surface-variant py-8">No themes yet.</td></tr>`;
        return;
      }
      tbody.innerHTML = themesCache.map((t) => `
        <tr class="border-t border-outline-variant/30 ${t.is_active ? "" : "opacity-50"}">
          <td class="px-4 py-3 font-semibold">${esc(t.name)}</td>
          <td class="px-4 py-3">${esc(t.tagline || "—")}</td>
          <td class="px-4 py-3">${inr(t.price_min)}${t.price_max ? "–" + inr(t.price_max).replace("₹", "") : "+"}</td>
          <td class="px-4 py-3">${t.is_featured ? badge("Featured") : "—"}</td>
          <td class="px-4 py-3">${badge(t.is_active ? "Active" : "Hidden", t.is_active)}</td>
          <td class="px-4 py-3 text-right">
            <button data-edit-theme="${t.id}" class="text-primary hover:underline mr-3">Edit</button>
            ${t.is_active ? `<button data-delete-theme="${t.id}" class="text-error hover:underline">Hide</button>` : ""}
          </td>
        </tr>`).join("");
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-error py-8">${esc(err.message)}</td></tr>`;
    }
  }

  function themeFormFields(t = {}) {
    return `
      <label class="block"><span class="text-sm text-on-surface-variant">Name *</span>
        <input name="name" required maxlength="120" value="${esc(t.name || "")}" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary"/>
      </label>
      <label class="block"><span class="text-sm text-on-surface-variant">Tagline</span>
        <input name="tagline" maxlength="60" value="${esc(t.tagline || "")}" placeholder="e.g. Most Popular" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary"/>
      </label>
      <label class="block"><span class="text-sm text-on-surface-variant">Description *</span>
        <textarea name="description" required rows="3" maxlength="1000" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary resize-none">${esc(t.description || "")}</textarea>
      </label>
      <div class="grid grid-cols-2 gap-3">
        <label class="block"><span class="text-sm text-on-surface-variant">Min price (₹) *</span>
          <input name="price_min" type="number" min="0" required value="${t.price_min ?? ""}" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary"/>
        </label>
        <label class="block"><span class="text-sm text-on-surface-variant">Max price (₹) — blank = "+"</span>
          <input name="price_max" type="number" min="0" value="${t.price_max ?? ""}" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary"/>
        </label>
      </div>
      <label class="block"><span class="text-sm text-on-surface-variant">Image URL</span>
        <input name="image_url" type="url" maxlength="2000" value="${esc(t.image_url || "")}" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary"/>
      </label>
      <div class="grid grid-cols-2 gap-3 items-end">
        <label class="flex items-center gap-2 mt-3">
          <input name="is_featured" type="checkbox" ${t.is_featured ? "checked" : ""} class="rounded text-primary"/>
          <span>Featured (big card)</span>
        </label>
        <label class="block"><span class="text-sm text-on-surface-variant">Display order</span>
          <input name="display_order" type="number" value="${t.display_order ?? 0}" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary"/>
        </label>
      </div>
    `;
  }

  function readThemeForm(form) {
    const fd = new FormData(form);
    return {
      name: fd.get("name").trim(),
      tagline: fd.get("tagline").trim() || null,
      description: fd.get("description").trim(),
      price_min: parseInt(fd.get("price_min"), 10),
      price_max: fd.get("price_max") ? parseInt(fd.get("price_max"), 10) : null,
      image_url: fd.get("image_url").trim() || null,
      is_featured: fd.get("is_featured") === "on",
      display_order: parseInt(fd.get("display_order") || "0", 10),
    };
  }

  // ---------- Vendors ----------

  let vendorsCache = [];

  async function loadVendors() {
    const tbody = $("#vendors-tbody");
    const filter = $("#vendor-filter").value;
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-on-surface-variant py-8">Loading…</td></tr>`;
    try {
      vendorsCache = await api("/admin/vendors");
      const rows = filter ? vendorsCache.filter((v) => v.category === filter) : vendorsCache;
      if (!rows.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center text-on-surface-variant py-8">No vendors${filter ? " in this category" : ""}.</td></tr>`;
        return;
      }
      tbody.innerHTML = rows.map((v) => `
        <tr class="border-t border-outline-variant/30 ${v.is_active ? "" : "opacity-50"}">
          <td class="px-4 py-3 font-semibold">${esc(v.name)}</td>
          <td class="px-4 py-3">${esc(v.category)}</td>
          <td class="px-4 py-3">${esc(v.tagline || "—")}</td>
          <td class="px-4 py-3">${v.rating.toFixed(1)} ★ <span class="text-on-surface-variant text-xs">(${v.review_count})</span></td>
          <td class="px-4 py-3">${badge(v.is_active ? "Active" : "Hidden", v.is_active)}</td>
          <td class="px-4 py-3 text-right">
            <button data-edit-vendor="${v.id}" class="text-primary hover:underline mr-3">Edit</button>
            ${v.is_active ? `<button data-delete-vendor="${v.id}" class="text-error hover:underline">Hide</button>` : ""}
          </td>
        </tr>`).join("");
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-error py-8">${esc(err.message)}</td></tr>`;
    }
  }

  $("#vendor-filter").addEventListener("change", loadVendors);

  function vendorFormFields(v = {}) {
    const cat = v.category || "dance";
    return `
      <div class="grid grid-cols-2 gap-3">
        <label class="block col-span-2"><span class="text-sm text-on-surface-variant">Name *</span>
          <input name="name" required maxlength="120" value="${esc(v.name || "")}" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary"/>
        </label>
        <label class="block"><span class="text-sm text-on-surface-variant">Category *</span>
          <select name="category" required class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary">
            <option value="dance" ${cat === "dance" ? "selected" : ""}>Dance</option>
            <option value="band" ${cat === "band" ? "selected" : ""}>Band</option>
            <option value="dj" ${cat === "dj" ? "selected" : ""}>DJ</option>
          </select>
        </label>
        <label class="block"><span class="text-sm text-on-surface-variant">Tagline</span>
          <input name="tagline" maxlength="60" value="${esc(v.tagline || "")}" placeholder="e.g. Bollywood" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary"/>
        </label>
      </div>
      <label class="block"><span class="text-sm text-on-surface-variant">Description *</span>
        <textarea name="description" required rows="3" maxlength="1000" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary resize-none">${esc(v.description || "")}</textarea>
      </label>
      <div class="grid grid-cols-2 gap-3">
        <label class="block"><span class="text-sm text-on-surface-variant">Rating (0–5)</span>
          <input name="rating" type="number" min="0" max="5" step="0.1" value="${v.rating ?? 0}" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary"/>
        </label>
        <label class="block"><span class="text-sm text-on-surface-variant">Review count</span>
          <input name="review_count" type="number" min="0" value="${v.review_count ?? 0}" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary"/>
        </label>
      </div>
      <label class="block"><span class="text-sm text-on-surface-variant">Image URL</span>
        <input name="image_url" type="url" maxlength="2000" value="${esc(v.image_url || "")}" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary"/>
      </label>
      <div class="grid grid-cols-2 gap-3 items-end">
        <label class="flex items-center gap-2 mt-3">
          <input name="is_featured" type="checkbox" ${v.is_featured ? "checked" : ""} class="rounded text-primary"/>
          <span>Featured</span>
        </label>
        <label class="block"><span class="text-sm text-on-surface-variant">Display order</span>
          <input name="display_order" type="number" value="${v.display_order ?? 0}" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary"/>
        </label>
      </div>
    `;
  }

  function readVendorForm(form) {
    const fd = new FormData(form);
    return {
      name: fd.get("name").trim(),
      category: fd.get("category"),
      tagline: fd.get("tagline").trim() || null,
      description: fd.get("description").trim(),
      rating: parseFloat(fd.get("rating") || "0"),
      review_count: parseInt(fd.get("review_count") || "0", 10),
      image_url: fd.get("image_url").trim() || null,
      is_featured: fd.get("is_featured") === "on",
      display_order: parseInt(fd.get("display_order") || "0", 10),
    };
  }

  // ---------- Modal (shared for themes/vendors) ----------

  const modal = $("#edit-modal");
  let modalState = null; // { entity: "theme"|"vendor", id: number|null }

  function openModal(entity, id = null) {
    modalState = { entity, id };
    const title = `${id ? "Edit" : "New"} ${entity === "theme" ? "Theme" : "Vendor"}`;
    $("#modal-title").textContent = title;
    const data = id
      ? (entity === "theme" ? themesCache : vendorsCache).find((r) => r.id === id) || {}
      : {};
    $("#modal-fields").innerHTML = entity === "theme" ? themeFormFields(data) : vendorFormFields(data);
    $("#modal-error").textContent = "";
    modal.classList.remove("hidden");
    modal.classList.add("flex");
  }

  function closeModal() {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
    modalState = null;
  }

  $$("[data-close-modal]").forEach((b) => b.addEventListener("click", closeModal));
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  $("#edit-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!modalState) return;
    const { entity, id } = modalState;
    const payload = entity === "theme" ? readThemeForm(e.target) : readVendorForm(e.target);
    const path = entity === "theme" ? "/admin/themes" : "/admin/vendors";
    const method = id ? "PUT" : "POST";
    const url = id ? `${path}/${id}` : path;
    $("#modal-save").disabled = true;
    $("#modal-save").textContent = "Saving…";
    try {
      await api(url, { method, body: JSON.stringify(payload) });
      closeModal();
      entity === "theme" ? loadThemes() : loadVendors();
    } catch (err) {
      $("#modal-error").textContent = err.message;
    } finally {
      $("#modal-save").disabled = false;
      $("#modal-save").textContent = "Save";
    }
  });

  // ---------- Global action handlers (delegated) ----------

  document.addEventListener("click", async (e) => {
    const t = e.target;
    if (t.matches("[data-action='new-theme']")) openModal("theme");
    else if (t.matches("[data-action='new-vendor']")) openModal("vendor");
    else if (t.matches("[data-edit-theme]")) openModal("theme", parseInt(t.dataset.editTheme, 10));
    else if (t.matches("[data-edit-vendor]")) openModal("vendor", parseInt(t.dataset.editVendor, 10));
    else if (t.matches("[data-delete-theme]")) {
      if (!confirm("Hide this theme from the public site?")) return;
      try { await api(`/admin/themes/${t.dataset.deleteTheme}`, { method: "DELETE" }); loadThemes(); } catch (err) { alert(err.message); }
    } else if (t.matches("[data-delete-vendor]")) {
      if (!confirm("Hide this vendor from the public site?")) return;
      try { await api(`/admin/vendors/${t.dataset.deleteVendor}`, { method: "DELETE" }); loadVendors(); } catch (err) { alert(err.message); }
    } else if (t.matches("[data-action='export-leads']")) {
      downloadCsv("leads.csv", leadsCache.map((r) => ({
        id: r.id, when: r.created_at, name: r.name, email: r.email, phone: r.phone || "",
        source: r.source, message: r.message || "",
      })));
    } else if (t.matches("[data-action='export-newsletter']")) {
      downloadCsv("newsletter.csv", newsletterCache.map((r) => ({ id: r.id, when: r.created_at, email: r.email })));
    }
  });

  // ---------- Leads ----------

  let leadsCache = [];

  async function loadLeads() {
    const tbody = $("#leads-tbody");
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-on-surface-variant py-8">Loading…</td></tr>`;
    try {
      leadsCache = await api("/admin/leads");
      if (!leadsCache.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center text-on-surface-variant py-8">No leads yet.</td></tr>`;
        return;
      }
      tbody.innerHTML = leadsCache.map((l) => `
        <tr class="border-t border-outline-variant/30">
          <td class="px-4 py-3 text-xs text-on-surface-variant whitespace-nowrap">${fmtDate(l.created_at)}</td>
          <td class="px-4 py-3 font-semibold">${esc(l.name)}</td>
          <td class="px-4 py-3"><a href="mailto:${esc(l.email)}" class="text-primary hover:underline">${esc(l.email)}</a></td>
          <td class="px-4 py-3">${l.phone ? `<a href="tel:${esc(l.phone)}" class="text-primary hover:underline">${esc(l.phone)}</a>` : "—"}</td>
          <td class="px-4 py-3"><span class="bg-surface-container px-2 py-0.5 rounded text-xs">${esc(l.source)}</span></td>
          <td class="px-4 py-3 text-on-surface-variant max-w-md">${esc(l.message || "—")}</td>
        </tr>`).join("");
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-error py-8">${esc(err.message)}</td></tr>`;
    }
  }

  // ---------- Newsletter ----------

  let newsletterCache = [];

  async function loadNewsletter() {
    const tbody = $("#newsletter-tbody");
    tbody.innerHTML = `<tr><td colspan="2" class="text-center text-on-surface-variant py-8">Loading…</td></tr>`;
    try {
      newsletterCache = await api("/admin/newsletter");
      if (!newsletterCache.length) {
        tbody.innerHTML = `<tr><td colspan="2" class="text-center text-on-surface-variant py-8">No signups yet.</td></tr>`;
        return;
      }
      tbody.innerHTML = newsletterCache.map((n) => `
        <tr class="border-t border-outline-variant/30">
          <td class="px-4 py-3 text-xs text-on-surface-variant whitespace-nowrap">${fmtDate(n.created_at)}</td>
          <td class="px-4 py-3"><a href="mailto:${esc(n.email)}" class="text-primary hover:underline">${esc(n.email)}</a></td>
        </tr>`).join("");
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="2" class="text-center text-error py-8">${esc(err.message)}</td></tr>`;
    }
  }

  // ---------- Boot ----------

  if (token) {
    // Validate token, then show app
    api("/admin/leads").then(showApp).catch(logout);
  }
})();
