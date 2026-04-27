"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import {
  addDoc,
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
import {
  Card,
  PrimaryButton,
  SecondaryButton,
  SeftonShell,
} from "@/components/SeftonShell";
import {
  formatDateTime,
  getTime,
  isPastDue,
  uploadAssignmentFileToCloudinary,
} from "@/lib/assignmentUtils";

type UserProfile = {
  email: string;
  role: "student" | "teacher";
  name?: string;
};

type AssignmentType = {
  id: string;
  title: string;
  description: string;
  groupId: string;
  groupName: string;
  subject: string;
  teacherEmail: string;
  dueDate: any;
  fileUrl?: string;
  fileName?: string;
  createdAt: any;
};

type SubmissionType = {
  id: string;
  assignmentId: string;
  studentEmail: string;
  studentName?: string;
  text?: string;
  fileUrl?: string;
  fileName?: string;
  submittedAt: any;
  updatedAt?: any;
  status?: "submitted" | "late";
  feedback?: string;
  mark?: string;
};

export default function AssignmentDetailPage() {
  const params = useParams();
  const assignmentId = params.assignmentId as string;

  const [currentUser, setCurrentUser] = useState("");
  const [currentProfile, setCurrentProfile] = useState<UserProfile | null>(null);
  const [assignment, setAssignment] = useState<AssignmentType | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionType[]>([]);
  const [submissionText, setSubmissionText] = useState("");
  const [submissionFile, setSubmissionFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState<"all" | "late" | "marked" | "unmarked">("all");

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
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!assignmentId) return;

    const unsub = onSnapshot(doc(db, "assignments", assignmentId), (snap) => {
      if (!snap.exists()) {
        setAssignment(null);
        return;
      }

      setAssignment({
        id: snap.id,
        ...(snap.data() as Omit<AssignmentType, "id">),
      });
    });

    return () => unsub();
  }, [assignmentId]);

  useEffect(() => {
    if (!assignmentId) return;

    const q = query(
      collection(db, "submissions"),
      where("assignmentId", "==", assignmentId)
    );

    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs
        .map((doc) => ({
          id: doc.id,
          ...(doc.data() as Omit<SubmissionType, "id">),
        }))
        .sort((a, b) => getTime(b.submittedAt) - getTime(a.submittedAt));

      setSubmissions(list);
    });

    return () => unsub();
  }, [assignmentId]);

  const mySubmission = useMemo(() => {
    return submissions.find((submission) => submission.studentEmail === currentUser);
  }, [submissions, currentUser]);

  useEffect(() => {
    if (mySubmission) {
      setSubmissionText(mySubmission.text || "");
    }
  }, [mySubmission]);

  const isTeacher =
    currentProfile?.role === "teacher" && assignment?.teacherEmail === currentUser;

  const isStudent = currentProfile?.role === "student";

  const late = assignment ? isPastDue(assignment.dueDate) : false;

  const stats = useMemo(() => {
    const submitted = submissions.length;
    const lateCount = submissions.filter((s) => s.status === "late").length;
    const marked = submissions.filter((s) => s.mark || s.feedback).length;
    const unmarked = submitted - marked;

    return {
      submitted,
      lateCount,
      marked,
      unmarked,
    };
  }, [submissions]);

  const filteredSubmissions = useMemo(() => {
    let list = [...submissions];

    if (filter === "late") {
      list = list.filter((s) => s.status === "late");
    }

    if (filter === "marked") {
      list = list.filter((s) => s.mark || s.feedback);
    }

    if (filter === "unmarked") {
      list = list.filter((s) => !s.mark && !s.feedback);
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();

      list = list.filter((s) => {
        return (
          s.studentName?.toLowerCase().includes(term) ||
          s.studentEmail.toLowerCase().includes(term) ||
          s.text?.toLowerCase().includes(term)
        );
      });
    }

    return list;
  }, [submissions, searchTerm, filter]);

  const getDueStatusText = () => {
    if (!assignment?.dueDate) return "No due date";

    const dueTime = getTime(assignment.dueDate);
    const now = Date.now();
    const diff = dueTime - now;

    const abs = Math.abs(diff);
    const days = Math.floor(abs / (1000 * 60 * 60 * 24));
    const hours = Math.floor(abs / (1000 * 60 * 60));

    if (diff < 0) {
      if (days >= 1) return `Overdue by ${days} day${days === 1 ? "" : "s"}`;
      return `Overdue by ${hours || 1} hour${hours === 1 ? "" : "s"}`;
    }

    if (days >= 1) return `Due in ${days} day${days === 1 ? "" : "s"}`;
    return `Due in ${hours || 1} hour${hours === 1 ? "" : "s"}`;
  };

  const getDownloadUrl = (fileUrl?: string, fileName?: string) => {
    if (!fileUrl) return "#";

    if (
      fileName?.toLowerCase().endsWith(".pdf") ||
      fileUrl.includes("/raw/upload/")
    ) {
      return `${fileUrl}?fl_attachment=true`;
    }

    return fileUrl;
  };

  const submitWork = async () => {
    if (!assignment || !currentProfile || currentProfile.role !== "student") return;

    if (!submissionText.trim() && !submissionFile && !mySubmission?.fileUrl) {
      alert("Please write a response or attach a file.");
      return;
    }

    try {
      setSubmitting(true);

      const uploaded = submissionFile
        ? await uploadAssignmentFileToCloudinary(submissionFile)
        : null;

      const status = isPastDue(assignment.dueDate) ? "late" : "submitted";

      if (mySubmission) {
        await updateDoc(doc(db, "submissions", mySubmission.id), {
          text: submissionText.trim(),
          fileUrl: uploaded?.fileUrl || mySubmission.fileUrl || "",
          fileName: uploaded?.fileName || mySubmission.fileName || "",
          status,
          updatedAt: serverTimestamp(),
        });

        alert("Submission updated.");
      } else {
        await addDoc(collection(db, "submissions"), {
          assignmentId: assignment.id,
          studentEmail: currentUser,
          studentName: currentProfile.name || currentUser,
          text: submissionText.trim(),
          fileUrl: uploaded?.fileUrl || "",
          fileName: uploaded?.fileName || "",
          status,
          submittedAt: serverTimestamp(),
        });

        alert("Assignment submitted.");
      }

      setSubmissionFile(null);
    } catch (err: any) {
      alert(err?.message || "Failed to submit assignment.");
    } finally {
      setSubmitting(false);
    }
  };

  const saveFeedback = async (submission: SubmissionType) => {
    const mark = prompt("Enter mark / grade:", submission.mark || "");
    if (mark === null) return;

    const feedback = prompt("Enter feedback:", submission.feedback || "");
    if (feedback === null) return;

    await updateDoc(doc(db, "submissions", submission.id), {
      mark,
      feedback,
    });
  };

  if (!assignment) {
    return (
      <SeftonShell
        currentUser={currentUser}
        active={"assignments" as any}
        title="Assignment"
      >
        <Card>Loading assignment...</Card>
      </SeftonShell>
    );
  }

  return (
    <SeftonShell
      currentUser={currentUser}
      active={"assignments" as any}
      title={assignment.title}
      subtitle={`${assignment.groupName} • ${assignment.subject}`}
    >
      <div style={pageGrid}>
        <div style={{ display: "grid", gap: "18px" }}>
          <Card>
            <div style={headerRow}>
              <div>
                <h2 style={{ marginTop: 0, marginBottom: "6px" }}>
                  {assignment.title}
                </h2>

                <p style={mutedText}>
                  Posted by {assignment.teacherEmail}
                </p>
              </div>

              <Link href="/assignments">
                <SecondaryButton>Back to Assignments</SecondaryButton>
              </Link>
            </div>

            <div
              style={{
                ...dueBox,
                background: late ? "#fef2f2" : "#eff6ff",
                color: late ? "#991b1b" : "#1d4ed8",
              }}
            >
              <div>Due: {formatDateTime(assignment.dueDate)}</div>
              <div>{getDueStatusText()}</div>
            </div>

            <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.7 }}>
              {assignment.description}
            </p>

            {assignment.fileUrl && (
              <a
                href={getDownloadUrl(assignment.fileUrl, assignment.fileName)}
                target="_blank"
                rel="noopener noreferrer"
                style={fileLink}
              >
                📎 Download Assignment File: {assignment.fileName || "file"}
              </a>
            )}
          </Card>

          {isStudent && (
            <Card>
              <h2 style={{ marginTop: 0 }}>
                {mySubmission ? "Your Submission" : "Submit Work"}
              </h2>

              {mySubmission && (
                <div
                  style={{
                    ...statusBox,
                    background:
                      mySubmission.status === "late" ? "#fef3c7" : "#dcfce7",
                    color:
                      mySubmission.status === "late" ? "#92400e" : "#166534",
                  }}
                >
                  {mySubmission.status === "late" ? "Submitted Late" : "Submitted"}
                  {mySubmission.submittedAt &&
                    ` • ${formatDateTime(mySubmission.submittedAt)}`}
                </div>
              )}

              {late && !mySubmission && (
                <div style={{ ...statusBox, background: "#fef2f2", color: "#991b1b" }}>
                  This assignment is past due. You can still submit, but it will be marked late.
                </div>
              )}

              <label style={labelStyle}>Submission Text</label>
              <textarea
                value={submissionText}
                onChange={(e) => setSubmissionText(e.target.value)}
                placeholder="Write your answer, reflection, or notes here..."
                style={{ ...inputStyle, minHeight: "150px" }}
              />

              <label style={labelStyle}>Attach Submission File</label>
              <input
                type="file"
                accept="image/*,.pdf,.doc,.docx,.ppt,.pptx"
                onChange={(e) => setSubmissionFile(e.target.files?.[0] || null)}
                style={inputStyle}
              />

              {submissionFile && (
                <p style={mutedSmallText}>Selected file: {submissionFile.name}</p>
              )}

              {mySubmission?.fileUrl && (
                <p>
                  Current file:{" "}
                  <a
                    href={getDownloadUrl(mySubmission.fileUrl, mySubmission.fileName)}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "#2563eb", fontWeight: 800 }}
                  >
                    {mySubmission.fileName || "Open file"}
                  </a>
                </p>
              )}

              <PrimaryButton disabled={submitting} onClick={submitWork}>
                {submitting
                  ? "Submitting..."
                  : mySubmission
                    ? "Update Submission"
                    : "Submit Assignment"}
              </PrimaryButton>

              {mySubmission?.mark && (
                <div style={feedbackBox}>
                  <h3 style={{ marginTop: 0 }}>Teacher Feedback</h3>
                  <p>
                    <strong>Mark:</strong> {mySubmission.mark}
                  </p>
                  {mySubmission.feedback && (
                    <p>
                      <strong>Feedback:</strong> {mySubmission.feedback}
                    </p>
                  )}
                </div>
              )}
            </Card>
          )}

          {isTeacher && (
            <Card>
              <div style={headerRow}>
                <h2 style={{ margin: 0 }}>Student Submissions</h2>

                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value as any)}
                  style={selectStyle}
                >
                  <option value="all">All submissions</option>
                  <option value="late">Late only</option>
                  <option value="marked">Marked</option>
                  <option value="unmarked">Unmarked</option>
                </select>
              </div>

              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search student, email, or submission text..."
                style={inputStyle}
              />

              {filteredSubmissions.length === 0 ? (
                <p style={mutedText}>No submissions match this view.</p>
              ) : (
                <div style={{ display: "grid", gap: "12px" }}>
                  {filteredSubmissions.map((submission) => (
                    <div key={submission.id} style={submissionCard}>
                      <div style={headerRow}>
                        <div>
                          <strong>{submission.studentName || submission.studentEmail}</strong>
                          <div style={mutedSmallText}>{submission.studentEmail}</div>
                          <div style={{ ...mutedSmallText, marginTop: "4px" }}>
                            Submitted: {formatDateTime(submission.submittedAt)}
                          </div>
                          {submission.updatedAt && (
                            <div style={mutedSmallText}>
                              Updated: {formatDateTime(submission.updatedAt)}
                            </div>
                          )}
                        </div>

                        <span
                          style={{
                            ...pill,
                            background:
                              submission.status === "late" ? "#fef3c7" : "#dcfce7",
                            color:
                              submission.status === "late" ? "#92400e" : "#166534",
                          }}
                        >
                          {submission.status === "late" ? "Late" : "Submitted"}
                        </span>
                      </div>

                      {submission.text && (
                        <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
                          {submission.text}
                        </p>
                      )}

                      {submission.fileUrl && (
                        <a
                          href={getDownloadUrl(submission.fileUrl, submission.fileName)}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={fileLink}
                        >
                          📎 {submission.fileName || "Open submitted file"}
                        </a>
                      )}

                      {(submission.mark || submission.feedback) && (
                        <div style={feedbackBox}>
                          {submission.mark && (
                            <p>
                              <strong>Mark:</strong> {submission.mark}
                            </p>
                          )}
                          {submission.feedback && (
                            <p>
                              <strong>Feedback:</strong> {submission.feedback}
                            </p>
                          )}
                        </div>
                      )}

                      <div style={{ marginTop: "12px" }}>
                        <SecondaryButton onClick={() => saveFeedback(submission)}>
                          Add Mark / Feedback
                        </SecondaryButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>

        <div style={{ display: "grid", gap: "18px", alignContent: "start" }}>
          <Card>
            <h3 style={{ marginTop: 0 }}>Assignment Status</h3>

            <p>
              <strong>Class:</strong> {assignment.groupName}
            </p>
            <p>
              <strong>Subject:</strong> {assignment.subject}
            </p>
            <p>
              <strong>Due:</strong> {formatDateTime(assignment.dueDate)}
            </p>
            <p>
              <strong>Status:</strong> {late ? "Past due" : "Open"}
            </p>

            {isStudent && mySubmission && (
              <>
                <hr style={lineStyle} />
                <p>
                  <strong>Your status:</strong>{" "}
                  {mySubmission.status === "late" ? "Submitted late" : "Submitted"}
                </p>
                {mySubmission.mark && (
                  <p>
                    <strong>Mark:</strong> {mySubmission.mark}
                  </p>
                )}
              </>
            )}
          </Card>

          {isTeacher && (
            <Card>
              <h3 style={{ marginTop: 0 }}>Teacher Dashboard</h3>

              <div style={statsGrid}>
                <Stat label="Submitted" value={stats.submitted} />
                <Stat label="Late" value={stats.lateCount} />
                <Stat label="Marked" value={stats.marked} />
                <Stat label="Unmarked" value={stats.unmarked} />
              </div>
            </Card>
          )}
        </div>
      </div>
    </SeftonShell>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div style={statBox}>
      <div style={{ fontSize: "24px", fontWeight: 950 }}>{value}</div>
      <div style={{ color: "#64748b", fontSize: "13px", fontWeight: 800 }}>
        {label}
      </div>
    </div>
  );
}

const pageGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 340px",
  gap: "18px",
};

const headerRow: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: "14px",
  flexWrap: "wrap",
};

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: "12px",
  margin: "8px 0 16px",
  borderRadius: "14px",
  border: "1px solid #e2e8f0",
  background: "#f8fafc",
};

const selectStyle: React.CSSProperties = {
  padding: "10px 12px",
  borderRadius: "12px",
  border: "1px solid #e2e8f0",
  background: "#f8fafc",
  fontWeight: 800,
};

const labelStyle: React.CSSProperties = {
  fontWeight: 800,
  color: "#334155",
};

const dueBox: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  flexWrap: "wrap",
  padding: "12px",
  borderRadius: "14px",
  fontWeight: 900,
  marginBottom: "16px",
};

const statusBox: React.CSSProperties = {
  padding: "12px",
  borderRadius: "14px",
  fontWeight: 900,
  marginBottom: "14px",
};

const submissionCard: React.CSSProperties = {
  padding: "14px",
  border: "1px solid #e5e7eb",
  borderRadius: "16px",
  background: "#f8fafc",
};

const feedbackBox: React.CSSProperties = {
  marginTop: "12px",
  padding: "12px",
  borderRadius: "14px",
  background: "white",
  border: "1px solid #e5e7eb",
};

const fileLink: React.CSSProperties = {
  display: "inline-block",
  marginTop: "12px",
  color: "#2563eb",
  fontWeight: 900,
  textDecoration: "none",
};

const pill: React.CSSProperties = {
  height: "fit-content",
  padding: "4px 9px",
  borderRadius: "999px",
  fontSize: "12px",
  fontWeight: 900,
};

const mutedText: React.CSSProperties = {
  color: "#64748b",
};

const mutedSmallText: React.CSSProperties = {
  color: "#64748b",
  fontSize: "13px",
};

const lineStyle: React.CSSProperties = {
  border: "none",
  borderTop: "1px solid #e5e7eb",
  margin: "16px 0",
};

const statsGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: "10px",
};

const statBox: React.CSSProperties = {
  padding: "14px",
  borderRadius: "16px",
  background: "#f8fafc",
  border: "1px solid #e5e7eb",
};