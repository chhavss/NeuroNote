const SITE_ORIGIN = process.env.REACT_APP_SITE_URL || "https://neuronote.example";

export const ROUTE_META = {
  "/": {
    title: "NeuroNote — Private Notes & Knowledge Books",
    description:
      "Capture private notes, organize thoughts into Books, and attach files securely in a fast encrypted workspace built for focus.",
  },
  "/signup": {
    title: "Create Account | NeuroNote — Private Workspace",
    description:
      "Create your free NeuroNote account to capture private notes, organize Books, and store encrypted attachments from any device.",
  },
  "/login": {
    title: "Sign In | NeuroNote — Access Your Notes",
    description:
      "Sign in to your NeuroNote workspace to view, search, and update your private notes, Books, and saved attachments securely.",
  },
  "/contact": {
    title: "Contact | NeuroNote — Support & Privacy Help",
    description:
      "Reach NeuroNote support for help with your account, bug reports, feedback, or privacy inquiries under India DPDP data rights.",
  },
  "/privacy": {
    title: "Privacy Policy | NeuroNote — Your Data Rights",
    description:
      "Read how NeuroNote collects, protects, and deletes your account data and notes in India, with zero payment or ad tracking.",
  },
  "/terms": {
    title: "Terms of Service | NeuroNote — Usage Rules",
    description:
      "Review NeuroNote terms of service covering free account usage, content ownership, acceptable behavior, and India governing law.",
  },
  "/cookies": {
    title: "Cookie Policy | NeuroNote — Storage & Consent",
    description:
      "Learn how NeuroNote uses strictly necessary browser storage for sign-in and theme state, plus optional Plausible analytics.",
  },
  "/thank-you": {
    title: "Thank You | NeuroNote — Request Confirmed",
    description:
      "Your NeuroNote submission has been received. Review your confirmation details and next steps to continue into your workspace.",
  },
  "/workspace": {
    title: "Workspace | NeuroNote — Your Notes & Books",
    description:
      "Manage your private NeuroNote notes, organize Books, attach compressed files, and search your personal knowledge library.",
  },
  "/guardian-verify": {
    title: "Guardian Consent | NeuroNote — Verification",
    description:
      "Complete verifiable parent or lawful guardian OTP consent under India DPDP Rule 10 before activating a minor user workspace.",
  },
  "/admin-privacy": {
    title: "Admin Privacy | NeuroNote — DPDP Governance",
    description:
      "Administrator DPDP compliance dashboard for consent records, privacy requests, retention lifecycle, and breach reporting.",
  },
  "/404": {
    title: "404 Not Found | NeuroNote — Page Missing",
    description:
      "The NeuroNote page you requested could not be found. Return to the homepage or jump directly to Sign Up, Sign In, or Contact.",
  },
};

function setMetaAttr(selector, attr, value) {
  if (typeof document === "undefined") return;
  const el = document.querySelector(selector);
  if (el) el.setAttribute(attr, value);
}

export function applyRouteMeta(pathname) {
  const meta = ROUTE_META[pathname] || ROUTE_META["/404"];
  if (typeof document === "undefined") return meta;

  document.title = meta.title;
  const fullUrl = `${SITE_ORIGIN}${pathname === "/" ? "/" : pathname}`;

  setMetaAttr('meta[name="description"]', "content", meta.description);
  setMetaAttr('meta[property="og:title"]', "content", meta.title);
  setMetaAttr('meta[property="og:description"]', "content", meta.description);
  setMetaAttr('meta[property="og:url"]', "content", fullUrl);
  setMetaAttr('meta[name="twitter:title"]', "content", meta.title);
  setMetaAttr('meta[name="twitter:description"]', "content", meta.description);
  setMetaAttr('link[rel="canonical"]', "href", fullUrl);

  return meta;
}
