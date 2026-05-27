// Fetches /themes and renders cards into #themes-grid.
// First is_featured theme becomes the big col-span-8 card with bottom-gradient
// overlay; rest become col-span-4 cards. Layout mirrors the original Stitch HTML.

(function () {
  function esc(s) {
    if (s == null) return "";
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function inr(n) {
    return "₹" + Number(n).toLocaleString("en-IN");
  }

  function priceRange(t) {
    if (t.price_max && t.price_max !== t.price_min) {
      return `${inr(t.price_min)} - ${inr(t.price_max)}`;
    }
    return `${inr(t.price_min)}+`;
  }

  function imagePlaceholder() {
    return `<div class="w-full h-full bg-gradient-to-br from-surface-container-high to-outline-variant/40 flex items-center justify-center text-on-surface-variant">
      <span class="material-symbols-outlined text-6xl opacity-40">image</span>
    </div>`;
  }

  function img(url, alt) {
    if (!url) return imagePlaceholder();
    return `<img class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" alt="${esc(alt)}" src="${esc(url)}"/>`;
  }

  function renderFeatured(t) {
    return `
      <div class="md:col-span-8 group relative bg-surface-container-lowest rounded-xl overflow-hidden shadow-[0_4px_20px_rgba(45,41,38,0.04)] gold-border">
        <div class="aspect-[16/9] md:aspect-auto md:h-[500px] overflow-hidden">${img(t.image_url, t.name)}</div>
        <div class="absolute bottom-0 left-0 right-0 p-stack-md bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white">
          <div class="flex justify-between items-end gap-4">
            <div>
              ${t.tagline ? `<span class="inline-block px-3 py-1 bg-secondary-container text-on-secondary-container rounded-full font-label-md text-label-md mb-base">${esc(t.tagline)}</span>` : ""}
              <h3 class="font-headline-md text-headline-md mb-base text-shadow-gold">${esc(t.name)}</h3>
              <p class="font-body-md text-body-md opacity-90 max-w-lg mb-stack-sm">${esc(t.description)}</p>
            </div>
            <div class="text-right shrink-0">
              <span class="block font-label-md text-label-md opacity-70">Starting at</span>
              <span class="font-headline-md text-headline-md text-tertiary-fixed">${inr(t.price_min)}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderCard(t) {
    return `
      <div class="md:col-span-4 group bg-surface-container-lowest rounded-xl overflow-hidden shadow-[0_4px_20px_rgba(45,41,38,0.04)] border border-outline-variant/30 flex flex-col">
        <div class="aspect-[4/5] overflow-hidden">${img(t.image_url, t.name)}</div>
        <div class="p-stack-md flex-1 flex flex-col">
          <h4 class="font-headline-md text-headline-md text-primary mb-base">${esc(t.name)}</h4>
          <p class="text-on-surface-variant font-body-md text-body-md mb-stack-md">${esc(t.description)}</p>
          <div class="mt-auto flex justify-between items-center border-t border-outline-variant/20 pt-stack-sm">
            <span class="font-label-md text-label-md text-secondary">${priceRange(t)}</span>
            <button class="text-primary material-symbols-outlined">arrow_forward</button>
          </div>
        </div>
      </div>
    `;
  }

  async function load() {
    const grid = document.getElementById("themes-grid");
    if (!grid) return;
    try {
      const resp = await fetch(`${window.RV_API_BASE}/themes`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const themes = await resp.json();
      if (!themes.length) {
        grid.innerHTML = `<div class="md:col-span-12 text-center text-on-surface-variant py-stack-lg">No themes yet. Check back soon.</div>`;
        return;
      }
      const featured = themes.find((t) => t.is_featured);
      const rest = featured ? themes.filter((t) => t.id !== featured.id) : themes;
      const html = (featured ? renderFeatured(featured) : "") + rest.map(renderCard).join("");
      grid.innerHTML = html;
    } catch (err) {
      grid.innerHTML = `<div class="md:col-span-12 text-center text-error py-stack-lg">Couldn't load themes — make sure the backend is running at ${window.RV_API_BASE}.</div>`;
      console.error("themes load failed:", err);
    }
  }

  document.addEventListener("DOMContentLoaded", load);
})();
