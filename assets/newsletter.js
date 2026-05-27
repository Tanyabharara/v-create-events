// Wires any <form data-newsletter> to POST { email } to /newsletter.
// On the Explore page the input + button aren't in a <form>, so we also
// auto-detect by looking for an element with data-newsletter-trigger.

(function () {
  async function submitEmail(email, statusEl, buttonEl, honeypot) {
    const original = buttonEl ? buttonEl.textContent : "";
    if (buttonEl) {
      buttonEl.disabled = true;
      buttonEl.textContent = "Sending...";
    }
    try {
      const resp = await fetch(`${window.RV_API_BASE}/newsletter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, company: honeypot || "" }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      if (statusEl) {
        statusEl.style.color = "#fff";
        statusEl.textContent = "You're in. Watch your inbox.";
      }
      if (buttonEl) buttonEl.textContent = "Subscribed ✓";
    } catch (err) {
      if (statusEl) {
        statusEl.style.color = "#ffd0d0";
        statusEl.textContent = "Something went wrong. Please try again.";
      }
      if (buttonEl) {
        buttonEl.disabled = false;
        buttonEl.textContent = original;
      }
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-newsletter-trigger]").forEach((button) => {
      const container = button.closest("[data-newsletter-container]") || button.parentElement;
      const input = container.querySelector('input[type="email"]');
      const status = container.querySelector("[data-newsletter-status]");
      button.addEventListener("click", (e) => {
        e.preventDefault();
        const email = (input?.value || "").trim();
        if (!email || !email.includes("@")) {
          if (status) {
            status.style.color = "#ffd0d0";
            status.textContent = "Please enter a valid email.";
          }
          return;
        }
        const honeypot = container.querySelector("[data-newsletter-honeypot]")?.value || "";
        submitEmail(email, status, button, honeypot);
      });
    });
  });
})();
