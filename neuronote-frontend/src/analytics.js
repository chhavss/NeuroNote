// Consent-gated Plausible Analytics helper
const PLAUSIBLE_SCRIPT_ID = "nn-plausible-script";
const PLAUSIBLE_DOMAIN = process.env.REACT_APP_PLAUSIBLE_DOMAIN || "neuronote.example";
const PLAUSIBLE_SRC = process.env.REACT_APP_PLAUSIBLE_SRC || "https://plausible.io/js/script.manual.js";

export function isAnalyticsEnabled() {
  try {
    return localStorage.getItem("nn_cookie_consent") === "accepted";
  } catch {
    return false;
  }
}

export function ensurePlausibleQueue() {
  if (typeof window === "undefined") return null;
  window.plausible =
    window.plausible ||
    function () {
      (window.plausible.q = window.plausible.q || []).push(arguments);
    };
  return window.plausible;
}

export function loadPlausibleScript() {
  if (typeof document === "undefined" || !isAnalyticsEnabled()) return;
  ensurePlausibleQueue();
  if (document.getElementById(PLAUSIBLE_SCRIPT_ID)) return;

  const script = document.createElement("script");
  script.id = PLAUSIBLE_SCRIPT_ID;
  script.defer = true;
  script.setAttribute("data-domain", PLAUSIBLE_DOMAIN);
  script.src = PLAUSIBLE_SRC;
  document.head.appendChild(script);
}

export function unloadPlausibleScript() {
  if (typeof document === "undefined") return;
  const existing = document.getElementById(PLAUSIBLE_SCRIPT_ID);
  if (existing) existing.remove();
}

export function trackPageView(pathname) {
  if (!isAnalyticsEnabled()) return false;
  const plausible = ensurePlausibleQueue();
  if (!plausible) return false;
  const url =
    typeof window !== "undefined"
      ? `${window.location.origin}${pathname}`
      : pathname;
  plausible("pageview", { u: url });
  return true;
}

export function trackFormSubmit(formName, extraProps = {}) {
  if (!isAnalyticsEnabled()) return false;
  const plausible = ensurePlausibleQueue();
  if (!plausible) return false;
  plausible("Form Submit", {
    props: {
      form: formName,
      ...extraProps,
    },
  });
  return true;
}
