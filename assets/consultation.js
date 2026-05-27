// Injects a single consultation modal and wires every element with
// class="book-consultation" to open it. Set data-source="themes" (etc.) on
// the trigger to tag where the lead came from.

(function () {
  const MODAL_ID = "rv-consultation-modal";

  function buildModal() {
    if (document.getElementById(MODAL_ID)) return;

    const wrapper = document.createElement("div");
    wrapper.id = MODAL_ID;
    wrapper.innerHTML = `
      <div class="rv-backdrop fixed inset-0 bg-black/60 z-[100] hidden items-center justify-center p-4">
        <div class="rv-card bg-white rounded-2xl w-full max-w-md p-6 md:p-8 shadow-2xl relative">
          <button type="button" class="rv-close absolute top-3 right-3 text-on-surface-variant hover:text-primary text-2xl leading-none w-8 h-8">&times;</button>
          <h3 class="font-headline-md text-headline-md text-primary mb-2">Book a Consultation</h3>
          <p class="font-body-md text-body-md text-on-surface-variant mb-5">
            Tell us a bit about your wedding. Our team will reach out within 24 hours.
          </p>
          <form class="rv-form space-y-3">
            <!-- Honeypot — hidden from humans, bots fill it, backend silently drops -->
            <input name="company" type="text" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0"/>
            <input name="name" required placeholder="Your name" class="w-full border border-outline-variant rounded-lg px-4 py-3 font-body-md focus:outline-none focus:border-primary" />
            <input name="email" type="email" required placeholder="Email address" class="w-full border border-outline-variant rounded-lg px-4 py-3 font-body-md focus:outline-none focus:border-primary" />
            <input name="phone" placeholder="Phone (optional)" class="w-full border border-outline-variant rounded-lg px-4 py-3 font-body-md focus:outline-none focus:border-primary" />
            <textarea name="message" rows="3" placeholder="Tell us about your event (date, city, theme ideas)" class="w-full border border-outline-variant rounded-lg px-4 py-3 font-body-md focus:outline-none focus:border-primary resize-none"></textarea>
            <button type="submit" class="rv-submit w-full bg-primary text-white font-label-md py-3 rounded-lg hover:opacity-90 transition-opacity disabled:opacity-60">
              Send Request
            </button>
            <p class="rv-status text-center font-body-md text-on-surface-variant min-h-[20px]"></p>
          </form>
        </div>
      </div>
    `;
    document.body.appendChild(wrapper);

    const backdrop = wrapper.querySelector(".rv-backdrop");
    const form = wrapper.querySelector(".rv-form");
    const closeBtn = wrapper.querySelector(".rv-close");
    const status = wrapper.querySelector(".rv-status");
    const submitBtn = wrapper.querySelector(".rv-submit");

    function close() {
      backdrop.classList.add("hidden");
      backdrop.classList.remove("flex");
      status.textContent = "";
      form.reset();
      submitBtn.disabled = false;
      submitBtn.textContent = "Send Request";
    }

    closeBtn.addEventListener("click", close);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) close();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !backdrop.classList.contains("hidden")) close();
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      submitBtn.disabled = true;
      submitBtn.textContent = "Sending...";
      status.textContent = "";
      status.style.color = "";

      const data = Object.fromEntries(new FormData(form).entries());
      data.source = backdrop.dataset.source || "unknown";

      try {
        const resp = await fetch(`${window.RV_API_BASE}/leads`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        status.style.color = "#1b5e20";
        status.textContent = "Thank you — we'll be in touch shortly.";
        submitBtn.textContent = "Sent ✓";
        setTimeout(close, 2200);
      } catch (err) {
        status.style.color = "#b00020";
        status.textContent = "Couldn't send right now. Please try again or email tanyabharara2003@gmail.com.";
        submitBtn.disabled = false;
        submitBtn.textContent = "Send Request";
      }
    });
  }

  function openModal(source) {
    const backdrop = document.querySelector(`#${MODAL_ID} .rv-backdrop`);
    backdrop.dataset.source = source || "unknown";
    backdrop.classList.remove("hidden");
    backdrop.classList.add("flex");
  }

  document.addEventListener("DOMContentLoaded", () => {
    buildModal();
    document.querySelectorAll(".book-consultation").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        openModal(el.dataset.source);
      });
    });
  });
})();
