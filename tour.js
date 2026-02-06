(function () {
  // Load IntroJS from CDN (so you don't need to host intro.js/introjs.css as separate files)
  // This keeps your total files to exactly 3.
  const INTRO_JS = "https://cdn.jsdelivr.net/npm/intro.js@7.2.0/intro.min.js";
  const INTRO_CSS = "https://cdn.jsdelivr.net/npm/intro.js@7.2.0/minified/introjs.min.css";

  function loadCss(href) {
    return new Promise((resolve) => {
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = href;
      l.onload = () => resolve(true);
      document.head.appendChild(l);
    });
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = () => resolve(true);
      s.onerror = () => reject(new Error("script-load-failed"));
      document.head.appendChild(s);
    });
  }

  // Inject “modal look” like your screenshot
  function injectThemeCss() {
    const css = `
      .introjs-overlay { background: rgba(0,0,0,0.55) !important; }
      .introjs-tooltip {
        max-width: 520px !important;
        min-width: 420px !important;
        border-radius: 8px !important;
        padding: 0 !important;
        box-shadow: 0 18px 50px rgba(0,0,0,0.25) !important;
        border: 1px solid rgba(0,0,0,0.08) !important;
        overflow: hidden !important;
      }
      .introjs-tooltip-title {
        font-size: 16px !important;
        font-weight: 700 !important;
        padding: 14px 16px !important;
        margin: 0 !important;
        border-bottom: 1px solid #e5e7eb !important;
      }
      .introjs-skipbutton {
        font-size: 18px !important;
        line-height: 18px !important;
        padding: 12px 14px !important;
        color: #111827 !important;
        opacity: 0.65 !important;
      }
      .introjs-skipbutton:hover { opacity: 1 !important; }
      .introjs-tooltiptext {
        padding: 14px 16px 10px !important;
        font-size: 14px !important;
        line-height: 1.6 !important;
        color: #475569 !important;
      }
      .introjs-tooltiptext b { color:#0f172a !important; }
      .introjs-bullets { padding: 0 16px 6px !important; }
      .introjs-progress {
        margin: 6px 16px 0 !important;
        height: 8px !important;
        border-radius: 999px !important;
        background: #e5e7eb !important;
        overflow: hidden !important;
      }
      .introjs-progressbar { background: #0ea5e9 !important; }
      .introjs-tooltipbuttons {
        display:flex !important;
        justify-content:space-between !important;
        gap:12px !important;
        padding: 12px 16px !important;
        border-top:1px solid #e5e7eb !important;
        background:#ffffff !important;
      }
      .introjs-button {
        border-radius: 4px !important;
        font-size: 13px !important;
        padding: 7px 16px !important;
        border: 1px solid #d1d5db !important;
        background: #ffffff !important;
        color: #111827 !important;
        text-shadow: none !important;
        box-shadow: none !important;
      }
      .introjs-helperLayer {
        border-radius: 6px !important;
        box-shadow: 0 0 0 2px #ffffff, 0 0 0 6px rgba(255,255,255,0.3) !important;
      }

      /* Ripple highlight class (used inside iframe HTML) */
      .ripple{
        padding: 2px;
        border-radius: 5%;
        border-bottom:2px red solid;
        animation: pulse 2s infinite;
      }
      a.ripple, span.ripple * { padding: 0px !important; }
      @-webkit-keyframes pulse {
        0% { -webkit-box-shadow: 0 0 0 0 rgba(255,0,0, 0.35); }
        70% { -webkit-box-shadow: 0 0 0 10px rgba(255,0,0, 0); }
        100% { -webkit-box-shadow: 0 0 0 0 rgba(255,0,0, 0); }
      }
    `;
    const style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  function replaceAll(str, term, replacement) {
    return str.replace(new RegExp(escapeRegExp(term), "g"), replacement);
  }

  async function waitForIframeReady(frameEl, timeoutMs = 8000) {
    const start = Date.now();
    return new Promise((resolve) => {
      (function check() {
        try {
          const doc = frameEl?.contentWindow?.document;
          if (doc && doc.body && doc.body.innerHTML && doc.body.innerHTML.trim().length > 50) return resolve(true);
        } catch (e) {}
        if (Date.now() - start > timeoutMs) return resolve(false);
        setTimeout(check, 150);
      })();
    });
  }

  async function renderEmailIntoIframe(config) {
    const frame = document.querySelector("iframe.my-frame");
    if (!frame) throw new Error("iframe-not-found");

    const res = await fetch(config.emailTemplateUrl, { cache: "no-store" });
    const raw = await res.text();

    // Convert placeholder link to your phish destination (or #MaliciousLink for demo)
    let html = raw;
    html = replaceAll(html, "{{.PhishWebsite}}", config.phishWebsite || "#MaliciousLink");

    // Optional tokens (e.g. name)
    if (config.tokens && typeof config.tokens === "object") {
      for (const k of Object.keys(config.tokens)) {
        html = replaceAll(html, k, config.tokens[k]);
      }
    }

    // Make link pointer and ensure ripple class can be used
    html += "<style>a{cursor:pointer;}</style>";

    // Store globally so we can rewrite with ripple highlight during a step
    window.__PAYCOM_RAW_EMAIL__ = raw;
    window.__PAYCOM_EMAIL_HTML__ = html;

    frame.contentWindow.document.open("text/html", "replace");
    frame.contentWindow.document.write(html);
    frame.contentWindow.document.close();

    return frame;
  }

  function rewriteIframeWithRipple(frame, enableRipple) {
    try {
      let html = window.__PAYCOM_EMAIL_HTML__ || "";
      // Only add ripple to the malicious link
      if (enableRipple) {
        html = replaceAll(html, 'href="#MaliciousLink"', 'href="#MaliciousLink" class="ripple"');
      } else {
        html = replaceAll(html, 'href="#MaliciousLink" class="ripple"', 'href="#MaliciousLink"');
      }

      window.__PAYCOM_EMAIL_HTML__ = html;

      frame.contentWindow.document.open("text/html", "replace");
      frame.contentWindow.document.write(html);
      frame.contentWindow.document.close();
    } catch (e) {}
  }

  async function startTour() {
    const cfg = window.PAYCOM_TOUR_CONFIG || {};
    const btn = document.getElementById("guidedTour");

    if (btn) {
      btn.setAttribute("aria-disabled", "true");
      btn.dataset.originalText = btn.textContent;
      btn.textContent = "Loading tour...";
    }

    const spot = document.getElementById("spotPhish");
    if (spot) spot.scrollIntoView({ behavior: "smooth", block: "start" });

    // Ensure IntroJS exists
    if (typeof window.introJs !== "function") return;

    // Render email in iframe if not already
    const frame = await renderEmailIntoIframe(cfg);
    await waitForIframeReady(frame, 8000);

    const intro = window.introJs().setOptions({
      showProgress: true,
      showBullets: true,
      showStepNumbers: false,
      exitOnOverlayClick: false,
      disableInteraction: true,
      scrollToElement: true,
      overlayOpacity: 0.55,
      prevLabel: "Back",
      nextLabel: "Next",
      doneLabel: "Done",
      steps: [
        {
          element: document.querySelector("#emailTitle"),
          title: "Email Subject: Urgent Action",
          intro: 'Phishing attacks are designed to put a <b>time pressure on us to act fast</b>. This can cause us to skip much of the critical thinking we normally apply when browsing our emails.',
          position: "bottom"
        },
        {
          element: document.querySelector("#phishSender"),
          title: "Email Sender: Fraudulent Address",
          intro: 'Attackers often use <b>display names and obscure email addresses</b> that appear legitimate. Always inspect sender details carefully.',
          position: "bottom"
        },
        {
          element: document.querySelector("#wrapper"),
          title: "Email Content: Engaging Topic",
          intro: 'Attackers use an <b>important topic</b> to increase the likelihood of interaction with the phishing content.',
          position: "bottom"
        },
        {
          element: document.querySelector("#wrapper"),
          title: "Email Link: Phishing Website",
          intro: 'Malicious links can look safe. <b>Hover over the link</b> to reveal the real destination.',
          position: "bottom"
        },
        {
          element: document.querySelector("#wrapper"),
          title: "Wrapping up",
          intro: 'If you <b>spot anything suspicious</b> (sender, subject, content, links, attachments) — don’t take the risk. Report it to IT/Security.',
          position: "bottom"
        }
      ]
    });

    // Ripple highlight only on link step (index 3)
    intro.onbeforechange(function () {
      const step = this._currentStep;
      rewriteIframeWithRipple(frame, step === 3);
      return true;
    });

    function restoreBtn() {
      if (!btn) return;
      btn.removeAttribute("aria-disabled");
      btn.textContent = btn.dataset.originalText || "Begin the Guided Tour";
    }

    intro.onexit(restoreBtn);
    intro.oncomplete(restoreBtn);

    intro.start();
  }

  async function boot() {
    await loadCss(INTRO_CSS);
    injectThemeCss();
    await loadScript(INTRO_JS);

    document.addEventListener("DOMContentLoaded", () => {
      const btn = document.getElementById("guidedTour");
      if (btn) btn.addEventListener("click", (e) => {
        e.preventDefault();
        startTour();
      });
    });
  }

  boot().catch((e) => console.warn("Tour boot failed:", e));
})();
