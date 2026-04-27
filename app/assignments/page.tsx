"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  getDocs,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import {
  Card,
  PrimaryButton,
  SeftonShell,
} from "@/components/SeftonShell";
import { formatDateTime, getTime, isPastDue } from "@/lib/assignmentUtils";

type UserProfile = {
  email: string;
  role: "student" | "teacher";
  name?: string;
};

type GroupType = {
  id: string;
  name: string;
  subject: string;
  teacherEmail: string;
  members: string[];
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
  assignmentType?: string;
  priority?: "Low" | "Normal" | "High";
  maxMark?: number;
  allowLateSubmissions?: boolean;
  status?: "draft" | "published";
};

type SubmissionType = {
  id: string;
  assignmentId: string;
  studentEmail: string;
  text?: string;
  fileUrl?: string;
  fileName?: string;
  submittedAt: any;
  status?: "submitted" | "late";
  mark?: string;
  feedback?: string;
};

function getStudentStatus(
  assignment: AssignmentType,
  submission?: SubmissionType
) {
  if (submission) {
    return submission.status === "late" ? "Submitted Late" : "Submitted";
  }

  if (isPastDue(assignment.dueDate)) return "Overdue";

  return "Not Submitted";
}

function getTeacherStatus(assignment: AssignmentType) {
  if (assignment.status === "draft") return "Draft";
  if (isPastDue(assignment.dueDate)) return "Past Due";
  return "Open";
}

function getBadgeStyle(label: string): React.CSSProperties {
  if (label === "Submitted") return { background: "#dcfce7", color: "#166534" };
  if (label === "Submitted Late") return { background: "#fef3c7", color: "#92400e" };
  if (label === "Overdue" || label === "Past Due") return { background: "#fee2e2", color: "#991b1b" };
  if (label === "Draft") return { background: "#f1f5f9", color: "#475569" };
  if (label === "Open") return { background: "#dcfce7", color: "#166534" };
  return { background: "#e0f2fe", color: "#0369a1" };
}

function getPriorityStyle(priority?: string): React.CSSProperties {
  if (priority === "High") return { background: "#fee2e2", color: "#991b1b" };
  if (priority === "Low") return { background: "#f1f5f9", color: "#475569" };
  return { background: "#eff6ff", color: "#1d4ed8" };
}

function getDueText(dueDate: any) {
  const due = getTime(dueDate);
  const now = Date.now();
  const diff = due - now;
  const abs = Math.abs(diff);

  const days = Math.floor(abs / (1000 * 60 * 60 * 24));
  const hours = Math.floor(abs / (1000 * 60 * 60));

  if (diff < 0) {
    if (days >= 1) return `Overdue by ${days} day${days === 1 ? "" : "s"}`;
    return `Overdue by ${hours || 1} hour${hours === 1 ? "" : "s"}`;
  }

  if (days >= 1) return `Due in ${days} day${days === 1 ? "" : "s"}`;
  return `Due in ${hours || 1} hour${hours === 1 ? "" : "s"}`;
}

export default function AssignmentsPage() {
  const [currentUser, setCurrentUser] = useState("");
  const [currentProfile, setCurrentProfile] = useState<UserProfile | null>(null);
  const [groups, setGroups] = useState<GroupType[]>([]);
  const [assignments, setAssignments] = useState<AssignmentType[]>([]);
  const [allSubmissions, setAllSubmissions] = useState<SubmissionType[]>([]);
  const [studentSubmissions, setStudentSubmissions] = useState<SubmissionType[]>([]);
  const [filter, setFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user?.email) {
        window.location.href = "/login";
        return;
      }

      setCurrentUser(user.email);

      const userQ = query(
        collection(db, "users"),
        where("email", "==", user.email)
      );

      const userSnap = await getDocs(userQ);

      if (!userSnap.empty) {
        setCurrentProfile(userSnap.docs[0].data() as UserProfile);
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    const q = query(
      collection(db, "groups"),
      where("members", "array-contains", currentUser)
    );

    const unsub = onSnapshot(q, (snap) => {
      setGroups(
        snap.docs.map((doc) => ({
          id: doc.id,
          ...(doc.data() as Omit<GroupType, "id">),
        }))
      );
    });

    return () => unsub();
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || !currentProfile) return;

    const unsub = onSnapshot(collection(db, "assignments"), (snap) => {
      const all = snap.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<AssignmentType, "id">),
      }));

      const groupIds = new Set(groups.map((group) => group.id));

      const visible = all.filter((assignment) => {
        if (assignment.status === "draft" && assignment.teacherEmail !== currentUser) {
          return false;
        }

        if (currentProfile.role === "teacher") {
          return assignment.teacherEmail === currentUser || groupIds.has(assignment.groupId);
        }

        return groupIds.has(assignment.groupId);
      });

      visible.sort((a, b) => getTime(a.dueDate) - getTime(b.dueDate));

      setAssignments(visible);
    });

    return () => unsub();
  }, [currentUser, currentProfile, groups]);

  useEffect(() => {
    if (!currentUser) return;

    const q = query(
      collection(db, "submissions"),
      where("studentEmail", "==", currentUser)
    );

    const unsub = onSnapshot(q, (snap) => {
      setStudentSubmissions(
        snap.docs.map((doc) => ({
          id: doc.id,
          ...(doc.data() as Omit<SubmissionType, "id">),
        }))
      );
    });

    return () => unsub();
  }, [currentUser]);

  useEffect(() => {
    if (currentProfile?.role !== "teacher") return;

    const unsub = onSnapshot(collection(db, "submissions"), (snap) => {
      setAllSubmissions(
        snap.docs.map((doc) => ({
          id: doc.id,
          ...(doc.data() as Omit<SubmissionType, "id">),
        }))
      );
    });

    return () => unsub();
  }, [currentProfile]);

  const studentSubmissionMap = useMemo(() => {
    const map = new Map<string, SubmissionType>();

    studentSubmissions.forEach((submission) => {
      map.set(submission.assignmentId, submission);
    });

    return map;
  }, [studentSubmissions]);

  const teacherSubmissionCountMap = useMemo(() => {
    const map = new Map<string, number>();

    allSubmissions.forEach((submission) => {
      map.set(
        submission.assignmentId,
        (map.get(submission.assignmentId) || 0) + 1
      );
    });

    return map;
  }, [allSubmissions]);

  const subjects = useMemo(() => {
    return Array.from(new Set(assignments.map((a) => a.subject))).sort();
  }, [assignments]);

  const filteredAssignments = useMemo(() => {
    let list = [...assignments];

    if (subjectFilter !== "all") {
      list = list.filter((assignment) => assignment.subject === subjectFilter);
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();

      list = list.filter((assignment) => {
        return (
          assignment.title.toLowerCase().includes(term) ||
          assignment.description?.toLowerCase().includes(term) ||
          assignment.subject.toLowerCase().includes(term) ||
          assignment.groupName.toLowerCase().includes(term) ||
          assignment.assignmentType?.toLowerCase().includes(term)
        );
      });
    }

    if (filter !== "all") {
      list = list.filter((assignment) => {
        if (currentProfile?.role === "teacher") {
          const label = getTeacherStatus(assignment);

          if (filter === "open") return label === "Open";
          if (filter === "overdue") return label === "Past Due";
          if (filter === "draft") return label === "Draft";
          return true;
        }

        const submission = studentSubmissionMap.get(assignment.id);
        const label = getStudentStatus(assignment, submission);

        if (filter === "submitted") {
          return label === "Submitted" || label === "Submitted Late";
        }

        if (filter === "todo") return label === "Not Submitted";
        if (filter === "overdue") return label === "Overdue";

        return true;
      });
    }

    return list;
  }, [
    assignments,
    filter,
    searchTerm,
    subjectFilter,
    currentProfile,
    studentSubmissionMap,
  ]);

  const stats = useMemo(() => {
    if (currentProfile?.role === "teacher") {
      const open = assignments.filter((a) => getTeacherStatus(a) === "Open").length;
      const overdue = assignments.filter((a) => getTeacherStatus(a) === "Past Due").length;
      const drafts = assignments.filter((a) => getTeacherStatus(a) === "Draft").length;

      return {
        total: assignments.length,
        open,
        overdue,
        drafts,
      };
    }

    const submitted = assignments.filter((a) => {
      const s = studentSubmissionMap.get(a.id);
      const label = getStudentStatus(a, s);
      return label === "Submitted" || label === "Submitted Late";
    }).length;

    const todo = assignments.filter((a) => {
      const s = studentSubmissionMap.get(a.id);
      return getStudentStatus(a, s) === "Not Submitted";
    }).length;

    const overdue = assignments.filter((a) => {
      const s = studentSubmissionMap.get(a.id);
      return getStudentStatus(a, s) === "Overdue";
    }).length;

    return {
      total: assignments.length,
      submitted,
      todo,
      overdue,
    };
  }, [assignments, currentProfile, studentSubmissionMap]);

  const filterOptions =
    currentProfile?.role === "teacher"
      ? ["all", "open", "overdue", "draft"]
      : ["all", "todo", "submitted", "overdue"];

  return (
    <SeftonShell
      currentUser={currentUser}
      active={"assignments" as any}
      title="Assignments"
      subtitle="Post, submit and track assessment tasks across Sefton Scholar."
    >
      <div style={{ display: "grid", gap: "18px" }}>
        <div style={statsGrid}>
          <Stat label="Total" value={stats.total} />
          {currentProfile?.role === "teacher" ? (
            <>
              <Stat label="Open" value={(stats as any).open} />
              <Stat label="Past Due" value={(stats as any).overdue} />
              <Stat label="Drafts" value={(stats as any).drafts} />
            </>
          ) : (
            <>
              <Stat label="To Do" value={(stats as any).todo} />
              <Stat label="Submitted" value={(stats as any).submitted} />
              <Stat label="Overdue" value={(stats as any).overdue} />
            </>
          )}
        </div>

        <Card>
          <div style={topBar}>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {filterOptions.map((item) => (
                <button
                  key={item}
                  onClick={() => setFilter(item)}
                  style={{
                    ...filterButton,
                    background: filter === item ? "#2563eb" : "white",
                    color: filter === item ? "white" : "#0f172a",
                  }}
                >
                  {item}
                </button>
              ))}
            </div>

            {currentProfile?.role === "teacher" && (
              <Link href="/assignments/create">
                <PrimaryButton>Create Assignment</PrimaryButton>
              </Link>
            )}
          </div>

          <div style={controlsGrid}>
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search assignments..."
              style={inputStyle}
            />

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              style={inputStyle}
            >
              <option value="all">All subjects</option>
              {subjects.map((subject) => (
                <option key={subject} value={subject}>
                  {subject}
                </option>
              ))}
            </select>
          </div>

          {filteredAssignments.length === 0 ? (
            <div style={emptyBox}>
              No assignments found.
            </div>
          ) : (
            <div style={{ display: "grid", gap: "14px" }}>
              {filteredAssignments.map((assignment) => {
                const submission = studentSubmissionMap.get(assignment.id);

                const label =
                  currentProfile?.role === "student"
                    ? getStudentStatus(assignment, submission)
                    : getTeacherStatus(assignment);

                const badge = getBadgeStyle(label);
                const priorityBadge = getPriorityStyle(assignment.priority);

                const submissionCount =
                  teacherSubmissionCountMap.get(assignment.id) || 0;

                return (
                  <Link
                    key={assignment.id}
                    href={`/assignments/${assignment.id}`}
                    style={{ color: "inherit", textDecoration: "none" }}
                  >
                    <div style={assignmentCard}>
                      <div style={{ minWidth: 0 }}>
                        <div style={tagRow}>
                          <span style={subjectBadge}>{assignment.subject}</span>

                          <span
                            style={{
                              ...miniBadge,
                              background: badge.background,
                              color: badge.color,
                            }}
                          >
                            {label}
                          </span>

                          {assignment.assignmentType && (
                            <span style={miniBadge}>
                              {assignment.assignmentType}
                            </span>
                          )}

                          {assignment.priority && (
                            <span
                              style={{
                                ...miniBadge,
                                background: priorityBadge.background,
                                color: priorityBadge.color,
                              }}
                            >
                              {assignment.priority} Priority
                            </span>
                          )}
                        </div>

                        <h2 style={titleStyle}>{assignment.title}</h2>

                        <p style={metaText}>
                          {assignment.groupName}
                        </p>

                        <p style={descriptionText}>
                          {assignment.description?.slice(0, 190)}
                          {assignment.description?.length > 190 ? "..." : ""}
                        </p>

                        {currentProfile?.role === "teacher" && (
                          <p style={teacherMeta}>
                            {submissionCount} submission{submissionCount === 1 ? "" : "s"}
                          </p>
                        )}
                      </div>

                      <div style={rightColumn}>
                        <strong style={{ color: "#0f172a" }}>Due</strong>
                        <div>{formatDateTime(assignment.dueDate)}</div>

                        <div
                          style={{
                            marginTop: "6px",
                            color: isPastDue(assignment.dueDate)
                              ? "#991b1b"
                              : "#2563eb",
                            fontWeight: 900,
                          }}
                        >
                          {getDueText(assignment.dueDate)}
                        </div>

                        {assignment.maxMark && (
                          <div style={{ marginTop: "8px" }}>
                            {assignment.maxMark} marks
                          </div>
                        )}

                        {assignment.fileName && (
                          <div style={fileText}>
                            📎 File attached
                          </div>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </SeftonShell>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <div style={{ fontSize: "26px", fontWeight: 950 }}>{value}</div>
      <div style={{ color: "#64748b", fontWeight: 800 }}>{label}</div>
    </Card>
  );
}

const statsGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: "14px",
};

const topBar: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "14px",
  flexWrap: "wrap",
  alignItems: "center",
  marginBottom: "18px",
};

const filterButton: React.CSSProperties = {
  padding: "8px 12px",
  borderRadius: "999px",
  border: "1px solid #e2e8f0",
  cursor: "pointer",
  fontWeight: 800,
  textTransform: "capitalize",
};

const controlsGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 220px",
  gap: "12px",
  marginBottom: "18px",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px",
  borderRadius: "14px",
  border: "1px solid #e2e8f0",
  background: "#f8fafc",
};

const emptyBox: React.CSSProperties = {
  padding: "20px",
  border: "1px dashed #cbd5e1",
  borderRadius: "16px",
  color: "#64748b",
  background: "#f8fafc",
};

const assignmentCard: React.CSSProperties = {
  padding: "18px",
  border: "1px solid #e5e7eb",
  borderRadius: "18px",
  background: "white",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  gap: "14px",
  alignItems: "start",
};

const tagRow: React.CSSProperties = {
  display: "flex",
  gap: "8px",
  flexWrap: "wrap",
  marginBottom: "8px",
};

const miniBadge: React.CSSProperties = {
  padding: "4px 8px",
  borderRadius: "999px",
  background: "#f1f5f9",
  color: "#475569",
  fontSize: "12px",
  fontWeight: 900,
};

const subjectBadge: React.CSSProperties = {
  ...miniBadge,
  background: "#eff6ff",
  color: "#1d4ed8",
};

const titleStyle: React.CSSProperties = {
  margin: "0 0 6px",
  letterSpacing: "-0.03em",
};

const metaText: React.CSSProperties = {
  margin: "0 0 8px",
  color: "#64748b",
};

const descriptionText: React.CSSProperties = {
  margin: 0,
  color: "#475569",
  lineHeight: 1.55,
};

const teacherMeta: React.CSSProperties = {
  margin: "10px 0 0",
  color: "#2563eb",
  fontWeight: 900,
  fontSize: "13px",
};

const rightColumn: React.CSSProperties = {
  textAlign: "right",
  color: "#64748b",
  fontSize: "13px",
  minWidth: "165px",
};

const fileText: React.CSSProperties = {
  marginTop: "8px",
  color: "#2563eb",
  fontWeight: 800,
};