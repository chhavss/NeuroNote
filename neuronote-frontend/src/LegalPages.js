import React from "react";

export const LEGAL_DOCS = {
  privacy: {
    title: "Privacy Policy",
    updated: "December 12, 2026",
    sections: [
      {
        heading: "1. Data Minimization — Only Necessary Data",
        body: "NeuroNote collects only the minimum personal data strictly required to provide your private workspace: your name, email address, securely hashed password, and the notes, books, and attachments you choose to create. We do not collect your physical address, government ID, browsing history, or device fingerprints.",
      },
      {
        heading: "2. How Your Data Is Used",
        body: "Your data is used solely to authenticate your account, verify your email address, store and display your notes, and protect the service against abuse and unauthorized access (including server-side security audit logs).",
      },
      {
        heading: "3. Optional Phone & SMS Consent",
        body: "Providing a phone number is completely optional and not required to use NeuroNote. If you ever choose to provide a phone number and opt in to SMS/phone consent, it will only be used for account security alerts or two-factor verification. You may withdraw consent at any time.",
      },
      {
        heading: "4. Analytics, Tracking & Third-Party Services",
        body: "NeuroNote does not use third-party advertising trackers, behavioral analytics (such as Google Analytics), or social media pixels. Note that fonts may be loaded from Google Fonts, which receives standard HTTP request metadata (such as IP address) when your browser fetches font files.",
      },
      {
        heading: "5. Your Rights & Account Deletion",
        body: "You can update your profile or permanently delete your account—along with all your notes, books, and attachments—at any time from Account Settings.",
      },
    ],
  },
  terms: {
    title: "Terms and Conditions",
    updated: "December 12, 2026",
    sections: [
      {
        heading: "1. Acceptance of Terms",
        body: "By creating an account or using NeuroNote, you agree to these Terms and Conditions and our Privacy, Cookie, and Refund Policies.",
      },
      {
        heading: "2. Account Security & Acceptable Use",
        body: "You are responsible for maintaining the confidentiality of your password and for all activity under your account. You agree not to attempt unauthorized access, automated scraping, denial-of-service attacks, or uploading malicious files.",
      },
      {
        heading: "3. Content Ownership & Copyright",
        body: "You retain full ownership of all notes, books, and files you upload to NeuroNote. You represent that you own or have permission to upload any images or documents you store in your workspace.",
      },
      {
        heading: "4. Pricing & No Hidden Fees",
        body: "NeuroNote is currently free to use with no hidden fees, surprise charges, or mandatory subscriptions. If paid plans are ever introduced in the future, pricing will be clearly disclosed upfront before any charge occurs.",
      },
      {
        heading: "5. Service Availability",
        body: "NeuroNote is provided on an 'as is' basis. We recommend keeping local backups of critical notes and files.",
      },
    ],
  },
  cookies: {
    title: "Cookie & Local Storage Policy",
    updated: "December 12, 2026",
    sections: [
      {
        heading: "1. Do We Use Tracking Cookies?",
        body: "No. NeuroNote does not set advertising, marketing, or third-party analytics cookies.",
      },
      {
        heading: "2. Strictly Necessary Browser Storage",
        body: "NeuroNote uses browser localStorage solely for strictly necessary functionality: 'nn_token' (to keep you signed in during your session), 'nn_dark_mode' (to remember your light/dark theme preference), and 'nn_cookie_ack' (to remember your acknowledgement of this notice).",
      },
      {
        heading: "3. Managing Browser Storage",
        body: "Because only strictly necessary functional storage is used, no non-essential tracking takes place. You can clear localStorage or block storage in your browser settings at any time, though doing so will sign you out.",
      },
    ],
  },
  refund: {
    title: "Refund Policy",
    updated: "December 12, 2026",
    sections: [
      {
        heading: "1. Current Free Tier",
        body: "NeuroNote is currently offered free of charge with no hidden fees, trial traps, or automatic billing.",
      },
      {
        heading: "2. Future Paid Plans (14-Day Guarantee)",
        body: "Should optional paid subscriptions or add-ons be introduced in the future, all charges will be clearly itemized before checkout, and first-time purchases will be eligible for a full refund within 14 days of payment upon request.",
      },
      {
        heading: "3. Cancellations",
        body: "If paid plans are introduced, you may cancel at any time to stop future renewals without cancellation penalties.",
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
        background: "rgba(0,0,0,0.7)",
        backdropFilter: "blur(8px)",
        zIndex: 1200,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
    >
      <div
        style={{
          background: theme.bg,
          border: `1px solid ${theme.border}`,
          borderRadius: 24,
          maxWidth: 680,
          width: "100%",
          maxHeight: "85vh",
          overflowY: "auto",
          padding: "32px 36px",
          color: theme.text,
          boxShadow: "0 24px 64px rgba(0,0,0,0.4)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 8,
          }}
        >
          <h2
            id="legal-modal-title"
            style={{
              fontFamily: "'Syne', sans-serif",
              fontSize: 24,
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
            style={{
              background: theme.troughBg,
              border: `1px solid ${theme.border}`,
              color: theme.text,
              borderRadius: 10,
              padding: "6px 12px",
              cursor: "pointer",
              fontWeight: 700,
            }}
          >
            ✕
          </button>
        </div>
        <p style={{ color: theme.mutedText, fontSize: 13, marginBottom: 24 }}>
          Last updated: {doc.updated}
        </p>

        {doc.sections.map((sec) => (
          <section key={sec.heading} style={{ marginBottom: 20 }}>
            <h3
              style={{
                fontFamily: "'Syne', sans-serif",
                fontSize: 16,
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
                fontSize: 14,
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

export function LegalFooter({ onOpenDoc, theme }) {
  const links = [
    { key: "privacy", label: "Privacy Policy" },
    { key: "terms", label: "Terms & Conditions" },
    { key: "cookies", label: "Cookie Policy" },
    { key: "refund", label: "Refund Policy" },
  ];

  return (
    <footer
      aria-label="Legal and policy links"
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 16,
        justifyContent: "center",
        alignItems: "center",
        padding: "16px 20px",
        fontSize: 13,
        color: theme.mutedText,
        position: "relative",
        zIndex: 10,
      }}
    >
      {links.map((l) => (
        <button
          key={l.key}
          type="button"
          onClick={() => onOpenDoc(l.key)}
          style={{
            background: "none",
            border: "none",
            color: theme.mutedText,
            cursor: "pointer",
            textDecoration: "underline",
            fontSize: 13,
            padding: "4px 6px",
          }}
        >
          {l.label}
        </button>
      ))}
    </footer>
  );
}

export function CookieBanner({ onAccept, onOpenCookies, theme }) {
  return (
    <aside
      role="region"
      aria-label="Cookie and storage notice"
      style={{
        position: "fixed",
        bottom: 16,
        left: "50%",
        transform: "translateX(-50%)",
        width: "calc(100% - 32px)",
        maxWidth: 680,
        background: theme.cardBg,
        backdropFilter: "blur(16px)",
        border: `1px solid ${theme.border}`,
        borderRadius: 16,
        padding: "14px 20px",
        zIndex: 1100,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        boxShadow: "0 16px 40px rgba(0,0,0,0.3)",
      }}
    >
      <p style={{ margin: 0, fontSize: 13, color: theme.text, flex: "1 1 280px", lineHeight: 1.5 }}>
        NeuroNote uses only strictly necessary browser storage for authentication and theme
        preferences—no tracking or ad cookies.{" "}
        <button
          type="button"
          onClick={onOpenCookies}
          style={{
            background: "none",
            border: "none",
            color: theme.text,
            textDecoration: "underline",
            fontWeight: 700,
            cursor: "pointer",
            padding: 0,
            fontSize: 13,
          }}
        >
          Cookie Policy
        </button>
      </p>
      <button
        type="button"
        onClick={onAccept}
        style={{
          background: theme.accent,
          color: "#fff",
          border: "none",
          borderRadius: 10,
          padding: "8px 18px",
          fontWeight: 700,
          fontSize: 13,
          cursor: "pointer",
        }}
      >
        Got it
      </button>
    </aside>
  );
}
