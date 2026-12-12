import { useState, useEffect, useCallback } from "react";
import {
  LegalModal,
  LegalPageView,
  LegalFooter,
  CookieBanner,
  CONTACT_EMAIL,
} from "./LegalPages";
import {
  loadPlausibleScript,
  unloadPlausibleScript,
  trackPageView,
  trackFormSubmit,
} from "./analytics";
import { compressAttachments } from "./imageUtils";
import { applyRouteMeta } from "./seoMeta";
import { PrivacyRightsPanel, AdminPrivacyDashboard } from "./DpdpComponents";

const getToken = () => localStorage.getItem("nn_token");
const saveToken = (t) => localStorage.setItem("nn_token", t);
const clearToken = () => localStorage.removeItem("nn_token");

const authHeaders = () => ({
  "Content-Type": "application/json",
  ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
});

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:5000";

async function requestJson(url, options = {}) {
  const res = await fetch(url, options);
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message = (data && data.error) || `Request failed (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

const api = {
  register: (data) =>
    requestJson(`${API_BASE}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  login: (data) =>
    requestJson(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  contact: (data) =>
    requestJson(`${API_BASE}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  getNotes: () => requestJson(`${API_BASE}/api/notes`, { headers: authHeaders() }),
  createNote: (formData) =>
    requestJson(`${API_BASE}/api/notes`, {
      method: "POST",
      headers: { Authorization: `Bearer ${getToken()}` },
      body: formData,
    }),
  deleteNote: (id) =>
    requestJson(`${API_BASE}/api/notes/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    }),
  getBooks: () => requestJson(`${API_BASE}/api/books`, { headers: authHeaders() }),
  createBook: (data) =>
    requestJson(`${API_BASE}/api/books`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(data),
    }),
  deleteBook: (id) =>
    requestJson(`${API_BASE}/api/books/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    }),
  updateNote: (id, data) => {
    const isFormData = data instanceof FormData;
    return requestJson(`${API_BASE}/api/notes/${id}`, {
      method: "PUT",
      headers: isFormData ? { Authorization: `Bearer ${getToken()}` } : authHeaders(),
      body: isFormData ? data : JSON.stringify(data),
    });
  },
  updateProfile: (data) =>
    requestJson(`${API_BASE}/api/auth/profile`, {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify(data),
    }),
  changePassword: (data) =>
    requestJson(`${API_BASE}/api/auth/password`, {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify(data),
    }),
  deleteAccount: (data) =>
    requestJson(`${API_BASE}/api/auth/account`, {
      method: "DELETE",
      headers: authHeaders(),
      body: JSON.stringify(data || {}),
    }),
  getMe: () => requestJson(`${API_BASE}/api/auth/me`, { headers: authHeaders() }),
  dpdpGetNotice: () => requestJson(`${API_BASE}/api/dpdp/notice`),
  dpdpVerifyGuardian: (data) =>
    requestJson(`${API_BASE}/api/dpdp/guardian-verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  dpdpGetConsents: () => requestJson(`${API_BASE}/api/dpdp/consents`, { headers: authHeaders() }),
  dpdpUpdateConsent: (purposeCode, granted) =>
    requestJson(`${API_BASE}/api/dpdp/consents/${purposeCode}`, {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({ granted }),
    }),
  dpdpExportData: () => requestJson(`${API_BASE}/api/dpdp/export`, { headers: authHeaders() }),
  dpdpGetRequests: () => requestJson(`${API_BASE}/api/dpdp/requests`, { headers: authHeaders() }),
  dpdpCreateRequest: (data) =>
    requestJson(`${API_BASE}/api/dpdp/requests`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(data),
    }),
  dpdpSubmitGrievance: (data) =>
    requestJson(`${API_BASE}/api/dpdp/grievance`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  dpdpTrackRequest: (requestId, email) =>
    requestJson(
      `${API_BASE}/api/dpdp/requests/track/${encodeURIComponent(requestId)}?email=${encodeURIComponent(email)}`
    ),
  adminDpdpOverview: () =>
    requestJson(`${API_BASE}/api/admin/dpdp/overview`, { headers: authHeaders() }),
  adminUpdatePrivacyRequest: (requestId, data) =>
    requestJson(`${API_BASE}/api/admin/dpdp/requests/${encodeURIComponent(requestId)}`, {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify(data),
    }),
  adminCreateIncident: (data) =>
    requestJson(`${API_BASE}/api/admin/dpdp/incidents`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(data),
    }),
  adminApproveNotification: (notificationId) =>
    requestJson(
      `${API_BASE}/api/admin/dpdp/notifications/${encodeURIComponent(notificationId)}/approve`,
      { method: "POST", headers: authHeaders(), body: JSON.stringify({ dispatch: false }) }
    ),
  adminRunRetentionCleanup: (dryRun) =>
    requestJson(`${API_BASE}/api/admin/dpdp/retention/cleanup`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ dryRun }),
    }),
  adminUpdateProcessor: (processorKey, data) =>
    requestJson(`${API_BASE}/api/admin/dpdp/processors/${encodeURIComponent(processorKey)}`, {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify(data),
    }),
  adminPublishPolicy: (data) =>
    requestJson(`${API_BASE}/api/admin/dpdp/policy`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(data),
    }),
};

const ROUTES = {
  HOME: "/",
  SIGNUP: "/signup",
  LOGIN: "/login",
  CONTACT: "/contact",
  PRIVACY: "/privacy",
  TERMS: "/terms",
  COOKIES: "/cookies",
  THANK_YOU: "/thank-you",
  WORKSPACE: "/workspace",
  GUARDIAN_VERIFY: "/guardian-verify",
  ADMIN_PRIVACY: "/admin-privacy",
};

const KNOWN_ROUTES = new Set(Object.values(ROUTES));

function normalizePath(rawPath) {
  if (!rawPath || rawPath === "/") return "/";
  return rawPath.replace(/\/+$/, "") || "/";
}

const BOOK_COLORS = [
  { icon: "💼", name: "Work" },
  { icon: "🧠", name: "Personal" },
  { icon: "💡", name: "Ideas" },
  { icon: "📚", name: "Study" },
];

const FloatingParticle = ({ style, isDarkMode }) => (
  <div
    aria-hidden="true"
    style={{
      position: "absolute",
      borderRadius: "50%",
      background: isDarkMode
        ? "radial-gradient(circle, rgba(83,54,84,0.4), transparent)"
        : "radial-gradient(circle, rgba(83,54,84,0.22), transparent)",
      animation: "float linear infinite",
      pointerEvents: "none",
      ...style,
    }}
  />
);

const makeGlobalStyles = (theme) => `
  @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@400;500;700&display=swap');
  body { background-color: ${theme.bg}; color: ${theme.text}; transition: background-color 0.3s ease, color 0.3s ease; }
  :focus-visible { outline: 2px solid ${theme.borderFocus}; outline-offset: 2px; }
  @keyframes float {
    0% { transform: translateY(0) translateX(0) scale(1); opacity:0.6; }
    33% { transform: translateY(-80px) translateX(30px) scale(1.1); opacity:0.3; }
    66% { transform: translateY(-40px) translateX(-20px) scale(0.9); opacity:0.5; }
    100% { transform: translateY(0) translateX(0) scale(1); opacity:0.6; }
  }
  @keyframes fadeUp {
    from { opacity:0; transform:translateY(24px); }
    to { opacity:1; transform:translateY(0); }
  }
  @keyframes pulse-ring {
    0% { box-shadow: 0 0 0 0 ${theme.pulseRing}; }
    70% { box-shadow: 0 0 0 20px rgba(83,54,84,0); }
    100% { box-shadow: 0 0 0 0 rgba(83,54,84,0); }
  }
  @keyframes slideIn {
    from { opacity:0; transform: translateX(-16px); }
    to { opacity:1; transform: translateX(0); }
  }
  @keyframes notifSlide {
    0% { opacity:0; transform: translateX(-50%) translateY(-20px); }
    15% { opacity:1; transform: translateX(-50%) translateY(0); }
    85% { opacity:1; transform: translateX(-50%) translateY(0); }
    100% { opacity:0; transform: translateX(-50%) translateY(-20px); }
  }
  @keyframes shake {
    0%,100% { transform: translateX(0); }
    20% { transform: translateX(-8px); }
    40% { transform: translateX(8px); }
    60% { transform: translateX(-6px); }
    80% { transform: translateX(6px); }
  }
  .shake { animation: shake 0.4s ease; }
`;

const getBgGrid = (theme) => ({
  position: "absolute",
  inset: 0,
  backgroundImage: `linear-gradient(${theme.gridColor} 1px, transparent 1px), linear-gradient(90deg, ${theme.gridColor} 1px, transparent 1px)`,
  backgroundSize: "60px 60px",
  pointerEvents: "none",
});

const PARTICLES = [
  { width: 300, height: 300, top: "5%", left: "10%", animationDuration: "12s" },
  { width: 200, height: 200, top: "60%", left: "70%", animationDuration: "9s" },
  { width: 150, height: 150, top: "30%", left: "80%", animationDuration: "15s" },
  { width: 360, height: 360, top: "70%", left: "5%", animationDuration: "18s" },
  { width: 120, height: 120, top: "15%", left: "55%", animationDuration: "7s" },
];

const MAX_ATTACHMENTS = 5;

function FormErrorBanner({ message }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      style={{
        background: "rgba(239, 68, 68, 0.14)",
        border: "1px solid rgba(239, 68, 68, 0.55)",
        color: "#fca5a5",
        borderRadius: 12,
        padding: "12px 14px",
        fontSize: 16,
        lineHeight: 1.45,
        marginBottom: 16,
      }}
    >
      {message}
    </div>
  );
}

function EyeBtn({ show, onToggle, theme }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      style={{
        position: "absolute",
        right: 4,
        top: "50%",
        transform: "translateY(-50%)",
        background: "none",
        border: "none",
        cursor: "pointer",
        color: theme.mutedText,
        fontSize: 18,
        lineHeight: 1,
        minWidth: 44,
        minHeight: 44,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      aria-label={show ? "Hide password" : "Show password"}
    >
      {show ? "🙈" : "👁"}
    </button>
  );
}

function Notif({ msg, type, theme }) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        top: 20,
        left: "50%",
        transform: "translateX(-50%)",
        padding: "14px 24px",
        borderRadius: 16,
        color: "#fff",
        zIndex: 1400,
        maxWidth: "calc(100% - 32px)",
        fontFamily: "'Syne', sans-serif",
        fontWeight: 700,
        fontSize: 16,
        boxShadow: "0 16px 32px rgba(0,0,0,0.28)",
        animation: "notifSlide 3s ease forwards",
        background: type === "error" ? "#dc2626" : theme.accent,
      }}
    >
      {msg}
    </div>
  );
}

function SecureThumbnail({ noteId, attachmentId, filename }) {
  const [src, setSrc] = useState(null);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let active = true;
    let localUrl = null;
    setStatus("loading");
    const fetchImg = async () => {
      try {
        const res = await fetch(
          `${API_BASE}/api/notes/${noteId}/attachments/${attachmentId}`,
          { headers: { Authorization: `Bearer ${getToken()}` } }
        );
        if (!res.ok) throw new Error("Failed to load thumbnail");
        const blob = await res.blob();
        if (active) {
          localUrl = URL.createObjectURL(blob);
          setSrc(localUrl);
          setStatus("loaded");
        }
      } catch {
        if (active) setStatus("error");
      }
    };
    fetchImg();
    return () => {
      active = false;
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [noteId, attachmentId]);

  if (status === "loading") {
    return (
      <span aria-label={`Loading attachment ${filename || "image"}`} style={{ fontSize: 16 }}>
        ⏳
      </span>
    );
  }
  if (status === "error" || !src) {
    return (
      <span aria-label={`Unavailable attachment ${filename || "image"}`} style={{ fontSize: 16 }}>
        ⚠️
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={`Attachment thumbnail: ${filename || "uploaded note image"}`}
      style={{ width: "100%", height: "100%", objectFit: "cover" }}
    />
  );
}

function NoteCard({
  note,
  theme,
  books,
  handlePinNote,
  handleDeleteNote,
  deleteConfirmId,
  deletingNoteId,
  pinningNoteId,
  setSelectedNote,
}) {
  const isDeleting = deletingNoteId === note._id;
  const isPinning = pinningNoteId === note._id;

  return (
    <article
      style={{
        background: theme.cardBg,
        border: `1px solid ${note.isPinned ? theme.borderFocus : theme.border}`,
        borderRadius: 18,
        padding: 20,
        position: "relative",
        transition: "all 0.2s ease",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        minHeight: 190,
      }}
    >
      <div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginBottom: 10,
            alignItems: "flex-start",
            gap: 8,
          }}
        >
          <button
            type="button"
            onClick={() => setSelectedNote(note)}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              textAlign: "left",
              cursor: "pointer",
              minHeight: 44,
              flex: 1,
              fontFamily: "'Syne',sans-serif",
              color: theme.text,
              fontSize: 18,
              fontWeight: 700,
              overflow: "hidden",
              textOverflow: "ellipsis",
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
            }}
          >
            {note.title}
          </button>
          <button
            type="button"
            disabled={isPinning}
            aria-label={note.isPinned ? `Unpin ${note.title}` : `Pin ${note.title}`}
            onClick={() => handlePinNote(note._id, note.isPinned)}
            style={{
              background: theme.troughBg,
              border: `1px solid ${theme.border}`,
              borderRadius: 10,
              cursor: isPinning ? "wait" : "pointer",
              fontSize: 18,
              minWidth: 44,
              minHeight: 44,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              opacity: isPinning ? 0.6 : 1,
            }}
          >
            {isPinning ? "⏳" : note.isPinned ? "📌" : "📍"}
          </button>
        </div>

        <p
          onClick={() => setSelectedNote(note)}
          style={{
            color: theme.mutedText,
            fontSize: 16,
            lineHeight: 1.5,
            whiteSpace: "pre-wrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            display: "-webkit-box",
            WebkitLineClamp: 3,
            WebkitBoxOrient: "vertical",
            margin: 0,
            cursor: "pointer",
          }}
        >
          {note.content}
        </p>

        {note.attachments && note.attachments.length > 0 && (
          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            {note.attachments.map((att) => {
              const isImage = att.mimetype.startsWith("image/");
              return (
                <div
                  key={att._id}
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 8,
                    border: `1px solid ${theme.border}`,
                    background: theme.innerCard,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 18,
                    overflow: "hidden",
                  }}
                  title={att.filename}
                >
                  {isImage ? (
                    <SecureThumbnail
                      noteId={note._id}
                      attachmentId={att._id}
                      filename={att.filename}
                    />
                  ) : (
                    <span aria-label={`PDF attachment: ${att.filename}`}>📄</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div
        style={{
          marginTop: 18,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <span
          style={{
            fontSize: 16,
            color: theme.accent,
            fontWeight: 700,
            background: theme.troughBg,
            padding: "6px 12px",
            borderRadius: 8,
          }}
        >
          {books.find((b) => b._id === note.bookId)?.name || "Unassigned"}
        </span>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={() => setSelectedNote(note)}
            style={{
              background: theme.troughBg,
              border: `1px solid ${theme.border}`,
              color: theme.text,
              cursor: "pointer",
              fontSize: 16,
              fontWeight: 600,
              minHeight: 44,
              padding: "8px 14px",
              borderRadius: 10,
            }}
          >
            Open
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => handleDeleteNote(note._id)}
            style={{
              background:
                deleteConfirmId === note._id
                  ? "#dc2626"
                  : "rgba(239,68,68,0.12)",
              border: "1px solid rgba(239,68,68,0.3)",
              color: deleteConfirmId === note._id ? "#fff" : "#f87171",
              cursor: isDeleting ? "wait" : "pointer",
              fontSize: 16,
              fontWeight: 600,
              minHeight: 44,
              padding: "8px 14px",
              borderRadius: 10,
            }}
          >
            {isDeleting
              ? "Deleting..."
              : deleteConfirmId === note._id
              ? "Confirm?"
              : "Delete"}
          </button>
        </div>
      </div>
    </article>
  );
}

function NoteDetailModal({ note, theme, books, onClose, onSave, onDelete }) {
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [bookId, setBookId] = useState(note.bookId || "");
  const [existingAttachments] = useState(note.attachments || []);
  const [newAttachments, setNewAttachments] = useState([]);
  const [deletedIds, setDeletedIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [modalError, setModalError] = useState("");

  const [activeMedia, setActiveMedia] = useState(null);
  const [loadingMedia, setLoadingMedia] = useState(false);

  const handleOpenAttachment = async (att) => {
    setModalError("");
    setLoadingMedia(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/notes/${note._id}/attachments/${att._id}`,
        { headers: { Authorization: `Bearer ${getToken()}` } }
      );
      if (!res.ok) throw new Error("Failed to load attachment");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setActiveMedia({
        type: att.mimetype.startsWith("image/") ? "image" : "pdf",
        url,
        name: att.filename,
      });
    } catch (err) {
      setModalError(err.message || "Could not open attachment.");
    } finally {
      setLoadingMedia(false);
    }
  };

  useEffect(() => {
    return () => {
      if (activeMedia && activeMedia.url) {
        URL.revokeObjectURL(activeMedia.url);
      }
    };
  }, [activeMedia]);

  const handleSave = async () => {
    setModalError("");
    if (!title.trim() || !content.trim()) {
      setModalError("Title and content cannot be empty.");
      return;
    }
    setSaving(true);
    try {
      const compressed = await compressAttachments(newAttachments);
      const fd = new FormData();
      fd.append("title", title.trim());
      fd.append("content", content.trim());
      fd.append("bookId", bookId || "");
      if (deletedIds.length > 0) {
        fd.append("deleteAttachments", JSON.stringify(deletedIds));
      }
      compressed.forEach((f) => fd.append("attachments", f));
      await onSave(note._id, fd);
    } catch (err) {
      setModalError(err.message || "Failed to update note.");
    } finally {
      setSaving(false);
    }
  };

  const handleModalDelete = async () => {
    if (!deleteConfirm) {
      setDeleteConfirm(true);
      setTimeout(() => setDeleteConfirm(false), 3500);
      return;
    }
    setDeleting(true);
    setModalError("");
    try {
      await onDelete(note._id);
    } catch (err) {
      setModalError(err.message || "Failed to delete note.");
      setDeleting(false);
    }
  };

  const isImage = (mime) => mime.startsWith("image/");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="note-detail-heading"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.68)",
        backdropFilter: "blur(12px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1100,
        animation: "fadeUp 0.25s ease",
        padding: 12,
      }}
    >
      <div
        style={{
          background: theme.cardBg,
          border: `1px solid ${theme.border}`,
          width: "100%",
          maxWidth: 840,
          borderRadius: 24,
          display: "flex",
          flexDirection: "column",
          maxHeight: "92vh",
          overflow: "hidden",
          boxShadow: "0 24px 64px rgba(0,0,0,0.45)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "16px 20px",
            borderBottom: `1px solid ${theme.border}`,
          }}
        >
          <span
            id="note-detail-heading"
            style={{
              fontFamily: "'Syne',sans-serif",
              fontWeight: 800,
              color: theme.text,
              fontSize: 20,
            }}
          >
            Note Details
          </span>
          <button
            type="button"
            aria-label="Close note details"
            onClick={onClose}
            style={{
              background: theme.troughBg,
              border: `1px solid ${theme.border}`,
              borderRadius: 10,
              color: theme.text,
              fontSize: 18,
              cursor: "pointer",
              minWidth: 44,
              minHeight: 44,
            }}
          >
            ✕
          </button>
        </div>

        <div
          className="nn-note-modal-grid"
          style={{ padding: 24, overflowY: "auto", flex: 1, minHeight: 0 }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <FormErrorBanner message={modalError} />
            <div>
              <label
                htmlFor="modal-note-title"
                style={{
                  display: "block",
                  color: theme.mutedText,
                  fontSize: 16,
                  fontWeight: 700,
                  marginBottom: 6,
                }}
              >
                Title
              </label>
              <input
                id="modal-note-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{
                  width: "100%",
                  minHeight: 44,
                  padding: "12px 14px",
                  borderRadius: 10,
                  background: theme.inputBg,
                  border: `1px solid ${theme.border}`,
                  color: theme.text,
                  fontSize: 16,
                  fontWeight: 700,
                  outline: "none",
                }}
              />
            </div>
            <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
              <label
                htmlFor="modal-note-content"
                style={{
                  display: "block",
                  color: theme.mutedText,
                  fontSize: 16,
                  fontWeight: 700,
                  marginBottom: 6,
                }}
              >
                Content
              </label>
              <textarea
                id="modal-note-content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                style={{
                  width: "100%",
                  flex: 1,
                  padding: "12px 14px",
                  borderRadius: 10,
                  background: theme.inputBg,
                  border: `1px solid ${theme.border}`,
                  color: theme.text,
                  fontSize: 16,
                  outline: "none",
                  resize: "vertical",
                  minHeight: 180,
                  fontFamily: "'DM Sans', sans-serif",
                }}
              />
            </div>
            <div>
              <label
                htmlFor="modal-note-book"
                style={{
                  display: "block",
                  color: theme.mutedText,
                  fontSize: 16,
                  fontWeight: 700,
                  marginBottom: 6,
                }}
              >
                Book Folder
              </label>
              <select
                id="modal-note-book"
                value={bookId}
                onChange={(e) => setBookId(e.target.value)}
                style={{
                  width: "100%",
                  minHeight: 44,
                  padding: "10px 14px",
                  borderRadius: 10,
                  background: theme.inputBg,
                  border: `1px solid ${theme.border}`,
                  color: theme.text,
                  fontSize: 16,
                  outline: "none",
                }}
              >
                <option value="" style={{ background: theme.bg, color: theme.text }}>
                  Unassigned Book Folder
                </option>
                {books.map((b) => (
                  <option
                    key={b._id}
                    value={b._id}
                    style={{ background: theme.bg, color: theme.text }}
                  >
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div>
              <p
                style={{
                  color: theme.mutedText,
                  fontSize: 16,
                  fontWeight: 700,
                  marginBottom: 8,
                }}
              >
                Attachments
              </p>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  maxHeight: 200,
                  overflowY: "auto",
                  marginBottom: 14,
                }}
              >
                {existingAttachments
                  .filter((att) => !deletedIds.includes(att._id))
                  .map((att) => (
                    <div
                      key={att._id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        background: theme.troughBg,
                        border: `1px solid ${theme.border}`,
                        padding: "6px 10px",
                        borderRadius: 12,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenAttachment(att)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          cursor: "pointer",
                          background: "none",
                          border: "none",
                          color: theme.text,
                          fontSize: 16,
                          fontWeight: 600,
                          minHeight: 44,
                          flex: 1,
                          textAlign: "left",
                          overflow: "hidden",
                        }}
                      >
                        <span aria-hidden="true">
                          {isImage(att.mimetype) ? "🖼️" : "📄"}
                        </span>
                        <span
                          style={{
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {att.filename}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeletedIds((prev) => [...prev, att._id])
                        }
                        aria-label={`Remove attachment ${att.filename}`}
                        style={{
                          background: "none",
                          border: "none",
                          color: "#f87171",
                          cursor: "pointer",
                          fontSize: 16,
                          minWidth: 44,
                          minHeight: 44,
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                {existingAttachments.filter(
                  (att) => !deletedIds.includes(att._id)
                ).length === 0 && (
                  <p style={{ color: theme.mutedText, fontSize: 16 }}>
                    No attachments saved yet.
                  </p>
                )}
              </div>

              <label
                style={{
                  padding: "12px 16px",
                  minHeight: 44,
                  borderRadius: 10,
                  border: `1px dashed ${theme.border}`,
                  background: theme.innerCard,
                  color: theme.text,
                  cursor: "pointer",
                  fontSize: 16,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                📁 Select images or PDFs (auto-compresses &gt; 200KB)
                <input
                  type="file"
                  multiple
                  accept="image/*,application/pdf"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    setNewAttachments((prev) => {
                      const combined = [...prev, ...files];
                      const activeCount =
                        existingAttachments.length - deletedIds.length;
                      if (activeCount + combined.length > MAX_ATTACHMENTS) {
                        setModalError(
                          `Maximum ${MAX_ATTACHMENTS} total attachments allowed.`
                        );
                        return prev;
                      }
                      setModalError("");
                      return combined;
                    });
                  }}
                />
              </label>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  marginTop: 10,
                }}
              >
                {newAttachments.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      background: theme.troughBg,
                      border: `1px solid ${theme.border}`,
                      padding: "4px 8px",
                      borderRadius: 8,
                      fontSize: 16,
                    }}
                  >
                    <span aria-hidden="true">
                      {file.type.startsWith("image/") ? "🖼️" : "📄"}
                    </span>
                    <span
                      style={{
                        maxWidth: 140,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        color: theme.text,
                      }}
                    >
                      {file.name}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove pending file ${file.name}`}
                      onClick={() =>
                        setNewAttachments((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      style={{
                        background: "none",
                        border: "none",
                        color: "#f87171",
                        cursor: "pointer",
                        fontSize: 16,
                        minWidth: 44,
                        minHeight: 44,
                      }}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            padding: "16px 20px",
            borderTop: `1px solid ${theme.border}`,
            background: theme.innerCard,
          }}
        >
          <button
            type="button"
            disabled={deleting}
            onClick={handleModalDelete}
            style={{
              padding: "10px 18px",
              minHeight: 44,
              borderRadius: 10,
              border: "none",
              background: deleteConfirm ? "#dc2626" : "rgba(239,68,68,0.14)",
              color: deleteConfirm ? "#fff" : "#f87171",
              cursor: deleting ? "wait" : "pointer",
              fontSize: 16,
              fontWeight: 700,
            }}
          >
            {deleting
              ? "Deleting..."
              : deleteConfirm
              ? "Confirm Delete?"
              : "Delete Note"}
          </button>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: "10px 18px",
                minHeight: 44,
                borderRadius: 10,
                border: `1px solid ${theme.border}`,
                background: "transparent",
                color: theme.text,
                cursor: "pointer",
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              style={{
                padding: "10px 22px",
                minHeight: 44,
                borderRadius: 10,
                border: "none",
                background: theme.accent,
                color: "#fff",
                cursor: saving ? "wait" : "pointer",
                fontSize: 16,
                fontWeight: 700,
                opacity: saving ? 0.75 : 1,
                boxShadow: `0 4px 12px ${theme.accentGlow}`,
              }}
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      </div>

      {activeMedia && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Attachment preview: ${activeMedia.name}`}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.88)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1200,
            padding: 16,
          }}
        >
          <div
            style={{
              position: "absolute",
              top: 16,
              right: 16,
              display: "flex",
              gap: 10,
              alignItems: "center",
            }}
          >
            <a
              href={activeMedia.url}
              download={activeMedia.name}
              style={{
                color: "#fff",
                textDecoration: "none",
                background: theme.accent,
                padding: "10px 16px",
                minHeight: 44,
                display: "inline-flex",
                alignItems: "center",
                borderRadius: 10,
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              📥 Download
            </a>
            <button
              type="button"
              aria-label="Close attachment preview"
              onClick={() => setActiveMedia(null)}
              style={{
                background: "rgba(255,255,255,0.14)",
                border: "none",
                color: "#fff",
                borderRadius: "50%",
                minWidth: 44,
                minHeight: 44,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                fontSize: 18,
              }}
            >
              ✕
            </button>
          </div>

          <div
            style={{
              width: "100%",
              maxWidth: 900,
              height: "78vh",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {activeMedia.type === "image" ? (
              <img
                src={activeMedia.url}
                alt={`Full attachment preview: ${activeMedia.name}`}
                style={{
                  maxWidth: "100%",
                  maxHeight: "100%",
                  objectFit: "contain",
                  borderRadius: 8,
                }}
              />
            ) : (
              <iframe
                src={activeMedia.url}
                title={`PDF preview: ${activeMedia.name}`}
                width="100%"
                height="100%"
                style={{ border: "none", borderRadius: 8, background: "#fff" }}
              />
            )}
          </div>
        </div>
      )}

      {loadingMedia && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1180,
          }}
        >
          <div
            style={{
              padding: "18px 28px",
              background: theme.cardBg,
              border: `1px solid ${theme.border}`,
              borderRadius: 16,
              color: theme.text,
              fontWeight: 700,
              fontSize: 16,
            }}
          >
            Decrypting attachment...
          </div>
        </div>
      )}
    </div>
  );
}

export default function NeuroNote() {
  const [pathname, setPathname] = useState(() =>
    normalizePath(typeof window !== "undefined" ? window.location.pathname : "/")
  );

  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem("nn_dark_mode");
    return saved !== null ? JSON.parse(saved) : true;
  });

  const [cookieConsent, setCookieConsent] = useState(() =>
    localStorage.getItem("nn_cookie_consent")
  );

  const [selectedNote, setSelectedNote] = useState(null);
  const [thankYouInfo, setThankYouInfo] = useState({
    type: "general",
    title: "Request Confirmed",
    message: "Your submission has been received.",
    returnPath: "/",
    returnLabel: "Return to Home",
  });

  // Auth form states
  const [emailInput, setEmailInput] = useState("");
  const [userName, setUserName] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [pwInput, setPwInput] = useState("");
  const [confirmPwInput, setConfirmPwInput] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [phoneConsent, setPhoneConsent] = useState(false);
  const [analyticsOptIn, setAnalyticsOptIn] = useState(false);
  const [ageCategory, setAgeCategory] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [guardianRelationship, setGuardianRelationship] = useState("parent");
  const [guardianVerifyId, setGuardianVerifyId] = useState("");
  const [guardianVerifyEmail, setGuardianVerifyEmail] = useState("");
  const [guardianOtp, setGuardianOtp] = useState("");
  const [guardianVerifyError, setGuardianVerifyError] = useState("");
  const [verifyingGuardian, setVerifyingGuardian] = useState(false);
  const [signupError, setSignupError] = useState("");
  const [registering, setRegistering] = useState(false);
  const [userRole, setUserRole] = useState("user");

  const [unlockInput, setUnlockInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  // Contact & DPDP grievance states
  const [contactMode, setContactMode] = useState("support");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactSubject, setContactSubject] = useState("General Inquiry");
  const [contactMessage, setContactMessage] = useState("");
  const [contactError, setContactError] = useState("");
  const [sendingContact, setSendingContact] = useState(false);
  const [trackReqId, setTrackReqId] = useState("");
  const [trackEmail, setTrackEmail] = useState("");
  const [trackResult, setTrackResult] = useState(null);
  const [trackError, setTrackError] = useState("");
  const [trackingReq, setTrackingReq] = useState(false);

  // Workspace states
  const [notes, setNotes] = useState([]);
  const [books, setBooks] = useState([]);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [workspaceLoadError, setWorkspaceLoadError] = useState("");
  const [activeTab, setActiveTab] = useState("add");

  // Add note form
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteBookId, setNoteBookId] = useState("");
  const [noteAttachments, setNoteAttachments] = useState([]);
  const [addNoteError, setAddNoteError] = useState("");
  const [uploadingFile, setUploadingFile] = useState(false);

  // Book workspace states
  const [activeBookId, setActiveBookId] = useState(null);
  const [bookNoteTitle, setBookNoteTitle] = useState("");
  const [bookNoteContent, setBookNoteContent] = useState("");
  const [bookNoteAttachments, setBookNoteAttachments] = useState([]);
  const [bookNoteError, setBookNoteError] = useState("");
  const [uploadingBookNoteFile, setUploadingBookNoteFile] = useState(false);

  const [newBookName, setNewBookName] = useState("");
  const [newBookDesc, setNewBookDesc] = useState("");
  const [showNewBookForm, setShowNewBookForm] = useState(false);
  const [createBookError, setCreateBookError] = useState("");
  const [creatingBook, setCreatingBook] = useState(false);
  const [deletingBookId, setDeletingBookId] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [notification, setNotification] = useState("");
  const [notifType, setNotifType] = useState("success");

  // Profile modal states
  const [showDashboard, setShowDashboard] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [profileError, setProfileError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [changePwOld, setChangePwOld] = useState("");
  const [changePwNew, setChangePwNew] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [dashTab, setDashTab] = useState("profile");
  const [deleteAccountConfirm, setDeleteAccountConfirm] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  // UI toggles
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [showUnlockPw, setShowUnlockPw] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [deletingNoteId, setDeletingNoteId] = useState(null);
  const [pinningNoteId, setPinningNoteId] = useState(null);
  const [legalModalKey, setLegalModalKey] = useState(null);

  const navigate = useCallback((toPath) => {
    const target = normalizePath(toPath);
    if (typeof window !== "undefined") {
      if (normalizePath(window.location.pathname) !== target) {
        window.history.pushState({}, "", target);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    setPathname(target);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPathname(normalizePath(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    applyRouteMeta(pathname);
    trackPageView(pathname);
  }, [pathname]);

  useEffect(() => {
    if (cookieConsent === "accepted") {
      loadPlausibleScript();
    } else {
      unloadPlausibleScript();
    }
  }, [cookieConsent]);

  useEffect(() => {
    localStorage.setItem("nn_dark_mode", JSON.stringify(isDarkMode));
  }, [isDarkMode]);

  const handleAcceptCookies = () => {
    localStorage.setItem("nn_cookie_consent", "accepted");
    setCookieConsent("accepted");
    loadPlausibleScript();
    trackPageView(pathname);
  };

  const handleRejectCookies = () => {
    localStorage.setItem("nn_cookie_consent", "rejected");
    setCookieConsent("rejected");
    unloadPlausibleScript();
  };

  const handleResetConsent = () => {
    localStorage.removeItem("nn_cookie_consent");
    setCookieConsent(null);
    unloadPlausibleScript();
  };

  const theme = isDarkMode
    ? {
        bg: "#000000",
        cardBg: "rgba(15,12,20,0.92)",
        innerCard: "rgba(83,36,84,0.08)",
        navBg: "rgba(10,10,12,0.96)",
        troughBg: "rgba(83,54,84,0.12)",
        text: "#f1f5f9",
        mutedText: "#cbd5e1",
        accent: "#6d466e",
        accentGlow: "rgba(109,70,110,0.45)",
        border: "rgba(148,116,150,0.3)",
        borderFocus: "rgba(196,158,198,0.8)",
        inputBg: "rgba(83,54,84,0.14)",
        gridColor: "rgba(83,54,84,0.07)",
        pulseRing: "rgba(109,70,110,0.4)",
        titleGrad: "linear-gradient(135deg,#fff 30%,#c7abc8 70%,#8c5e8e 100%)",
        homeGrad: "linear-gradient(135deg,#000000 0%,#180e1a 50%,#000000 100%)",
      }
    : {
        bg: "#E9E6D7",
        cardBg: "rgba(255,255,255,0.92)",
        innerCard: "rgba(83,54,84,0.05)",
        navBg: "rgba(233,230,215,0.96)",
        troughBg: "rgba(83,54,84,0.08)",
        text: "#241225",
        mutedText: "#473f48",
        accent: "#533654",
        accentGlow: "rgba(83,54,84,0.25)",
        border: "rgba(83,54,84,0.25)",
        borderFocus: "rgba(83,54,84,0.65)",
        inputBg: "rgba(255,255,255,0.85)",
        gridColor: "rgba(83,54,84,0.05)",
        pulseRing: "rgba(83,54,84,0.25)",
        titleGrad: "linear-gradient(135deg,#533654 0%,#241225 100%)",
        homeGrad: "linear-gradient(135deg,#E9E6D7 0%,#f5f3eb 50%,#dedbca 100%)",
      };

  const showNotif = (msg, type = "success") => {
    setNotification(msg);
    setNotifType(type);
    setTimeout(() => setNotification(""), 3000);
  };

  const loadWorkspaceData = useCallback(async () => {
    if (!getToken()) return;
    setLoadingNotes(true);
    setWorkspaceLoadError("");
    try {
      const [meData, notesData, booksData] = await Promise.all([
        api.getMe().catch(() => null),
        api.getNotes(),
        api.getBooks(),
      ]);
      if (meData && meData._id) {
        setUserName(meData.name || "");
        setUserEmail(meData.email || "");
        setEditName(meData.name || "");
        setEditEmail(meData.email || "");
        setUserRole(meData.role || "user");
      }
      if (Array.isArray(notesData) && notesData.length === 0) {
        const fd = new FormData();
        fd.append("title", "Welcome to NeuroNote ⚡");
        fd.append(
          "content",
          "Start capturing your thoughts. Your ideas deserve to be remembered!"
        );
        fd.append("tags", JSON.stringify([]));
        fd.append("isPinned", "false");
        const welcome = await api.createNote(fd);
        setNotes([welcome]);
      } else {
        setNotes(Array.isArray(notesData) ? notesData : []);
      }
      setBooks(Array.isArray(booksData) ? booksData : []);
    } catch (err) {
      setWorkspaceLoadError(
        err.message || "Could not load your workspace. Check your connection and retry."
      );
    } finally {
      setLoadingNotes(false);
    }
  }, []);

  useEffect(() => {
    if (pathname === ROUTES.WORKSPACE) {
      loadWorkspaceData();
    }
  }, [pathname, loadWorkspaceData]);

  useEffect(() => {
    if (pathname === ROUTES.LOGIN || pathname === ROUTES.SIGNUP || pathname === ROUTES.HOME) {
      setSignupError("");
      setLoginError("");
    }
  }, [pathname]);

  const openThankYou = (info) => {
    setThankYouInfo(info);
    navigate(ROUTES.THANK_YOU);
  };

  const handleRegister = async (e) => {
    if (e) e.preventDefault();
    setSignupError("");
    const trimmedName = nameInput.trim();
    const trimmedEmail = emailInput.trim().toLowerCase();
    if (!trimmedName || !trimmedEmail || !pwInput) {
      setSignupError("Please fill in your name, email, and password.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setSignupError("Please enter a valid email address.");
      return;
    }
    if (pwInput.length < 8 || pwInput.length > 72) {
      setSignupError("Password must be between 8 and 72 characters.");
      return;
    }
    if (pwInput !== confirmPwInput) {
      setSignupError("Passwords do not match.");
      return;
    }
    if (!ageCategory) {
      setSignupError("Please select your age category for DPDP Rule 10 compliance.");
      return;
    }
    if (ageCategory === "minor_under_18") {
      if (!guardianName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail.trim())) {
        setSignupError("Parent or lawful guardian name and valid email are required for users under 18.");
        return;
      }
    }
    if (!acceptTerms) {
      setSignupError("Please give explicit consent and accept the Terms & Privacy Notice.");
      return;
    }

    setRegistering(true);
    try {
      const data = await api.register({
        name: trimmedName,
        email: trimmedEmail,
        password: pwInput,
        ageCategory,
        consentCore: acceptTerms,
        consentSms: phoneConsent,
        consentAnalytics: analyticsOptIn,
        ...(ageCategory === "minor_under_18"
          ? {
              guardianName: guardianName.trim(),
              guardianEmail: guardianEmail.trim().toLowerCase(),
              guardianRelationship,
            }
          : {}),
      });
      if (analyticsOptIn) {
        localStorage.setItem("nn_cookie_consent", "accepted");
        setCookieConsent("accepted");
        loadPlausibleScript();
      }
      trackFormSubmit("signup");
      if (data.requiresGuardianConsent) {
        setGuardianVerifyId(data.guardianVerificationId || "");
        setGuardianVerifyEmail(trimmedEmail);
        navigate(ROUTES.GUARDIAN_VERIFY);
      } else if (data.token) {
        saveToken(data.token);
        setUserName(data.name || trimmedName);
        setUserEmail(data.email || trimmedEmail);
        setEditName(data.name || trimmedName);
        setEditEmail(data.email || trimmedEmail);
        setUserRole(data.role || "user");
        openThankYou({
          type: "signup",
          title: "Welcome to NeuroNote!",
          message:
            "Your encrypted workspace is ready. Continue to start capturing notes and organizing Books.",
          returnPath: ROUTES.WORKSPACE,
          returnLabel: "Open Workspace →",
        });
      } else {
        openThankYou({
          type: "signup",
          title: "Account Created!",
          message:
            data.message ||
            "Please check your email inbox to verify your address before signing in.",
          returnPath: ROUTES.LOGIN,
          returnLabel: "Go to Sign In →",
        });
      }
      setNameInput("");
      setEmailInput("");
      setPwInput("");
      setConfirmPwInput("");
      setAcceptTerms(false);
      setPhoneConsent(false);
      setAnalyticsOptIn(false);
    } catch (err) {
      setSignupError(err.message || "Registration failed. Please try again.");
    } finally {
      setRegistering(false);
    }
  };

  const handleGuardianVerifySubmit = async (e) => {
    if (e) e.preventDefault();
    setGuardianVerifyError("");
    if (!guardianOtp.trim() || guardianOtp.trim().length !== 6) {
      setGuardianVerifyError("Enter the 6-digit parent/guardian verification code.");
      return;
    }
    setVerifyingGuardian(true);
    try {
      const data = await api.dpdpVerifyGuardian({
        guardianVerificationId: guardianVerifyId || undefined,
        email: guardianVerifyEmail.trim().toLowerCase() || undefined,
        otpCode: guardianOtp.trim(),
      });
      trackFormSubmit("guardian_verify");
      setGuardianOtp("");
      openThankYou({
        type: "guardian_verify",
        title: "Guardian Consent Verified",
        message: data.message || "Guardian verification succeeded.",
        returnPath: ROUTES.LOGIN,
        returnLabel: "Go to Sign In →",
      });
    } catch (err) {
      setGuardianVerifyError(err.message || "Could not verify guardian code.");
    } finally {
      setVerifyingGuardian(false);
    }
  };

  const handleLogin = async (e) => {
    if (e) e.preventDefault();
    setLoginError("");
    const trimmedEmail = unlockInput.trim().toLowerCase();
    if (!trimmedEmail || !pwInput) {
      setShakeKey((k) => k + 1);
      setLoginError("Please enter both your email and password.");
      return;
    }
    setLoggingIn(true);
    try {
      const data = await api.login({ email: trimmedEmail, password: pwInput });
      trackFormSubmit("login");
      saveToken(data.token);
      setUserName(data.name);
      setUserEmail(data.email);
      setEditName(data.name);
      setEditEmail(data.email);
      setUserRole(data.role || "user");
      setPwInput("");
      setUnlockInput("");
      navigate(ROUTES.WORKSPACE);
    } catch (err) {
      setShakeKey((k) => k + 1);
      if (err.data?.requiresGuardianConsent) {
        setGuardianVerifyEmail(trimmedEmail);
      }
      setLoginError(err.message || "Invalid email or password.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleContactSubmit = async (e) => {
    if (e) e.preventDefault();
    setContactError("");
    const cleanName = contactName.trim();
    const cleanEmail = contactEmail.trim().toLowerCase();
    const cleanMessage = contactMessage.trim();

    if (!cleanName) {
      setContactError("Please enter your name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setContactError("Please enter a valid email address.");
      return;
    }
    if (cleanMessage.length < 10) {
      setContactError("Message must be at least 10 characters.");
      return;
    }

    setSendingContact(true);
    try {
      const data = await api.contact({
        name: cleanName,
        email: cleanEmail,
        subject: contactSubject.trim() || "General Inquiry",
        message: cleanMessage,
      });
      trackFormSubmit("contact");
      setContactName("");
      setContactEmail("");
      setContactMessage("");
      openThankYou({
        type: "contact",
        title: "Message Received!",
        message:
          data.message ||
          `Thanks for reaching out. We will reply to ${cleanEmail} from ${CONTACT_EMAIL}.`,
        returnPath: ROUTES.HOME,
        returnLabel: "Back to Home →",
      });
    } catch (err) {
      setContactError(
        err.message ||
          `Could not send message right now. You can email ${CONTACT_EMAIL} directly.`
      );
    } finally {
      setSendingContact(false);
    }
  };

  const handleLogout = () => {
    clearToken();
    setNotes([]);
    setBooks([]);
    setSelectedNote(null);
    navigate(ROUTES.HOME);
  };

  const handleUpdateProfile = async (e) => {
    if (e) e.preventDefault();
    setProfileError("");
    if (!editName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editEmail.trim())) {
      setProfileError("Enter a valid name and email address.");
      return;
    }
    setSavingProfile(true);
    try {
      const data = await api.updateProfile({
        name: editName.trim(),
        email: editEmail.trim().toLowerCase(),
      });
      trackFormSubmit("update_profile");
      setUserName(data.name);
      setUserEmail(data.email);
      setShowDashboard(false);
      openThankYou({
        type: "profile",
        title: "Profile Updated!",
        message: "Your NeuroNote account details have been saved.",
        returnPath: ROUTES.WORKSPACE,
        returnLabel: "Back to Workspace →",
      });
    } catch (err) {
      setProfileError(err.message || "Could not update profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    if (e) e.preventDefault();
    setPasswordError("");
    if (!changePwOld || !changePwNew) {
      setPasswordError("Fill in both current and new password.");
      return;
    }
    if (changePwNew.length < 8 || changePwNew.length > 72) {
      setPasswordError("New password must be between 8 and 72 characters.");
      return;
    }
    setChangingPassword(true);
    try {
      await api.changePassword({
        oldPassword: changePwOld,
        newPassword: changePwNew,
      });
      trackFormSubmit("change_password");
      setChangePwOld("");
      setChangePwNew("");
      setShowDashboard(false);
      openThankYou({
        type: "password",
        title: "Password Changed!",
        message: "Your password has been updated securely.",
        returnPath: ROUTES.WORKSPACE,
        returnLabel: "Back to Workspace →",
      });
    } catch (err) {
      setPasswordError(err.message || "Failed to change password.");
    } finally {
      setChangingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!deleteAccountConfirm) {
      setDeleteAccountConfirm(true);
      return;
    }
    setDeletingAccount(true);
    setProfileError("");
    try {
      await api.deleteAccount();
      clearToken();
      setNotes([]);
      setBooks([]);
      setShowDashboard(false);
      openThankYou({
        type: "account_deleted",
        title: "Account Deleted",
        message: "Your account, notes, Books, and attachments have been permanently removed.",
        returnPath: ROUTES.HOME,
        returnLabel: "Return to Home →",
      });
    } catch (err) {
      setProfileError(err.message || "Failed to delete account.");
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleAddNote = async (e) => {
    if (e) e.preventDefault();
    setAddNoteError("");
    if (!noteTitle.trim() || !noteContent.trim()) {
      setAddNoteError("Please fill in both note title and content.");
      return;
    }
    if (noteAttachments.length > MAX_ATTACHMENTS) {
      setAddNoteError(`Maximum ${MAX_ATTACHMENTS} attachments allowed.`);
      return;
    }
    setUploadingFile(true);
    try {
      const compressedFiles = await compressAttachments(noteAttachments);
      const fd = new FormData();
      fd.append("title", noteTitle.trim());
      fd.append("content", noteContent.trim());
      fd.append("tags", JSON.stringify([]));
      fd.append("isPinned", "false");
      if (noteBookId) fd.append("bookId", String(noteBookId));
      compressedFiles.forEach((f) => fd.append("attachments", f));

      const newNote = await api.createNote(fd);
      trackFormSubmit("create_note");
      setNotes((prev) => [newNote, ...prev]);
      setNoteTitle("");
      setNoteContent("");
      setNoteBookId("");
      setNoteAttachments([]);
      setActiveTab("list");
      openThankYou({
        type: "create_note",
        title: "Note Saved!",
        message: `"${newNote.title}" is now stored in your workspace.`,
        returnPath: ROUTES.WORKSPACE,
        returnLabel: "View Your Notes →",
      });
    } catch (err) {
      setAddNoteError(err.message || "Failed to save note. Please try again.");
    } finally {
      setUploadingFile(false);
    }
  };

  const handleDeleteNote = async (id) => {
    if (deleteConfirmId !== id) {
      setDeleteConfirmId(id);
      setTimeout(
        () => setDeleteConfirmId((prev) => (prev === id ? null : prev)),
        3500
      );
      return;
    }
    setDeletingNoteId(id);
    try {
      await api.deleteNote(id);
      setNotes((prev) => prev.filter((n) => n._id !== id));
      setDeleteConfirmId(null);
      showNotif("Note deleted.");
    } catch (err) {
      showNotif(err.message || "Failed to delete note.", "error");
    } finally {
      setDeletingNoteId(null);
    }
  };

  const handleSaveDetailedNote = async (id, formData) => {
    const updated = await api.updateNote(id, formData);
    trackFormSubmit("update_note");
    setNotes((prev) => prev.map((n) => (n._id === id ? updated : n)));
    setSelectedNote(null);
    openThankYou({
      type: "update_note",
      title: "Changes Saved!",
      message: `"${updated.title}" has been updated.`,
      returnPath: ROUTES.WORKSPACE,
      returnLabel: "Back to Workspace →",
    });
  };

  const handleDeleteDetailedNote = async (id) => {
    await api.deleteNote(id);
    setNotes((prev) => prev.filter((n) => n._id !== id));
    setSelectedNote(null);
    showNotif("Note deleted.");
  };

  const handleAddNoteToBook = async (e) => {
    if (e) e.preventDefault();
    setBookNoteError("");
    if (!bookNoteTitle.trim() || !bookNoteContent.trim()) {
      setBookNoteError("Please enter both title and content.");
      return;
    }
    setUploadingBookNoteFile(true);
    try {
      const compressed = await compressAttachments(bookNoteAttachments);
      const fd = new FormData();
      fd.append("title", bookNoteTitle.trim());
      fd.append("content", bookNoteContent.trim());
      fd.append("tags", JSON.stringify([]));
      fd.append("isPinned", "false");
      fd.append("bookId", String(activeBookId));
      compressed.forEach((f) => fd.append("attachments", f));

      const newNote = await api.createNote(fd);
      trackFormSubmit("create_book_note");
      setNotes((prev) => [newNote, ...prev]);
      setBookNoteTitle("");
      setBookNoteContent("");
      setBookNoteAttachments([]);
      openThankYou({
        type: "create_note",
        title: "Added to Book!",
        message: `"${newNote.title}" has been saved in your Book.`,
        returnPath: ROUTES.WORKSPACE,
        returnLabel: "Back to Book →",
      });
    } catch (err) {
      setBookNoteError(err.message || "Failed to save note to Book.");
    } finally {
      setUploadingBookNoteFile(false);
    }
  };

  const handlePinNote = async (id, currentlyPinned) => {
    setPinningNoteId(id);
    try {
      await api.updateNote(id, { isPinned: !currentlyPinned });
      setNotes((prev) =>
        prev.map((n) =>
          n._id === id ? { ...n, isPinned: !currentlyPinned } : n
        )
      );
      showNotif(currentlyPinned ? "Note unpinned." : "Note pinned 📌");
    } catch (err) {
      showNotif(err.message || "Could not update pin state.", "error");
    } finally {
      setPinningNoteId(null);
    }
  };

  const handleCreateBook = async (e) => {
    if (e) e.preventDefault();
    setCreateBookError("");
    if (!newBookName.trim()) {
      setCreateBookError("Please enter a Book title.");
      return;
    }
    setCreatingBook(true);
    try {
      const colorObj = BOOK_COLORS[books.length % BOOK_COLORS.length];
      const newBook = await api.createBook({
        name: newBookName.trim(),
        desc: newBookDesc.trim(),
        color: colorObj.icon,
      });
      trackFormSubmit("create_book");
      setBooks((prev) => [newBook, ...prev]);
      setNewBookName("");
      setNewBookDesc("");
      setShowNewBookForm(false);
      openThankYou({
        type: "create_book",
        title: "Book Created!",
        message: `"${newBook.name}" is ready for your notes.`,
        returnPath: ROUTES.WORKSPACE,
        returnLabel: "Back to Books →",
      });
    } catch (err) {
      setCreateBookError(err.message || "Failed to create Book.");
    } finally {
      setCreatingBook(false);
    }
  };

  const handleDeleteBook = async (bookId) => {
    setDeletingBookId(bookId);
    try {
      await api.deleteBook(bookId);
      setBooks((prev) => prev.filter((b) => b._id !== bookId));
      setNotes((prev) =>
        prev.map((n) => (n.bookId === bookId ? { ...n, bookId: null } : n))
      );
      setActiveBookId(null);
      showNotif("Book deleted. Notes moved to Unassigned.");
    } catch (err) {
      showNotif(err.message || "Failed to delete Book.", "error");
    } finally {
      setDeletingBookId(null);
    }
  };

  const sortedNotes = [...notes].sort(
    (a, b) => (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0)
  );
  const filteredNotes = sortedNotes.filter(
    (n) =>
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.content.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const inputStyle = () => ({
    width: "100%",
    minHeight: 48,
    padding: "12px 16px",
    borderRadius: 12,
    background: theme.inputBg,
    border: `1px solid ${theme.border}`,
    color: theme.text,
    fontSize: 16,
    outline: "none",
    fontFamily: "'DM Sans',sans-serif",
    transition: "all 0.2s",
  });

  const isPublicStickyRoute =
    pathname === ROUTES.HOME ||
    pathname === ROUTES.CONTACT ||
    pathname === ROUTES.PRIVACY ||
    pathname === ROUTES.TERMS ||
    pathname === ROUTES.COOKIES ||
    pathname === ROUTES.THANK_YOU ||
    !KNOWN_ROUTES.has(pathname);

  const renderMobileStickyCta = () => {
    if (!isPublicStickyRoute) return null;
    const isNotFound = !KNOWN_ROUTES.has(pathname);
    const href = isNotFound ? ROUTES.HOME : ROUTES.SIGNUP;
    const label = isNotFound ? "← Back to Homepage" : "Get Started Free →";
    return (
      <div
        className="nn-mobile-sticky-cta"
        style={{
          background: theme.navBg,
          borderTop: `1px solid ${theme.border}`,
        }}
      >
        <a
          href={href}
          onClick={(e) => {
            e.preventDefault();
            navigate(href);
          }}
          style={{
            width: "100%",
            minHeight: 48,
            borderRadius: 12,
            background: theme.accent,
            color: "#fff",
            textDecoration: "none",
            fontFamily: "'Syne',sans-serif",
            fontWeight: 700,
            fontSize: 16,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: `0 6px 20px ${theme.accentGlow}`,
          }}
        >
          {label}
        </a>
      </div>
    );
  };

  const renderSharedOverlays = () => (
    <>
      <LegalModal
        docKey={legalModalKey}
        onClose={() => setLegalModalKey(null)}
        theme={theme}
      />
      {cookieConsent === null && (
        <CookieBanner
          onAccept={handleAcceptCookies}
          onReject={handleRejectCookies}
          onNavigate={navigate}
          theme={theme}
          hasStickyBottom={isPublicStickyRoute}
        />
      )}
      {renderMobileStickyCta()}
    </>
  );

  // ─────────────────────────────────────────────
  // HOME PAGE (/)
  // ─────────────────────────────────────────────
  if (pathname === ROUTES.HOME) {
    return (
      <>
        <style>{makeGlobalStyles(theme)}</style>
        <div
          className="nn-home-wrap"
          style={{
            minHeight: "100vh",
            background: theme.homeGrad,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {PARTICLES.map((p, i) => (
            <FloatingParticle key={i} style={p} isDarkMode={isDarkMode} />
          ))}
          <div style={getBgGrid(theme)} />
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              width: 560,
              height: 560,
              background: `radial-gradient(circle, ${theme.accentGlow} 0%,transparent 70%)`,
              top: "50%",
              left: "50%",
              transform: "translate(-50%,-50%)",
              pointerEvents: "none",
            }}
          />

          <header
            style={{
              width: "100%",
              maxWidth: 1040,
              padding: "16px 20px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              position: "relative",
              zIndex: 10,
            }}
          >
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate(ROUTES.HOME);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                textDecoration: "none",
                color: theme.text,
                fontFamily: "'Syne',sans-serif",
                fontWeight: 800,
                fontSize: 20,
                minHeight: 44,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: theme.accent,
                  color: "#fff",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                ⚡
              </span>
              NeuroNote
            </a>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <a
                href={ROUTES.CONTACT}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(ROUTES.CONTACT);
                }}
                style={{
                  color: theme.text,
                  textDecoration: "none",
                  fontSize: 16,
                  fontWeight: 600,
                  padding: "8px 12px",
                  minHeight: 44,
                  display: "inline-flex",
                  alignItems: "center",
                }}
              >
                Contact
              </a>
              <a
                href={ROUTES.LOGIN}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(ROUTES.LOGIN);
                }}
                style={{
                  color: theme.text,
                  textDecoration: "none",
                  fontSize: 16,
                  fontWeight: 700,
                  padding: "8px 16px",
                  minHeight: 44,
                  borderRadius: 100,
                  border: `1px solid ${theme.border}`,
                  background: theme.troughBg,
                  display: "inline-flex",
                  alignItems: "center",
                }}
              >
                Sign In
              </a>
            </div>
          </header>

          <main
            className="nn-home-main"
            style={{
              position: "relative",
              zIndex: 10,
              textAlign: "center",
              padding: "24px 20px",
              maxWidth: 820,
              width: "100%",
              animation: "fadeUp 0.8s ease",
            }}
          >
            <div
              aria-hidden="true"
              style={{
                width: 72,
                height: 72,
                borderRadius: 20,
                background: theme.accent,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 24px",
                boxShadow: `0 0 40px ${theme.accentGlow}`,
                animation: "pulse-ring 2.5s infinite",
                fontSize: 32,
                color: "#fff",
              }}
            >
              ⚡
            </div>
            <h1
              style={{
                fontFamily: "'Syne',sans-serif",
                fontWeight: 800,
                fontSize: "clamp(48px,10vw,92px)",
                background: theme.titleGrad,
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: isDarkMode ? "transparent" : "unset",
                color: isDarkMode ? "transparent" : theme.text,
                backgroundClip: "text",
                lineHeight: 1.05,
                letterSpacing: "-2px",
              }}
            >
              Neuro
              <br />
              Note
            </h1>
            <p
              style={{
                color: theme.mutedText,
                fontSize: "clamp(16px,2.5vw,20px)",
                fontWeight: 400,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                margin: "18px 0 36px",
                lineHeight: 1.5,
              }}
            >
              Think deeper. Remember everything.
            </p>
            <div
              style={{
                display: "flex",
                gap: 10,
                justifyContent: "center",
                flexWrap: "wrap",
                marginBottom: 36,
              }}
            >
              {[
                "🧠 Neural Index",
                "⚡ Instant Capture",
                "📚 Books System",
                "🔒 Secure Lock",
                "🔍 Smart Search",
              ].map((f) => (
                <span
                  key={f}
                  style={{
                    background: theme.troughBg,
                    border: `1px solid ${theme.border}`,
                    color: theme.text,
                    borderRadius: 100,
                    padding: "10px 16px",
                    fontSize: 16,
                    fontWeight: 500,
                    backdropFilter: "blur(10px)",
                  }}
                >
                  {f}
                </span>
              ))}
            </div>
            <a
              href={ROUTES.SIGNUP}
              onClick={(e) => {
                e.preventDefault();
                navigate(ROUTES.SIGNUP);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "16px 40px",
                minHeight: 54,
                borderRadius: 100,
                background: theme.accent,
                color: "#fff",
                textDecoration: "none",
                fontFamily: "'Syne',sans-serif",
                fontWeight: 700,
                fontSize: 18,
                boxShadow: `0 8px 32px ${theme.accentGlow}`,
              }}
            >
              Get Started →
            </a>
            <p style={{ color: theme.mutedText, marginTop: 18, fontSize: 16 }}>
              Already have an account?{" "}
              <a
                href={ROUTES.LOGIN}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(ROUTES.LOGIN);
                }}
                style={{
                  color: theme.text,
                  fontWeight: 700,
                  textDecoration: "underline",
                  fontSize: 16,
                  padding: "10px 6px",
                  display: "inline-flex",
                  alignItems: "center",
                  minHeight: 44,
                }}
              >
                Sign In
              </a>
            </p>
            <div
              style={{
                display: "flex",
                gap: 32,
                justifyContent: "center",
                marginTop: 44,
                flexWrap: "wrap",
              }}
            >
              {[
                ["50K", "Chars Per Note"],
                ["📚", "Books System"],
                ["🔒", "Password Lock"],
              ].map(([v, l]) => (
                <div key={l} style={{ textAlign: "center" }}>
                  <div
                    style={{
                      fontFamily: "'Syne',sans-serif",
                      fontWeight: 800,
                      fontSize: 28,
                      color: theme.accent,
                    }}
                  >
                    {v}
                  </div>
                  <div
                    style={{
                      color: theme.mutedText,
                      fontSize: 16,
                      marginTop: 4,
                    }}
                  >
                    {l}
                  </div>
                </div>
              ))}
            </div>
          </main>

          <LegalFooter
            onNavigate={navigate}
            onResetConsent={handleResetConsent}
            theme={theme}
          />
        </div>
        {renderSharedOverlays()}
      </>
    );
  }

  // ─────────────────────────────────────────────
  // LEGAL PAGES (/privacy, /terms, /cookies)
  // ─────────────────────────────────────────────
  if (
    pathname === ROUTES.PRIVACY ||
    pathname === ROUTES.TERMS ||
    pathname === ROUTES.COOKIES
  ) {
    const docKey =
      pathname === ROUTES.PRIVACY
        ? "privacy"
        : pathname === ROUTES.TERMS
        ? "terms"
        : "cookies";
    return (
      <>
        <style>{makeGlobalStyles(theme)}</style>
        <div
          style={{
            minHeight: "100vh",
            background: theme.homeGrad,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            position: "relative",
          }}
        >
          <div style={getBgGrid(theme)} />
          <LegalPageView
            docKey={docKey}
            onNavigate={navigate}
            onResetConsent={handleResetConsent}
            cookieConsent={cookieConsent}
            theme={theme}
          />
          <LegalFooter
            onNavigate={navigate}
            onResetConsent={handleResetConsent}
            theme={theme}
          />
        </div>
        {renderSharedOverlays()}
      </>
    );
  }

  // ─────────────────────────────────────────────
  // CONTACT PAGE (/contact)
  // ─────────────────────────────────────────────
  if (pathname === ROUTES.CONTACT) {
    return (
      <>
        <style>{makeGlobalStyles(theme)}</style>
        <div
          className="nn-auth-wrap"
          style={{
            minHeight: "100vh",
            background: theme.homeGrad,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "32px 16px",
            position: "relative",
          }}
        >
          <div style={getBgGrid(theme)} />
          {notification && <Notif msg={notification} type={notifType} theme={theme} />}
          <main
            className="nn-auth-card"
            style={{
              position: "relative",
              zIndex: 10,
              background: theme.cardBg,
              backdropFilter: "blur(20px)",
              border: `1px solid ${theme.border}`,
              borderRadius: 28,
              padding: "44px 40px",
              width: "100%",
              maxWidth: 540,
              boxShadow: "0 32px 80px rgba(0,0,0,0.2)",
            }}
          >
            <h1
              style={{
                fontFamily: "'Syne',sans-serif",
                fontWeight: 800,
                fontSize: "clamp(26px, 5vw, 34px)",
                color: theme.text,
                marginBottom: 8,
              }}
            >
              Contact NeuroNote
            </h1>
            <p
              style={{
                color: theme.mutedText,
                fontSize: 16,
                lineHeight: 1.55,
                marginBottom: 24,
              }}
            >
              Questions, bug reports, or privacy requests? Send a message below or email{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                style={{ color: theme.text, textDecoration: "underline", fontWeight: 700 }}
              >
                {CONTACT_EMAIL}
              </a>
              .
            </p>

            <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
              {[
                { key: "support", label: "General Contact" },
                { key: "grievance", label: "DPDP Privacy Grievance" },
                { key: "track", label: "Track Request" },
              ].map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    setContactMode(m.key);
                    setContactError("");
                    setTrackError("");
                  }}
                  style={{
                    minHeight: 44,
                    padding: "8px 14px",
                    borderRadius: 10,
                    border: `1px solid ${theme.border}`,
                    background: contactMode === m.key ? theme.accent : theme.troughBg,
                    color: contactMode === m.key ? "#fff" : theme.text,
                    fontSize: 16,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {contactMode === "track" ? (
              <div>
                <FormErrorBanner message={trackError} />
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setTrackError("");
                    setTrackResult(null);
                    if (!trackReqId.trim() || !trackEmail.trim()) {
                      setTrackError("Enter both your Request ID and email address.");
                      return;
                    }
                    setTrackingReq(true);
                    try {
                      const res = await api.dpdpTrackRequest(trackReqId.trim(), trackEmail.trim());
                      setTrackResult(res.request);
                    } catch (err) {
                      setTrackError(err.message || "Request not found.");
                    } finally {
                      setTrackingReq(false);
                    }
                  }}
                  noValidate
                >
                  <div style={{ marginBottom: 14 }}>
                    <label htmlFor="track-req-id" style={{ display: "block", color: theme.text, fontSize: 16, fontWeight: 600, marginBottom: 6 }}>
                      Request / Grievance ID
                    </label>
                    <input id="track-req-id" value={trackReqId} onChange={(e) => setTrackReqId(e.target.value)} placeholder="e.g. GRV-20261212-AB12" style={inputStyle()} />
                  </div>
                  <div style={{ marginBottom: 18 }}>
                    <label htmlFor="track-email" style={{ display: "block", color: theme.text, fontSize: 16, fontWeight: 600, marginBottom: 6 }}>
                      Email Address
                    </label>
                    <input id="track-email" type="email" value={trackEmail} onChange={(e) => setTrackEmail(e.target.value)} placeholder="you@example.com" style={inputStyle()} />
                  </div>
                  <button type="submit" disabled={trackingReq} style={{ width: "100%", minHeight: 48, borderRadius: 12, border: "none", background: theme.accent, color: "#fff", fontWeight: 700, fontSize: 16, cursor: "pointer" }}>
                    {trackingReq ? "Checking..." : "Check Request Status"}
                  </button>
                </form>
                {trackResult && (
                  <div style={{ marginTop: 16, padding: 14, borderRadius: 12, background: theme.troughBg, border: `1px solid ${theme.border}`, fontSize: 16 }}>
                    <strong style={{ color: theme.text }}>{trackResult.requestId} · {trackResult.status}</strong>
                    <p style={{ color: theme.mutedText, marginTop: 6 }}>{trackResult.subject}</p>
                    {trackResult.resolutionDetails && (
                      <p style={{ color: theme.text, marginTop: 6 }}>Response: {trackResult.resolutionDetails}</p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <>
                <FormErrorBanner message={contactError} />

                <form
                  onSubmit={async (e) => {
                    if (contactMode === "support") {
                      return handleContactSubmit(e);
                    }
                    e.preventDefault();
                    setContactError("");
                    if (!contactName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim()) || contactMessage.trim().length < 10) {
                      setContactError("Please enter your name, valid email, and details (min 10 characters).");
                      return;
                    }
                    setSendingContact(true);
                    try {
                      const res = await api.dpdpSubmitGrievance({
                        name: contactName.trim(),
                        email: contactEmail.trim().toLowerCase(),
                        type: "grievance",
                        subject: contactSubject.trim() || "DPDP Privacy Grievance",
                        details: contactMessage.trim(),
                      });
                      trackFormSubmit("dpdp_grievance");
                      setContactName("");
                      setContactEmail("");
                      setContactMessage("");
                      openThankYou({
                        type: "grievance",
                        title: `Grievance Logged (${res.requestId})`,
                        message: `${res.message} Save your Request ID ${res.requestId} to track response status anytime.`,
                        returnPath: ROUTES.CONTACT,
                        returnLabel: "Back to Privacy Contact →",
                      });
                    } catch (err) {
                      setContactError(err.message || "Failed to submit DPDP grievance.");
                    } finally {
                      setSendingContact(false);
                    }
                  }}
                  noValidate
                >
              <div style={{ marginBottom: 18 }}>
                <label
                  htmlFor="contact-name"
                  style={{
                    display: "block",
                    color: theme.text,
                    fontSize: 16,
                    fontWeight: 600,
                    marginBottom: 8,
                  }}
                >
                  Your Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Enter your name"
                  style={inputStyle()}
                />
              </div>

              <div style={{ marginBottom: 18 }}>
                <label
                  htmlFor="contact-email"
                  style={{
                    display: "block",
                    color: theme.text,
                    fontSize: 16,
                    fontWeight: 600,
                    marginBottom: 8,
                  }}
                >
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="you@example.com"
                  style={inputStyle()}
                />
              </div>

              <div style={{ marginBottom: 18 }}>
                <label
                  htmlFor="contact-subject"
                  style={{
                    display: "block",
                    color: theme.text,
                    fontSize: 16,
                    fontWeight: 600,
                    marginBottom: 8,
                  }}
                >
                  Subject
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  value={contactSubject}
                  onChange={(e) => setContactSubject(e.target.value)}
                  placeholder="How can we help?"
                  style={inputStyle()}
                />
              </div>

              <div style={{ marginBottom: 22 }}>
                <label
                  htmlFor="contact-message"
                  style={{
                    display: "block",
                    color: theme.text,
                    fontSize: 16,
                    fontWeight: 600,
                    marginBottom: 8,
                  }}
                >
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={5}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="Describe your question or feedback..."
                  style={{ ...inputStyle(), resize: "vertical" }}
                />
              </div>

              <button
                type="submit"
                disabled={sendingContact}
                style={{
                  width: "100%",
                  minHeight: 50,
                  padding: "14px 20px",
                  borderRadius: 14,
                  border: "none",
                  background: theme.accent,
                  color: "#fff",
                  fontFamily: "'Syne',sans-serif",
                  fontWeight: 700,
                  fontSize: 16,
                  cursor: sendingContact ? "wait" : "pointer",
                  opacity: sendingContact ? 0.75 : 1,
                }}
              >
                {sendingContact ? "Sending Message..." : "Send Message →"}
              </button>
            </form>
              </>
            )}

            <a
              href={ROUTES.HOME}
              onClick={(e) => {
                e.preventDefault();
                navigate(ROUTES.HOME);
              }}
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                minHeight: 44,
                marginTop: 16,
                color: theme.mutedText,
                fontSize: 16,
                textDecoration: "none",
              }}
            >
              ← Back to Home
            </a>
            <LegalFooter
              onNavigate={navigate}
              onResetConsent={handleResetConsent}
              theme={theme}
            />
          </main>
        </div>
        {renderSharedOverlays()}
      </>
    );
  }

  // ─────────────────────────────────────────────
  // THANK YOU PAGE (/thank-you)
  // ─────────────────────────────────────────────
  if (pathname === ROUTES.THANK_YOU) {
    return (
      <>
        <style>{makeGlobalStyles(theme)}</style>
        <div
          className="nn-auth-wrap"
          style={{
            minHeight: "100vh",
            background: theme.homeGrad,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "32px 16px",
            position: "relative",
          }}
        >
          <div style={getBgGrid(theme)} />
          <main
            className="nn-auth-card"
            style={{
              position: "relative",
              zIndex: 10,
              background: theme.cardBg,
              backdropFilter: "blur(20px)",
              border: `1px solid ${theme.border}`,
              borderRadius: 28,
              padding: "44px 36px",
              width: "100%",
              maxWidth: 500,
              textAlign: "center",
              boxShadow: "0 32px 80px rgba(0,0,0,0.22)",
            }}
          >
            <div
              aria-hidden="true"
              style={{
                width: 68,
                height: 68,
                borderRadius: 20,
                background: theme.accent,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 20px",
                fontSize: 30,
                color: "#fff",
              }}
            >
              ✓
            </div>
            <h1
              style={{
                fontFamily: "'Syne',sans-serif",
                fontWeight: 800,
                fontSize: "clamp(26px, 5vw, 34px)",
                color: theme.text,
                marginBottom: 12,
              }}
            >
              {thankYouInfo.title}
            </h1>
            <p
              style={{
                color: theme.mutedText,
                fontSize: 16,
                lineHeight: 1.6,
                marginBottom: 28,
              }}
            >
              {thankYouInfo.message}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <a
                href={thankYouInfo.returnPath || ROUTES.HOME}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(thankYouInfo.returnPath || ROUTES.HOME);
                }}
                style={{
                  minHeight: 48,
                  padding: "12px 24px",
                  borderRadius: 14,
                  background: theme.accent,
                  color: "#fff",
                  textDecoration: "none",
                  fontFamily: "'Syne',sans-serif",
                  fontWeight: 700,
                  fontSize: 16,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {thankYouInfo.returnLabel || "Return to Home →"}
              </a>
              <a
                href={ROUTES.HOME}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(ROUTES.HOME);
                }}
                style={{
                  minHeight: 44,
                  padding: "10px 18px",
                  borderRadius: 12,
                  border: `1px solid ${theme.border}`,
                  color: theme.text,
                  textDecoration: "none",
                  fontSize: 16,
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                Go to Homepage
              </a>
            </div>
            <LegalFooter
              onNavigate={navigate}
              onResetConsent={handleResetConsent}
              theme={theme}
            />
          </main>
        </div>
        {renderSharedOverlays()}
      </>
    );
  }

  // ─────────────────────────────────────────────
  // SIGNUP PAGE (/signup)
  // ─────────────────────────────────────────────
  if (pathname === ROUTES.SIGNUP) {
    return (
      <>
        <style>{makeGlobalStyles(theme)}</style>
        <div
          className="nn-auth-wrap"
          style={{
            minHeight: "100vh",
            background: theme.homeGrad,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px 16px",
            position: "relative",
          }}
        >
          <div style={getBgGrid(theme)} />
          {notification && <Notif msg={notification} type={notifType} theme={theme} />}
          <main
            className="nn-auth-card"
            style={{
              position: "relative",
              zIndex: 10,
              background: theme.cardBg,
              backdropFilter: "blur(20px)",
              border: `1px solid ${theme.border}`,
              borderRadius: 28,
              padding: "44px 40px",
              width: "100%",
              maxWidth: 460,
              boxShadow: "0 32px 80px rgba(0,0,0,0.2)",
              animation: "fadeUp 0.5s ease",
            }}
          >
            <div style={{ textAlign: "center", marginBottom: 28 }}>
              <div
                aria-hidden="true"
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 16,
                  background: theme.accent,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 16px",
                  fontSize: 24,
                  color: "#fff",
                }}
              >
                ⚡
              </div>
              <h1
                style={{
                  fontFamily: "'Syne',sans-serif",
                  fontWeight: 800,
                  fontSize: 30,
                  color: theme.text,
                }}
              >
                Create Account
              </h1>
              <p style={{ color: theme.mutedText, marginTop: 6, fontSize: 16 }}>
                Set up your private NeuroNote workspace
              </p>
            </div>

            <FormErrorBanner message={signupError} />

            <form onSubmit={handleRegister} noValidate>
              <div style={{ marginBottom: 18 }}>
                <label
                  htmlFor="signup-name"
                  style={{
                    display: "block",
                    color: theme.text,
                    fontSize: 16,
                    fontWeight: 600,
                    marginBottom: 8,
                  }}
                >
                  Your Name
                </label>
                <input
                  id="signup-name"
                  value={nameInput}
                  type="text"
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Enter your name"
                  style={inputStyle()}
                />
              </div>

              <div style={{ marginBottom: 18 }}>
                <label
                  htmlFor="signup-email"
                  style={{
                    display: "block",
                    color: theme.text,
                    fontSize: 16,
                    fontWeight: 600,
                    marginBottom: 8,
                  }}
                >
                  Email Address
                </label>
                <input
                  id="signup-email"
                  value={emailInput}
                  type="email"
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="you@example.com"
                  style={inputStyle()}
                />
              </div>

              <div style={{ marginBottom: 18 }}>
                <label
                  htmlFor="signup-password"
                  style={{
                    display: "block",
                    color: theme.text,
                    fontSize: 16,
                    fontWeight: 600,
                    marginBottom: 8,
                  }}
                >
                  Password
                </label>
                <div style={{ position: "relative" }}>
                  <input
                    id="signup-password"
                    value={pwInput}
                    type={showPw ? "text" : "password"}
                    onChange={(e) => setPwInput(e.target.value)}
                    placeholder="At least 8 characters"
                    style={{ ...inputStyle(), paddingRight: 52 }}
                  />
                  <EyeBtn
                    show={showPw}
                    onToggle={() => setShowPw((v) => !v)}
                    theme={theme}
                  />
                </div>
              </div>

              <div style={{ marginBottom: 18 }}>
                <label
                  htmlFor="signup-confirm-pw"
                  style={{
                    display: "block",
                    color: theme.text,
                    fontSize: 16,
                    fontWeight: 600,
                    marginBottom: 8,
                  }}
                >
                  Confirm Password
                </label>
                <div style={{ position: "relative" }}>
                  <input
                    id="signup-confirm-pw"
                    value={confirmPwInput}
                    type={showConfirmPw ? "text" : "password"}
                    onChange={(e) => setConfirmPwInput(e.target.value)}
                    placeholder="Repeat password"
                    style={{ ...inputStyle(), paddingRight: 52 }}
                  />
                  <EyeBtn
                    show={showConfirmPw}
                    onToggle={() => setShowConfirmPw((v) => !v)}
                    theme={theme}
                  />
                </div>
              </div>

              <div
                style={{
                  background: theme.troughBg,
                  border: `1px solid ${theme.border}`,
                  borderRadius: 14,
                  padding: 14,
                  marginBottom: 18,
                  fontSize: 16,
                  lineHeight: 1.5,
                  color: theme.mutedText,
                }}
              >
                <strong style={{ color: theme.text, display: "block", marginBottom: 4 }}>
                  DPDP Rule 3 Notice — Data We Collect &amp; Why
                </strong>
                We collect your name, email, and hashed password to authenticate your account, and your notes/attachments to render your private workspace. No checkboxes are preselected; optional alerts and analytics require separate consent.
              </div>

              <div style={{ marginBottom: 18 }}>
                <label
                  htmlFor="signup-age-category"
                  style={{
                    display: "block",
                    color: theme.text,
                    fontSize: 16,
                    fontWeight: 600,
                    marginBottom: 8,
                  }}
                >
                  Age Confirmation (DPDP Rule 10)
                </label>
                <select
                  id="signup-age-category"
                  value={ageCategory}
                  onChange={(e) => setAgeCategory(e.target.value)}
                  style={inputStyle()}
                >
                  <option value="" style={{ background: theme.bg, color: theme.text }}>
                    Select your age group...
                  </option>
                  <option value="adult_18_plus" style={{ background: theme.bg, color: theme.text }}>
                    I am 18 years or older
                  </option>
                  <option value="minor_under_18" style={{ background: theme.bg, color: theme.text }}>
                    I am under 18 (requires verifiable parent/guardian consent)
                  </option>
                </select>
              </div>

              {ageCategory === "minor_under_18" && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    background: theme.innerCard,
                    border: `1px solid ${theme.border}`,
                    marginBottom: 18,
                  }}
                >
                  <p style={{ fontSize: 16, color: theme.text, fontWeight: 700, marginBottom: 10 }}>
                    Verifiable Parental / Lawful Guardian Consent (Rule 10 &amp; 11)
                  </p>
                  <p style={{ fontSize: 16, color: theme.mutedText, marginBottom: 12, lineHeight: 1.45 }}>
                    A checkbox is not sufficient for minors. After signup, your parent or guardian must confirm via a 6-digit OTP verification code before your account activates.
                  </p>
                  <div style={{ marginBottom: 12 }}>
                    <label htmlFor="guardian-name" style={{ display: "block", color: theme.text, fontSize: 16, fontWeight: 600, marginBottom: 6 }}>
                      Parent / Guardian Full Name
                    </label>
                    <input id="guardian-name" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} placeholder="Parent or guardian name" style={inputStyle()} />
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <label htmlFor="guardian-email" style={{ display: "block", color: theme.text, fontSize: 16, fontWeight: 600, marginBottom: 6 }}>
                      Parent / Guardian Email
                    </label>
                    <input id="guardian-email" type="email" value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} placeholder="parent@example.com" style={inputStyle()} />
                  </div>
                  <div>
                    <label htmlFor="guardian-rel" style={{ display: "block", color: theme.text, fontSize: 16, fontWeight: 600, marginBottom: 6 }}>
                      Relationship
                    </label>
                    <select id="guardian-rel" value={guardianRelationship} onChange={(e) => setGuardianRelationship(e.target.value)} style={inputStyle()}>
                      <option value="parent" style={{ background: theme.bg, color: theme.text }}>Parent</option>
                      <option value="lawful_guardian" style={{ background: theme.bg, color: theme.text }}>Lawful Guardian</option>
                    </select>
                  </div>
                </div>
              )}

              <div style={{ marginBottom: 18 }}>
                <label className="nn-check-row" style={{ fontSize: 16, color: theme.mutedText }}>
                  <input
                    type="checkbox"
                    className="nn-check-input"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    style={{ accentColor: theme.accent }}
                  />
                  <span>
                    Required: I consent to account &amp; workspace processing and agree to the{" "}
                    <button
                      type="button"
                      onClick={() => setLegalModalKey("terms")}
                      style={{
                        background: "none",
                        border: "none",
                        color: theme.text,
                        textDecoration: "underline",
                        cursor: "pointer",
                        padding: 0,
                        fontSize: 16,
                      }}
                    >
                      Terms of Service
                    </button>{" "}
                    and{" "}
                    <button
                      type="button"
                      onClick={() => setLegalModalKey("privacy")}
                      style={{
                        background: "none",
                        border: "none",
                        color: theme.text,
                        textDecoration: "underline",
                        cursor: "pointer",
                        padding: 0,
                        fontSize: 16,
                      }}
                    >
                      Privacy Notice
                    </button>
                    .
                  </span>
                </label>

                <label className="nn-check-row" style={{ fontSize: 16, color: theme.mutedText }}>
                  <input
                    type="checkbox"
                    className="nn-check-input"
                    checked={phoneConsent}
                    onChange={(e) => setPhoneConsent(e.target.checked)}
                    style={{ accentColor: theme.accent }}
                  />
                  <span>
                    Optional: Consent to SMS security alerts if I add a phone number later.
                  </span>
                </label>

                <label className="nn-check-row" style={{ fontSize: 16, color: theme.mutedText }}>
                  <input
                    type="checkbox"
                    className="nn-check-input"
                    checked={analyticsOptIn}
                    onChange={(e) => setAnalyticsOptIn(e.target.checked)}
                    style={{ accentColor: theme.accent }}
                  />
                  <span>
                    Optional: Consent to cookieless Plausible analytics for aggregate page metrics.
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={registering}
                style={{
                  width: "100%",
                  minHeight: 50,
                  padding: "14px",
                  borderRadius: 14,
                  border: "none",
                  background: theme.accent,
                  color: "#fff",
                  fontFamily: "'Syne',sans-serif",
                  fontWeight: 700,
                  fontSize: 16,
                  cursor: registering ? "wait" : "pointer",
                  opacity: registering ? 0.75 : 1,
                }}
              >
                {registering ? "Creating Account..." : "Create Account →"}
              </button>
            </form>

            <a
              href={ROUTES.HOME}
              onClick={(e) => {
                e.preventDefault();
                navigate(ROUTES.HOME);
              }}
              style={{
                color: theme.mutedText,
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                minHeight: 44,
                marginTop: 14,
                fontSize: 16,
                textDecoration: "none",
              }}
            >
              ← Back to home
            </a>
            <LegalFooter
              onNavigate={navigate}
              onResetConsent={handleResetConsent}
              theme={theme}
            />
          </main>
        </div>
        {renderSharedOverlays()}
      </>
    );
  }

  // ─────────────────────────────────────────────
  // LOGIN PAGE (/login)
  // ─────────────────────────────────────────────
  if (pathname === ROUTES.LOGIN) {
    return (
      <>
        <style>{makeGlobalStyles(theme)}</style>
        <div
          className="nn-auth-wrap"
          style={{
            minHeight: "100vh",
            background: theme.homeGrad,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px 16px",
            position: "relative",
          }}
        >
          <div style={getBgGrid(theme)} />
          {notification && <Notif msg={notification} type={notifType} theme={theme} />}
          <main
            className="nn-auth-card"
            style={{
              position: "relative",
              zIndex: 10,
              background: theme.cardBg,
              backdropFilter: "blur(20px)",
              border: `1px solid ${
                loginError ? "rgba(239,68,68,0.5)" : theme.border
              }`,
              borderRadius: 28,
              padding: "44px 40px",
              width: "100%",
              maxWidth: 440,
              boxShadow: "0 32px 80px rgba(0,0,0,0.2)",
              animation: "fadeUp 0.5s ease",
            }}
          >
            <div style={{ textAlign: "center", marginBottom: 28 }}>
              <div
                aria-hidden="true"
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 18,
                  background: theme.accent,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 16px",
                  fontSize: 26,
                  color: "#fff",
                }}
              >
                🔒
              </div>
              <h1
                style={{
                  fontFamily: "'Syne',sans-serif",
                  fontWeight: 800,
                  fontSize: 28,
                  color: theme.text,
                }}
              >
                Welcome back
              </h1>
              <p style={{ color: theme.mutedText, marginTop: 6, fontSize: 16 }}>
                Sign in to access your notes
              </p>
            </div>

            <div key={shakeKey} className={loginError ? "shake" : ""}>
              <FormErrorBanner message={loginError} />
              <form onSubmit={handleLogin} noValidate>
                <div style={{ marginBottom: 18 }}>
                  <label
                    htmlFor="login-email"
                    style={{
                      display: "block",
                      color: theme.text,
                      fontSize: 16,
                      fontWeight: 600,
                      marginBottom: 8,
                    }}
                  >
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    value={unlockInput}
                    type="email"
                    onChange={(e) => setUnlockInput(e.target.value)}
                    placeholder="you@example.com"
                    style={inputStyle()}
                  />
                </div>
                <div style={{ marginBottom: 22 }}>
                  <label
                    htmlFor="login-password"
                    style={{
                      display: "block",
                      color: theme.text,
                      fontSize: 16,
                      fontWeight: 600,
                      marginBottom: 8,
                    }}
                  >
                    Password
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      id="login-password"
                      value={pwInput}
                      type={showUnlockPw ? "text" : "password"}
                      onChange={(e) => setPwInput(e.target.value)}
                      placeholder="Your password"
                      style={{
                        ...inputStyle(),
                        paddingRight: 52,
                        borderColor: loginError ? "#ef4444" : theme.border,
                      }}
                    />
                    <EyeBtn
                      show={showUnlockPw}
                      onToggle={() => setShowUnlockPw((v) => !v)}
                      theme={theme}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loggingIn}
                  style={{
                    width: "100%",
                    minHeight: 50,
                    padding: "14px",
                    borderRadius: 14,
                    border: "none",
                    background: theme.accent,
                    color: "#fff",
                    fontFamily: "'Syne',sans-serif",
                    fontWeight: 700,
                    fontSize: 16,
                    cursor: loggingIn ? "wait" : "pointer",
                    opacity: loggingIn ? 0.75 : 1,
                  }}
                >
                  {loggingIn ? "Signing In..." : "Sign In →"}
                </button>
              </form>
            </div>

            <p
              style={{
                color: theme.mutedText,
                marginTop: 18,
                fontSize: 16,
                textAlign: "center",
              }}
            >
              Don't have an account?{" "}
              <a
                href={ROUTES.SIGNUP}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(ROUTES.SIGNUP);
                }}
                style={{
                  color: theme.text,
                  fontWeight: 700,
                  textDecoration: "underline",
                  fontSize: 16,
                  padding: "8px 4px",
                  display: "inline-flex",
                  alignItems: "center",
                  minHeight: 44,
                }}
              >
                Sign up
              </a>
            </p>
            <LegalFooter
              onNavigate={navigate}
              onResetConsent={handleResetConsent}
              theme={theme}
            />
          </main>
        </div>
        {renderSharedOverlays()}
      </>
    );
  }

  // ─────────────────────────────────────────────
  // GUARDIAN VERIFICATION PAGE (/guardian-verify)
  // ─────────────────────────────────────────────
  if (pathname === ROUTES.GUARDIAN_VERIFY) {
    return (
      <>
        <style>{makeGlobalStyles(theme)}</style>
        <div
          className="nn-auth-wrap"
          style={{
            minHeight: "100vh",
            background: theme.homeGrad,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px 16px",
          }}
        >
          <main
            className="nn-auth-card"
            style={{
              background: theme.cardBg,
              border: `1px solid ${theme.border}`,
              borderRadius: 24,
              padding: "36px 28px",
              maxWidth: 480,
              width: "100%",
            }}
          >
            <h1 style={{ fontFamily: "'Syne',sans-serif", fontWeight: 800, fontSize: 28, color: theme.text, marginBottom: 8 }}>
              Verifiable Guardian Consent
            </h1>
            <p style={{ color: theme.mutedText, fontSize: 16, marginBottom: 20, lineHeight: 1.5 }}>
              Under DPDP Rule 10, a parent or lawful guardian must enter the 6-digit verification code before this minor account becomes active.
            </p>
            <FormErrorBanner message={guardianVerifyError} />
            <form onSubmit={handleGuardianVerifySubmit} noValidate>
              <div style={{ marginBottom: 14 }}>
                <label htmlFor="gv-email" style={{ display: "block", color: theme.text, fontSize: 16, fontWeight: 600, marginBottom: 6 }}>
                  Child Account Email
                </label>
                <input id="gv-email" type="email" value={guardianVerifyEmail} onChange={(e) => setGuardianVerifyEmail(e.target.value)} placeholder="account@example.com" style={inputStyle()} />
              </div>
              <div style={{ marginBottom: 20 }}>
                <label htmlFor="gv-otp" style={{ display: "block", color: theme.text, fontSize: 16, fontWeight: 600, marginBottom: 6 }}>
                  6-Digit Guardian Verification Code
                </label>
                <input id="gv-otp" value={guardianOtp} onChange={(e) => setGuardianOtp(e.target.value)} placeholder="123456" maxLength={6} style={inputStyle()} />
              </div>
              <button type="submit" disabled={verifyingGuardian} style={{ width: "100%", minHeight: 48, borderRadius: 12, border: "none", background: theme.accent, color: "#fff", fontWeight: 700, fontSize: 16, cursor: "pointer" }}>
                {verifyingGuardian ? "Verifying..." : "Verify Guardian Consent →"}
              </button>
            </form>
            <LegalFooter onNavigate={navigate} onResetConsent={handleResetConsent} theme={theme} />
          </main>
        </div>
        {renderSharedOverlays()}
      </>
    );
  }

  // ─────────────────────────────────────────────
  // ADMIN PRIVACY DASHBOARD (/admin-privacy)
  // ─────────────────────────────────────────────
  if (pathname === ROUTES.ADMIN_PRIVACY) {
    if (!getToken() || userRole !== "admin") {
      return (
        <>
          <style>{makeGlobalStyles(theme)}</style>
          <div className="nn-auth-wrap" style={{ minHeight: "100vh", background: theme.homeGrad, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px 16px" }}>
            <main className="nn-auth-card" style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 24, padding: "36px 28px", maxWidth: 460, width: "100%", textAlign: "center" }}>
              <h1 style={{ fontFamily: "'Syne',sans-serif", fontWeight: 800, fontSize: 28, color: theme.text, marginBottom: 10 }}>
                Administrator Access Required
              </h1>
              <p style={{ color: theme.mutedText, fontSize: 16, marginBottom: 20 }}>
                Only authorized NeuroNote administrators can access the DPDP Compliance Dashboard.
              </p>
              <a href={ROUTES.HOME} onClick={(e) => { e.preventDefault(); navigate(ROUTES.HOME); }} style={{ minHeight: 48, borderRadius: 12, background: theme.accent, color: "#fff", textDecoration: "none", fontWeight: 700, fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>
                Return Home →
              </a>
            </main>
          </div>
          {renderSharedOverlays()}
        </>
      );
    }
    return (
      <>
        <style>{makeGlobalStyles(theme)}</style>
        <div style={{ minHeight: "100vh", background: theme.bg }}>
          <AdminPrivacyDashboard api={api} theme={theme} onNavigate={navigate} />
        </div>
        {renderSharedOverlays()}
      </>
    );
  }

  // ─────────────────────────────────────────────
  // CUSTOM 404 PAGE (any unmatched URL)
  // ─────────────────────────────────────────────
  if (pathname !== ROUTES.WORKSPACE) {
    return (
      <>
        <style>{makeGlobalStyles(theme)}</style>
        <div
          className="nn-auth-wrap"
          style={{
            minHeight: "100vh",
            background: theme.homeGrad,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "32px 16px",
            position: "relative",
          }}
        >
          <div style={getBgGrid(theme)} />
          <main
            className="nn-auth-card"
            style={{
              position: "relative",
              zIndex: 10,
              background: theme.cardBg,
              backdropFilter: "blur(20px)",
              border: `1px solid ${theme.border}`,
              borderRadius: 28,
              padding: "44px 36px",
              width: "100%",
              maxWidth: 540,
              textAlign: "center",
              boxShadow: "0 32px 80px rgba(0,0,0,0.22)",
            }}
          >
            <div
              style={{
                fontFamily: "'Syne',sans-serif",
                fontWeight: 800,
                fontSize: "clamp(52px, 12vw, 76px)",
                color: theme.accent,
                lineHeight: 1,
                marginBottom: 12,
              }}
            >
              404
            </div>
            <h1
              style={{
                fontFamily: "'Syne',sans-serif",
                fontWeight: 800,
                fontSize: "clamp(24px, 5vw, 32px)",
                color: theme.text,
                marginBottom: 12,
              }}
            >
              Page Not Found
            </h1>
            <p
              style={{
                color: theme.mutedText,
                fontSize: 16,
                lineHeight: 1.6,
                marginBottom: 28,
              }}
            >
              The page <code style={{ color: theme.text }}>{pathname}</code> does
              not exist or has moved. Jump back to the homepage or main sections
              below:
            </p>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                gap: 10,
                marginBottom: 18,
              }}
            >
              {[
                { href: ROUTES.HOME, label: "Homepage", primary: true },
                { href: ROUTES.SIGNUP, label: "Create Account" },
                { href: ROUTES.LOGIN, label: "Sign In" },
                { href: ROUTES.CONTACT, label: "Contact Support" },
                { href: ROUTES.PRIVACY, label: "Privacy Policy" },
                { href: ROUTES.TERMS, label: "Terms of Service" },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.href);
                  }}
                  style={{
                    minHeight: 48,
                    padding: "10px 14px",
                    borderRadius: 12,
                    textDecoration: "none",
                    fontSize: 16,
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: item.primary ? theme.accent : theme.troughBg,
                    color: item.primary ? "#fff" : theme.text,
                    border: item.primary ? "none" : `1px solid ${theme.border}`,
                  }}
                >
                  {item.label}
                </a>
              ))}
            </div>
            <LegalFooter
              onNavigate={navigate}
              onResetConsent={handleResetConsent}
              theme={theme}
            />
          </main>
        </div>
        {renderSharedOverlays()}
      </>
    );
  }

  // ─────────────────────────────────────────────
  // WORKSPACE (/workspace)
  // ─────────────────────────────────────────────
  if (!getToken()) {
    return (
      <>
        <style>{makeGlobalStyles(theme)}</style>
        <div
          className="nn-auth-wrap"
          style={{
            minHeight: "100vh",
            background: theme.homeGrad,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px 16px",
          }}
        >
          <main
            className="nn-auth-card"
            style={{
              background: theme.cardBg,
              border: `1px solid ${theme.border}`,
              borderRadius: 24,
              padding: "36px 28px",
              maxWidth: 440,
              width: "100%",
              textAlign: "center",
            }}
          >
            <h1
              style={{
                fontFamily: "'Syne',sans-serif",
                fontWeight: 800,
                fontSize: 28,
                color: theme.text,
                marginBottom: 10,
              }}
            >
              Sign in required
            </h1>
            <p style={{ color: theme.mutedText, fontSize: 16, marginBottom: 22 }}>
              Please sign in to access your private NeuroNote workspace.
            </p>
            <a
              href={ROUTES.LOGIN}
              onClick={(e) => {
                e.preventDefault();
                navigate(ROUTES.LOGIN);
              }}
              style={{
                minHeight: 48,
                borderRadius: 12,
                background: theme.accent,
                color: "#fff",
                textDecoration: "none",
                fontWeight: 700,
                fontSize: 16,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              Go to Sign In →
            </a>
          </main>
        </div>
        {renderSharedOverlays()}
      </>
    );
  }

  const TABS = [
    { key: "add", shortLabel: "✦ Add", count: "" },
    { key: "list", shortLabel: "◈ Notes", count: ` (${notes.length})` },
    { key: "books", shortLabel: "📚 Books", count: ` (${books.length})` },
    { key: "search", shortLabel: "⌕ Search", count: "" },
  ];

  return (
    <>
      <style>{makeGlobalStyles(theme)}</style>
      {notification && <Notif msg={notification} type={notifType} theme={theme} />}

      <div
        style={{
          minHeight: "100vh",
          background: theme.bg,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <nav
          aria-label="Workspace header"
          className="nn-workspace-nav"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 24px",
            height: 68,
            background: theme.navBg,
            backdropFilter: "blur(20px)",
            borderBottom: `1px solid ${theme.border}`,
            position: "sticky",
            top: 0,
            zIndex: 100,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              aria-hidden="true"
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: theme.accent,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 18,
                color: "#fff",
              }}
            >
              ⚡
            </div>
            <span
              style={{
                fontFamily: "'Syne',sans-serif",
                fontWeight: 800,
                fontSize: 20,
                color: theme.text,
              }}
            >
              NeuroNote
            </span>
          </div>

          <div
            className="nn-workspace-nav-actions"
            style={{ display: "flex", alignItems: "center", gap: 12 }}
          >
            <div className="nn-workspace-nav-stats">
              <div style={{ textAlign: "center" }}>
                <div
                  style={{
                    fontFamily: "'Syne',sans-serif",
                    fontWeight: 800,
                    fontSize: 18,
                    color: theme.accent,
                    lineHeight: 1,
                  }}
                >
                  {notes.length}
                </div>
                <div style={{ color: theme.mutedText, fontSize: 16 }}>Notes</div>
              </div>
              <div style={{ textAlign: "center" }}>
                <div
                  style={{
                    fontFamily: "'Syne',sans-serif",
                    fontWeight: 800,
                    fontSize: 18,
                    color: theme.accent,
                    lineHeight: 1,
                  }}
                >
                  {books.length}
                </div>
                <div style={{ color: theme.mutedText, fontSize: 16 }}>Books</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowDashboard(true)}
              aria-label="Open profile settings"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                background: theme.troughBg,
                border: `1px solid ${theme.border}`,
                borderRadius: 100,
                padding: "4px 12px 4px 6px",
                minHeight: 44,
                cursor: "pointer",
                maxWidth: 150,
              }}
            >
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: theme.accent,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 16,
                  fontWeight: 700,
                  color: "#fff",
                  flexShrink: 0,
                }}
              >
                {userName[0]?.toUpperCase() || "U"}
              </span>
              <span
                style={{
                  color: theme.text,
                  fontSize: 16,
                  fontWeight: 600,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {userName || "Account"}
              </span>
            </button>

            {userRole === "admin" && (
              <button
                type="button"
                onClick={() => navigate(ROUTES.ADMIN_PRIVACY)}
                style={{
                  background: theme.troughBg,
                  border: `1px solid ${theme.borderFocus}`,
                  color: theme.text,
                  borderRadius: 100,
                  padding: "8px 14px",
                  minHeight: 44,
                  cursor: "pointer",
                  fontSize: 16,
                  fontWeight: 700,
                }}
              >
                🛡️ Admin DPDP
              </button>
            )}

            <button
              type="button"
              aria-label="Lock workspace"
              onClick={() => {
                setUnlockInput("");
                navigate(ROUTES.LOGIN);
              }}
              style={{
                background: theme.troughBg,
                border: `1px solid ${theme.border}`,
                color: theme.text,
                borderRadius: 100,
                padding: "8px 14px",
                minHeight: 44,
                minWidth: 44,
                cursor: "pointer",
                fontSize: 16,
                fontWeight: 600,
              }}
            >
              🔒 <span className="nn-hide-mobile">Lock</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              style={{
                background: "rgba(239,68,68,0.12)",
                border: "1px solid rgba(239,68,68,0.3)",
                color: "#f87171",
                borderRadius: 100,
                padding: "8px 14px",
                minHeight: 44,
                cursor: "pointer",
                fontSize: 16,
                fontWeight: 600,
              }}
            >
              Log Out
            </button>
          </div>
        </nav>

        <div
          className="nn-workspace-tabs-wrap"
          style={{
            borderBottom: `1px solid ${theme.border}`,
            background: theme.navBg,
          }}
        >
          <div
            role="tablist"
            aria-label="Workspace sections"
            className="nn-workspace-tabs"
            style={{
              background: theme.troughBg,
              border: `1px solid ${theme.border}`,
            }}
          >
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                className="nn-workspace-tab-btn"
                onClick={() => {
                  setActiveTab(tab.key);
                  setActiveBookId(null);
                }}
                style={{
                  padding: "10px 18px",
                  minHeight: 44,
                  borderRadius: 100,
                  border: "none",
                  cursor: "pointer",
                  fontFamily: "'Syne',sans-serif",
                  fontWeight: 700,
                  fontSize: 16,
                  transition: "all 0.2s",
                  background: activeTab === tab.key ? theme.accent : "transparent",
                  color: activeTab === tab.key ? "#fff" : theme.mutedText,
                }}
              >
                {tab.shortLabel}
                <span className="nn-tab-count">{tab.count}</span>
              </button>
            ))}
          </div>
        </div>

        <main className="nn-workspace-content">
          {workspaceLoadError && (
            <div
              role="alert"
              style={{
                background: "rgba(239,68,68,0.14)",
                border: "1px solid rgba(239,68,68,0.45)",
                borderRadius: 14,
                padding: 16,
                marginBottom: 20,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
                color: theme.text,
                fontSize: 16,
              }}
            >
              <span>{workspaceLoadError}</span>
              <button
                type="button"
                onClick={loadWorkspaceData}
                style={{
                  minHeight: 44,
                  padding: "8px 16px",
                  borderRadius: 10,
                  border: "none",
                  background: theme.accent,
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: 16,
                  cursor: "pointer",
                }}
              >
                Retry
              </button>
            </div>
          )}

          {activeTab === "add" && (
            <div style={{ animation: "slideIn 0.3s ease" }}>
              <h1
                style={{
                  fontFamily: "'Syne',sans-serif",
                  fontWeight: 800,
                  fontSize: 28,
                  color: theme.text,
                  marginBottom: 8,
                }}
              >
                Capture a Thought
              </h1>
              <p style={{ color: theme.mutedText, marginBottom: 24, fontSize: 16 }}>
                Your ideas deserve to be remembered.
              </p>

              <form
                onSubmit={handleAddNote}
                className="nn-note-editor-card"
                style={{
                  background: theme.cardBg,
                  border: `1px solid ${theme.border}`,
                  borderRadius: 24,
                  padding: 28,
                }}
              >
                <FormErrorBanner message={addNoteError} />

                <div style={{ marginBottom: 18 }}>
                  <label
                    htmlFor="add-note-title"
                    style={{
                      display: "block",
                      color: theme.text,
                      fontSize: 16,
                      fontWeight: 600,
                      marginBottom: 8,
                    }}
                  >
                    Note Title
                  </label>
                  <input
                    id="add-note-title"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder="Give your thought a name..."
                    style={inputStyle()}
                  />
                </div>

                <div style={{ marginBottom: 20 }}>
                  <label
                    htmlFor="add-note-content"
                    style={{
                      display: "block",
                      color: theme.text,
                      fontSize: 16,
                      fontWeight: 600,
                      marginBottom: 8,
                    }}
                  >
                    Content
                  </label>
                  <textarea
                    id="add-note-content"
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    placeholder="Write your note..."
                    rows={7}
                    style={{ ...inputStyle(), resize: "vertical" }}
                  />
                </div>

                <div style={{ marginBottom: 20 }}>
                  <p
                    style={{
                      color: theme.text,
                      fontSize: 16,
                      fontWeight: 600,
                      marginBottom: 8,
                    }}
                  >
                    Attachments (Images over 200KB auto-compress to WebP)
                  </p>
                  <div
                    style={{
                      display: "flex",
                      gap: 10,
                      flexWrap: "wrap",
                      alignItems: "center",
                    }}
                  >
                    <label
                      style={{
                        padding: "10px 18px",
                        minHeight: 44,
                        borderRadius: 12,
                        border: `1px dashed ${theme.border}`,
                        background: theme.innerCard,
                        color: theme.text,
                        cursor: "pointer",
                        fontSize: 16,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      📁 Choose Files...
                      <input
                        type="file"
                        multiple
                        accept="image/*,application/pdf"
                        style={{ display: "none" }}
                        onChange={(e) => {
                          const files = Array.from(e.target.files || []);
                          setNoteAttachments((prev) => {
                            const combined = [...prev, ...files];
                            if (combined.length > MAX_ATTACHMENTS) {
                              setAddNoteError(
                                `Maximum ${MAX_ATTACHMENTS} files allowed.`
                              );
                              return prev;
                            }
                            setAddNoteError("");
                            return combined;
                          });
                        }}
                      />
                    </label>
                    {noteAttachments.map((file, idx) => (
                      <div
                        key={`${file.name}-${idx}`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          background: theme.troughBg,
                          border: `1px solid ${theme.border}`,
                          padding: "4px 10px",
                          borderRadius: 10,
                          fontSize: 16,
                        }}
                      >
                        <span aria-hidden="true">
                          {file.type.startsWith("image/") ? "🖼️" : "📄"}
                        </span>
                        <span
                          style={{
                            maxWidth: 130,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            color: theme.text,
                          }}
                        >
                          {file.name}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${file.name}`}
                          onClick={() =>
                            setNoteAttachments((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          style={{
                            background: "none",
                            border: "none",
                            color: "#f87171",
                            cursor: "pointer",
                            fontSize: 16,
                            minWidth: 44,
                            minHeight: 44,
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 12,
                  }}
                >
                  <select
                    aria-label="Select Book folder"
                    value={noteBookId}
                    onChange={(e) => setNoteBookId(e.target.value)}
                    style={{ ...inputStyle(), width: "auto", minWidth: 200 }}
                  >
                    <option value="" style={{ background: theme.bg, color: theme.text }}>
                      Unassigned Book Folder
                    </option>
                    {books.map((b) => (
                      <option
                        key={b._id}
                        value={b._id}
                        style={{ background: theme.bg, color: theme.text }}
                      >
                        {b.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="submit"
                    disabled={uploadingFile}
                    style={{
                      padding: "12px 28px",
                      minHeight: 48,
                      borderRadius: 12,
                      border: "none",
                      background: theme.accent,
                      color: "#fff",
                      fontWeight: 700,
                      fontSize: 16,
                      fontFamily: "'Syne',sans-serif",
                      cursor: uploadingFile ? "wait" : "pointer",
                      opacity: uploadingFile ? 0.75 : 1,
                    }}
                  >
                    {uploadingFile ? "Compressing & Saving..." : "Save Note ✦"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === "list" && (
            <div style={{ animation: "slideIn 0.3s ease" }}>
              <h1
                style={{
                  fontFamily: "'Syne',sans-serif",
                  fontWeight: 800,
                  fontSize: 28,
                  color: theme.text,
                  marginBottom: 8,
                }}
              >
                Your Notes
              </h1>
              <p style={{ color: theme.mutedText, fontSize: 16, marginBottom: 24 }}>
                Review pinned or recent notes
              </p>
              {loadingNotes ? (
                <p role="status" style={{ color: theme.mutedText, fontSize: 16 }}>
                  Loading your notes...
                </p>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                    gap: 18,
                  }}
                >
                  {filteredNotes.map((note) => (
                    <NoteCard
                      key={note._id}
                      note={note}
                      theme={theme}
                      books={books}
                      handlePinNote={handlePinNote}
                      handleDeleteNote={handleDeleteNote}
                      deleteConfirmId={deleteConfirmId}
                      deletingNoteId={deletingNoteId}
                      pinningNoteId={pinningNoteId}
                      setSelectedNote={setSelectedNote}
                    />
                  ))}
                  {filteredNotes.length === 0 && (
                    <p style={{ color: theme.mutedText, fontSize: 16 }}>
                      No notes captured yet.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === "books" && !activeBookId && (
            <div style={{ animation: "slideIn 0.3s ease" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 12,
                  marginBottom: 24,
                }}
              >
                <div>
                  <h1
                    style={{
                      fontFamily: "'Syne',sans-serif",
                      fontWeight: 800,
                      fontSize: 28,
                      color: theme.text,
                    }}
                  >
                    Your Books
                  </h1>
                  <p style={{ color: theme.mutedText, fontSize: 16 }}>
                    Organize your notes into collections
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewBookForm(!showNewBookForm);
                    setCreateBookError("");
                  }}
                  style={{
                    padding: "10px 20px",
                    minHeight: 44,
                    borderRadius: 100,
                    border: "none",
                    background: theme.accent,
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: 16,
                    cursor: "pointer",
                  }}
                >
                  {showNewBookForm ? "✕ Cancel" : "＋ Create Book"}
                </button>
              </div>

              {showNewBookForm && (
                <form
                  onSubmit={handleCreateBook}
                  style={{
                    background: theme.cardBg,
                    border: `1px solid ${theme.border}`,
                    borderRadius: 16,
                    padding: 20,
                    marginBottom: 24,
                  }}
                >
                  <FormErrorBanner message={createBookError} />
                  <div style={{ marginBottom: 14 }}>
                    <label
                      htmlFor="new-book-name"
                      style={{
                        display: "block",
                        fontSize: 16,
                        fontWeight: 600,
                        color: theme.text,
                        marginBottom: 6,
                      }}
                    >
                      Book Title
                    </label>
                    <input
                      id="new-book-name"
                      value={newBookName}
                      onChange={(e) => setNewBookName(e.target.value)}
                      placeholder="Book title..."
                      style={inputStyle()}
                    />
                  </div>
                  <div style={{ marginBottom: 16 }}>
                    <label
                      htmlFor="new-book-desc"
                      style={{
                        display: "block",
                        fontSize: 16,
                        fontWeight: 600,
                        color: theme.text,
                        marginBottom: 6,
                      }}
                    >
                      Description
                    </label>
                    <input
                      id="new-book-desc"
                      value={newBookDesc}
                      onChange={(e) => setNewBookDesc(e.target.value)}
                      placeholder="Brief description..."
                      style={inputStyle()}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={creatingBook}
                    style={{
                      padding: "10px 22px",
                      minHeight: 44,
                      borderRadius: 10,
                      background: theme.accent,
                      border: "none",
                      color: "#fff",
                      fontWeight: 700,
                      fontSize: 16,
                      cursor: creatingBook ? "wait" : "pointer",
                    }}
                  >
                    {creatingBook ? "Creating..." : "Create Book ✦"}
                  </button>
                </form>
              )}

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
                  gap: 18,
                }}
              >
                {books.map((book) => (
                  <div
                    key={book._id}
                    style={{
                      background: theme.cardBg,
                      border: `1px solid ${theme.border}`,
                      borderRadius: 16,
                      padding: 20,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 26, marginBottom: 8 }} aria-hidden="true">
                        {book.color || "📚"}
                      </div>
                      <h2
                        style={{
                          fontFamily: "'Syne',sans-serif",
                          fontSize: 20,
                          color: theme.text,
                        }}
                      >
                        {book.name}
                      </h2>
                      <p style={{ color: theme.mutedText, fontSize: 16, marginTop: 4 }}>
                        {book.desc || "No description"}
                      </p>
                    </div>
                    <div
                      style={{
                        marginTop: 16,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveBookId(book._id)}
                        style={{
                          minHeight: 44,
                          padding: "8px 14px",
                          borderRadius: 10,
                          border: `1px solid ${theme.border}`,
                          background: theme.troughBg,
                          color: theme.text,
                          fontSize: 16,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Open ({notes.filter((n) => n.bookId === book._id).length})
                      </button>
                      <button
                        type="button"
                        disabled={deletingBookId === book._id}
                        onClick={() => handleDeleteBook(book._id)}
                        style={{
                          minHeight: 44,
                          padding: "8px 14px",
                          borderRadius: 10,
                          background: "rgba(239,68,68,0.12)",
                          border: "1px solid rgba(239,68,68,0.3)",
                          color: "#f87171",
                          cursor: deletingBookId === book._id ? "wait" : "pointer",
                          fontSize: 16,
                          fontWeight: 600,
                        }}
                      >
                        {deletingBookId === book._id ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "books" && activeBookId && (
            <div style={{ animation: "slideIn 0.3s ease" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  marginBottom: 24,
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  onClick={() => setActiveBookId(null)}
                  style={{
                    background: theme.troughBg,
                    border: `1px solid ${theme.border}`,
                    color: theme.text,
                    padding: "8px 16px",
                    minHeight: 44,
                    borderRadius: 100,
                    cursor: "pointer",
                    fontWeight: 700,
                    fontSize: 16,
                  }}
                >
                  ← Back to Books
                </button>
                <div>
                  <h1
                    style={{
                      fontFamily: "'Syne',sans-serif",
                      fontWeight: 800,
                      fontSize: 26,
                      color: theme.text,
                      margin: 0,
                    }}
                  >
                    {books.find((b) => b._id === activeBookId)?.color || "📚"}{" "}
                    {books.find((b) => b._id === activeBookId)?.name}
                  </h1>
                  <p style={{ color: theme.mutedText, fontSize: 16, marginTop: 4 }}>
                    {books.find((b) => b._id === activeBookId)?.desc ||
                      "No description provided."}
                  </p>
                </div>
              </div>

              <div className="book-contents-grid">
                <div>
                  <h2
                    style={{
                      fontFamily: "'Syne',sans-serif",
                      color: theme.text,
                      marginBottom: 16,
                      fontSize: 20,
                    }}
                  >
                    Book Contents
                  </h2>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 16 }}>
                    {notes
                      .filter((n) => String(n.bookId) === String(activeBookId))
                      .map((note) => (
                        <NoteCard
                          key={note._id}
                          note={note}
                          theme={theme}
                          books={books}
                          handlePinNote={handlePinNote}
                          handleDeleteNote={handleDeleteNote}
                          deleteConfirmId={deleteConfirmId}
                          deletingNoteId={deletingNoteId}
                          pinningNoteId={pinningNoteId}
                          setSelectedNote={setSelectedNote}
                        />
                      ))}
                    {notes.filter((n) => String(n.bookId) === String(activeBookId))
                      .length === 0 && (
                      <p style={{ color: theme.mutedText, fontSize: 16 }}>
                        This book is empty. Add a note to get started.
                      </p>
                    )}
                  </div>
                </div>

                <form
                  onSubmit={handleAddNoteToBook}
                  style={{
                    background: theme.cardBg,
                    border: `1px solid ${theme.border}`,
                    borderRadius: 20,
                    padding: 20,
                    alignSelf: "start",
                  }}
                >
                  <h2
                    style={{
                      fontFamily: "'Syne',sans-serif",
                      color: theme.text,
                      marginBottom: 14,
                      fontSize: 18,
                    }}
                  >
                    Add Note to Book ✦
                  </h2>
                  <FormErrorBanner message={bookNoteError} />

                  <div style={{ marginBottom: 14 }}>
                    <label
                      htmlFor="book-note-title"
                      style={{
                        display: "block",
                        color: theme.text,
                        fontSize: 16,
                        fontWeight: 600,
                        marginBottom: 6,
                      }}
                    >
                      Title
                    </label>
                    <input
                      id="book-note-title"
                      value={bookNoteTitle}
                      onChange={(e) => setBookNoteTitle(e.target.value)}
                      placeholder="Title..."
                      style={inputStyle()}
                    />
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label
                      htmlFor="book-note-content"
                      style={{
                        display: "block",
                        color: theme.text,
                        fontSize: 16,
                        fontWeight: 600,
                        marginBottom: 6,
                      }}
                    >
                      Content
                    </label>
                    <textarea
                      id="book-note-content"
                      value={bookNoteContent}
                      onChange={(e) => setBookNoteContent(e.target.value)}
                      placeholder="Type note content here..."
                      rows={5}
                      style={{ ...inputStyle(), resize: "vertical" }}
                    />
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label
                      style={{
                        padding: "10px 14px",
                        minHeight: 44,
                        borderRadius: 10,
                        border: `1px dashed ${theme.border}`,
                        background: theme.innerCard,
                        color: theme.text,
                        cursor: "pointer",
                        fontSize: 16,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      📁 Attach Files...
                      <input
                        type="file"
                        multiple
                        accept="image/*,application/pdf"
                        style={{ display: "none" }}
                        onChange={(e) => {
                          const files = Array.from(e.target.files || []);
                          setBookNoteAttachments((prev) => {
                            const combined = [...prev, ...files];
                            if (combined.length > MAX_ATTACHMENTS) {
                              setBookNoteError(
                                `Maximum ${MAX_ATTACHMENTS} files allowed.`
                              );
                              return prev;
                            }
                            setBookNoteError("");
                            return combined;
                          });
                        }}
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={uploadingBookNoteFile}
                    style={{
                      width: "100%",
                      minHeight: 48,
                      padding: "12px",
                      borderRadius: 12,
                      border: "none",
                      background: theme.accent,
                      color: "#fff",
                      fontWeight: 700,
                      fontSize: 16,
                      cursor: uploadingBookNoteFile ? "wait" : "pointer",
                    }}
                  >
                    {uploadingBookNoteFile ? "Saving Note..." : "Save Note ✦"}
                  </button>
                </form>
              </div>
            </div>
          )}

          {activeTab === "search" && (
            <div style={{ animation: "slideIn 0.3s ease" }}>
              <h1
                style={{
                  fontFamily: "'Syne',sans-serif",
                  fontWeight: 800,
                  fontSize: 28,
                  color: theme.text,
                  marginBottom: 14,
                }}
              >
                Search Notes
              </h1>
              <input
                aria-label="Search through your notes"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search through your notes..."
                style={{ ...inputStyle(), marginBottom: 24 }}
              />
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                  gap: 18,
                }}
              >
                {filteredNotes.map((note) => (
                  <NoteCard
                    key={note._id}
                    note={note}
                    theme={theme}
                    books={books}
                    handlePinNote={handlePinNote}
                    handleDeleteNote={handleDeleteNote}
                    deleteConfirmId={deleteConfirmId}
                    deletingNoteId={deletingNoteId}
                    pinningNoteId={pinningNoteId}
                    setSelectedNote={setSelectedNote}
                  />
                ))}
                {filteredNotes.length === 0 && (
                  <p style={{ color: theme.mutedText, fontSize: 16 }}>
                    No matching notes found.
                  </p>
                )}
              </div>
            </div>
          )}
        </main>

        {showDashboard && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-modal-title"
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.65)",
              backdropFilter: "blur(8px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1100,
              padding: 12,
            }}
          >
            <div
              className="nn-profile-modal"
              style={{
                background: theme.cardBg,
                border: `1px solid ${theme.border}`,
                width: "100%",
                maxWidth: 520,
                borderRadius: 24,
                padding: 32,
                position: "relative",
              }}
            >
              <button
                type="button"
                aria-label="Close profile dashboard"
                onClick={() => {
                  setShowDashboard(false);
                  setDeleteAccountConfirm(false);
                  setProfileError("");
                  setPasswordError("");
                }}
                style={{
                  position: "absolute",
                  right: 16,
                  top: 16,
                  background: theme.troughBg,
                  border: `1px solid ${theme.border}`,
                  borderRadius: 10,
                  color: theme.text,
                  fontSize: 18,
                  minWidth: 44,
                  minHeight: 44,
                  cursor: "pointer",
                }}
              >
                ✕
              </button>

              <h2
                id="profile-modal-title"
                style={{
                  fontFamily: "'Syne',sans-serif",
                  fontWeight: 800,
                  fontSize: 24,
                  color: theme.text,
                  marginBottom: 6,
                  paddingRight: 48,
                }}
              >
                Profile Dashboard
              </h2>
              <p style={{ color: theme.mutedText, fontSize: 16, marginBottom: 20 }}>
                {userEmail ? `Signed in as ${userEmail}` : "Manage your account and theme"}
              </p>

              <div
                style={{
                  background: theme.innerCard,
                  border: `1px solid ${theme.border}`,
                  borderRadius: 16,
                  padding: 16,
                  marginBottom: 20,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                <div>
                  <h3
                    style={{
                      fontFamily: "'Syne',sans-serif",
                      fontSize: 16,
                      color: theme.text,
                      fontWeight: 700,
                    }}
                  >
                    Theme
                  </h3>
                  <p style={{ color: theme.mutedText, fontSize: 16 }}>
                    Light or Dark
                  </p>
                </div>
                <div
                  style={{
                    display: "flex",
                    background: theme.bg,
                    padding: 4,
                    borderRadius: 100,
                    border: `1px solid ${theme.border}`,
                    gap: 4,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setIsDarkMode(false)}
                    style={{
                      padding: "8px 14px",
                      minHeight: 44,
                      borderRadius: 100,
                      border: "none",
                      fontSize: 16,
                      fontWeight: 700,
                      cursor: "pointer",
                      background: !isDarkMode ? theme.accent : "transparent",
                      color: !isDarkMode ? "#fff" : theme.mutedText,
                    }}
                  >
                    ☀️ Light
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsDarkMode(true)}
                    style={{
                      padding: "8px 14px",
                      minHeight: 44,
                      borderRadius: 100,
                      border: "none",
                      fontSize: 16,
                      fontWeight: 700,
                      cursor: "pointer",
                      background: isDarkMode ? theme.accent : "transparent",
                      color: isDarkMode ? "#fff" : theme.mutedText,
                    }}
                  >
                    🌙 Dark
                  </button>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: 10,
                  borderBottom: `1px solid ${theme.border}`,
                  marginBottom: 18,
                  paddingBottom: 10,
                }}
              >
                <button
                  type="button"
                  onClick={() => setDashTab("profile")}
                  style={{
                    background: "none",
                    border: "none",
                    minHeight: 44,
                    padding: "6px 10px",
                    cursor: "pointer",
                    fontSize: 16,
                    fontWeight: 700,
                    color: dashTab === "profile" ? theme.accent : theme.mutedText,
                  }}
                >
                  Edit Profile
                </button>
                <button
                  type="button"
                  onClick={() => setDashTab("security")}
                  style={{
                    background: "none",
                    border: "none",
                    minHeight: 44,
                    padding: "6px 10px",
                    cursor: "pointer",
                    fontSize: 16,
                    fontWeight: 700,
                    color: dashTab === "security" ? theme.accent : theme.mutedText,
                  }}
                >
                  Change Password
                </button>
                <button
                  type="button"
                  onClick={() => setDashTab("privacy")}
                  style={{
                    background: "none",
                    border: "none",
                    minHeight: 44,
                    padding: "6px 10px",
                    cursor: "pointer",
                    fontSize: 16,
                    fontWeight: 700,
                    color: dashTab === "privacy" ? theme.accent : theme.mutedText,
                  }}
                >
                  Privacy &amp; Rights
                </button>
              </div>

              {dashTab === "profile" && (
                <form onSubmit={handleUpdateProfile}>
                  <FormErrorBanner message={profileError} />
                  <div style={{ marginBottom: 14 }}>
                    <label
                      htmlFor="edit-profile-name"
                      style={{
                        display: "block",
                        fontSize: 16,
                        color: theme.text,
                        marginBottom: 6,
                        fontWeight: 700,
                      }}
                    >
                      Profile Name
                    </label>
                    <input
                      id="edit-profile-name"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      style={inputStyle()}
                    />
                  </div>
                  <div style={{ marginBottom: 18 }}>
                    <label
                      htmlFor="edit-profile-email"
                      style={{
                        display: "block",
                        fontSize: 16,
                        color: theme.text,
                        marginBottom: 6,
                        fontWeight: 700,
                      }}
                    >
                      Email Address
                    </label>
                    <input
                      id="edit-profile-email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      style={inputStyle()}
                    />
                  </div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      style={{
                        padding: "10px 20px",
                        minHeight: 44,
                        borderRadius: 10,
                        border: "none",
                        background: theme.accent,
                        color: "#fff",
                        fontWeight: 700,
                        fontSize: 16,
                        cursor: savingProfile ? "wait" : "pointer",
                      }}
                    >
                      {savingProfile ? "Saving..." : "Save Changes"}
                    </button>
                    <button
                      type="button"
                      disabled={deletingAccount}
                      onClick={handleDeleteAccount}
                      style={{
                        padding: "10px 20px",
                        minHeight: 44,
                        borderRadius: 10,
                        border: "none",
                        background: deleteAccountConfirm
                          ? "#dc2626"
                          : "rgba(239,68,68,0.12)",
                        color: deleteAccountConfirm ? "#fff" : "#f87171",
                        fontWeight: 700,
                        fontSize: 16,
                        cursor: deletingAccount ? "wait" : "pointer",
                      }}
                    >
                      {deletingAccount
                        ? "Deleting..."
                        : deleteAccountConfirm
                        ? "Confirm Permanent Delete?"
                        : "Delete Profile"}
                    </button>
                  </div>
                </form>
              )}

              {dashTab === "security" && (
                <form onSubmit={handleChangePassword}>
                  <FormErrorBanner message={passwordError} />
                  <div style={{ marginBottom: 14 }}>
                    <label
                      htmlFor="pw-current"
                      style={{
                        display: "block",
                        fontSize: 16,
                        color: theme.text,
                        marginBottom: 6,
                        fontWeight: 700,
                      }}
                    >
                      Current Password
                    </label>
                    <input
                      id="pw-current"
                      type="password"
                      value={changePwOld}
                      onChange={(e) => setChangePwOld(e.target.value)}
                      style={inputStyle()}
                    />
                  </div>
                  <div style={{ marginBottom: 18 }}>
                    <label
                      htmlFor="pw-new"
                      style={{
                        display: "block",
                        fontSize: 16,
                        color: theme.text,
                        marginBottom: 6,
                        fontWeight: 700,
                      }}
                    >
                      New Password
                    </label>
                    <input
                      id="pw-new"
                      type="password"
                      value={changePwNew}
                      onChange={(e) => setChangePwNew(e.target.value)}
                      style={inputStyle()}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={changingPassword}
                    style={{
                      padding: "10px 22px",
                      minHeight: 44,
                      borderRadius: 10,
                      border: "none",
                      background: theme.accent,
                      color: "#fff",
                      fontWeight: 700,
                      fontSize: 16,
                      cursor: changingPassword ? "wait" : "pointer",
                    }}
                  >
                    {changingPassword ? "Updating..." : "Change Password"}
                  </button>
                </form>
              )}

              {dashTab === "privacy" && (
                <PrivacyRightsPanel
                  api={api}
                  theme={theme}
                  onConsentChanged={(accepted) => {
                    if (accepted) {
                      localStorage.setItem("nn_cookie_consent", "accepted");
                      setCookieConsent("accepted");
                      loadPlausibleScript();
                    } else {
                      localStorage.setItem("nn_cookie_consent", "rejected");
                      setCookieConsent("rejected");
                      unloadPlausibleScript();
                    }
                  }}
                  onAccountErased={(data) => {
                    clearToken();
                    setNotes([]);
                    setBooks([]);
                    setShowDashboard(false);
                    openThankYou({
                      type: "account_deleted",
                      title: `Account Scheduled for Erasure (${data?.deletionRequest?.requestId || "DEL"})`,
                      message:
                        data?.message ||
                        "Active workspace data purged; statutory & security logs retained for 1 year per DPDP Rules.",
                      returnPath: ROUTES.HOME,
                      returnLabel: "Return to Home →",
                    });
                  }}
                />
              )}
            </div>
          </div>
        )}

        {selectedNote && (
          <NoteDetailModal
            note={selectedNote}
            theme={theme}
            books={books}
            onClose={() => setSelectedNote(null)}
            onSave={handleSaveDetailedNote}
            onDelete={handleDeleteDetailedNote}
          />
        )}

        <div style={{ paddingBottom: 70 }}>
          <LegalFooter
            onNavigate={navigate}
            onResetConsent={handleResetConsent}
            theme={theme}
          />
        </div>
      </div>
      {renderSharedOverlays()}
    </>
  );
}
