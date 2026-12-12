import { useState, useEffect } from "react";
import { LegalModal, LegalFooter, CookieBanner } from "./LegalPages";

const getToken  = () => localStorage.getItem("nn_token");
const saveToken = (t) => localStorage.setItem("nn_token", t);
const clearToken = () => localStorage.removeItem("nn_token");

const authHeaders = () => ({
  "Content-Type": "application/json",
  ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
});

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:5000";

const api = {
  register: (data) =>
    fetch(`${API_BASE}/api/auth/register`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }).then(r => r.json()),

  login: (data) =>
    fetch(`${API_BASE}/api/auth/login`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }).then(r => r.json()),

  getNotes:   () => fetch(`${API_BASE}/api/notes`, { headers: authHeaders() }).then(r => r.json()),
  createNote: (formData) => fetch(`${API_BASE}/api/notes`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getToken()}` },
    body: formData,
  }).then(r => r.json()),
  deleteNote: (id)  => fetch(`${API_BASE}/api/notes/${id}`, { method:"DELETE", headers: authHeaders() }).then(r => r.json()),
  getBooks:   () => fetch(`${API_BASE}/api/books`, { headers: authHeaders() }).then(r => r.json()),
  createBook: (data) => fetch(`${API_BASE}/api/books`, { method:"POST", headers: authHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  deleteBook: (id)  => fetch(`${API_BASE}/api/books/${id}`, { method:"DELETE", headers: authHeaders() }).then(r => r.json()),
  updateNote: (id, data) => {
    const isFormData = data instanceof FormData;
    return fetch(`${API_BASE}/api/notes/${id}`, {
      method: "PUT",
      headers: isFormData ? { Authorization: `Bearer ${getToken()}` } : authHeaders(),
      body: isFormData ? data : JSON.stringify(data),
    }).then(r => r.json());
  },
  updateProfile: (data) => fetch(`${API_BASE}/api/auth/profile`, { method:"PUT", headers: authHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  changePassword: (data) => fetch(`${API_BASE}/api/auth/password`, { method:"PUT", headers: authHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  deleteAccount: () => fetch(`${API_BASE}/api/auth/account`, { method:"DELETE", headers: authHeaders() }).then(r => r.json()),
};

const PAGES = { HOME: "home", CREATE_ACCOUNT: "create_account", UNLOCK: "unlock", NOTES: "notes" };

const BOOK_COLORS = [
  { icon: "💼", name: "Work" },
  { icon: "🧠", name: "Personal" },
  { icon: "💡", name: "Ideas" },
  { icon: "📚", name: "Study" }
];

const FloatingParticle = ({ style, isDarkMode }) => (
  <div style={{
    position: "absolute", borderRadius: "50%",
    background: isDarkMode 
      ? "radial-gradient(circle, rgba(83,54,84,0.4), transparent)" 
      : "radial-gradient(circle, rgba(83,54,84,0.25), transparent)",
    animation: "float linear infinite", ...style,
  }} />
);

const makeGlobalStyles = (theme) => `
  @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@300;400;500&display=swap');
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: 'DM Sans', sans-serif; background-color: ${theme.bg}; color: ${theme.text}; transition: background-color 0.3s ease, color 0.3s ease; }
  :focus-visible { outline: 2px solid ${theme.borderFocus}; outline-offset: 2px; }
  @keyframes float {
    0% { transform: translateY(0) translateX(0) scale(1); opacity:0.6; }
    33% { transform: translateY(-80px) translateX(30px) scale(1.1); opacity:0.3; }
    66% { transform: translateY(-40px) translateX(-20px) scale(0.9); opacity:0.5; }
    100% { transform: translateY(0) translateX(0) scale(1); opacity:0.6; }
  }
  @keyframes fadeUp {
    from { opacity:0; transform:translateY(30px); }
    to { opacity:1; transform:translateY(0); }
  }
  @keyframes pulse-ring {
    0% { box-shadow: 0 0 0 0 ${theme.pulseRing}; }
    70% { box-shadow: 0 0 0 20px rgba(83,54,84,0); }
    100% { box-shadow: 0 0 0 0 rgba(83,54,84,0); }
  }
  @keyframes slideIn {
    from { opacity:0; transform: translateX(-20px); }
    to { opacity:1; transform: translateX(0); }
  }
  @keyframes expandDown {
    from { opacity:0; transform: translateY(-8px); }
    to { opacity:1; transform: translateY(0); }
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
  position: "absolute", inset: 0,
  backgroundImage: `linear-gradient(${theme.gridColor} 1px, transparent 1px), linear-gradient(90deg, ${theme.gridColor} 1px, transparent 1px)`,
  backgroundSize: "60px 60px",
  pointerEvents: "none",
});

const PARTICLES = [
  { width:300, height:300, top:"5%", left:"10%", animationDuration:"12s" },
  { width:200, height:200, top:"60%", left:"70%", animationDuration:"9s" },
  { width:150, height:150, top:"30%", left:"80%", animationDuration:"15s" },
  { width:400, height:400, top:"70%", left:"5%", animationDuration:"18s" },
  { width:120, height:120, top:"15%", left:"55%", animationDuration:"7s" },
];

const MAX_ATTACHMENTS = 5;

function EyeBtn({ show, onToggle, theme }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      style={{
        position:"absolute", right:16, top:"50%", transform:"translateY(-50%)",
        background:"none", border:"none", cursor:"pointer", color: theme.mutedText,
        fontSize:18, lineHeight:1, padding:0, display:"flex", alignItems:"center",
      }}
      tabIndex={-1}
      aria-label={show ? "Hide password" : "Show password"}
    >
      {show ? "🙈" : "👁"}
    </button>
  );
}

function Notif({ msg, type, theme }) {
  return (
    <div style={{
      position: "fixed", top: 24, left: "50%", transform: "translateX(-50%)",
      padding: "14px 28px", borderRadius: 16, color: "#fff", zIndex: 1000,
      fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 14,
      boxShadow: "0 16px 32px rgba(0,0,0,0.25)", animation: "notifSlide 2.8s ease forwards",
      background: type === "error" ? "#ef4444" : theme.accent,
    }}>
      {msg}
    </div>
  );
}

function SecureThumbnail({ noteId, attachmentId }) {
  const [src, setSrc] = useState(null);

  useEffect(() => {
    let active = true;
    let localUrl = null;
    const fetchImg = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/notes/${noteId}/attachments/${attachmentId}`, {
          headers: { Authorization: `Bearer ${getToken()}` },
        });
        if (!res.ok) throw new Error("Failed to load thumbnail");
        const blob = await res.blob();
        if (active) {
          localUrl = URL.createObjectURL(blob);
          setSrc(localUrl);
        }
      } catch (err) {
        // fail silently
      }
    };
    fetchImg();
    return () => {
      active = false;
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [noteId, attachmentId]);

  if (!src) return <span style={{ fontSize: 14 }}>🖼️</span>;
  return <img src={src} alt="thumbnail" style={{ width: "100%", height: "100%", objectFit: "cover" }} />;
}

function NoteCard({ note, theme, books, handlePinNote, handleDeleteNote, deleteConfirmId, setSelectedNote }) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Open note: ${note.title}`}
      onClick={(e) => {
        if (e.target.tagName === "SPAN" || e.target.tagName === "BUTTON") return;
        setSelectedNote(note);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setSelectedNote(note);
        }
      }}
      style={{
        background: theme.cardBg,
        border: `1px solid ${note.isPinned ? theme.borderFocus : theme.border}`,
        borderRadius: 18,
        padding: 20,
        position: "relative",
        cursor: "pointer",
        transition: "all 0.2s ease",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        minHeight: 180,
      }}
      onMouseEnter={e => {
        e.currentTarget.style.transform = "translateY(-4px)";
        e.currentTarget.style.boxShadow = `0 12px 24px ${theme.accentGlow}`;
      }}
      onMouseLeave={e => {
        e.currentTarget.style.transform = "translateY(0)";
        e.currentTarget.style.boxShadow = "none";
      }}
    >
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12, alignItems: "flex-start" }}>
          <h4 style={{ fontFamily: "'Syne',sans-serif", color: theme.text, fontSize: 16, fontWeight: 700, margin: 0, paddingRight: 8, overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>
            {note.title}
          </h4>
          <button
            type="button"
            aria-label={note.isPinned ? "Unpin note" : "Pin note"}
            onClick={(e) => { e.stopPropagation(); handlePinNote(note._id, note.isPinned); }}
            style={{ background: "none", border: "none", cursor: "pointer", fontSize: 16, padding: "2px 4px", transition: "transform 0.1s" }}
            onMouseEnter={e => e.currentTarget.style.transform = "scale(1.2)"}
            onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}
          >
            {note.isPinned ? "📌" : "📍"}
          </button>
        </div>
        <p style={{ color: theme.mutedText, fontSize: 13, whiteSpace: "pre-wrap", overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", margin: 0 }}>
          {note.content}
        </p>

        {note.attachments && note.attachments.length > 0 && (
          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            {note.attachments.map((att) => {
              const isImage = att.mimetype.startsWith("image/");
              return (
                <div key={att._id} style={{
                  width: 44, height: 44, borderRadius: 8,
                  border: `1px solid ${theme.border}`, background: theme.innerCard,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 16, overflow: "hidden", position: "relative"
                }} title={att.filename}>
                  {isImage ? (
                    <SecureThumbnail noteId={note._id} attachmentId={att._id} />
                  ) : (
                    "📄"
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div style={{ marginTop: 20, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 11, color: theme.accent, fontWeight: "bold", background: theme.troughBg, padding: "4px 8px", borderRadius: 6 }}>
          {books.find(b => b._id === note.bookId)?.name || "Unassigned"}
        </span>
        <button
          onClick={() => handleDeleteNote(note._id)}
          style={{ background: "transparent", border: "none", color: "#f87171", cursor: "pointer", fontSize: 12, fontWeight: 500 }}
        >
          {deleteConfirmId === note._id ? "Confirm?" : "Delete"}
        </button>
      </div>
    </div>
  );
}

function NoteDetailModal({ note, theme, books, onClose, onSave, onDelete }) {
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [bookId, setBookId] = useState(note.bookId || "");
  const [existingAttachments, setExistingAttachments] = useState(note.attachments || []);
  const [newAttachments, setNewAttachments] = useState([]);
  const [deletedIds, setDeletedIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  const [activeMedia, setActiveMedia] = useState(null);
  const [loadingMedia, setLoadingMedia] = useState(false);

  const handleOpenAttachment = async (att) => {
    setLoadingMedia(true);
    try {
      const res = await fetch(`${API_BASE}/api/notes/${note._id}/attachments/${att._id}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setActiveMedia({
        type: att.mimetype.startsWith("image/") ? "image" : "pdf",
        url,
        name: att.filename
      });
    } catch {
      alert("Failed to load attachment");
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
    if (!title.trim() || !content.trim()) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("title", title.trim());
      fd.append("content", content.trim());
      fd.append("bookId", bookId || "");
      if (deletedIds.length > 0) {
        fd.append("deleteAttachments", JSON.stringify(deletedIds));
      }
      newAttachments.forEach(f => fd.append("attachments", f));

      await onSave(note._id, fd);
    } catch (err) {
      // handled by parent
    } finally {
      setSaving(false);
    }
  };

  const isImage = (mime) => mime.startsWith("image/");

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)",
      backdropFilter: "blur(12px)", display: "flex", alignItems: "center",
      justifyContent: "center", zIndex: 500, animation: "fadeUp 0.3s ease",
      padding: 20
    }}>
      <div style={{
        background: theme.cardBg, border: `1px solid ${theme.border}`,
        width: "100%", maxWidth: 840, borderRadius: 24, display: "flex",
        flexDirection: "column", maxHeight: "90vh", overflow: "hidden",
        boxShadow: "0 24px 64px rgba(0,0,0,0.4)"
      }}>
        {/* Header */}
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "20px 28px", borderBottom: `1px solid ${theme.border}`
        }}>
          <span style={{ fontFamily: "'Syne',sans-serif", fontWeight: 800, color: theme.text, fontSize: 18 }}>
            Note Details
          </span>
          <button onClick={onClose} style={{
            background: "none", border: "none", color: theme.text, fontSize: 20, cursor: "pointer"
          }}>✕</button>
        </div>

        {/* Content Body Grid */}
        <div style={{
          display: "grid", gridTemplateColumns: "1fr 1fr", gap: 28, padding: 28,
          overflowY: "auto", flex: 1, minHeight: 0
        }}>
          {/* Left Side: Inputs */}
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div>
              <label style={{ display: "block", color: theme.mutedText, fontSize: 12, fontWeight: 700, textTransform: "uppercase", marginBottom: 6 }}>Title</label>
              <input
                value={title}
                onChange={e => setTitle(e.target.value)}
                style={{
                  width: "100%", padding: "12px 16px", borderRadius: 10,
                  background: theme.inputBg, border: `1px solid ${theme.border}`,
                  color: theme.text, fontSize: 16, fontWeight: "bold", outline: "none"
                }}
              />
            </div>
            <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
              <label style={{ display: "block", color: theme.mutedText, fontSize: 12, fontWeight: 700, textTransform: "uppercase", marginBottom: 6 }}>Content</label>
              <textarea
                value={content}
                onChange={e => setContent(e.target.value)}
                style={{
                  width: "100%", flex: 1, padding: "12px 16px", borderRadius: 10,
                  background: theme.inputBg, border: `1px solid ${theme.border}`,
                  color: theme.text, fontSize: 14, outline: "none", resize: "none",
                  minHeight: 200, fontFamily: "'DM Sans', sans-serif"
                }}
              />
            </div>
            <div>
              <label style={{ display: "block", color: theme.mutedText, fontSize: 12, fontWeight: 700, textTransform: "uppercase", marginBottom: 6 }}>Book Folder</label>
              <select
                value={bookId}
                onChange={e => setBookId(e.target.value)}
                style={{
                  width: "100%", padding: "10px 14px", borderRadius: 10,
                  background: theme.inputBg, border: `1px solid ${theme.border}`,
                  color: theme.text, outline: "none"
                }}
              >
                <option value="" style={{ background: theme.bg === "#000000" ? "#120c13" : "#ffffff", color: theme.text }}>Unassigned Book Folder</option>
                {books.map(b => (
                  <option key={b._id} value={b._id} style={{ background: theme.bg === "#000000" ? "#120c13" : "#ffffff", color: theme.text }}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Right Side: Attachments */}
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div>
              <label style={{ display: "block", color: theme.mutedText, fontSize: 12, fontWeight: 700, textTransform: "uppercase", marginBottom: 8 }}>
                Attachments
              </label>

              {/* Current Attachments */}
              <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 180, overflowY: "auto", marginBottom: 14 }}>
                {existingAttachments.filter(att => !deletedIds.includes(att._id)).map(att => (
                  <div key={att._id} style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    background: theme.troughBg, border: `1px solid ${theme.border}`,
                    padding: "10px 14px", borderRadius: 12
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }} onClick={() => handleOpenAttachment(att)}>
                      <span>{isImage(att.mimetype) ? "🖼️" : "📄"}</span>
                      <span style={{ fontSize: 13, fontWeight: 600, color: theme.text, maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {att.filename}
                      </span>
                    </div>
                    <button
                      onClick={() => setDeletedIds(prev => [...prev, att._id])}
                      style={{ background: "none", border: "none", color: "#f87171", cursor: "pointer", fontSize: 14 }}
                      title="Remove Attachment"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                {existingAttachments.filter(att => !deletedIds.includes(att._id)).length === 0 && (
                  <p style={{ color: theme.mutedText, fontSize: 13, fontStyle: "italic" }}>No attachments saved yet.</p>
                )}
              </div>

              {/* New Attachments */}
              <label style={{ display: "block", color: theme.mutedText, fontSize: 12, fontWeight: 700, textTransform: "uppercase", marginBottom: 6 }}>
                Add More Files
              </label>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <label style={{
                  padding: "12px", borderRadius: 10, border: `1px dashed ${theme.border}`,
                  background: theme.innerCard, color: theme.text, cursor: "pointer", fontSize: 13,
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 8
                }}>
                  📁 Select images/PDFs...
                  <input
                    type="file"
                    multiple
                    accept="image/*,application/pdf"
                    style={{ display: "none" }}
                    onChange={e => {
                      const files = Array.from(e.target.files || []);
                      setNewAttachments(prev => {
                        const combined = [...prev, ...files];
                        if (combined.length > MAX_ATTACHMENTS) {
                          alert(`Max ${MAX_ATTACHMENTS} files allowed.`);
                          return prev;
                        }
                        return combined;
                      });
                    }}
                  />
                </label>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", maxHeight: 100, overflowY: "auto" }}>
                  {newAttachments.map((file, idx) => (
                    <div key={idx} style={{
                      display: "flex", alignItems: "center", gap: 6, background: theme.troughBg,
                      border: `1px solid ${theme.border}`, padding: "6px 10px", borderRadius: 8, fontSize: 12
                    }}>
                      <span>{file.type.startsWith("image/") ? "🖼️" : "📄"}</span>
                      <span style={{ maxWidth: 100, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: theme.text }}>
                        {file.name}
                      </span>
                      <button
                        onClick={() => setNewAttachments(prev => prev.filter((_, i) => i !== idx))}
                        style={{ background: "none", border: "none", color: "#f87171", cursor: "pointer", fontSize: 12 }}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "20px 28px", borderTop: `1px solid ${theme.border}`, background: theme.innerCard
        }}>
          <button
            onClick={() => {
              if (deleteConfirm) {
                onDelete(note._id);
              } else {
                setDeleteConfirm(true);
                setTimeout(() => setDeleteConfirm(false), 3000);
              }
            }}
            style={{
              padding: "10px 20px", borderRadius: 10, border: "none",
              background: deleteConfirm ? "#ef4444" : "rgba(239,68,68,0.1)",
              color: deleteConfirm ? "#fff" : "#ef4444", cursor: "pointer", fontSize: 13, fontWeight: "bold"
            }}
          >
            {deleteConfirm ? "Confirm Delete Note?" : "Delete Note"}
          </button>

          <div style={{ display: "flex", gap: 12 }}>
            <button onClick={onClose} style={{
              padding: "10px 20px", borderRadius: 10, border: `1px solid ${theme.border}`,
              background: "transparent", color: theme.text, cursor: "pointer", fontSize: 13, fontWeight: "bold"
            }}>
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !title.trim() || !content.trim()}
              style={{
                padding: "10px 24px", borderRadius: 10, border: "none",
                background: theme.accent, color: "#fff", cursor: "pointer",
                fontSize: 13, fontWeight: "bold", boxShadow: `0 4px 12px ${theme.accentGlow}`
              }}
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      </div>

      {/* Lightbox / PDF Viewer overlay */}
      {activeMedia && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)",
          display: "flex", flexDirection: "column", alignItems: "center",
          justifyContent: "center", zIndex: 600, padding: 40
        }}>
          <div style={{
            position: "absolute", top: 20, right: 20, display: "flex", gap: 14, alignItems: "center"
          }}>
            <a
              href={activeMedia.url}
              download={activeMedia.name}
              style={{
                color: "#fff", textDecoration: "none", background: theme.accent,
                padding: "8px 16px", borderRadius: 8, fontSize: 13, fontWeight: "bold"
              }}
            >
              📥 Download
            </a>
            <button
              onClick={() => setActiveMedia(null)}
              style={{
                background: "rgba(255,255,255,0.1)", border: "none", color: "#fff",
                borderRadius: "50%", width: 36, height: 36, display: "flex",
                alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: 18
              }}
            >
              ✕
            </button>
          </div>

          <div style={{
            width: "100%", maxWidth: 900, height: "80vh", display: "flex",
            alignItems: "center", justifyContent: "center"
          }}>
            {activeMedia.type === "image" ? (
              <img
                src={activeMedia.url}
                alt={activeMedia.name}
                style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", borderRadius: 8 }}
              />
            ) : (
              <iframe
                src={activeMedia.url}
                title={activeMedia.name}
                width="100%"
                height="100%"
                style={{ border: "none", borderRadius: 8, background: "#fff" }}
              />
            )}
          </div>
        </div>
      )}

      {loadingMedia && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)",
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 590
        }}>
          <div style={{
            padding: "20px 40px", background: theme.cardBg, border: `1px solid ${theme.border}`,
            borderRadius: 16, color: theme.text, fontWeight: "bold"
          }}>
            Decrypting attachment...
          </div>
        </div>
      )}
    </div>
  );
}

export default function NeuroNote() {
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem("nn_dark_mode");
    return saved !== null ? JSON.parse(saved) : true;
  });

  const [selectedNote, setSelectedNote] = useState(null);

  const [emailInput, setEmailInput] = useState("");
  const [page, setPage] = useState(PAGES.HOME);
  const [userName, setUserName] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [pwInput, setPwInput] = useState("");
  const [confirmPwInput, setConfirmPwInput] = useState("");
  const [unlockInput, setUnlockInput] = useState("");
  const [unlockError, setUnlockError] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [notes, setNotes] = useState([]);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [books, setBooks] = useState([]);
  const [activeTab, setActiveTab] = useState("add");
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteBookId, setNoteBookId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [notification, setNotification] = useState("");
  const [notifType, setNotifType] = useState("success"); 
  const [activeBookId, setActiveBookId] = useState(null);
  const [bookNoteTitle, setBookNoteTitle] = useState("");
  const [bookNoteContent, setBookNoteContent] = useState("");
  const [bookNoteAttachments, setBookNoteAttachments] = useState([]);
  const [uploadingBookNoteFile, setUploadingBookNoteFile] = useState(false);
  const [newBookName, setNewBookName] = useState("");
  const [newBookDesc, setNewBookDesc] = useState("");
  const [showNewBookForm, setShowNewBookForm] = useState(false);
  const [showDashboard, setShowDashboard] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [changePwOld, setChangePwOld] = useState("");
  const [changePwNew, setChangePwNew] = useState("");
  const [dashTab, setDashTab] = useState("profile");
  const [noteAttachments, setNoteAttachments] = useState([]);
  const [bookDropdownOpen, setBookDropdownOpen] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [showUnlockPw, setShowUnlockPw] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [deleteAccountConfirm, setDeleteAccountConfirm] = useState(false);
  const [expandedNoteId, setExpandedNoteId] = useState(null);
  const [expandedBookDropdownOpen, setExpandedBookDropdownOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState(null);
  const [cookieAck, setCookieAck] = useState(() => localStorage.getItem("nn_cookie_ack") === "true");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [phoneConsent, setPhoneConsent] = useState(false);

  const handleAcceptCookies = () => {
    localStorage.setItem("nn_cookie_ack", "true");
    setCookieAck(true);
  };
  

  useEffect(() => {
    localStorage.setItem("nn_dark_mode", JSON.stringify(isDarkMode));
  }, [isDarkMode]);

  // Design tokens based on choices
  const theme = isDarkMode ? {
    bg: "#000000",
    cardBg: "rgba(15,12,20,0.85)",
    innerCard: "rgba(83,36,84,0.06)",
    navBg: "rgba(10,10,12,0.95)",
    troughBg: "rgba(83,54,84,0.08)",
    text: "#f1f5f9",
    mutedText: "#94a3b8",
    accent: "#533654",
    accentGlow: "rgba(83,54,84,0.45)",
    border: "rgba(83,54,84,0.25)",
    borderFocus: "rgba(83,54,84,0.65)",
    inputBg: "rgba(83,54,84,0.12)",
    gridColor: "rgba(83,54,84,0.06)",
    pulseRing: "rgba(83,54,84,0.4)",
    titleGrad: "linear-gradient(135deg,#fff 30%,#a68ba7 70%,#533654 100%)",
    homeGrad: "linear-gradient(135deg,#000000 0%,#180e1a 50%,#000000 100%)"
  } : {
    bg: "#E9E6D7",
    cardBg: "rgba(255,255,255,0.85)",
    innerCard: "rgba(83,54,84,0.04)",
    navBg: "rgba(233,230,215,0.95)",
    troughBg: "rgba(83,54,84,0.06)",
    text: "#311b32",
    mutedText: "#5a525b",
    accent: "#533654",
    accentGlow: "rgba(83,54,84,0.25)",
    border: "rgba(83,54,84,0.2)",
    borderFocus: "rgba(83,54,84,0.5)",
    inputBg: "rgba(255,255,255,0.7)",
    gridColor: "rgba(83,54,84,0.04)",
    pulseRing: "rgba(83,54,84,0.25)",
    titleGrad: "linear-gradient(135deg,#533654 0%,#311b32 100%)",
    homeGrad: "linear-gradient(135deg,#E9E6D7 0%,#f5f3eb 50%,#dedbca 100%)"
  };

  const showNotif = (msg, type = "success") => {
    setNotification(msg);
    setNotifType(type);
    setTimeout(() => setNotification(""), 2800);
  };

  useEffect(() => {
    if (page !== PAGES.NOTES) return;
    setLoadingNotes(true);
    api.getNotes()
      .then(data => {
        if (Array.isArray(data) && data.length === 0) {
          const fd = new FormData();
          fd.append("title", "Welcome to NeuroNote ⚡");
          fd.append("content", "Start capturing your thoughts. Your ideas deserve to be remembered!");
          fd.append("tags", JSON.stringify([]));
          fd.append("isPinned", "false");
          return api.createNote(fd).then(welcome => setNotes([welcome]));
        }
        setNotes(data);
      })
      .catch(() => showNotif("Could not load notes. Is the server running?", "error"))
      .finally(() => setLoadingNotes(false));
    api.getBooks()
      .then(data => setBooks(Array.isArray(data) ? data : []))
      .catch(() => showNotif("Could not load books.", "error"));
  }, [page]);

  useEffect(() => {
    const handler = () => { setBookDropdownOpen(false); setExpandedBookDropdownOpen(false); };
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, []);

  useEffect(() => {
    if (page === PAGES.UNLOCK || page === PAGES.CREATE_ACCOUNT || page === PAGES.HOME) {
      setUnlockInput("");
      setPwInput("");
      setEmailInput("");
      setNameInput("");
      setConfirmPwInput("");
      setUnlockError(false);
    }
  }, [page]);

  const handleRegister = async () => {
    try {
      const trimmedName = nameInput.trim();
      const trimmedEmail = emailInput.trim().toLowerCase();
      if (!trimmedName || !trimmedEmail || !pwInput) {
        showNotif("Please fill all fields.", "error"); return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        showNotif("Please enter a valid email address.", "error"); return;
      }
      if (pwInput.length < 8 || pwInput.length > 72) {
        showNotif("Password must be between 8 and 72 characters.", "error"); return;
      }
      if (pwInput !== confirmPwInput) {
        showNotif("Passwords don't match!", "error"); return;
      }
      if (!acceptTerms) {
        showNotif("Please accept the Terms & Conditions and Privacy Policy.", "error"); return;
      }
      const res = await fetch(`${API_BASE}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName, email: trimmedEmail, password: pwInput }),
      });
      const data = await res.json();
      if (data.error) { showNotif(data.error, "error"); return; }
      if (!data.token) {
        showNotif(data.message || "Account created! Please verify your email before logging in.");
        setPage(PAGES.UNLOCK);
        return;
      }
      saveToken(data.token);
      setUserName(data.name); setUserEmail(data.email);
      setEditName(data.name); setEditEmail(data.email);
      setPage(PAGES.NOTES);
    } catch (err) {
      showNotif(err.message || "Registration failed.", "error");
    }
  };

  const handleLogin = async () => {
    try {
      const trimmedEmail = unlockInput.trim().toLowerCase();
      if (!trimmedEmail || !pwInput) {
        setShakeKey(k => k+1); setUnlockError(true); showNotif("Please enter email and password.", "error"); return;
      }
      const data = await api.login({ email: trimmedEmail, password: pwInput });
      if (data.error) { setShakeKey(k => k+1); setUnlockError(true); showNotif(data.error, "error"); return; }
      saveToken(data.token);
      setUserName(data.name); setUserEmail(data.email);
      setEditName(data.name); setEditEmail(data.email);
      setUnlockError(false);
      setPage(PAGES.NOTES);
    } catch (err) {
      setShakeKey(k => k+1); setUnlockError(true);
      showNotif(err.message || "Login failed.", "error");
    }
  };

  const handleLogout = () => {
    clearToken(); setNotes([]); setBooks([]); setPage(PAGES.HOME);
  };

  const handleUpdateProfile = async () => {
    const data = await api.updateProfile({ name: editName, email: editEmail });
    if (data.error) { showNotif(data.error, "error"); return; }
    setUserName(data.name); setUserEmail(data.email);
    showNotif("Profile updated ✓");
  };

  const handleChangePassword = async () => {
    if (!changePwOld || !changePwNew) { showNotif("Fill in both fields.", "error"); return; }
    if (changePwNew.length < 8 || changePwNew.length > 72) {
      showNotif("New password must be between 8 and 72 characters.", "error"); return;
    }
    const data = await api.changePassword({ oldPassword: changePwOld, newPassword: changePwNew });
    if (data.error) { showNotif(data.error, "error"); return; }
    setChangePwOld(""); setChangePwNew("");
    showNotif("Password changed ✓");
  };

  const handleDeleteAccount = async () => {
    if (!deleteAccountConfirm) { setDeleteAccountConfirm(true); return; }
    const data = await api.deleteAccount();
    if (data.error) { showNotif(data.error, "error"); return; }
    clearToken(); setNotes([]); setBooks([]); setPage(PAGES.HOME);
  };

  const handleAddNote = async () => {
    if (!noteTitle.trim() || !noteContent.trim()) {
      showNotif("Please fill in both title and content.", "error"); return;
    }
    if (noteAttachments.length > MAX_ATTACHMENTS) {
      showNotif(`Max ${MAX_ATTACHMENTS} files allowed.`, "error"); return;
    }
    try {
      setUploadingFile(true);
      const fd = new FormData();
      fd.append("title",    noteTitle.trim());
      fd.append("content",  noteContent.trim());
      fd.append("tags",     JSON.stringify([]));
      fd.append("isPinned", "false");
      if (noteBookId) fd.append("bookId", String(noteBookId));
      noteAttachments.forEach(f => fd.append("attachments", f));
      const newNote = await api.createNote(fd);
      if (newNote.error) { showNotif(newNote.error, "error"); return; }
      setNotes(prev => [newNote, ...prev]);
      setNoteTitle(""); setNoteContent(""); setNoteBookId(null); setNoteAttachments([]);
      showNotif("Note saved successfully!");
      setActiveTab("list");
    } catch {
      showNotif("Failed to save note. Is the server running?", "error");
    } finally {
      setUploadingFile(false);
    }
  };

  const handleDeleteNote = async (id) => {
    if (deleteConfirmId !== id) {
      setDeleteConfirmId(id);
      setTimeout(() => setDeleteConfirmId(prev => prev === id ? null : prev), 3000);
      return;
    }
    try {
      await api.deleteNote(id);
      setNotes(prev => prev.filter(n => n._id !== id));
      setDeleteConfirmId(null);
      setExpandedNoteId(null);
      showNotif("Note deleted.");
    } catch {
      showNotif("Failed to delete note.", "error");
    }
  };

  const handleSaveDetailedNote = async (id, formData) => {
    try {
      const updated = await api.updateNote(id, formData);
      if (updated.error) {
        showNotif(updated.error, "error");
        throw new Error(updated.error);
      }
      setNotes(prev => prev.map(n => n._id === id ? updated : n));
      setSelectedNote(null);
      showNotif("Note updated successfully ✓");
    } catch (err) {
      showNotif("Failed to update note.", "error");
      throw err;
    }
  };

  const handleDeleteDetailedNote = async (id) => {
    try {
      await api.deleteNote(id);
      setNotes(prev => prev.filter(n => n._id !== id));
      setSelectedNote(null);
      showNotif("Note deleted.");
    } catch {
      showNotif("Failed to delete note.", "error");
    }
  };

  const handleAddNoteToBook = async () => {
    if (!bookNoteTitle.trim() || !bookNoteContent.trim()) {
      showNotif("Please fill in both title and content.", "error"); return;
    }
    try {
      setUploadingBookNoteFile(true);
      const fd = new FormData();
      fd.append("title",    bookNoteTitle.trim());
      fd.append("content",  bookNoteContent.trim());
      fd.append("tags",     JSON.stringify([]));
      fd.append("isPinned", "false");
      fd.append("bookId", String(activeBookId));
      bookNoteAttachments.forEach(f => fd.append("attachments", f));

      const newNote = await api.createNote(fd);
      if (newNote.error) { showNotif(newNote.error, "error"); return; }
      setNotes(prev => [newNote, ...prev]);
      setBookNoteTitle(""); setBookNoteContent(""); setBookNoteAttachments([]);
      showNotif("Note saved successfully!");
    } catch {
      showNotif("Failed to save note.", "error");
    } finally {
      setUploadingBookNoteFile(false);
    }
  };

  const handlePinNote = async (id, currentlyPinned) => {
    const updated = await api.updateNote(id, { isPinned: !currentlyPinned });
    if (!updated.error) {
      setNotes(prev => prev.map(n => n._id === id ? { ...n, isPinned: !currentlyPinned } : n));
      showNotif(currentlyPinned ? "Note unpinned." : "Note pinned 📌");
    }
  };

  const handleAssignBook = async (noteId, bookId) => {
    const updated = await api.updateNote(noteId, { bookId: bookId || null });
    if (!updated.error) {
      setNotes(prev => prev.map(n => n._id === noteId ? { ...n, bookId: bookId || null } : n));
      const bookName = books.find(b => b._id === bookId)?.name;
      showNotif(bookId ? `Added to "${bookName}" 📚` : "Removed from book.");
    } else {
      showNotif("Failed to update note.", "error");
    }
    setExpandedBookDropdownOpen(false);
  };

  const handleCreateBook = async () => {
    if (!newBookName.trim()) return;
    try {
      const colorObj = BOOK_COLORS[books.length % BOOK_COLORS.length];
      const newBook = await api.createBook({ name: newBookName.trim(), desc: newBookDesc.trim(), color: colorObj.icon });
      setBooks(prev => [newBook, ...prev]);
      setNewBookName(""); setNewBookDesc(""); setShowNewBookForm(false);
      showNotif("Book created!");
    } catch {
      showNotif("Failed to create book.", "error");
    }
  };

  const handleDeleteBook = async (bookId) => {
    try {
      await api.deleteBook(bookId);
      setBooks(prev => prev.filter(b => b._id !== bookId));
      setNotes(prev => prev.map(n => n.bookId === bookId ? { ...n, bookId: null } : n));
      setActiveBookId(null);
      showNotif("Book deleted. Notes moved to unorganised.");
    } catch {
      showNotif("Failed to delete book.", "error");
    }
  };

  const sortedNotes = [...notes].sort((a, b) => (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0));
  const filteredNotes = sortedNotes.filter(n =>
    n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    n.content.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const bookNotes = (bookId) => notes.filter(n => n.bookId && String(n.bookId) === String(bookId));
  const unorganisedNotes = notes.filter(n => !n.bookId || n.bookId === "null");
  const currentBook = books.find(b => String(b._id) === String(activeBookId));

  const inputStyle = () => ({
    width: "100%", padding: "14px 18px", borderRadius: 12,
    background: theme.inputBg, border: `1px solid ${theme.border}`,
    color: theme.text, fontSize: 15, outline: "none",
    fontFamily: "'DM Sans',sans-serif", transition: "all 0.2s"
  });

  // ─────────────────────────────────────────────
  // HOME PAGE
  // ─────────────────────────────────────────────
  if (page === PAGES.HOME) return (
    <>
      <style>{makeGlobalStyles(theme)}</style>
      <div style={{ minHeight:"100vh", background: theme.homeGrad, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", position:"relative", overflow:"hidden" }}>
        {PARTICLES.map((p,i) => <FloatingParticle key={i} style={p} isDarkMode={isDarkMode} />)}
        <div style={getBgGrid(theme)} />
        <div style={{ position:"absolute", width:600, height:600, background:`radial-gradient(circle, ${theme.accentGlow} 0%,transparent 70%)`, top:"50%", left:"50%", transform:"translate(-50%,-50%)", pointerEvents:"none" }} />
        <main style={{ position:"relative", zIndex:10, textAlign:"center", padding:"0 20px", animation:"fadeUp 1s ease" }}>
          <div style={{ width:72, height:72, borderRadius:20, background: theme.accent, display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 28px", boxShadow:`0 0 40px ${theme.accentGlow}`, animation:"pulse-ring 2.5s infinite", fontSize:32, color:"#fff" }} aria-hidden="true">⚡</div>
          <h1 style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:"clamp(52px,10vw,96px)", background: theme.titleGrad, WebkitBackgroundClip:"text", WebkitTextFillColor: isDarkMode ? "transparent" : "unset", color: isDarkMode ? "transparent" : theme.text, backgroundClip:"text", lineHeight:1.05, letterSpacing:"-2px" }}>
            Neuro<br/>Note
          </h1>
          <p style={{ color: theme.mutedText, fontSize:"clamp(16px,2.5vw,20px)", fontWeight:300, letterSpacing:"0.3em", textTransform:"uppercase", margin:"20px 0 48px" }}>
            Think deeper. Remember everything.
          </p>
          <div style={{ display:"flex", gap:12, justifyContent:"center", flexWrap:"wrap", marginBottom:48 }}>
            {["🧠 Neural Index","⚡ Instant Capture","📚 Books System","🔒 Secure Lock","🔍 Smart Search"].map((f,i) => (
              <span key={i} style={{ background: theme.troughBg, border: `1px solid ${theme.border}`, color: theme.text, borderRadius:100, padding:"8px 18px", fontSize:13, fontWeight:500, letterSpacing:"0.05em", backdropFilter:"blur(10px)" }}>{f}</span>
            ))}
          </div>
          <button type="button" onClick={() => setPage(PAGES.CREATE_ACCOUNT)} style={{ padding:"18px 56px", borderRadius:100, border:"none", background: theme.accent, color:"#fff", fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:18, cursor:"pointer", letterSpacing:"0.05em", boxShadow:`0 8px 32px ${theme.accentGlow}`, transition:"transform 0.2s, box-shadow 0.2s" }}
            onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-3px)";e.currentTarget.style.boxShadow=`0 16px 48px ${theme.accentGlow}`;}}
            onMouseLeave={e=>{e.currentTarget.style.transform="translateY(0)";e.currentTarget.style.boxShadow=`0 8px 32px ${theme.accentGlow}`;}}>
            Get Started →
          </button>
          <p style={{ color: theme.mutedText, marginTop:20, fontSize:14 }}>
            Already have an account?{" "}
            <button type="button" onClick={() => setPage(PAGES.UNLOCK)} style={{ background:"none", border:"none", color: theme.text, fontWeight: "bold", cursor:"pointer", textDecoration:"underline", fontSize:14, padding:0 }}>Login</button>
          </p>
          <div style={{ display:"flex", gap:40, justifyContent:"center", marginTop:64, flexWrap:"wrap" }}>
            {[["50K","Chars Per Note"],["📚","Books System"],["🔒","Password Lock"]].map(([v,l],i) => (
              <div key={i} style={{ textAlign:"center" }}>
                <div style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:28, color: theme.accent }}>{v}</div>
                <div style={{ color: theme.mutedText, fontSize:12, letterSpacing:"0.1em", textTransform:"uppercase", marginTop:4 }}>{l}</div>
              </div>
            ))}
          </div>
        </main>
        <LegalFooter onOpenDoc={setLegalDoc} theme={theme} />
      </div>
      <LegalModal docKey={legalDoc} onClose={() => setLegalDoc(null)} theme={theme} />
      {!cookieAck && <CookieBanner onAccept={handleAcceptCookies} onOpenCookies={() => setLegalDoc("cookies")} theme={theme} />}
    </>
  );

  // ─────────────────────────────────────────────
  // CREATE ACCOUNT PAGE
  // ─────────────────────────────────────────────
  if (page === PAGES.CREATE_ACCOUNT) return (
    <>
      <style>{makeGlobalStyles(theme)}</style>
      <div style={{ minHeight:"100vh", background: theme.homeGrad, display:"flex", alignItems:"center", justifyContent:"center", position:"relative", overflow:"hidden" }}>
        <div style={getBgGrid(theme)} />
        {notification && <Notif msg={notification} type={notifType} theme={theme} />}
        <div style={{ position:"relative", zIndex:10, background: theme.cardBg, backdropFilter:"blur(20px)", border:`1px solid ${theme.border}`, borderRadius:28, padding:"52px 48px", width:"100%", maxWidth:460, boxShadow:"0 32px 80px rgba(0,0,0,0.2)", animation:"fadeUp 0.6s ease" }}>
          <div style={{ textAlign:"center", marginBottom:40 }}>
            <div style={{ width:56, height:56, borderRadius:16, background: theme.accent, display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 20px", fontSize:24, boxShadow:`0 0 30px ${theme.accentGlow}`, color:"#fff" }}>⚡</div>
            <h2 style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:32, color: theme.text, letterSpacing:"-1px" }}>Create Account</h2>
            <p style={{ color: theme.mutedText, marginTop:8, fontSize:15 }}>Set up your secure workspace</p>
          </div>

          {[
            { label:"Your Name", val:nameInput, set:setNameInput, placeholder:"Enter your name...", type:"text" },
            { label:"Email",     val:emailInput, set:setEmailInput, placeholder:"Enter your email...", type:"email" },
          ].map(({ label, val, set, placeholder, type }) => (
            <div key={label} style={{ marginBottom:20 }}>
              <label style={{ display:"block", color: theme.text, fontSize:13, fontWeight:600, letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:10 }}>{label}</label>
              <input value={val} type={type} onChange={e => set(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleRegister()}
                placeholder={placeholder}
                style={inputStyle()}
                onFocus={e=>{e.target.style.borderColor=theme.borderFocus; e.target.style.boxShadow=`0 0 0 3px ${theme.accentGlow}`;}}
                onBlur={e=>{e.target.style.borderColor=theme.border; e.target.style.boxShadow="none";}}
              />
            </div>
          ))}

          <div style={{ marginBottom:20 }}>
            <label style={{ display:"block", color: theme.text, fontSize:13, fontWeight:600, letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:10 }}>Password</label>
            <div style={{ position:"relative" }}>
              <input value={pwInput} type={showPw ? "text" : "password"} onChange={e => setPwInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleRegister()}
                placeholder="Create a password..."
                style={inputStyle()}
                onFocus={e=>{e.target.style.borderColor=theme.borderFocus; e.target.style.boxShadow=`0 0 0 3px ${theme.accentGlow}`;}}
                onBlur={e=>{e.target.style.borderColor=theme.border; e.target.style.boxShadow="none";}}
              />
              <EyeBtn show={showPw} onToggle={() => setShowPw(v => !v)} theme={theme} />
            </div>
          </div>

          <div style={{ marginBottom:24 }}>
            <label style={{ display:"block", color: theme.text, fontSize:13, fontWeight:600, letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:10 }}>Confirm Password</label>
            <div style={{ position:"relative" }}>
              <input value={confirmPwInput} type={showConfirmPw ? "text" : "password"} onChange={e => setConfirmPwInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleRegister()}
                placeholder="Repeat password..."
                style={inputStyle()}
                onFocus={e=>{e.target.style.borderColor=theme.borderFocus; e.target.style.boxShadow=`0 0 0 3px ${theme.accentGlow}`;}}
                onBlur={e=>{e.target.style.borderColor=theme.border; e.target.style.boxShadow="none";}}
              />
              <EyeBtn show={showConfirmPw} onToggle={() => setShowConfirmPw(v => !v)} theme={theme} />
            </div>
          </div>

          <div style={{ marginBottom: 16, display: "flex", flexDirection: "column", gap: 10 }}>
            <label style={{ display: "flex", alignItems: "flex-start", gap: 10, fontSize: 13, color: theme.mutedText, cursor: "pointer", lineHeight: 1.4 }}>
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                style={{ marginTop: 3, accentColor: theme.accent }}
              />
              <span>
                I agree to the{" "}
                <button type="button" onClick={() => setLegalDoc("terms")} style={{ background: "none", border: "none", color: theme.text, textDecoration: "underline", cursor: "pointer", padding: 0, fontSize: 13 }}>Terms &amp; Conditions</button>
                {" "}and{" "}
                <button type="button" onClick={() => setLegalDoc("privacy")} style={{ background: "none", border: "none", color: theme.text, textDecoration: "underline", cursor: "pointer", padding: 0, fontSize: 13 }}>Privacy Policy</button>
                {" "}(required).
              </span>
            </label>
            <label style={{ display: "flex", alignItems: "flex-start", gap: 10, fontSize: 12, color: theme.mutedText, cursor: "pointer", lineHeight: 1.4 }}>
              <input
                type="checkbox"
                checked={phoneConsent}
                onChange={(e) => setPhoneConsent(e.target.checked)}
                style={{ marginTop: 2, accentColor: theme.accent }}
              />
              <span>
                Optional: I consent to receive SMS/phone security alerts if I choose to add a phone number later (not required).
              </span>
            </label>
          </div>

          <button type="button" onClick={handleRegister} style={{ width:"100%", padding:"16px", borderRadius:14, border:"none", background:(nameInput.trim()&&pwInput.trim()&&acceptTerms)? theme.accent : "rgba(100,116,139,0.3)", color:"#fff", fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:16, cursor:(nameInput.trim()&&pwInput.trim()&&acceptTerms)?"pointer":"not-allowed", letterSpacing:"0.05em", transition:"all 0.2s", boxShadow:(nameInput.trim()&&pwInput.trim()&&acceptTerms)?`0 8px 24px ${theme.accentGlow}`:"none" }}>
            Create Account →
          </button>
          <button type="button" onClick={() => setPage(PAGES.HOME)} style={{ background:"none", border:"none", color: theme.mutedText, cursor:"pointer", width:"100%", textAlign:"center", marginTop:20, fontSize:14 }}>← Back to home</button>
          <LegalFooter onOpenDoc={setLegalDoc} theme={theme} />
        </div>
      </div>
      <LegalModal docKey={legalDoc} onClose={() => setLegalDoc(null)} theme={theme} />
      {!cookieAck && <CookieBanner onAccept={handleAcceptCookies} onOpenCookies={() => setLegalDoc("cookies")} theme={theme} />}
    </>
  );

  // ─────────────────────────────────────────────
  // UNLOCK PAGE
  // ─────────────────────────────────────────────
  if (page === PAGES.UNLOCK) return (
    <>
      <style>{makeGlobalStyles(theme)}</style>
      <div style={{ minHeight:"100vh", background: theme.homeGrad, display:"flex", alignItems:"center", justifyContent:"center", position:"relative", overflow:"hidden" }}>
        <div style={getBgGrid(theme)} />
        {notification && <Notif msg={notification} type={notifType} theme={theme} />}
        <div style={{ position:"relative", zIndex:10, background: theme.cardBg, backdropFilter:"blur(20px)", border:`1px solid ${unlockError?"rgba(239,68,68,0.4)":theme.border}`, borderRadius:28, padding:"52px 48px", width:"100%", maxWidth:420, boxShadow:"0 32px 80px rgba(0,0,0,0.2)", animation:"fadeUp 0.6s ease", transition:"border-color 0.3s" }}>
          <div style={{ textAlign:"center", marginBottom:40 }}>
            <div style={{ width:64, height:64, borderRadius:20, background: theme.accent, display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 20px", fontSize:28, boxShadow:`0 0 30px ${theme.accentGlow}`, color:"#fff" }}>🔒</div>
            <h2 style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:28, color: theme.text, letterSpacing:"-1px" }}>Welcome back</h2>
            <p style={{ color: theme.mutedText, marginTop:8, fontSize:15 }}>Sign in to continue</p>
          </div>
          <div key={shakeKey} className={unlockError ? "shake" : ""}>
            <div style={{ marginBottom:20 }}>
              <label style={{ display:"block", color: theme.text, fontSize:13, fontWeight:600, letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:10 }}>Email</label>
              <input value={unlockInput} type="email" onChange={e => setUnlockInput(e.target.value)}
                placeholder="your@email.com"
                style={inputStyle()}
                onFocus={e=>{e.target.style.borderColor=theme.borderFocus;}}
                onBlur={e=>{e.target.style.borderColor=theme.border;}}
              />
            </div>
            <div style={{ marginBottom:24 }}>
              <label style={{ display:"block", color: theme.text, fontSize:13, fontWeight:600, letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:10 }}>Password</label>
              <div style={{ position:"relative" }}>
                <input value={pwInput} type={showUnlockPw ? "text" : "password"} onChange={e => setPwInput(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleLogin()}
                  placeholder="Your password..."
                  style={inputStyle()}
                  onFocus={e=>{e.target.style.borderColor=theme.borderFocus;}}
                  onBlur={e=>{e.target.style.borderColor=unlockError?"#ef4444":theme.border;}}
                />
                <EyeBtn show={showUnlockPw} onToggle={() => setShowUnlockPw(v => !v)} theme={theme} />
              </div>
              {unlockError && <p style={{ color:"#ef4444", fontSize:13, marginTop:8, textAlign:"center" }}>Incorrect email or password.</p>}
            </div>
          </div>
          <button type="button" onClick={handleLogin} style={{ width:"100%", padding:"16px", borderRadius:14, border:"none", background: theme.accent, color:"#fff", fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:16, cursor:"pointer", letterSpacing:"0.05em", boxShadow:`0 8px 24px ${theme.accentGlow}` }}>
            Sign In →
          </button>
          <p style={{ color: theme.mutedText, marginTop:20, fontSize:14, textAlign:"center" }}>
            Don't have an account?{" "}
            <button type="button" onClick={() => setPage(PAGES.CREATE_ACCOUNT)} style={{ background:"none", border:"none", color: theme.text, fontWeight:"bold", cursor:"pointer", textDecoration:"underline", fontSize:14, padding:0 }}>Sign up</button>
          </p>
          <LegalFooter onOpenDoc={setLegalDoc} theme={theme} />
        </div>
      </div>
      <LegalModal docKey={legalDoc} onClose={() => setLegalDoc(null)} theme={theme} />
      {!cookieAck && <CookieBanner onAccept={handleAcceptCookies} onOpenCookies={() => setLegalDoc("cookies")} theme={theme} />}
    </>
  );

  // ─────────────────────────────────────────────
  // MAIN WORKSPACE DASHBOARD
  // ─────────────────────────────────────────────
  const TABS = [
    { key:"add",    label:"✦ Add Note" },
    { key:"list",   label:`◈ Notes (${notes.length})` },
    { key:"books",  label:`📚 Books (${books.length})` },
    { key:"search", label:"⌕ Search" },
  ];

  return (
    <>
      <style>{makeGlobalStyles(theme)}</style>
      {notification && <Notif msg={notification} type={notifType} theme={theme} />}

      <div style={{ minHeight:"100vh", background: theme.bg, display:"flex", flexDirection:"column" }}>
        {/* Nav Header */}
        <nav style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"0 32px", height:68, background: theme.navBg, backdropFilter:"blur(20px)", borderBottom:`1px solid ${theme.border}`, position:"sticky", top:0, zIndex:100 }}>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <div style={{ width:36, height:36, borderRadius:10, background: theme.accent, display:"flex", alignItems:"center", justifyContent:"center", fontSize:18, color:"#fff" }}>⚡</div>
            <span style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:20, color: theme.text, letterSpacing:"-0.5px" }}>Neuro Note</span>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:20 }}>
            <div style={{ textAlign:"center" }}>
              <div style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:20, color: theme.accent, lineHeight:1 }}>{notes.length}</div>
              <div style={{ color: theme.mutedText, fontSize:10, textTransform:"uppercase", letterSpacing:"0.1em" }}>Notes</div>
            </div>
            <div style={{ textAlign:"center" }}>
              <div style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:20, color: theme.accent, lineHeight:1 }}>{books.length}</div>
              <div style={{ color: theme.mutedText, fontSize:10, textTransform:"uppercase", letterSpacing:"0.1em" }}>Books</div>
            </div>
            <div onClick={() => setShowDashboard(true)} style={{ display:"flex", alignItems:"center", gap:10, background: theme.troughBg, border: `1px solid ${theme.border}`, borderRadius:100, padding:"6px 16px 6px 8px", cursor:"pointer" }}>
              <div style={{ width:28, height:28, borderRadius:"50%", background: theme.accent, display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, fontWeight:700, color:"#fff" }}>{userName[0]?.toUpperCase() || "U"}</div>
              <span style={{ color: theme.text, fontSize:14, fontWeight:600 }}>{userName}</span>
            </div>
            <button onClick={() => { setPage(PAGES.UNLOCK); setUnlockInput(""); }} style={{ background: theme.troughBg, border: `1px solid ${theme.border}`, color: theme.text, borderRadius:100, padding:"7px 18px", cursor:"pointer", fontSize:13, fontWeight:500, transition:"all 0.2s" }}>
              🔒 Lock
            </button>
            <button onClick={handleLogout} style={{ background:"rgba(239,68,68,0.1)", border:"1px solid rgba(239,68,68,0.25)", color:"#f87171", borderRadius:100, padding:"7px 18px", cursor:"pointer", fontSize:13, fontWeight:500, transition:"all 0.2s" }}>
              Log Out
            </button>
          </div>
        </nav>

        {/* Tab Selection Bar Layout */}
        <div style={{ padding:"12px 32px", borderBottom:`1px solid ${theme.border}`, background: theme.cardBg }}>
          <div style={{ display:"inline-flex", gap:4, background: theme.troughBg, border: `1px solid ${theme.border}`, borderRadius:100, padding:4 }}>
            {TABS.map(tab => (
              <button key={tab.key} onClick={() => { setActiveTab(tab.key); setActiveBookId(null); }} style={{ padding:"8px 20px", borderRadius:100, border:"none", cursor:"pointer", fontFamily:"'Syne',sans-serif", fontWeight:600, fontSize:13, letterSpacing:"0.03em", transition:"all 0.2s", background: activeTab===tab.key ? theme.accent : "transparent", color: activeTab===tab.key ? "#fff" : theme.mutedText, boxShadow: activeTab===tab.key ? `0 4px 12px ${theme.accentGlow}` : "none" }}>
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content Container Area */}
        <div style={{ flex:1, padding:"32px", maxWidth:900, width:"100%", margin:"0 auto" }}>
          {/* ── CAPTURE ADD NOTE TAB ── */}
          {activeTab === "add" && (
            <div style={{ animation:"slideIn 0.4s ease" }}>
              <h2 style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:28, color: theme.text, marginBottom:8, letterSpacing:"-0.5px" }}>Capture a Thought</h2>
              <p style={{ color: theme.mutedText, marginBottom:32, fontSize:15 }}>Your ideas deserve to be remembered.</p>
              <div style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius:24, padding:32, boxShadow:"0 16px 48px rgba(0,0,0,0.15)" }}>
                <div style={{ marginBottom: 20 }}>
                  <label style={{ display:"block", color: theme.text, fontSize:13, fontWeight:600, marginBottom:8 }}>Note Title</label>
                  <input value={noteTitle} onChange={e => setNoteTitle(e.target.value)} placeholder="Give your thought a name..." style={inputStyle()} />
                </div>
                <div style={{ marginBottom: 24 }}>
                  <label style={{ display:"block", color: theme.text, fontSize:13, fontWeight:600, marginBottom:8 }}>Content </label>
                  <textarea value={noteContent} onChange={e => setNoteContent(e.target.value)} placeholder="Pour your deep mind logic statements or logs here..." rows={8} style={{ ...inputStyle(), resize: "vertical" }} />
                </div>
                <div style={{ marginBottom: 24 }}>
                  <label style={{ display:"block", color: theme.text, fontSize:13, fontWeight:600, marginBottom:8 }}>Attachments (Images or PDFs)</label>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                    <label style={{
                      padding: "12px 20px", borderRadius: 12, border: `1px dashed ${theme.border}`,
                      background: theme.innerCard, color: theme.text, cursor: "pointer", fontSize: 14,
                      display: "flex", alignItems: "center", gap: 8, transition: "all 0.2s"
                    }}>
                      📁 Choose Files...
                      <input
                        type="file"
                        multiple
                        accept="image/*,application/pdf"
                        style={{ display: "none" }}
                        onChange={e => {
                          const files = Array.from(e.target.files || []);
                          setNoteAttachments(prev => [...prev, ...files]);
                        }}
                      />
                    </label>
                    {noteAttachments.map((file, idx) => (
                      <div key={idx} style={{
                        display: "flex", alignItems: "center", gap: 8, background: theme.troughBg,
                        border: `1px solid ${theme.border}`, padding: "8px 14px", borderRadius: 10, fontSize: 13
                      }}>
                        <span>{file.type.startsWith("image/") ? "🖼️" : "📄"}</span>
                        <span style={{ maxWidth: 120, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: theme.text }}>
                          {file.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => setNoteAttachments(prev => prev.filter((_, i) => i !== idx))}
                          style={{ background: "none", border: "none", color: "#f87171", cursor: "pointer", fontSize: 14, padding: "0 2px" }}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <select value={noteBookId || ""} onChange={e => setNoteBookId(e.target.value ? e.target.value : null)} style={{ ...inputStyle(), width: "auto", padding: "10px 14px" }}>
                      <option value="" style={{ background: theme.bg === "#000000" ? "#120c13" : "#ffffff", color: theme.text }}>Unassigned Book Folder</option>
                      {books.map(b => (
                        <option key={b._id} value={b._id} style={{ background: theme.bg === "#000000" ? "#120c13" : "#ffffff", color: theme.text }}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button onClick={handleAddNote} disabled={uploadingFile} style={{ padding: "14px 36px", borderRadius: 12, border: "none", background: theme.accent, color: "#fff", fontWeight: 700, fontFamily: "'Syne',sans-serif", cursor: "pointer", boxShadow: `0 4px 16px ${theme.accentGlow}` }}>
                    {uploadingFile ? "Saving Note..." : "Save Note ✦"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── GENERAL NOTES GRID TAB ── */}
          {activeTab === "list" && (
            <div style={{ animation: "slideIn 0.4s ease" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
                <div>
                  <h2 style={{ fontFamily: "'Syne',sans-serif", fontWeight: 800, fontSize: 28, color: theme.text, letterSpacing: "-0.5px" }}>Your Notes</h2>
                  <p style={{ color: theme.mutedText, fontSize: 15, marginTop: 4 }}>Review pinned or active chronological mind maps</p>
                </div>
              </div>
              {loadingNotes ? <p style={{ color: theme.mutedText }}>Retrieving indices encryption layers...</p> : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 20 }}>
                  {filteredNotes.map((note) => (
                    <NoteCard
                      key={note._id}
                      note={note}
                      theme={theme}
                      books={books}
                      handlePinNote={handlePinNote}
                      handleDeleteNote={handleDeleteNote}
                      deleteConfirmId={deleteConfirmId}
                      setSelectedNote={setSelectedNote}
                    />
                  ))}
                  {filteredNotes.length === 0 && <p style={{ color: theme.mutedText }}>No notes captured yet.</p>}
                </div>
              )}
            </div>
          )}

          {/* ── FOLDERS BOOKS TAB LAYER ── */}
          {activeTab === "books" && !activeBookId && (
            <div style={{ animation: "slideIn 0.4s ease" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
                <div>
                  <h2 style={{ fontFamily: "'Syne',sans-serif", fontWeight: 800, fontSize: 28, color: theme.text }}>Your Books</h2>
                  <p style={{ color: theme.mutedText, fontSize: 15 }}>Organise your notes into collections</p>
                </div>
                <button onClick={() => setShowNewBookForm(!showNewBookForm)} style={{ padding: "10px 20px", borderRadius: 100, border: "none", background: theme.accent, color: "#fff", fontWeight: 600, cursor: "pointer" }}>
                  {showNewBookForm ? "✕ Cancel" : "＋ Create a new book"}
                </button>
              </div>

              {showNewBookForm && (
                <div style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 16, padding: 24, marginBottom: 32 }}>
                  <div style={{ marginBottom: 14 }}>
                    <input value={newBookName} onChange={e => setNewBookName(e.target.value)} placeholder="Book title..." style={inputStyle()} />
                  </div>
                  <div style={{ marginBottom: 16 }}>
                    <input value={newBookDesc} onChange={e => setNewBookDesc(e.target.value)} placeholder="Brief description about the collection..." style={inputStyle()} />
                  </div>
                  <button onClick={handleCreateBook} style={{ padding: "10px 24px", borderRadius: 10, background: theme.accent, border: "none", color: "#fff", fontWeight: "bold", cursor: "pointer" }}>
                    Create Book ✦
                  </button>
                </div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 20 }}>
                {books.map(book => (
                  <div key={book._id}
                    onClick={(e) => {
                      if (e.target.tagName === "BUTTON") return;
                      setActiveBookId(book._id);
                    }}
                    style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 16, padding: 20, cursor: "pointer", transition: "all 0.2s ease" }}
                    onMouseEnter={e => {
                      e.currentTarget.style.transform = "translateY(-4px)";
                      e.currentTarget.style.boxShadow = `0 12px 24px ${theme.accentGlow}`;
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.transform = "translateY(0)";
                      e.currentTarget.style.boxShadow = "none";
                    }}
                  >
                    <div style={{ fontSize: 24, marginBottom: 10 }}>{book.color || "📚"}</div>
                    <h3 style={{ fontFamily: "'Syne',sans-serif", color: theme.text }}>{book.name}</h3>
                    <p style={{ color: theme.mutedText, fontSize: 12, marginTop: 4 }}>{book.desc}</p>
                    <div style={{ marginTop: 16, display: "flex", justifyContent: "space-between" }}>
                      <span style={{ fontSize: 12, color: theme.text }}>{notes.filter(n => n.bookId === book._id).length} notes</span>
                      <button onClick={() => handleDeleteBook(book._id)} style={{ background: "transparent", border: "none", color: "#f87171", cursor: "pointer", fontSize: 12 }}>Delete Book!!</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "books" && activeBookId && (
            <div style={{ animation: "slideIn 0.4s ease" }}>
              {/* Header with back button */}
              <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 28, flexWrap: "wrap" }}>
                <button
                  onClick={() => setActiveBookId(null)}
                  style={{
                    background: theme.troughBg, border: `1px solid ${theme.border}`,
                    color: theme.text, padding: "8px 16px", borderRadius: 100,
                    cursor: "pointer", fontWeight: "bold", fontSize: 13
                  }}
                >
                  ← Back to Books
                </button>
                <div>
                  <h2 style={{ fontFamily: "'Syne',sans-serif", fontWeight: 800, fontSize: 28, color: theme.text, display: "flex", alignItems: "center", gap: 8, margin: 0 }}>
                    <span>{books.find(b => b._id === activeBookId)?.color || "📚"}</span>
                    <span>{books.find(b => b._id === activeBookId)?.name}</span>
                  </h2>
                  <p style={{ color: theme.mutedText, fontSize: 15, marginTop: 4, margin: 0 }}>
                    {books.find(b => b._id === activeBookId)?.desc || "No description provided."}
                  </p>
                </div>
              </div>

              {/* Grid split: Left is book contents (notes list), right is a quick form to add notes to this book */}
              <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr", gap: 28 }} className="book-contents-grid">
                {/* Left Side: Notes list inside this book */}
                <div>
                  <h3 style={{ fontFamily: "'Syne',sans-serif", color: theme.text, marginBottom: 20, fontSize: 20 }}>Book Contents</h3>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 18 }}>
                    {notes.filter(n => String(n.bookId) === String(activeBookId)).map((note) => (
                      <NoteCard
                        key={note._id}
                        note={note}
                        theme={theme}
                        books={books}
                        handlePinNote={handlePinNote}
                        handleDeleteNote={handleDeleteNote}
                        deleteConfirmId={deleteConfirmId}
                        setSelectedNote={setSelectedNote}
                      />
                    ))}
                    {notes.filter(n => String(n.bookId) === String(activeBookId)).length === 0 && (
                      <p style={{ color: theme.mutedText, fontStyle: "italic" }}>This book is empty. Add a note on the right to get started!</p>
                    )}
                  </div>
                </div>

                {/* Right Side: Quick note creation inside this book */}
                <div style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 20, padding: 24, alignSelf: "start" }}>
                  <h3 style={{ fontFamily: "'Syne',sans-serif", color: theme.text, marginBottom: 16, fontSize: 18 }}>Add Note to Book ✦</h3>
                  
                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: "block", color: theme.text, fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Title</label>
                    <input
                      value={bookNoteTitle}
                      onChange={e => setBookNoteTitle(e.target.value)}
                      placeholder="Title..."
                      style={inputStyle()}
                    />
                  </div>
                  
                  <div style={{ marginBottom: 20 }}>
                    <label style={{ display: "block", color: theme.text, fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Content</label>
                    <textarea
                      value={bookNoteContent}
                      onChange={e => setBookNoteContent(e.target.value)}
                      placeholder="Type note content here..."
                      rows={6}
                      style={{ ...inputStyle(), resize: "vertical" }}
                    />
                  </div>

                  {/* Optional: files upload inside book note quick add */}
                  <div style={{ marginBottom: 20 }}>
                    <label style={{ display: "block", color: theme.text, fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Attachments</label>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                      <label style={{
                        padding: "8px 14px", borderRadius: 8, border: `1px dashed ${theme.border}`,
                        background: theme.innerCard, color: theme.text, cursor: "pointer", fontSize: 12,
                        display: "inline-flex", alignItems: "center", gap: 6
                      }}>
                        📁 Choose...
                        <input
                          type="file"
                          multiple
                          accept="image/*,application/pdf"
                          style={{ display: "none" }}
                          onChange={e => {
                            const files = Array.from(e.target.files || []);
                            setBookNoteAttachments(prev => {
                              const combined = [...prev, ...files];
                              if (combined.length > MAX_ATTACHMENTS) {
                                showNotif(`Max ${MAX_ATTACHMENTS} files allowed.`, "error");
                                return prev;
                              }
                              return combined;
                            });
                          }}
                        />
                      </label>
                      {bookNoteAttachments.map((file, idx) => (
                        <div key={idx} style={{
                          display: "inline-flex", alignItems: "center", gap: 4, background: theme.troughBg,
                          border: `1px solid ${theme.border}`, padding: "4px 8px", borderRadius: 6, fontSize: 11
                        }}>
                          <span style={{ maxWidth: 80, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: theme.text }}>
                            {file.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => setBookNoteAttachments(prev => prev.filter((_, i) => i !== idx))}
                            style={{ background: "none", border: "none", color: "#f87171", cursor: "pointer", fontSize: 11 }}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={handleAddNoteToBook}
                    disabled={uploadingBookNoteFile}
                    style={{
                      width: "100%", padding: "12px", borderRadius: 10, border: "none",
                      background: theme.accent, color: "#fff", fontWeight: "bold",
                      cursor: "pointer", boxShadow: `0 4px 12px ${theme.accentGlow}`
                    }}
                  >
                    {uploadingBookNoteFile ? "Saving Note..." : "Save Note ✦"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── SEARCH INDEXES TAB ── */}
          {activeTab === "search" && (
            <div style={{ animation: "slideIn 0.4s ease" }}>
              <h2 style={{ fontFamily: "'Syne',sans-serif", fontWeight: 800, fontSize: 28, color: theme.text, marginBottom: 16 }}>Search Notes</h2>
              <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search through your notes..." style={{ ...inputStyle(), marginBottom: 32 }} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 20 }}>
                {filteredNotes.map((note) => (
                  <NoteCard
                    key={note._id}
                    note={note}
                    theme={theme}
                    books={books}
                    handlePinNote={handlePinNote}
                    handleDeleteNote={handleDeleteNote}
                    deleteConfirmId={deleteConfirmId}
                    setSelectedNote={setSelectedNote}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── INTERACTIVE SETTINGS DASHBOARD POPUP MODAL OVERLAY ── */}
        {showDashboard && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(8px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, animation: "fadeUp 0.3s ease" }}>
            <div style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, width: "90%", maxWidth: 520, borderRadius: 24, padding: 36, position: "relative", boxShadow: "0 24px 64px rgba(0,0,0,0.3)" }}>
              <button onClick={() => { setShowDashboard(false); setDeleteAccountConfirm(false); }} style={{ position: "absolute", right: 24, top: 24, background: "none", border: "none", color: theme.text, fontSize: 20, cursor: "pointer" }}>✕</button>
              
              <h3 style={{ fontFamily: "'Syne',sans-serif", fontWeight: 800, fontSize: 24, color: theme.text, marginBottom: 6 }}>Profile Dashboard</h3>
              <p style={{ color: theme.mutedText, fontSize: 14, marginBottom: 28 }}>Edit your profile the way you like it.</p>

              {/* THEME SELECTOR CONTAINER TRIGGER SEGMENT */}
              <div style={{ background: theme.innerCard, border: `1px solid ${theme.border}`, borderRadius: 16, padding: 20, marginBottom: 24, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <h4 style={{ fontFamily: "'Syne',sans-serif", fontSize: 15, color: theme.text, fontWeight: 700 }}>Theme</h4>
                  <p style={{ color: theme.mutedText, fontSize: 12, marginTop: 2 }}>Toggle between Off-White & Black base states</p>
                </div>
                <div style={{ display: "flex", background: theme.bg, padding: 4, borderRadius: 100, border: `1px solid ${theme.border}` }}>
                  <button onClick={() => setIsDarkMode(false)} style={{ padding: "6px 14px", borderRadius: 100, border: "none", fontSize: 12, fontWeight: "bold", cursor: "pointer", transition: "all 0.2s", background: !isDarkMode ? theme.accent : "transparent", color: !isDarkMode ? "#fff" : theme.mutedText }}>
                    ☀️ Light
                  </button>
                  <button onClick={() => setIsDarkMode(true)} style={{ padding: "6px 14px", borderRadius: 100, border: "none", fontSize: 12, fontWeight: "bold", cursor: "pointer", transition: "all 0.2s", background: isDarkMode ? theme.accent : "transparent", color: isDarkMode ? "#fff" : theme.mutedText }}>
                    🌙 Dark
                  </button>
                </div>
              </div>

              {/* Profile Config tabs */}
              <div style={{ display: "flex", gap: 10, borderBottom: `1px solid ${theme.border}`, marginBottom: 20, paddingBottom: 10 }}>
                <span onClick={() => setDashTab("profile")} style={{ cursor: "pointer", fontSize: 14, fontWeight: "bold", color: dashTab === "profile" ? theme.accent : theme.mutedText }}>Edit Profile</span>
                <span onClick={() => setDashTab("security")} style={{ cursor: "pointer", fontSize: 14, fontWeight: "bold", color: dashTab === "security" ? theme.accent : theme.mutedText }}>Change Password</span>
              </div>

              {dashTab === "profile" && (
                <div>
                  <div style={{ marginBottom: 14 }}>
                    <label style={{ display: "block", fontSize: 12, color: theme.text, marginBottom: 6, fontWeight: "bold" }}>Profile Name</label>
                    <input value={editName} onChange={e => setEditName(e.target.value)} style={inputStyle()} />
                  </div>
                  <div style={{ marginBottom: 20 }}>
                    <label style={{ display: "block", fontSize: 12, color: theme.text, marginBottom: 6, fontWeight: "bold" }}>Email Address</label>
                    <input value={editEmail} onChange={e => setEditEmail(e.target.value)} style={inputStyle()} />
                  </div>
                  <div style={{ display:"flex", gap:12 }}>
                    <button onClick={handleUpdateProfile} style={{ padding: "12px 24px", borderRadius: 10, border: "none", background: theme.accent, color: "#fff", fontWeight: "bold", cursor: "pointer" }}>
                      Save Changes
                    </button>
                    <button onClick={handleDeleteAccount} style={{ padding: "12px 24px", borderRadius: 10, border: "none", background: deleteAccountConfirm ? "#ef4444" : "rgba(239,68,68,0.1)", color: deleteAccountConfirm ? "#fff" : "#ef4444", fontWeight: "bold", cursor: "pointer" }}>
                      {deleteAccountConfirm ? "Permanently loose your thoughts?" : "Delete Profile"}
                    </button>
                  </div>
                </div>
              )}

              {dashTab === "security" && (
                <div>
                  <div style={{ marginBottom: 14 }}>
                    <label style={{ display: "block", fontSize: 12, color: theme.text, marginBottom: 6, fontWeight: "bold" }}>Current Password</label>
                    <input type="password" value={changePwOld} onChange={e => setChangePwOld(e.target.value)} style={inputStyle()} />
                  </div>
                  <div style={{ marginBottom: 20 }}>
                    <label style={{ display: "block", fontSize: 12, color: theme.text, marginBottom: 6, fontWeight: "bold" }}>New Password</label>
                    <input type="password" value={changePwNew} onChange={e => setChangePwNew(e.target.value)} style={inputStyle()} />
                  </div>
                  <button onClick={handleChangePassword} style={{ padding: "12px 24px", borderRadius: 10, border: "none", background: theme.accent, color: "#fff", fontWeight: "bold", cursor: "pointer" }}>
                    Change
                  </button>
                </div>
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
        <LegalFooter onOpenDoc={setLegalDoc} theme={theme} />
      </div>
      <LegalModal docKey={legalDoc} onClose={() => setLegalDoc(null)} theme={theme} />
      {!cookieAck && <CookieBanner onAccept={handleAcceptCookies} onOpenCookies={() => setLegalDoc("cookies")} theme={theme} />}
    </>
  );
}