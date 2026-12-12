import { useState, useEffect, useCallback } from "react";

export function PrivacyRightsPanel({ api, theme, onAccountErased, onConsentChanged }) {
  const [subTab, setSubTab] = useState("consents");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const [consents, setConsents] = useState([]);
  const [history, setHistory] = useState([]);
  const [requests, setRequests] = useState([]);
  const [deletionRequests, setDeletionRequests] = useState([]);
  const [policyVersion, setPolicyVersion] = useState("2.0-dpdp-2025");

  const [updatingPurpose, setUpdatingPurpose] = useState(null);
  const [exporting, setExporting] = useState(false);

  // Rights / grievance form
  const [reqType, setReqType] = useState("access");
  const [reqSubject, setReqSubject] = useState("");
  const [reqDetails, setReqDetails] = useState("");
  const [submittingReq, setSubmittingReq] = useState(false);

  // Erasure workflow
  const [erasureReason, setErasureReason] = useState("");
  const [confirmErasure, setConfirmErasure] = useState(false);
  const [erasing, setErasing] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [cData, rData] = await Promise.all([
        api.dpdpGetConsents(),
        api.dpdpGetRequests(),
      ]);
      setConsents(cData.consents || []);
      setHistory(cData.history || []);
      setDeletionRequests(cData.deletionRequests || []);
      setPolicyVersion(cData.activePolicyVersion || "2.0-dpdp-2025");
      setRequests(rData.requests || []);
    } catch (err) {
      setError(err.message || "Could not load DPDP privacy settings.");
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleConsent = async (purposeCode, nextGranted) => {
    setUpdatingPurpose(purposeCode);
    setError("");
    setStatusMsg("");
    try {
      await api.dpdpUpdateConsent(purposeCode, nextGranted);
      if (purposeCode === "product_analytics" && onConsentChanged) {
        onConsentChanged(nextGranted);
      }
      setStatusMsg(
        nextGranted
          ? `Consent granted for ${purposeCode}.`
          : `Consent withdrawn for ${purposeCode}. Recorded in consent history.`
      );
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to update consent.");
    } finally {
      setUpdatingPurpose(null);
    }
  };

  const handleExportData = async () => {
    setExporting(true);
    setError("");
    setStatusMsg("");
    try {
      const data = await api.dpdpExportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `neuronote-dpdp-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatusMsg("Your personal data export has been downloaded.");
    } catch (err) {
      setError(err.message || "Failed to export your personal data.");
    } finally {
      setExporting(false);
    }
  };

  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    setError("");
    setStatusMsg("");
    if (!reqSubject.trim() || !reqDetails.trim()) {
      setError("Subject and details are required for a privacy request.");
      return;
    }
    setSubmittingReq(true);
    try {
      const data = await api.dpdpCreateRequest({
        type: reqType,
        subject: reqSubject.trim(),
        details: reqDetails.trim(),
      });
      setReqSubject("");
      setReqDetails("");
      setStatusMsg(
        `Privacy request ${data.request.requestId} submitted (${data.request.status}).`
      );
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to submit privacy request.");
    } finally {
      setSubmittingReq(false);
    }
  };

  const handleEraseAccount = async () => {
    if (!confirmErasure) {
      setConfirmErasure(true);
      return;
    }
    setErasing(true);
    setError("");
    try {
      const data = await api.deleteAccount({
        reason: erasureReason.trim() || "User requested account erasure",
      });
      if (onAccountErased) onAccountErased(data);
    } catch (err) {
      setError(err.message || "Failed to process account erasure.");
      setErasing(false);
    }
  };

  const inputStyle = {
    width: "100%",
    minHeight: 44,
    padding: "10px 14px",
    borderRadius: 10,
    background: theme.inputBg,
    border: `1px solid ${theme.border}`,
    color: theme.text,
    fontSize: 16,
  };

  return (
    <section aria-label="DPDP Privacy Settings and Rights">
      <div
        style={{
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          marginBottom: 16,
        }}
      >
        {[
          { key: "consents", label: "Consent Preferences" },
          { key: "rights", label: "Privacy Rights & Grievance" },
          { key: "export_delete", label: "Download & Delete Data" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setSubTab(tab.key)}
            style={{
              minHeight: 44,
              padding: "8px 14px",
              borderRadius: 10,
              border: `1px solid ${theme.border}`,
              background: subTab === tab.key ? theme.accent : theme.troughBg,
              color: subTab === tab.key ? "#fff" : theme.text,
              fontSize: 16,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: 12,
            borderRadius: 10,
            background: "rgba(239,68,68,0.14)",
            border: "1px solid rgba(239,68,68,0.5)",
            color: "#fca5a5",
            fontSize: 16,
            marginBottom: 14,
          }}
        >
          {error}
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          style={{
            padding: 12,
            borderRadius: 10,
            background: "rgba(16,185,129,0.14)",
            border: "1px solid rgba(16,185,129,0.5)",
            color: theme.text,
            fontSize: 16,
            marginBottom: 14,
          }}
        >
          {statusMsg}
        </div>
      )}

      {loading ? (
        <p style={{ color: theme.mutedText, fontSize: 16 }}>
          Loading your DPDP consent records...
        </p>
      ) : (
        <>
          {subTab === "consents" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <p style={{ color: theme.mutedText, fontSize: 16, margin: 0 }}>
                Active Policy Version: <strong style={{ color: theme.text }}>{policyVersion}</strong>
              </p>

              {consents.map((c) => {
                const isCore = c.purposeCode === "core_account_workspace";
                const isBusy = updatingPurpose === c.purposeCode;
                return (
                  <div
                    key={c.purposeCode}
                    style={{
                      background: theme.innerCard,
                      border: `1px solid ${theme.border}`,
                      borderRadius: 14,
                      padding: 14,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                    }}
                  >
                    <div style={{ flex: "1 1 220px" }}>
                      <div style={{ fontWeight: 700, fontSize: 16, color: theme.text }}>
                        {c.purposeLabel}
                      </div>
                      <div style={{ color: theme.mutedText, fontSize: 16, marginTop: 4 }}>
                        Status: <strong>{c.granted ? "Granted" : "Withdrawn / Off"}</strong> · Policy{" "}
                        {c.policyVersion}
                      </div>
                    </div>
                    {isCore ? (
                      <span style={{ color: theme.mutedText, fontSize: 16 }}>
                        Required (Use Delete Account to withdraw)
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleConsent(c.purposeCode, !c.granted)}
                        style={{
                          minHeight: 44,
                          padding: "8px 16px",
                          borderRadius: 10,
                          border: `1px solid ${theme.border}`,
                          background: c.granted ? "rgba(239,68,68,0.14)" : theme.accent,
                          color: c.granted ? "#f87171" : "#fff",
                          fontWeight: 700,
                          fontSize: 16,
                          cursor: isBusy ? "wait" : "pointer",
                        }}
                      >
                        {isBusy
                          ? "Updating..."
                          : c.granted
                          ? "Withdraw Consent"
                          : "Grant Consent"}
                      </button>
                    )}
                  </div>
                );
              })}

              <div style={{ marginTop: 8 }}>
                <h4 style={{ fontSize: 17, color: theme.text, marginBottom: 8 }}>
                  Consent History ({history.length})
                </h4>
                <div style={{ maxHeight: 170, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
                  {history.map((h, i) => (
                    <div
                      key={h._id || i}
                      style={{
                        fontSize: 16,
                        color: theme.mutedText,
                        padding: "8px 10px",
                        borderRadius: 8,
                        background: theme.troughBg,
                      }}
                    >
                      <strong>{h.action}</strong> — {h.purposeCode} (v{h.policyVersion}) on{" "}
                      {new Date(h.recordedAt).toLocaleString()}
                    </div>
                  ))}
                  {history.length === 0 && (
                    <p style={{ color: theme.mutedText, fontSize: 16 }}>No consent events logged yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {subTab === "rights" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <form onSubmit={handleSubmitRequest} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <label style={{ fontSize: 16, fontWeight: 700, color: theme.text }}>
                  Request Type (DPDP Rule 14)
                  <select
                    value={reqType}
                    onChange={(e) => setReqType(e.target.value)}
                    style={{ ...inputStyle, marginTop: 6 }}
                  >
                    <option value="access" style={{ background: theme.bg }}>Access My Personal Data</option>
                    <option value="correction" style={{ background: theme.bg }}>Correction of Personal Data</option>
                    <option value="update" style={{ background: theme.bg }}>Update Personal Data</option>
                    <option value="erasure" style={{ background: theme.bg }}>Erasure Inquiry</option>
                    <option value="consent_withdrawal" style={{ background: theme.bg }}>Consent Withdrawal Query</option>
                    <option value="grievance" style={{ background: theme.bg }}>Raise Privacy Grievance</option>
                  </select>
                </label>

                <label style={{ fontSize: 16, fontWeight: 700, color: theme.text }}>
                  Subject
                  <input
                    value={reqSubject}
                    onChange={(e) => setReqSubject(e.target.value)}
                    placeholder="Brief summary of your request..."
                    style={{ ...inputStyle, marginTop: 6 }}
                  />
                </label>

                <label style={{ fontSize: 16, fontWeight: 700, color: theme.text }}>
                  Details
                  <textarea
                    rows={3}
                    value={reqDetails}
                    onChange={(e) => setReqDetails(e.target.value)}
                    placeholder="Describe what you need reviewed or corrected..."
                    style={{ ...inputStyle, marginTop: 6, resize: "vertical" }}
                  />
                </label>

                <button
                  type="submit"
                  disabled={submittingReq}
                  style={{
                    minHeight: 44,
                    padding: "10px 18px",
                    borderRadius: 10,
                    border: "none",
                    background: theme.accent,
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: 16,
                    cursor: submittingReq ? "wait" : "pointer",
                  }}
                >
                  {submittingReq ? "Submitting..." : "Submit Privacy Request"}
                </button>
              </form>

              <div>
                <h4 style={{ fontSize: 17, color: theme.text, marginBottom: 8 }}>
                  Your Submitted Requests ({requests.length})
                </h4>
                <div style={{ maxHeight: 190, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
                  {requests.map((r) => (
                    <div
                      key={r.requestId}
                      style={{
                        padding: 12,
                        borderRadius: 10,
                        background: theme.troughBg,
                        border: `1px solid ${theme.border}`,
                        fontSize: 16,
                      }}
                    >
                      <div style={{ fontWeight: 700, color: theme.text }}>
                        {r.requestId} · {r.type} · Status: {r.status}
                      </div>
                      <div style={{ color: theme.mutedText, marginTop: 4 }}>{r.subject}</div>
                      {r.resolutionDetails && (
                        <div style={{ color: theme.text, marginTop: 4 }}>
                          Resolution: {r.resolutionDetails}
                        </div>
                      )}
                    </div>
                  ))}
                  {requests.length === 0 && (
                    <p style={{ color: theme.mutedText, fontSize: 16 }}>
                      No privacy requests submitted yet.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {subTab === "export_delete" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div
                style={{
                  padding: 16,
                  borderRadius: 14,
                  background: theme.innerCard,
                  border: `1px solid ${theme.border}`,
                }}
              >
                <h4 style={{ fontSize: 18, color: theme.text, marginBottom: 6 }}>
                  Download My Data
                </h4>
                <p style={{ color: theme.mutedText, fontSize: 16, marginBottom: 12, lineHeight: 1.5 }}>
                  Export your account profile, decrypted notes, Books, consent records, consent history, and privacy requests as JSON.
                </p>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleExportData}
                  style={{
                    minHeight: 44,
                    padding: "10px 18px",
                    borderRadius: 10,
                    border: "none",
                    background: theme.accent,
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: 16,
                    cursor: exporting ? "wait" : "pointer",
                  }}
                >
                  {exporting ? "Preparing Export..." : "Download My Data (JSON)"}
                </button>
              </div>

              <div
                style={{
                  padding: 16,
                  borderRadius: 14,
                  background: "rgba(239,68,68,0.08)",
                  border: "1px solid rgba(239,68,68,0.35)",
                }}
              >
                <h4 style={{ fontSize: 18, color: theme.text, marginBottom: 6 }}>
                  Delete My Account (DPDP Rule 8(3) &amp; Rule 6(1)(e))
                </h4>
                <p style={{ color: theme.mutedText, fontSize: 16, marginBottom: 12, lineHeight: 1.5 }}>
                  Deletes all your notes, Books, and attachments immediately and revokes login access. Pseudonymized deletion metadata and security audit logs are retained for 1 year per DPDP Rule 8(3) and Rule 6(1)(e) before scheduled purge.
                </p>
                <input
                  value={erasureReason}
                  onChange={(e) => setErasureReason(e.target.value)}
                  placeholder="Optional reason for account deletion..."
                  style={{ ...inputStyle, marginBottom: 12 }}
                />
                <button
                  type="button"
                  disabled={erasing}
                  onClick={handleEraseAccount}
                  style={{
                    minHeight: 44,
                    padding: "10px 18px",
                    borderRadius: 10,
                    border: "none",
                    background: confirmErasure ? "#dc2626" : "rgba(239,68,68,0.22)",
                    color: confirmErasure ? "#fff" : "#fca5a5",
                    fontWeight: 700,
                    fontSize: 16,
                    cursor: erasing ? "wait" : "pointer",
                  }}
                >
                  {erasing
                    ? "Processing Erasure..."
                    : confirmErasure
                    ? "Confirm Erasure & Revoke Access"
                    : "Delete My Account"}
                </button>
              </div>

              {deletionRequests.length > 0 && (
                <div style={{ fontSize: 16, color: theme.mutedText }}>
                  Deletion tracking: {deletionRequests[0].requestId} ({deletionRequests[0].status})
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function AdminPrivacyDashboard({ api, theme, onNavigate }) {
  const [section, setSection] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [data, setData] = useState(null);

  // Breach incident creation state
  const [incTitle, setIncTitle] = useState("");
  const [incDesc, setIncDesc] = useState("");
  const [incSeverity, setIncSeverity] = useState("medium");
  const [incCats, setIncCats] = useState("account_email, security_logs");
  const [incCount, setIncCount] = useState("0");
  const [creatingInc, setCreatingInc] = useState(false);

  // Policy publish state
  const [newPolVer, setNewPolVer] = useState("");
  const [newPolTitle, setNewPolTitle] = useState("");
  const [newPolSummary, setNewPolSummary] = useState("");
  const [publishingPol, setPublishingPol] = useState(false);

  const [cleanupResult, setCleanupResult] = useState(null);
  const [runningCleanup, setRunningCleanup] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.adminDpdpOverview();
      setData(res);
    } catch (err) {
      setError(err.message || "Admin authorization required to view DPDP compliance data.");
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleUpdateReqStatus = async (requestId, status) => {
    setError("");
    setNotice("");
    try {
      await api.adminUpdatePrivacyRequest(requestId, {
        status,
        resolutionDetails: `Marked ${status} by administrator.`,
      });
      setNotice(`Request ${requestId} updated to ${status}.`);
      await loadOverview();
    } catch (err) {
      setError(err.message || "Failed to update request.");
    }
  };

  const handleCreateIncident = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!incTitle.trim() || !incDesc.trim()) {
      setError("Incident title and description are required.");
      return;
    }
    setCreatingInc(true);
    try {
      const res = await api.adminCreateIncident({
        title: incTitle.trim(),
        description: incDesc.trim(),
        severity: incSeverity,
        affectedDataCategories: incCats
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        estimatedAffectedCount: Number(incCount || 0),
      });
      setIncTitle("");
      setIncDesc("");
      setNotice(
        `Incident ${res.incident.incidentId} created with 72h Board deadline & Rule 7 notification drafts.`
      );
      await loadOverview();
    } catch (err) {
      setError(err.message || "Failed to create incident.");
    } finally {
      setCreatingInc(false);
    }
  };

  const handleApproveNotification = async (notificationId) => {
    setError("");
    setNotice("");
    try {
      const res = await api.adminApproveNotification(notificationId);
      setNotice(res.message);
      await loadOverview();
    } catch (err) {
      setError(err.message || "Failed to approve notification.");
    }
  };

  const handleCleanup = async (dryRun) => {
    setRunningCleanup(true);
    setError("");
    try {
      const res = await api.adminRunRetentionCleanup(dryRun);
      setCleanupResult(res);
      if (!dryRun) await loadOverview();
    } catch (err) {
      setError(err.message || "Retention cleanup failed.");
    } finally {
      setRunningCleanup(false);
    }
  };

  const handleToggleProcessor = async (proc) => {
    try {
      await api.adminUpdateProcessor(proc.processorKey, { enabled: !proc.enabled });
      setNotice(`Processor ${proc.name} ${!proc.enabled ? "enabled" : "disabled"}.`);
      await loadOverview();
    } catch (err) {
      setError(err.message || "Could not update processor.");
    }
  };

  const handlePublishPolicy = async (e) => {
    e.preventDefault();
    setError("");
    if (!newPolVer.trim() || !newPolTitle.trim() || !newPolSummary.trim()) {
      setError("Version, title, and summary are required.");
      return;
    }
    setPublishingPol(true);
    try {
      await api.adminPublishPolicy({
        version: newPolVer.trim(),
        title: newPolTitle.trim(),
        summary: newPolSummary.trim(),
      });
      setNewPolVer("");
      setNewPolTitle("");
      setNewPolSummary("");
      setNotice("Published new Privacy Policy version.");
      await loadOverview();
    } catch (err) {
      setError(err.message || "Failed to publish policy.");
    } finally {
      setPublishingPol(false);
    }
  };

  const inputStyle = {
    width: "100%",
    minHeight: 44,
    padding: "10px 14px",
    borderRadius: 10,
    background: theme.inputBg,
    border: `1px solid ${theme.border}`,
    color: theme.text,
    fontSize: 16,
  };

  return (
    <main style={{ maxWidth: 1020, width: "100%", margin: "0 auto", padding: "24px 16px 96px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontFamily: "'Syne',sans-serif", fontWeight: 800, fontSize: 28, color: theme.text }}>
            Admin Privacy &amp; DPDP Dashboard
          </h1>
          <p style={{ color: theme.mutedText, fontSize: 16 }}>
            Audit, consent records, retention lifecycle, breach notifications &amp; processors
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("/workspace")}
          style={{
            minHeight: 44,
            padding: "8px 16px",
            borderRadius: 10,
            border: `1px solid ${theme.border}`,
            background: theme.troughBg,
            color: theme.text,
            fontSize: 16,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          ← Back to Workspace
        </button>
      </div>

      {error && (
        <div role="alert" style={{ padding: 14, borderRadius: 12, background: "rgba(239,68,68,0.14)", border: "1px solid rgba(239,68,68,0.5)", color: "#fca5a5", fontSize: 16, marginBottom: 16 }}>
          {error}
        </div>
      )}
      {notice && (
        <div role="status" style={{ padding: 14, borderRadius: 12, background: "rgba(16,185,129,0.14)", border: "1px solid rgba(16,185,129,0.5)", color: theme.text, fontSize: 16, marginBottom: 16 }}>
          {notice}
        </div>
      )}

      {loading ? (
        <p style={{ color: theme.mutedText, fontSize: 16 }}>Loading admin compliance records...</p>
      ) : !data ? null : (
        <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 20 }}>
            {[
              { key: "overview", label: "Overview & Tasks" },
              { key: "consents", label: `Consents (${data.consents?.length || 0})` },
              { key: "requests", label: `Rights & Deletions (${(data.privacyRequests?.length || 0) + (data.deletionRequests?.length || 0)})` },
              { key: "incidents", label: `Breach & Incidents (${data.incidents?.length || 0})` },
              { key: "processors", label: `Processors & Retention` },
              { key: "audit", label: `Audit Logs (${data.auditLogs?.length || 0})` },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setSection(t.key)}
                style={{
                  minHeight: 44,
                  padding: "8px 14px",
                  borderRadius: 10,
                  border: `1px solid ${theme.border}`,
                  background: section === t.key ? theme.accent : theme.cardBg,
                  color: section === t.key ? "#fff" : theme.text,
                  fontWeight: 700,
                  fontSize: 16,
                  cursor: "pointer",
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          {section === "overview" && (
            <div style={{ display: "grid", gap: 16 }}>
              <div style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 18, padding: 20 }}>
                <h2 style={{ fontSize: 20, color: theme.text, marginBottom: 8 }}>Pending Compliance Tasks</h2>
                {data.pendingTasks?.length > 0 ? (
                  <ul style={{ paddingLeft: 20, color: theme.text, fontSize: 16, lineHeight: 1.7 }}>
                    {data.pendingTasks.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                ) : (
                  <p style={{ color: theme.mutedText, fontSize: 16 }}>No overdue compliance tasks detected.</p>
                )}
              </div>

              <div style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 18, padding: 20 }}>
                <h2 style={{ fontSize: 20, color: theme.text, marginBottom: 8 }}>
                  Active Privacy Policy: {data.activePolicy?.version}
                </h2>
                <p style={{ color: theme.mutedText, fontSize: 16, marginBottom: 14 }}>
                  {data.activePolicy?.summary}
                </p>
                <form onSubmit={handlePublishPolicy} style={{ display: "grid", gap: 10 }}>
                  <input value={newPolVer} onChange={(e) => setNewPolVer(e.target.value)} placeholder="New version (e.g. 2.1-dpdp-2025)" style={inputStyle} />
                  <input value={newPolTitle} onChange={(e) => setNewPolTitle(e.target.value)} placeholder="Policy title" style={inputStyle} />
                  <textarea rows={2} value={newPolSummary} onChange={(e) => setNewPolSummary(e.target.value)} placeholder="Summary of changes..." style={inputStyle} />
                  <button type="submit" disabled={publishingPol} style={{ minHeight: 44, padding: "10px 18px", borderRadius: 10, border: "none", background: theme.accent, color: "#fff", fontWeight: 700, fontSize: 16, cursor: "pointer" }}>
                    {publishingPol ? "Publishing..." : "Publish New Policy Version"}
                  </button>
                </form>
              </div>
            </div>
          )}

          {section === "consents" && (
            <div style={{ display: "grid", gap: 12 }}>
              {data.consents?.map((c) => (
                <div key={c._id} style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 14, padding: 14, fontSize: 16 }}>
                  <strong style={{ color: theme.text }}>{c.userId?.email || "User"}</strong> · {c.purposeCode} ·{" "}
                  <strong>{c.granted ? "Granted" : "Withdrawn"}</strong> · v{c.policyVersion}
                </div>
              ))}
            </div>
          )}

          {section === "requests" && (
            <div style={{ display: "grid", gap: 16 }}>
              <h2 style={{ fontSize: 20, color: theme.text }}>User Privacy &amp; Grievance Requests</h2>
              {data.privacyRequests?.map((r) => (
                <div key={r.requestId} style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 14, padding: 16, fontSize: 16 }}>
                  <div style={{ fontWeight: 700, color: theme.text }}>
                    {r.requestId} · {r.type} · {r.status} ({r.requesterEmail})
                  </div>
                  <p style={{ color: theme.mutedText, margin: "6px 0 10px" }}>{r.subject} — {r.details}</p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {["in_review", "resolved", "rejected"].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleUpdateReqStatus(r.requestId, st)}
                        style={{ minHeight: 44, padding: "6px 12px", borderRadius: 8, border: `1px solid ${theme.border}`, background: theme.troughBg, color: theme.text, fontSize: 16, cursor: "pointer" }}
                      >
                        Mark {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <h2 style={{ fontSize: 20, color: theme.text, marginTop: 8 }}>Data Deletion &amp; Retention Queue</h2>
              {data.deletionRequests?.map((d) => (
                <div key={d.requestId} style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 14, padding: 16, fontSize: 16 }}>
                  <strong style={{ color: theme.text }}>{d.requestId}</strong> ({d.emailMasked}) · Status: {d.status} · Retention expires:{" "}
                  {new Date(d.retentionExpiresAt).toLocaleDateString()}
                </div>
              ))}
            </div>
          )}

          {section === "incidents" && (
            <div style={{ display: "grid", gap: 18 }}>
              <form onSubmit={handleCreateIncident} style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 18, padding: 20, display: "grid", gap: 10 }}>
                <h2 style={{ fontSize: 20, color: theme.text }}>Report Security Incident (DPDP Rule 7)</h2>
                <input value={incTitle} onChange={(e) => setIncTitle(e.target.value)} placeholder="Incident title..." style={inputStyle} />
                <textarea rows={3} value={incDesc} onChange={(e) => setIncDesc(e.target.value)} placeholder="Incident description & affected scope..." style={inputStyle} />
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
                  <select value={incSeverity} onChange={(e) => setIncSeverity(e.target.value)} style={inputStyle}>
                    <option value="low" style={{ background: theme.bg }}>Low</option>
                    <option value="medium" style={{ background: theme.bg }}>Medium</option>
                    <option value="high" style={{ background: theme.bg }}>High</option>
                    <option value="critical" style={{ background: theme.bg }}>Critical</option>
                  </select>
                  <input value={incCats} onChange={(e) => setIncCats(e.target.value)} placeholder="Affected data categories" style={inputStyle} />
                  <input type="number" min="0" value={incCount} onChange={(e) => setIncCount(e.target.value)} placeholder="Affected users count" style={inputStyle} />
                </div>
                <button type="submit" disabled={creatingInc} style={{ minHeight: 44, padding: "10px 18px", borderRadius: 10, border: "none", background: theme.accent, color: "#fff", fontWeight: 700, fontSize: 16, cursor: "pointer" }}>
                  {creatingInc ? "Logging Incident..." : "Log Incident & Generate Rule 7 Drafts"}
                </button>
              </form>

              {data.incidents?.map((inc) => (
                <div key={inc.incidentId} style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 14, padding: 16, fontSize: 16 }}>
                  <div style={{ fontWeight: 700, color: theme.text }}>
                    {inc.incidentId} [{inc.severity.toUpperCase()}] — {inc.title}
                  </div>
                  <div style={{ color: theme.mutedText, marginTop: 4 }}>
                    Status: {inc.status} · 72h Board Deadline: {new Date(inc.board72HourDeadline).toLocaleString()}
                  </div>
                </div>
              ))}

              <h3 style={{ fontSize: 18, color: theme.text }}>Breach Notification Drafts (Manual Approval Required)</h3>
              {data.breachNotifications?.map((n) => (
                <div key={n.notificationId} style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 14, padding: 16, fontSize: 16 }}>
                  <div style={{ fontWeight: 700, color: theme.text }}>
                    {n.notificationId} · {n.recipientType} · Status: {n.deliveryStatus}
                  </div>
                  <p style={{ color: theme.mutedText, margin: "6px 0 10px" }}>{n.summaryPayload}</p>
                  {n.deliveryStatus === "draft" && (
                    <button
                      type="button"
                      onClick={() => handleApproveNotification(n.notificationId)}
                      style={{ minHeight: 44, padding: "8px 14px", borderRadius: 10, border: "none", background: theme.accent, color: "#fff", fontWeight: 700, fontSize: 16, cursor: "pointer" }}
                    >
                      Approve Draft (Dry-Run Safe)
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {section === "processors" && (
            <div style={{ display: "grid", gap: 16 }}>
              <div style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 16, padding: 18 }}>
                <h2 style={{ fontSize: 20, color: theme.text, marginBottom: 10 }}>Retention Cleanup Job</h2>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
                  <button type="button" disabled={runningCleanup} onClick={() => handleCleanup(true)} style={{ minHeight: 44, padding: "8px 16px", borderRadius: 10, border: `1px solid ${theme.border}`, background: theme.troughBg, color: theme.text, fontWeight: 700, fontSize: 16, cursor: "pointer" }}>
                    Dry-Run Retention Check
                  </button>
                  <button type="button" disabled={runningCleanup} onClick={() => handleCleanup(false)} style={{ minHeight: 44, padding: "8px 16px", borderRadius: 10, border: "none", background: theme.accent, color: "#fff", fontWeight: 700, fontSize: 16, cursor: "pointer" }}>
                    Execute Expired Retention Purge
                  </button>
                </div>
                {cleanupResult && (
                  <pre style={{ fontSize: 14, color: theme.mutedText, overflowX: "auto" }}>
                    {JSON.stringify(cleanupResult, null, 2)}
                  </pre>
                )}
              </div>

              <h2 style={{ fontSize: 20, color: theme.text }}>Mapped Retention Policies</h2>
              {data.retentionPolicies?.map((p) => (
                <div key={p.dataCategory} style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 14, padding: 14, fontSize: 16 }}>
                  <strong style={{ color: theme.text }}>{p.dataCategory}</strong> — {p.retentionDays} days · {p.dpdpRuleReference}
                </div>
              ))}

              <h2 style={{ fontSize: 20, color: theme.text }}>Third-Party &amp; Cross-Border Processors (Rule 15)</h2>
              {data.processors?.map((proc) => (
                <div key={proc.processorKey} style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 14, padding: 14, fontSize: 16, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                  <div>
                    <strong style={{ color: theme.text }}>{proc.name}</strong> ({proc.processingRegion})
                    <div style={{ color: theme.mutedText }}>
                      Cross-border: {proc.crossBorderTransfer ? "Yes" : "No"} · Status: {proc.enabled ? "Enabled" : "Disabled"}
                    </div>
                  </div>
                  <button type="button" onClick={() => handleToggleProcessor(proc)} style={{ minHeight: 44, padding: "8px 14px", borderRadius: 10, border: `1px solid ${theme.border}`, background: theme.troughBg, color: theme.text, fontWeight: 700, fontSize: 16, cursor: "pointer" }}>
                    {proc.enabled ? "Disable" : "Enable"}
                  </button>
                </div>
              ))}
            </div>
          )}

          {section === "audit" && (
            <div style={{ display: "grid", gap: 8 }}>
              {data.auditLogs?.map((log) => (
                <div key={log._id} style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: 10, padding: 12, fontSize: 16 }}>
                  <strong style={{ color: theme.text }}>[{log.category}] {log.action}</strong> · IP: {log.ipMasked} · Expires: {new Date(log.retentionExpiresAt).toLocaleDateString()}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
