import React, { useState, useEffect } from "react";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:5000";

export const CONTACT_EMAIL = "thechhavi13@gmail.com";

export const LEGAL_DOCS = {
  privacy: {
    title: "Privacy Policy",
    updated: "December 12, 2026",
    sections: [
      {
        heading: "1. Who Operates NeuroNote & Scope",
        body: `NeuroNote is operated as an unregistered individual web project ("NeuroNote", "we", "us") serving users primarily in India. For privacy inquiries or rights requests under India's Digital Personal Data Protection Act, 2023 (DPDP Act), contact ${CONTACT_EMAIL}.`,
      },
      {
        heading: "2. Personal Data We Collect",
        body: "We collect only the account data required to run your workspace: your name, email address, securely hashed password, and the notes, Books, and file attachments you choose to upload. If you submit our Contact form, we also store your name, email, subject, and message. We do not use a payment processor and never collect credit card, UPI, or banking details.",
      },
      {
        heading: "3. How We Use Your Data",
        body: "Your data is processed solely to create and authenticate your account, verify your email, store and display your notes and attachments, respond to support messages, and protect the platform via server-side security audit logs (IP address, request timestamps, and status codes).",
      },
      {
        heading: "4. Analytics (Plausible) & Consent",
        body: "NeuroNote uses Plausible Analytics only when you explicitly click Accept on the cookie and analytics banner. If you click Reject (or before you choose), Plausible is not loaded and no analytics events are sent. Plausible does not use advertising cookies or cross-site tracking. Google Fonts may receive standard HTTP metadata (such as your IP address) when stylesheets load.",
      },
      {
        heading: "5. Storage, Retention & Security",
        body: "Passwords are hashed with bcrypt, API sessions use signed JWT tokens, note contents and attachments are encrypted at rest with AES-256-GCM, and files are validated by MIME type and magic bytes. When you request account deletion, your active notes, Books, and attachments are purged and login access is revoked, while pseudonymized account/deletion records and security audit logs are retained for at least 1 year (365 days) per DPDP Rule 8(3) and Rule 6(1)(e) before scheduled purge.",
      },
      {
        heading: "6. Your Rights & Grievance Redressal (India DPDP Act)",
        body: `You may access, update, or permanently delete your account—including all notes, Books, and attachments—at any time from Account Settings, or by emailing ${CONTACT_EMAIL}. You may withdraw analytics consent anytime via Cookie Preferences in the footer.`,
      },
    ],
  },
  terms: {
    title: "Terms of Service",
    updated: "December 12, 2026",
    sections: [
      {
        heading: "1. Operator & Acceptance",
        body: `NeuroNote is currently operated by an unregistered individual operator based in India (${CONTACT_EMAIL}). By creating an account or using NeuroNote, you confirm that you are at least 18 years old (or using the service with verifiable parental consent under Indian law) and agree to these Terms of Service and our Privacy and Cookie Policies.`,
      },
      {
        heading: "2. Free Service & No Payment Processor",
        body: "NeuroNote is offered free of charge. We do not integrate any payment processor and will never charge you without clear advance notice and updated terms.",
      },
      {
        heading: "3. Account Security & Acceptable Use",
        body: "You are responsible for safeguarding your password and all activity under your account. You must not attempt unauthorized access, automated scraping, denial-of-service attacks, or upload unlawful, infringing, or malicious files.",
      },
      {
        heading: "4. Your Content Ownership",
        body: "You retain 100% ownership of the notes, Books, and files you create or upload. You grant NeuroNote only the limited technical permission needed to store, compress, and display your content back to you.",
      },
      {
        heading: "5. Service Availability & Limitation of Liability",
        body: "NeuroNote is provided on an 'as is' and 'as available' basis. While we apply reasonable security controls, you are encouraged to keep local backups of important notes. To the maximum extent permitted under applicable Indian law, NeuroNote is not liable for indirect or consequential data loss.",
      },
      {
        heading: "6. Governing Law & Contact",
        body: `These Terms are governed by the laws of India. If you have questions, takedown notices, or disputes, please contact ${CONTACT_EMAIL} before initiating formal proceedings.`,
      },
    ],
  },
  cookies: {
    title: "Cookie & Storage Policy",
    updated: "December 12, 2026",
    sections: [
      {
        heading: "1. Strictly Necessary Browser Storage",
        body: "NeuroNote uses browser localStorage solely for essential functionality: 'nn_token' (keeps you signed in), 'nn_dark_mode' (remembers your theme), and 'nn_cookie_consent' (stores whether you accepted or rejected optional analytics).",
      },
      {
        heading: "2. Optional Analytics (Plausible)",
        body: "With your explicit consent ('Accept'), NeuroNote loads Plausible Analytics to measure aggregate page views and form submissions without advertising pixels or cross-site tracking. Choosing 'Reject' disables Plausible completely.",
      },
      {
        heading: "3. Managing or Withdrawing Consent",
        body: `You can change your choice anytime using 'Cookie Preferences' in the footer or by clearing site storage in your browser. Questions? Email ${CONTACT_EMAIL}.`,
      },
    ],
  },
};

export function LegalModal({ docKey, onClose, theme }) {
  const doc = LEGAL_DOCS[docKey];
  if (!doc) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.72)",
        backdropFilter: "blur(8px)",
        zIndex: 1300,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        className="nn-legal-modal-card"
        style={{
          background: theme.bg,
          border: `1px solid ${theme.border}`,
          borderRadius: 24,
          maxWidth: 680,
          width: "100%",
          maxHeight: "86vh",
          overflowY: "auto",
          padding: "28px 24px",
          color: theme.text,
          boxShadow: "0 24px 64px rgba(0,0,0,0.45)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            marginBottom: 8,
          }}
        >
          <h2
            id="legal-modal-title"
            style={{
              fontFamily: "'Syne', sans-serif",
              fontSize: 22,
              fontWeight: 800,
              margin: 0,
            }}
          >
            {doc.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${doc.title}`}
            className="nn-tap-target"
            style={{
              background: theme.troughBg,
              border: `1px solid ${theme.border}`,
              color: theme.text,
              borderRadius: 10,
              minWidth: 44,
              minHeight: 44,
              padding: "8px 14px",
              cursor: "pointer",
              fontWeight: 700,
              fontSize: 16,
            }}
          >
            ✕
          </button>
        </div>
        <p style={{ color: theme.mutedText, fontSize: 16, marginBottom: 20 }}>
          Last updated: {doc.updated}
        </p>

        {doc.sections.map((sec) => (
          <section key={sec.heading} style={{ marginBottom: 20 }}>
            <h3
              style={{
                fontFamily: "'Syne', sans-serif",
                fontSize: 17,
                fontWeight: 700,
                marginBottom: 6,
                color: theme.text,
              }}
            >
              {sec.heading}
            </h3>
            <p
              style={{
                color: theme.mutedText,
                fontSize: 16,
                lineHeight: 1.65,
                margin: 0,
              }}
            >
              {sec.body}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}

export function LegalPageView({ docKey, onNavigate, onResetConsent, cookieConsent, theme }) {
  const doc = LEGAL_DOCS[docKey];
  const [liveNotice, setLiveNotice] = useState(null);

  useEffect(() => {
    if (docKey !== "privacy") return;
    let active = true;
    fetch(`${API_BASE}/api/dpdp/notice`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setLiveNotice(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [docKey]);

  if (!doc) return null;

  return (
    <main className="nn-page-container" style={{ maxWidth: 760, width: "100%", margin: "0 auto", padding: "32px 16px 96px", position: "relative", zIndex: 10 }}>
      <div
        className="nn-card"
        style={{
          background: theme.cardBg,
          backdropFilter: "blur(20px)",
          border: `1px solid ${theme.border}`,
          borderRadius: 24,
          padding: "28px 24px",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16 }}>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("/");
            }}
            className="nn-tap-link"
            style={{
              color: theme.text,
              textDecoration: "none",
              fontWeight: 600,
              fontSize: 16,
              minHeight: 44,
              display: "inline-flex",
              alignItems: "center",
              padding: "6px 12px",
              borderRadius: 10,
              background: theme.troughBg,
              border: `1px solid ${theme.border}`,
            }}
          >
            ← Back to Home
          </a>
          <span style={{ color: theme.mutedText, fontSize: 16 }}>
            Updated {doc.updated}
          </span>
        </div>

        <h1 style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: "clamp(26px, 5vw, 36px)", color: theme.text, marginBottom: 8 }}>
          {doc.title}
        </h1>
        <p style={{ color: theme.mutedText, fontSize: 16, marginBottom: 24, lineHeight: 1.6 }}>
          Operated by NeuroNote (unregistered individual project, India) · Contact:{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: theme.text, textDecoration: "underline" }}>
            {CONTACT_EMAIL}
          </a>
        </p>

        {doc.sections.map((sec) => (
          <section key={sec.heading} style={{ marginBottom: 22 }}>
            <h2 style={{ fontFamily: "'Syne', sans-serif", fontSize: 18, fontWeight: 700, color: theme.text, marginBottom: 6 }}>
              {sec.heading}
            </h2>
            <p style={{ color: theme.mutedText, fontSize: 16, lineHeight: 1.65, margin: 0 }}>
              {sec.body}
            </p>
          </section>
        ))}

        {docKey === "privacy" && liveNotice && (
          <section style={{ marginTop: 24, paddingTop: 20, borderTop: `1px solid ${theme.border}` }}>
            <h2 style={{ fontFamily: "'Syne', sans-serif", fontSize: 19, fontWeight: 700, color: theme.text, marginBottom: 10 }}>
              Live DPDP Rule 3 Itemized Notice, Retention &amp; Third-Party Processors (Policy {liveNotice.policy?.version || "2.0-dpdp-2025"})
            </h2>
            {liveNotice.retentionPolicies?.map((rp) => (
              <div key={rp.dataCategory} style={{ marginBottom: 8, padding: 12, borderRadius: 10, background: theme.troughBg, fontSize: 16, color: theme.mutedText }}>
                <strong style={{ color: theme.text }}>{rp.dataCategory}</strong> — {rp.retentionDays} days · {rp.dpdpRuleReference}
              </div>
            ))}
            {liveNotice.processors?.map((proc) => (
              <div key={proc.processorKey} style={{ marginBottom: 8, padding: 12, borderRadius: 10, background: theme.innerCard, border: `1px solid ${theme.border}`, fontSize: 16, color: theme.mutedText }}>
                <strong style={{ color: theme.text }}>{proc.name}</strong> ({proc.processingRegion}) — Cross-border: {proc.crossBorderTransfer ? "Yes" : "No"} · {proc.enabled ? "Active" : "Disabled"}
              </div>
            ))}
          </section>
        )}

        {docKey === "cookies" && onResetConsent && (
          <div style={{ marginTop: 24, padding: 16, borderRadius: 14, background: theme.troughBg, border: `1px solid ${theme.border}` }}>
            <p style={{ margin: "0 0 12px", fontSize: 16, color: theme.text }}>
              Current analytics preference:{" "}
              <strong>{cookieConsent === "accepted" ? "Accepted (Plausible enabled)" : cookieConsent === "rejected" ? "Rejected (Analytics disabled)" : "Not chosen yet"}</strong>
            </p>
            <button
              type="button"
              onClick={onResetConsent}
              style={{
                minHeight: 44,
                padding: "10px 18px",
                borderRadius: 10,
                border: "none",
                background: theme.accent,
                color: "#fff",
                fontWeight: 700,
                fontSize: 16,
                cursor: "pointer",
              }}
            >
              Change Cookie Preferences
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

export function LegalFooter({ onNavigate, onResetConsent, theme }) {
  const links = [
    { href: "/privacy", label: "Privacy Policy" },
    { href: "/terms", label: "Terms of Service" },
    { href: "/cookies", label: "Cookie Policy" },
    { href: "/contact", label: "Contact" },
  ];

  return (
    <footer
      aria-label="Legal and support links"
      className="nn-footer"
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 8,
        justifyContent: "center",
        alignItems: "center",
        padding: "20px 16px",
        fontSize: 16,
        color: theme.mutedText,
        position: "relative",
        zIndex: 10,
      }}
    >
      {links.map((l) => (
        <a
          key={l.href}
          href={l.href}
          onClick={(e) => {
            e.preventDefault();
            onNavigate(l.href);
          }}
          className="nn-tap-link"
          style={{
            color: theme.mutedText,
            textDecoration: "underline",
            fontSize: 16,
            padding: "8px 12px",
            minHeight: 44,
            display: "inline-flex",
            alignItems: "center",
          }}
        >
          {l.label}
        </a>
      ))}
      {onResetConsent && (
        <button
          type="button"
          onClick={onResetConsent}
          className="nn-tap-target"
          style={{
            background: "none",
            border: "none",
            color: theme.mutedText,
            cursor: "pointer",
            textDecoration: "underline",
            fontSize: 16,
            padding: "8px 12px",
            minHeight: 44,
            display: "inline-flex",
            alignItems: "center",
          }}
        >
          Cookie Preferences
        </button>
      )}
    </footer>
  );
}

export function CookieBanner({ onAccept, onReject, onNavigate, theme, hasStickyBottom }) {
  return (
    <aside
      role="region"
      aria-label="Cookie and analytics consent"
      className={`nn-cookie-banner ${hasStickyBottom ? "nn-cookie-banner--raised" : ""}`}
      style={{
        position: "fixed",
        left: "50%",
        transform: "translateX(-50%)",
        width: "calc(100% - 24px)",
        maxWidth: 720,
        background: theme.cardBg,
        backdropFilter: "blur(16px)",
        border: `1px solid ${theme.border}`,
        borderRadius: 16,
        padding: "16px 18px",
        zIndex: 1150,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        boxShadow: "0 16px 40px rgba(0,0,0,0.35)",
      }}
    >
      <p style={{ margin: 0, fontSize: 16, color: theme.text, flex: "1 1 280px", lineHeight: 1.5 }}>
        NeuroNote uses essential storage for sign-in and theme state. Accept optional Plausible analytics to help improve the app, or reject non-essential analytics.{" "}
        <a
          href="/cookies"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("/cookies");
          }}
          style={{
            color: theme.text,
            textDecoration: "underline",
            fontWeight: 700,
            fontSize: 16,
            display: "inline-flex",
            alignItems: "center",
            minHeight: 44,
          }}
        >
          Cookie Policy
        </a>
      </p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", width: "100%", justifyContent: "flex-end" }}>
        <button
          type="button"
          onClick={onReject}
          className="nn-tap-target"
          style={{
            background: "transparent",
            color: theme.text,
            border: `1px solid ${theme.border}`,
            borderRadius: 10,
            padding: "10px 18px",
            minHeight: 44,
            fontWeight: 700,
            fontSize: 16,
            cursor: "pointer",
            flex: "1 1 120px",
            maxWidth: 180,
          }}
        >
          Reject
        </button>
        <button
          type="button"
          onClick={onAccept}
          className="nn-tap-target"
          style={{
            background: theme.accent,
            color: "#fff",
            border: "none",
            borderRadius: 10,
            padding: "10px 18px",
            minHeight: 44,
            fontWeight: 700,
            fontSize: 16,
            cursor: "pointer",
            flex: "1 1 120px",
            maxWidth: 180,
          }}
        >
          Accept
        </button>
      </div>
    </aside>
  );
}
