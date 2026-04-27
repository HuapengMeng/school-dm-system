"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { Card, PrimaryButton, SecondaryButton, SeftonShell } from "@/components/SeftonShell";

type UserProfile = {
  email: string;
  role: string;
  name?: string;
};

type ReportType = {
  id: string;
  messageId: string;
  messageType: "dm" | "group";
  groupId?: string;
  chatId?: string;
  sender: string;
  reportedBy: string;
  text?: string;
  fileUrl?: string;
  fileName?: string;
  reason?: string;
  status?: "open" | "resolved" | "dismissed";
  createdAt?: any;
  reviewedBy?: string;
  reviewedAt?: any;
  reviewNote?: string;
};

function getTime(value: any) {
  if (!value) return 0;
  if (value.toMillis) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  return 0;
}

function formatDate(value: any) {
  const time = getTime(value);
  if (!time) return "Unknown time";
  return new Date(time).toLocaleString();
}

export default function ReportsPage() {
  const [currentUser, setCurrentUser] = useState("");
  const [currentProfile, setCurrentProfile] = useState<UserProfile | null>(null);
  const [reports, setReports] = useState<ReportType[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "resolved" | "dismissed">(
    "open"
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user?.email) {
        window.location.href = "/login";
        return;
      }

      setCurrentUser(user.email);

      const userQ = query(collection(db, "users"), where("email", "==", user.email));
      const userSnap = await getDocs(userQ);

      if (!userSnap.empty) {
        setCurrentProfile(userSnap.docs[0].data() as UserProfile);
      }

      setLoading(false);
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!currentProfile || currentProfile.role !== "teacher") return;

    const unsub = onSnapshot(collection(db, "reports"), (snap) => {
      const list = snap.docs
        .map((doc) => ({
          id: doc.id,
          ...(doc.data() as Omit<ReportType, "id">),
        }))
        .sort((a, b) => getTime(b.createdAt) - getTime(a.createdAt));

      setReports(list);
    });

    return () => unsub();
  }, [currentProfile]);

  const filteredReports = useMemo(() => {
    if (statusFilter === "all") return reports;
    return reports.filter((report) => (report.status || "open") === statusFilter);
  }, [reports, statusFilter]);

  const updateReportStatus = async (
    reportId: string,
    status: "resolved" | "dismissed"
  ) => {
    const note = prompt(
      status === "resolved"
        ? "Optional note: how was this resolved?"
        : "Optional note: why was this dismissed?"
    );

    if (note === null) return;

    await updateDoc(doc(db, "reports", reportId), {
      status,
      reviewedBy: currentUser,
      reviewedAt: serverTimestamp(),
      reviewNote: note.trim(),
    });
  };

  const reopenReport = async (reportId: string) => {
    await updateDoc(doc(db, "reports", reportId), {
      status: "open",
      reviewedBy: "",
      reviewedAt: null,
      reviewNote: "",
    });
  };

  if (loading) {
    return (
      <SeftonShell currentUser={currentUser} active="reports" title="Reports">
        <Card>Loading reports...</Card>
      </SeftonShell>
    );
  }

  if (!currentProfile || currentProfile.role !== "teacher") {
    return (
      <SeftonShell currentUser={currentUser} active="reports" title="Reports">
        <Card>
          <p style={{ color: "#b91c1c" }}>
            Access denied. Only teachers can review reported messages.
          </p>
        </Card>
      </SeftonShell>
    );
  }

  return (
    <SeftonShell
      currentUser={currentUser}
      active="reports"
      title="Teacher Report Review"
      subtitle="Review reported messages and record moderation outcomes."
    >
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "18px" }}>
        {(["open", "all", "resolved", "dismissed"] as const).map((status) => (
          <button
            key={status}
            onClick={() => setStatusFilter(status)}
            style={{
              padding: "9px 13px",
              borderRadius: "999px",
              border: "1px solid #e2e8f0",
              background: statusFilter === status ? "#2563eb" : "white",
              color: statusFilter === status ? "white" : "#0f172a",
              cursor: "pointer",
              textTransform: "capitalize",
              fontWeight: 800,
            }}
          >
            {status}
          </button>
        ))}
      </div>

      {filteredReports.length === 0 ? (
        <Card>
          <p style={{ color: "#64748b" }}>No reports found for this filter.</p>
        </Card>
      ) : (
        <div style={{ display: "grid", gap: "14px" }}>
          {filteredReports.map((report) => {
            const status = report.status || "open";

            return (
              <Card key={report.id}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "14px" }}>
                  <div>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "4px 10px",
                        borderRadius: "999px",
                        fontSize: "12px",
                        fontWeight: 900,
                        background:
                          status === "open"
                            ? "#fed7aa"
                            : status === "resolved"
                            ? "#bbf7d0"
                            : "#e5e7eb",
                        color:
                          status === "open"
                            ? "#9a3412"
                            : status === "resolved"
                            ? "#166534"
                            : "#374151",
                        textTransform: "uppercase",
                        marginBottom: "10px",
                      }}
                    >
                      {status}
                    </span>

                    <h2 style={{ margin: "0 0 8px" }}>
                      Reported {report.messageType === "group" ? "group message" : "DM"}
                    </h2>

                    <p style={{ margin: "4px 0", color: "#475569" }}>
                      <strong>Sender:</strong> {report.sender || "Unknown"}
                    </p>

                    <p style={{ margin: "4px 0", color: "#475569" }}>
                      <strong>Reported by:</strong> {report.reportedBy || "Unknown"}
                    </p>

                    <p style={{ margin: "4px 0", color: "#475569" }}>
                      <strong>Reported at:</strong> {formatDate(report.createdAt)}
                    </p>
                  </div>

                  {report.messageType === "group" && report.groupId && (
                    <Link href={`/messages?groupId=${report.groupId}`}>
                      <SecondaryButton>Open Group</SecondaryButton>
                    </Link>
                  )}
                </div>

                <div
                  style={{
                    marginTop: "14px",
                    padding: "14px",
                    borderRadius: "16px",
                    background: "#f8fafc",
                    border: "1px solid #e5e7eb",
                  }}
                >
                  <p style={{ marginTop: 0, color: "#475569" }}>
                    <strong>Reason:</strong> {report.reason || "No reason provided."}
                  </p>

                  <p style={{ color: "#111827", whiteSpace: "pre-wrap" }}>
                    <strong>Message:</strong>{" "}
                    {report.text?.trim() ? report.text : "[No text message]"}
                  </p>

                  {report.fileUrl && (
                    <a
                      href={report.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: "#2563eb" }}
                    >
                      📎 {report.fileName || "Open attached file"}
                    </a>
                  )}
                </div>

                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "14px" }}>
                  {status === "open" ? (
                    <>
                      <PrimaryButton onClick={() => updateReportStatus(report.id, "resolved")}>
                        Mark Resolved
                      </PrimaryButton>
                      <SecondaryButton onClick={() => updateReportStatus(report.id, "dismissed")}>
                        Dismiss
                      </SecondaryButton>
                    </>
                  ) : (
                    <SecondaryButton onClick={() => reopenReport(report.id)}>Reopen</SecondaryButton>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </SeftonShell>
  );
}
