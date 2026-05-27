// Fetches /vendors per category and renders into #dance-grid, #band-grid, #dj-grid.
// Each category has its own card style matching the original Stitch design.

(function () {
  function esc(s) {
    if (s == null) return "";
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function imagePlaceholder() {
    return `<div class="w-full h-full bg-gradient-to-br from-surface-container-high to-outline-variant/40 flex items-center justify-center text-on-surface-variant">
      <span class="material-symbols-outlined text-5xl opacity-40">image</span>
    </div>`;
  }

  function img(url, alt, extraClasses = "") {
    if (!url) return imagePlaceholder();
    return `<img class="w-full h-full object-cover ${extraClasses}" alt="${esc(alt)}" src="${esc(url)}"/>`;
  }

  function stars(rating) {
    const full = Math.floor(rating);
    const half = rating - full >= 0.5 ? 1 : 0;
    const empty = 5 - full - half;
    return (
      `<span class="material-symbols-outlined fill-icon text-sm">star</span>`.repeat(full) +
      `<span class="material-symbols-outlined text-sm">star_half</span>`.repeat(half) +
      `<span class="material-symbols-outlined text-sm">star_border</span>`.repeat(empty)
    );
  }

  function renderDanceCard(v) {
    return `
      <div class="bg-surface dark:bg-surface-container-low rounded-xl overflow-hidden shadow-[0_4px_20px_rgba(45,41,38,0.04)] hover:shadow-lg transition-all duration-300 group">
        <div class="relative h-72 overflow-hidden">
          ${img(v.image_url, v.name, "transition-transform duration-500 group-hover:scale-110")}
          ${v.tagline ? `<div class="absolute top-4 left-4"><span class="bg-primary/90 text-on-primary px-3 py-1 rounded-full text-caption font-bold uppercase tracking-wider">${esc(v.tagline)}</span></div>` : ""}
        </div>
        <div class="p-6">
          <div class="flex justify-between items-start mb-2">
            <h4 class="font-headline-md text-headline-md leading-tight">${esc(v.name)}</h4>
            <div class="flex items-center gap-1 text-secondary shrink-0">
              <span class="material-symbols-outlined fill-icon text-[18px]">star</span>
              <span class="font-label-md text-label-md">${v.rating.toFixed(1)}</span>
            </div>
          </div>
          <p class="font-body-md text-body-md text-on-surface-variant mb-6 line-clamp-2">${esc(v.description)}</p>
          <button class="w-full py-3.5 bg-primary text-on-primary rounded-lg font-label-md text-label-md flex items-center justify-center gap-2 hover:bg-on-primary-fixed-variant transition-colors">
            View Performances <span class="material-symbols-outlined">play_circle</span>
          </button>
        </div>
      </div>
    `;
  }

  function renderBandCard(v) {
    return `
      <div class="flex flex-col md:flex-row bg-surface rounded-xl overflow-hidden border border-outline-variant/30 group">
        <div class="md:w-1/2 h-64 md:h-auto relative">
          ${img(v.image_url, v.name)}
          <div class="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-6 md:hidden">
            <span class="text-on-primary font-headline-md">${esc(v.name)}</span>
          </div>
        </div>
        <div class="p-8 md:w-1/2 flex flex-col justify-center">
          <div class="hidden md:block mb-2">
            ${v.tagline ? `<span class="text-secondary font-label-md uppercase tracking-widest">${esc(v.tagline)}</span>` : ""}
            <h4 class="font-headline-lg-mobile text-headline-lg-mobile mt-1">${esc(v.name)}</h4>
          </div>
          <div class="flex items-center gap-2 mb-4">
            <div class="flex text-secondary">${stars(v.rating)}</div>
            <span class="text-caption text-on-surface-variant">(${v.review_count} Reviews)</span>
          </div>
          <p class="font-body-md text-body-md text-on-surface-variant mb-6">${esc(v.description)}</p>
          <button class="border border-primary text-primary px-6 py-3 rounded-lg font-label-md text-label-md hover:bg-primary/5 transition-colors self-start">View Performances</button>
        </div>
      </div>
    `;
  }

  function renderDjCard(v) {
    return `
      <div class="text-center group cursor-pointer">
        <div class="w-32 h-32 md:w-40 md:h-40 mx-auto rounded-full overflow-hidden border-4 border-white shadow-xl mb-4 group-hover:scale-105 transition-transform">
          ${img(v.image_url, v.name)}
        </div>
        <h5 class="font-headline-md text-headline-md !text-[18px]">${esc(v.name)}</h5>
        <p class="text-caption text-secondary uppercase tracking-widest mb-2">${esc(v.tagline || "")}</p>
        <div class="flex justify-center text-secondary mb-3">
          <span class="material-symbols-outlined fill-icon text-[14px]">star</span>
          <span class="font-label-md text-label-md">${v.rating.toFixed(1)}</span>
        </div>
        <button class="text-primary font-label-md text-[12px] uppercase border-b border-primary hover:text-on-primary-fixed-variant">View Mixes</button>
      </div>
    `;
  }

  const CATEGORY_CONFIG = {
    dance: { containerId: "dance-grid", render: renderDanceCard, gridCols: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter" },
    band: { containerId: "band-grid", render: renderBandCard, gridCols: "grid grid-cols-1 md:grid-cols-2 gap-gutter" },
    dj: { containerId: "dj-grid", render: renderDjCard, gridCols: "grid grid-cols-2 md:grid-cols-4 gap-8" },
  };

  async function loadCategory(category) {
    const cfg = CATEGORY_CONFIG[category];
    const container = document.getElementById(cfg.containerId);
    if (!container) return;
    try {
      const resp = await fetch(`${window.RV_API_BASE}/vendors?category=${category}`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const vendors = await resp.json();
      if (!vendors.length) {
        container.innerHTML = `<div class="col-span-full text-center text-on-surface-variant py-stack-md">None listed yet.</div>`;
        return;
      }
      container.innerHTML = vendors.map(cfg.render).join("");
    } catch (err) {
      container.innerHTML = `<div class="col-span-full text-center text-error py-stack-md">Couldn't load ${category} list.</div>`;
      console.error(`${category} load failed:`, err);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    Object.keys(CATEGORY_CONFIG).forEach(loadCategory);
  });
})();
