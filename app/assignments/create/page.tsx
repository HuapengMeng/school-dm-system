"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import {
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import {
  Card,
  PrimaryButton,
  SecondaryButton,
  SeftonShell,
} from "@/components/SeftonShell";
import { uploadAssignmentFileToCloudinary } from "@/lib/assignmentUtils";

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

type AssignmentTypeOption =
  | "Homework"
  | "Assessment"
  | "Quiz"
  | "Project"
  | "Exam Prep"
  | "Class Task";

type PriorityOption = "Low" | "Normal" | "High";

export default function CreateAssignmentPage() {
  const [currentUser, setCurrentUser] = useState("");
  const [currentProfile, setCurrentProfile] = useState<UserProfile | null>(null);
  const [teacherGroups, setTeacherGroups] = useState<GroupType[]>([]);

  const [groupId, setGroupId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const [assignmentType, setAssignmentType] =
    useState<AssignmentTypeOption>("Homework");
  const [priority, setPriority] = useState<PriorityOption>("Normal");
  const [maxMark, setMaxMark] = useState("100");
  const [allowLateSubmissions, setAllowLateSubmissions] = useState(true);
  const [creating, setCreating] = useState(false);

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

    const loadGroups = async () => {
      const q = query(
        collection(db, "groups"),
        where("teacherEmail", "==", currentUser)
      );

      const snap = await getDocs(q);

      const list = snap.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<GroupType, "id">),
      }));

      setTeacherGroups(list);

      if (list.length && !groupId) {
        setGroupId(list[0].id);
      }
    };

    loadGroups();
  }, [currentUser, groupId]);

  const selectedGroup = useMemo(() => {
    return teacherGroups.find((group) => group.id === groupId);
  }, [teacherGroups, groupId]);

  const fileSizeText = useMemo(() => {
    if (!file) return "";

    const sizeMb = file.size / 1024 / 1024;
    return `${sizeMb.toFixed(2)} MB`;
  }, [file]);

  const createNotificationsForStudents = async (
    assignmentTitle: string,
    assignmentDueDate: Date,
    assignmentId: string
  ) => {
    if (!selectedGroup?.members?.length) return;

    const notificationPromises = selectedGroup.members.map((studentEmail) =>
      addDoc(collection(db, "notifications"), {
        userEmail: studentEmail,
        title: "New assignment posted",
        message: `${assignmentTitle} has been posted for ${selectedGroup.name}.`,
        type: "assignment",
        assignmentId,
        groupId: selectedGroup.id,
        read: false,
        createdAt: serverTimestamp(),
        dueDate: assignmentDueDate,
      })
    );

    await Promise.all(notificationPromises);
  };

  const createCalendarEvent = async (
    assignmentTitle: string,
    assignmentDueDate: Date,
    assignmentId: string
  ) => {
    await addDoc(collection(db, "calendarEvents"), {
      title: assignmentTitle,
      description: `Assignment due: ${assignmentTitle}`,
      type: "assignment",
      assignmentId,
      groupId: selectedGroup?.id || "",
      groupName: selectedGroup?.name || "",
      subject: selectedGroup?.subject || "",
      teacherEmail: currentUser,
      dueDate: assignmentDueDate,
      createdAt: serverTimestamp(),
    });
  };

  const createAssignment = async () => {
    if (currentProfile?.role !== "teacher") {
      alert("Only teachers can create assignments.");
      return;
    }

    if (!selectedGroup) {
      alert("Please select a class group.");
      return;
    }

    if (!title.trim() || !description.trim() || !dueDate) {
      alert("Please enter title, description and due date.");
      return;
    }

    const parsedDueDate = new Date(dueDate);

    if (parsedDueDate <= new Date()) {
      alert("Due date must be in the future.");
      return;
    }

    const parsedMaxMark = Number(maxMark);

    if (Number.isNaN(parsedMaxMark) || parsedMaxMark <= 0) {
      alert("Max mark must be a positive number.");
      return;
    }

    try {
      setCreating(true);

      const uploaded = file ? await uploadAssignmentFileToCloudinary(file) : null;

      const assignmentRef = await addDoc(collection(db, "assignments"), {
        title: title.trim(),
        description: description.trim(),
        groupId: selectedGroup.id,
        groupName: selectedGroup.name,
        subject: selectedGroup.subject,
        teacherEmail: currentUser,

        assignmentType,
        priority,
        maxMark: parsedMaxMark,
        allowLateSubmissions,

        dueDate: parsedDueDate,
        fileUrl: uploaded?.fileUrl || "",
        fileName: uploaded?.fileName || "",

        status: "published",
        createdAt: serverTimestamp(),
      });

      await createCalendarEvent(title.trim(), parsedDueDate, assignmentRef.id);
      await createNotificationsForStudents(
        title.trim(),
        parsedDueDate,
        assignmentRef.id
      );

      alert("Assignment created.");
      window.location.href = "/assignments";
    } catch (err: any) {
      alert(err?.message || "Failed to create assignment.");
    } finally {
      setCreating(false);
    }
  };

  if (currentProfile && currentProfile.role !== "teacher") {
    return (
      <SeftonShell
        currentUser={currentUser}
        active={"assignments" as any}
        title="Create Assignment"
      >
        <Card>
          <p style={{ color: "#b91c1c", fontWeight: 800 }}>
            Only teachers can create assignments.
          </p>

          <Link href="/assignments">
            <SecondaryButton>Back to Assignments</SecondaryButton>
          </Link>
        </Card>
      </SeftonShell>
    );
  }

  return (
    <SeftonShell
      currentUser={currentUser}
      active={"assignments" as any}
      title="Create Assignment"
      subtitle="Post an assignment to one of your class groups."
    >
      <div style={pageGrid}>
        <Card>
          <h2 style={{ marginTop: 0 }}>Assignment Details</h2>

          <label style={labelStyle}>Class Group</label>
          <select
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
            style={inputStyle}
          >
            {teacherGroups.length === 0 ? (
              <option value="">No teacher groups found</option>
            ) : (
              teacherGroups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name} — {group.subject}
                </option>
              ))
            )}
          </select>

          <div style={twoColumnGrid}>
            <div>
              <label style={labelStyle}>Assignment Type</label>
              <select
                value={assignmentType}
                onChange={(e) =>
                  setAssignmentType(e.target.value as AssignmentTypeOption)
                }
                style={inputStyle}
              >
                <option>Homework</option>
                <option>Assessment</option>
                <option>Quiz</option>
                <option>Project</option>
                <option>Exam Prep</option>
                <option>Class Task</option>
              </select>
            </div>

            <div>
              <label style={labelStyle}>Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityOption)}
                style={inputStyle}
              >
                <option>Low</option>
                <option>Normal</option>
                <option>High</option>
              </select>
            </div>
          </div>

          <label style={labelStyle}>Assignment Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Chemistry Practical Report"
            style={inputStyle}
          />

          <label style={labelStyle}>Description / Instructions</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Explain what students need to complete..."
            style={{ ...inputStyle, minHeight: "160px" }}
          />

          <div style={twoColumnGrid}>
            <div>
              <label style={labelStyle}>Due Date</label>
              <input
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Max Mark</label>
              <input
                type="number"
                min="1"
                value={maxMark}
                onChange={(e) => setMaxMark(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          <label style={checkboxRow}>
            <input
              type="checkbox"
              checked={allowLateSubmissions}
              onChange={(e) => setAllowLateSubmissions(e.target.checked)}
            />
            Allow late submissions
          </label>

          <label style={labelStyle}>Attach File</label>
          <input
            type="file"
            accept="image/*,.pdf,.doc,.docx,.ppt,.pptx"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            style={inputStyle}
          />

          {file && (
            <div style={filePreviewBox}>
              <div>
                <strong>{file.name}</strong>
                <p style={{ margin: "4px 0 0", color: "#64748b" }}>
                  {fileSizeText}
                </p>
              </div>

              <SecondaryButton onClick={() => setFile(null)}>
                Remove
              </SecondaryButton>
            </div>
          )}

          <div style={{ display: "flex", gap: "10px", marginTop: "18px" }}>
            <PrimaryButton disabled={creating} onClick={createAssignment}>
              {creating ? "Creating..." : "Post Assignment"}
            </PrimaryButton>

            <Link href="/assignments">
              <SecondaryButton>Cancel</SecondaryButton>
            </Link>
          </div>
        </Card>

        <Card>
          <h3 style={{ marginTop: 0 }}>Preview</h3>

          <div style={previewBox}>
            <p style={tagStyle}>{assignmentType}</p>

            <h2 style={{ marginBottom: "6px" }}>
              {title.trim() || "Assignment title"}
            </h2>

            <p style={{ color: "#64748b", marginTop: 0 }}>
              {selectedGroup
                ? `${selectedGroup.name} • ${selectedGroup.subject}`
                : "No group selected"}
            </p>

            <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
              {description.trim() || "Assignment instructions will appear here."}
            </p>

            <hr style={lineStyle} />

            <p>
              <strong>Priority:</strong> {priority}
            </p>

            <p>
              <strong>Max Mark:</strong> {maxMark || "100"}
            </p>

            <p>
              <strong>Due:</strong>{" "}
              {dueDate ? new Date(dueDate).toLocaleString() : "No due date set"}
            </p>

            <p>
              <strong>Late submissions:</strong>{" "}
              {allowLateSubmissions ? "Allowed" : "Not allowed"}
            </p>

            {file && (
              <p>
                <strong>Attached:</strong> {file.name}
              </p>
            )}
          </div>

          <div style={infoBox}>
            When posted, this assignment will also create a calendar event and
            send notifications to students in the selected group.
          </div>
        </Card>
      </div>
    </SeftonShell>
  );
}

const pageGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 360px",
  gap: "18px",
  alignItems: "start",
};

const twoColumnGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: "12px",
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

const labelStyle: React.CSSProperties = {
  fontWeight: 800,
  color: "#334155",
};

const checkboxRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  marginBottom: "16px",
  fontWeight: 800,
  color: "#334155",
};

const filePreviewBox: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "12px",
  padding: "12px",
  borderRadius: "14px",
  background: "#f8fafc",
  border: "1px solid #e2e8f0",
};

const previewBox: React.CSSProperties = {
  padding: "14px",
  borderRadius: "16px",
  background: "#f8fafc",
  border: "1px solid #e5e7eb",
};

const tagStyle: React.CSSProperties = {
  display: "inline-block",
  padding: "5px 10px",
  borderRadius: "999px",
  background: "#e0f2fe",
  color: "#0369a1",
  fontWeight: 900,
  fontSize: "12px",
  margin: 0,
};

const lineStyle: React.CSSProperties = {
  border: "none",
  borderTop: "1px solid #e5e7eb",
  margin: "14px 0",
};

const infoBox: React.CSSProperties = {
  marginTop: "14px",
  padding: "12px",
  borderRadius: "14px",
  background: "#eff6ff",
  color: "#1d4ed8",
  fontWeight: 800,
  lineHeight: 1.5,
};