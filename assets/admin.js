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

  // ---------- Cloudinary image upload helpers ----------

  function cloudinaryConfigured() {
    const c = window.VCE_CLOUDINARY;
    return c && c.cloud_name && c.cloud_name !== "YOUR_CLOUD_NAME" && c.upload_preset && c.upload_preset !== "YOUR_UPLOAD_PRESET";
  }

  function openCloudinaryUpload(onSuccess) {
    if (!window.cloudinary) {
      alert("Cloudinary widget is still loading — try again in a second.");
      return;
    }
    if (!cloudinaryConfigured()) {
      alert("Cloudinary isn't set up yet. Open assets/api.js and fill in cloud_name + upload_preset (free signup at cloudinary.com).");
      return;
    }
    const c = window.VCE_CLOUDINARY;
    window.cloudinary.openUploadWidget(
      {
        cloudName: c.cloud_name,
        uploadPreset: c.upload_preset,
        folder: c.folder || undefined,
        sources: ["local", "camera", "url"],
        multiple: false,
        maxFileSize: 5_000_000, // 5 MB
        cropping: false,
        showAdvancedOptions: false,
        styles: {
          palette: {
            window: "#fbf9f1",
            sourceBg: "#f5f4ec",
            windowBorder: "#e4bdc2",
            tabIcon: "#b80049",
            link: "#b80049",
            action: "#b80049",
            inactiveTabIcon: "#5b3f43",
            menuIcons: "#b80049",
            textDark: "#1b1c17",
            textLight: "#ffffff",
          },
        },
      },
      (err, result) => {
        if (err) {
          console.error("Cloudinary upload error:", err);
          return;
        }
        if (result && result.event === "success") {
          onSuccess(result.info.secure_url);
        }
      }
    );
  }

  // Generates the "Upload + URL + preview" block used in both theme & vendor forms.
  function imageFieldHtml(currentUrl) {
    const escUrl = currentUrl ? esc(currentUrl) : "";
    const showPreview = currentUrl ? "" : "hidden";
    const showHint = cloudinaryConfigured() ? "" : "hidden";
    return `
      <div class="block">
        <span class="text-sm text-on-surface-variant">Image</span>
        <div class="mt-1 flex items-center gap-2">
          <button type="button" data-upload-trigger class="bg-surface-container hover:bg-surface-container-high px-3 py-2 rounded-lg border border-outline-variant text-sm flex items-center gap-1 shrink-0">
            <span class="material-symbols-outlined text-[18px]">upload</span> Upload
          </button>
          <input name="image_url" type="url" maxlength="2000" value="${escUrl}" placeholder="Or paste image URL" data-image-url class="flex-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary"/>
        </div>
        <p class="text-xs text-on-surface-variant mt-1 ${showHint}">Tap Upload to pick from your phone, camera, or a URL.</p>
        <img data-image-preview src="${escUrl}" class="mt-2 max-h-32 rounded-lg border border-outline-variant/30" ${showPreview}/>
      </div>
    `;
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
      ${imageFieldHtml(t.image_url)}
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
      ${imageFieldHtml(v.image_url)}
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
    // Upload trigger may be the button itself OR an icon span inside it
    const uploadBtn = t.closest && t.closest("[data-upload-trigger]");
    if (uploadBtn) {
      e.preventDefault();
      const container = uploadBtn.parentElement.parentElement; // back to the [data-bind]-style wrapper
      const urlInput = container.querySelector("[data-image-url]");
      const preview = container.querySelector("[data-image-preview]");
      openCloudinaryUpload((secureUrl) => {
        urlInput.value = secureUrl;
        preview.src = secureUrl;
        preview.hidden = false;
      });
      return;
    }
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

  // Live preview when an image URL is typed/pasted into the form
  document.addEventListener("input", (e) => {
    if (!e.target.matches("[data-image-url]")) return;
    const container = e.target.parentElement.parentElement;
    const preview = container.querySelector("[data-image-preview]");
    const url = e.target.value.trim();
    if (url) {
      preview.src = url;
      preview.hidden = false;
    } else {
      preview.hidden = true;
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


// ============================================================
// Phase 3 — Couples tab (manage users, weddings, bookings, chat)
// ============================================================

(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function authHeaders() {
    const t = localStorage.getItem("vce_admin_token") || "";
    return t ? { Authorization: `Bearer ${t}` } : {};
  }

  async function api(path, opts = {}) {
    const resp = await fetch(`${window.RV_API_BASE}${path}`, {
      ...opts,
      headers: { "Content-Type": "application/json", ...authHeaders(), ...(opts.headers || {}) },
    });
    if (!resp.ok) {
      const t = await resp.text();
      throw new Error(`HTTP ${resp.status}: ${t}`);
    }
    return resp.status === 204 ? null : resp.json();
  }

  function esc(s) {
    if (s == null) return "";
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function inr(n) {
    return "₹" + Number(n || 0).toLocaleString("en-IN");
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString("en-IN", { dateStyle: "medium" });
  }

  function fmtDateTime(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  }

  // ---------- Hook into existing tab system ----------

  const couplesTabBtn = document.querySelector('[data-tab="couples"]');
  if (couplesTabBtn) {
    couplesTabBtn.addEventListener("click", () => loadCouples());
  }

  // ---------- Couples list ----------

  let couplesCache = [];

  async function loadCouples() {
    const tbody = $("#couples-tbody");
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-on-surface-variant py-8">Loading…</td></tr>`;
    try {
      couplesCache = await api("/admin/users");
      if (!couplesCache.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center text-on-surface-variant py-8">No couples yet. Click "New Couple" or have them sign up at planner.html.</td></tr>`;
        return;
      }
      tbody.innerHTML = couplesCache.map((u) => `
        <tr class="border-t border-outline-variant/30">
          <td class="px-4 py-3 font-semibold">${esc(u.name)}</td>
          <td class="px-4 py-3"><a href="mailto:${esc(u.email)}" class="text-primary hover:underline">${esc(u.email)}</a></td>
          <td class="px-4 py-3">${u.phone ? `<a href="tel:${esc(u.phone)}" class="text-primary hover:underline">${esc(u.phone)}</a>` : "—"}</td>
          <td class="px-4 py-3">${fmtDate(u.wedding_date)}</td>
          <td class="px-4 py-3 text-xs text-on-surface-variant">${fmtDate(u.created_at)}</td>
          <td class="px-4 py-3 text-right">
            <button data-open-couple="${u.id}" class="text-primary hover:underline font-semibold">Manage →</button>
          </td>
        </tr>`).join("");
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-error py-8">${esc(err.message)}</td></tr>`;
    }
  }

  // ---------- New Couple modal (uses a simple inline prompt) ----------

  document.addEventListener("click", async (e) => {
    if (e.target.matches("[data-action='new-couple']")) {
      const name = prompt("Couple's primary name (e.g. Aarav Sharma):");
      if (!name) return;
      const email = prompt("Email:");
      if (!email) return;
      const phone = prompt("Phone (optional, can be blank):") || "";
      const password = prompt("Set a temporary password (8+ chars). Share with them out-of-band.");
      if (!password || password.length < 8) {
        alert("Password must be at least 8 characters.");
        return;
      }
      try {
        await api("/admin/users", {
          method: "POST",
          body: JSON.stringify({ name: name.trim(), email: email.trim(), phone: phone.trim() || null, password }),
        });
        loadCouples();
      } catch (err) {
        alert(err.message);
      }
    } else if (e.target.matches("[data-open-couple]")) {
      openCouple(parseInt(e.target.dataset.openCouple, 10));
    } else if (e.target.matches("[data-close-couple]") || e.target.id === "couple-overlay") {
      closeCouple();
    } else if (e.target.id === "cd-add-booking") {
      openBookingForm(null);
    } else if (e.target.matches("[data-edit-booking]")) {
      const id = parseInt(e.target.dataset.editBooking, 10);
      openBookingForm(bookingsCache.find((b) => b.id === id));
    } else if (e.target.matches("[data-delete-booking]")) {
      if (!confirm("Delete this booking?")) return;
      try {
        await api(`/admin/bookings/${e.target.dataset.deleteBooking}`, { method: "DELETE" });
        loadBookings();
      } catch (err) {
        alert(err.message);
      }
    }
  });

  // ---------- Couple detail overlay ----------

  let currentUserId = null;
  let bookingsCache = [];

  async function openCouple(userId) {
    currentUserId = userId;
    bookingsCache = [];
    const user = couplesCache.find((u) => u.id === userId);
    if (!user) return;
    $("#cd-name").textContent = user.name;
    $("#cd-email").textContent = user.email;
    if (user.phone) {
      $("#cd-phone").textContent = user.phone;
      $("#cd-phone-wrap").hidden = false;
    } else {
      $("#cd-phone-wrap").hidden = true;
    }
    $("#couple-overlay").classList.remove("hidden");
    $("#couple-overlay").classList.add("flex");

    await populateThemeSelect();
    await loadWeddingProfile();
    await loadBookings();
    await loadMessages();
  }

  function closeCouple() {
    $("#couple-overlay").classList.add("hidden");
    $("#couple-overlay").classList.remove("flex");
    currentUserId = null;
  }

  async function populateThemeSelect() {
    try {
      const themes = await api("/admin/themes");
      const sel = $("#cd-theme-select");
      sel.innerHTML = `<option value="">— None —</option>` + themes.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join("");
    } catch (err) {
      console.error("themes load failed:", err);
    }
  }

  async function loadWeddingProfile() {
    try {
      const w = await api(`/admin/users/${currentUserId}/wedding`);
      const form = $("#cd-wedding-form");
      if (w) {
        form.partner_name.value = w.partner_name || "";
        form.wedding_date.value = w.wedding_date || "";
        form.total_budget_inr.value = w.total_budget_inr || 0;
        form.active_theme_id.value = w.active_theme_id || "";
        form.lead_planner_name.value = w.lead_planner_name || "Vansh Bharara";
        form.notes.value = w.notes || "";
      } else {
        form.reset();
        form.lead_planner_name.value = "Vansh Bharara";
      }
    } catch (err) {
      console.error("wedding load failed:", err);
    }
  }

  $("#cd-wedding-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentUserId) return;
    const fd = new FormData(e.target);
    const payload = {
      partner_name: fd.get("partner_name").trim() || null,
      wedding_date: fd.get("wedding_date") || null,
      total_budget_inr: parseInt(fd.get("total_budget_inr") || "0", 10),
      active_theme_id: fd.get("active_theme_id") ? parseInt(fd.get("active_theme_id"), 10) : null,
      lead_planner_name: fd.get("lead_planner_name") || "Vansh Bharara",
      notes: fd.get("notes").trim() || null,
    };
    const status = $("#cd-wedding-status");
    status.textContent = "Saving…";
    status.className = "text-sm text-on-surface-variant text-center min-h-[20px]";
    try {
      await api(`/admin/users/${currentUserId}/wedding`, { method: "PUT", body: JSON.stringify(payload) });
      status.textContent = "Saved ✓";
      status.className = "text-sm text-secondary text-center min-h-[20px]";
      loadCouples(); // refresh the table date column
    } catch (err) {
      status.textContent = err.message;
      status.className = "text-sm text-error text-center min-h-[20px]";
    }
  });

  // ---------- Bookings table ----------

  async function loadBookings() {
    const tbody = $("#cd-bookings-tbody");
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-on-surface-variant py-6">Loading…</td></tr>`;
    try {
      bookingsCache = await api(`/admin/users/${currentUserId}/bookings`);
      if (!bookingsCache.length) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center text-on-surface-variant py-6">No bookings yet.</td></tr>`;
        return;
      }
      tbody.innerHTML = bookingsCache.map((b) => `
        <tr class="border-t border-outline-variant/30">
          <td class="px-4 py-3 font-semibold">${esc(b.name)}</td>
          <td class="px-4 py-3 capitalize">${esc(b.booking_type)}</td>
          <td class="px-4 py-3 text-on-surface-variant">${esc(b.description || "—")}</td>
          <td class="px-4 py-3">${inr(b.price_inr)}</td>
          <td class="px-4 py-3"><span class="px-2 py-0.5 rounded text-xs ${b.status === "confirmed" ? "bg-secondary-container text-on-secondary-container" : b.status === "cancelled" ? "bg-error-container text-error" : "bg-tertiary-container text-on-tertiary-container"}">${esc(b.status)}</span></td>
          <td class="px-4 py-3 text-xs text-on-surface-variant whitespace-nowrap">${b.scheduled_at ? fmtDateTime(b.scheduled_at) : "—"}</td>
          <td class="px-4 py-3 text-right whitespace-nowrap">
            <button data-edit-booking="${b.id}" class="text-primary hover:underline mr-3">Edit</button>
            <button data-delete-booking="${b.id}" class="text-error hover:underline">Delete</button>
          </td>
        </tr>`).join("");
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-error py-6">${esc(err.message)}</td></tr>`;
    }
  }

  // ---------- Booking add/edit (uses native prompt for simplicity) ----------

  async function openBookingForm(existing) {
    // Use the generic edit-modal with a custom form. Simpler than reinventing.
    const modal = $("#edit-modal");
    $("#modal-title").textContent = existing ? "Edit Booking" : "New Booking";

    // Fetch themes/vendors for dropdowns
    let themes = [], vendors = [];
    try {
      [themes, vendors] = await Promise.all([api("/admin/themes"), api("/admin/vendors")]);
    } catch (_) {}

    const themeOpts = themes.map((t) => `<option value="${t.id}" ${existing?.theme_id === t.id ? "selected" : ""}>${esc(t.name)}</option>`).join("");
    const vendorOpts = vendors.map((v) => `<option value="${v.id}" ${existing?.vendor_id === v.id ? "selected" : ""}>${esc(v.name)} (${esc(v.category)})</option>`).join("");

    const scheduledLocal = existing?.scheduled_at ? existing.scheduled_at.slice(0, 16) : "";

    $("#modal-fields").innerHTML = `
      <div class="grid grid-cols-2 gap-3">
        <label class="block"><span class="text-sm text-on-surface-variant">Booking type *</span>
          <select name="booking_type" id="bf-type" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary">
            <option value="vendor" ${existing?.booking_type !== "theme" ? "selected" : ""}>Vendor</option>
            <option value="theme" ${existing?.booking_type === "theme" ? "selected" : ""}>Theme</option>
          </select>
        </label>
        <label class="block"><span class="text-sm text-on-surface-variant">Status</span>
          <select name="status" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary">
            <option value="pending" ${(existing?.status || "pending") === "pending" ? "selected" : ""}>Pending</option>
            <option value="confirmed" ${existing?.status === "confirmed" ? "selected" : ""}>Confirmed</option>
            <option value="cancelled" ${existing?.status === "cancelled" ? "selected" : ""}>Cancelled</option>
          </select>
        </label>
      </div>
      <label class="block" id="bf-theme-wrap" ${existing?.booking_type === "theme" ? "" : "hidden"}>
        <span class="text-sm text-on-surface-variant">Linked theme (optional)</span>
        <select name="theme_id" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary">
          <option value="">— None —</option>${themeOpts}
        </select>
      </label>
      <label class="block" id="bf-vendor-wrap" ${existing?.booking_type === "theme" ? "hidden" : ""}>
        <span class="text-sm text-on-surface-variant">Linked vendor (optional)</span>
        <select name="vendor_id" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary">
          <option value="">— None —</option>${vendorOpts}
        </select>
      </label>
      <label class="block"><span class="text-sm text-on-surface-variant">Display name *</span>
        <input name="name" required maxlength="200" value="${esc(existing?.name || "")}" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary" placeholder="e.g. Sufi Night Band"/>
      </label>
      <label class="block"><span class="text-sm text-on-surface-variant">Description</span>
        <input name="description" maxlength="500" value="${esc(existing?.description || "")}" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary" placeholder="e.g. Evening Reception • 7:00 PM"/>
      </label>
      <div class="grid grid-cols-2 gap-3">
        <label class="block"><span class="text-sm text-on-surface-variant">Price (₹)</span>
          <input name="price_inr" type="number" min="0" value="${existing?.price_inr ?? 0}" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary"/>
        </label>
        <label class="block"><span class="text-sm text-on-surface-variant">Scheduled at</span>
          <input name="scheduled_at" type="datetime-local" value="${scheduledLocal}" class="w-full mt-1 border border-outline-variant rounded-lg px-3 py-2 focus:outline-none focus:border-primary"/>
        </label>
      </div>
    `;

    // Toggle theme/vendor visibility on type change
    $("#bf-type").addEventListener("change", (e) => {
      $("#bf-theme-wrap").hidden = e.target.value !== "theme";
      $("#bf-vendor-wrap").hidden = e.target.value === "theme";
    });

    $("#modal-error").textContent = "";
    modal.classList.remove("hidden");
    modal.classList.add("flex");

    // Replace the generic save handler temporarily
    const form = $("#edit-form");
    const newForm = form.cloneNode(true); // clears existing handlers
    form.parentNode.replaceChild(newForm, form);

    newForm.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const payload = {
        booking_type: fd.get("booking_type"),
        theme_id: fd.get("theme_id") ? parseInt(fd.get("theme_id"), 10) : null,
        vendor_id: fd.get("vendor_id") ? parseInt(fd.get("vendor_id"), 10) : null,
        name: fd.get("name").trim(),
        description: fd.get("description").trim() || null,
        status: fd.get("status"),
        price_inr: parseInt(fd.get("price_inr") || "0", 10),
        scheduled_at: fd.get("scheduled_at") || null,
      };
      $("#modal-save").disabled = true;
      try {
        if (existing) {
          await api(`/admin/bookings/${existing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        } else {
          await api(`/admin/users/${currentUserId}/bookings`, { method: "POST", body: JSON.stringify(payload) });
        }
        modal.classList.add("hidden");
        modal.classList.remove("flex");
        loadBookings();
      } catch (err) {
        $("#modal-error").textContent = err.message;
      } finally {
        $("#modal-save").disabled = false;
      }
    });

    // Re-bind close buttons (cloneNode wiped them)
    newForm.querySelectorAll("[data-close-modal]").forEach((b) =>
      b.addEventListener("click", () => {
        modal.classList.add("hidden");
        modal.classList.remove("flex");
      })
    );
  }

  // ---------- Chat ----------

  async function loadMessages() {
    const box = $("#cd-messages");
    try {
      const msgs = await api(`/admin/users/${currentUserId}/messages`);
      if (!msgs.length) {
        box.innerHTML = `<div class="text-on-surface-variant text-sm text-center">No messages yet.</div>`;
        return;
      }
      box.innerHTML = msgs.map((m) => {
        const isCouple = m.sender_role === "couple";
        const cls = isCouple
          ? "self-start bg-surface-container-high p-2 rounded-lg max-w-[80%] text-sm"
          : "self-end bg-primary text-on-primary p-2 rounded-lg max-w-[80%] text-sm";
        const label = isCouple ? "Couple" : "Planner";
        return `<div class="${cls}"><div class="text-[10px] opacity-70 uppercase tracking-wider mb-0.5">${label} · ${fmtDateTime(m.created_at)}</div>${esc(m.body)}</div>`;
      }).join("");
      box.scrollTop = box.scrollHeight;
    } catch (err) {
      box.innerHTML = `<div class="text-error text-sm text-center">${esc(err.message)}</div>`;
    }
  }

  $("#cd-reply-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentUserId) return;
    const input = $("#cd-reply-input");
    const body = input.value.trim();
    if (!body) return;
    try {
      await api(`/admin/users/${currentUserId}/messages`, { method: "POST", body: JSON.stringify({ body }) });
      input.value = "";
      loadMessages();
    } catch (err) {
      alert(err.message);
    }
  });

})();
