"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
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
import { HSC_SUBJECTS } from "@/lib/hscSubjects";

type GroupType = {
  id: string;
  name: string;
  subject: string;
  subjectTag?: string;
  teacherEmail: string;
  members: string[];
  description?: string;
  importantLinks?: string[];
};

type UserType = {
  email: string;
  role: string;
  name?: string;
  subjectTags?: string[];
  subjects?: string[];
  photoURL?: string;
};

export default function GroupSettingsPage() {
  const params = useParams();
  const router = useRouter();
  const groupId = params.groupId as string;

  const [currentUser, setCurrentUser] = useState("");
  const [group, setGroup] = useState<GroupType | null>(null);
  const [students, setStudents] = useState<UserType[]>([]);

  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [description, setDescription] = useState("");
  const [importantLinks, setImportantLinks] = useState("");

  const [studentSearch, setStudentSearch] = useState("");
  const [memberSearch, setMemberSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [savingDetails, setSavingDetails] = useState(false);
  const [updatingMembers, setUpdatingMembers] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!user?.email) {
        router.push("/login");
        return;
      }

      setCurrentUser(user.email);
    });

    return () => unsub();
  }, [router]);

  useEffect(() => {
    if (!groupId) return;

    const loadData = async () => {
      try {
        setLoading(true);

        const groupRef = doc(db, "groups", groupId);
        const groupSnap = await getDoc(groupRef);

        if (!groupSnap.exists()) {
          alert("Group not found.");
          router.push("/groups");
          return;
        }

        const groupData = {
          id: groupSnap.id,
          ...(groupSnap.data() as Omit<GroupType, "id">),
        };

        setGroup(groupData);
        setName(groupData.name || "");
        setSubject(groupData.subject || "");
        setSubjectFilter(groupData.subjectTag || groupData.subject || "");
        setDescription(groupData.description || "");
        setImportantLinks((groupData.importantLinks || []).join(", "));

        const studentsQ = query(
          collection(db, "users"),
          where("role", "==", "student")
        );

        const studentsSnap = await getDocs(studentsQ);

        const studentsList = studentsSnap.docs.map((doc) => {
          const data = doc.data() as UserType;

          return {
            ...data,
            subjectTags: data.subjectTags || data.subjects || [],
          };
        });

        setStudents(studentsList);
      } catch (err: any) {
        alert(err?.message || "Failed to load group settings.");
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [groupId, router]);

  const isTeacherOwner = !!group && currentUser === group.teacherEmail;
  const currentMembers = group?.members || [];

  const memberStudents = useMemo(() => {
    let list = students.filter((student) =>
      currentMembers.includes(student.email)
    );

    if (memberSearch.trim()) {
      const term = memberSearch.toLowerCase();

      list = list.filter((student) => {
        const tags = student.subjectTags || student.subjects || [];

        return (
          student.name?.toLowerCase().includes(term) ||
          student.email.toLowerCase().includes(term) ||
          tags.some((tag) => tag.toLowerCase().includes(term))
        );
      });
    }

    return list.sort((a, b) =>
      (a.name || a.email).localeCompare(b.name || b.email)
    );
  }, [students, currentMembers, memberSearch]);

  const availableStudents = useMemo(() => {
    if (!group) return [];

    let list = students.filter(
      (student) => !currentMembers.includes(student.email)
    );

    if (subjectFilter) {
      list = list.filter((student) => {
        const tags = student.subjectTags || student.subjects || [];
        return tags.includes(subjectFilter);
      });
    }

    if (studentSearch.trim()) {
      const term = studentSearch.toLowerCase();

      list = list.filter((student) => {
        const tags = student.subjectTags || student.subjects || [];

        return (
          student.name?.toLowerCase().includes(term) ||
          student.email.toLowerCase().includes(term) ||
          tags.some((tag) => tag.toLowerCase().includes(term))
        );
      });
    }

    return list.sort((a, b) =>
      (a.name || a.email).localeCompare(b.name || b.email)
    );
  }, [students, group, currentMembers, subjectFilter, studentSearch]);

  const parsedLinks = useMemo(() => {
    return importantLinks
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
  }, [importantLinks]);

  const saveGroupDetails = async () => {
    if (!group || !isTeacherOwner) return;

    if (!name.trim() || !subject.trim()) {
      alert("Group name and subject cannot be empty.");
      return;
    }

    try {
      setSavingDetails(true);

      const updatedGroup = {
        name: name.trim(),
        subject: subject.trim(),
        subjectTag: subjectFilter || subject.trim(),
        description: description.trim(),
        importantLinks: parsedLinks,
      };

      await updateDoc(doc(db, "groups", group.id), updatedGroup);

      setGroup({
        ...group,
        ...updatedGroup,
      });

      alert("Group updated.");
    } catch (err: any) {
      alert(err?.message || "Failed to update group.");
    } finally {
      setSavingDetails(false);
    }
  };

  const addStudent = async (email: string) => {
    if (!group || !isTeacherOwner) return;

    try {
      setUpdatingMembers(true);

      await updateDoc(doc(db, "groups", group.id), {
        members: arrayUnion(email),
      });

      setGroup({
        ...group,
        members: Array.from(new Set([...currentMembers, email])),
      });
    } catch (err: any) {
      alert(err?.message || "Failed to add student.");
    } finally {
      setUpdatingMembers(false);
    }
  };

  const addAllFilteredStudents = async () => {
    if (!group || !isTeacherOwner) return;

    const emails = availableStudents.map((student) => student.email);

    if (emails.length === 0) {
      alert("No students to add.");
      return;
    }

    if (!confirm(`Add ${emails.length} student(s) to this group?`)) return;

    try {
      setUpdatingMembers(true);

      await updateDoc(doc(db, "groups", group.id), {
        members: arrayUnion(...emails),
      });

      setGroup({
        ...group,
        members: Array.from(new Set([...currentMembers, ...emails])),
      });
    } catch (err: any) {
      alert(err?.message || "Failed to add students.");
    } finally {
      setUpdatingMembers(false);
    }
  };

  const removeStudent = async (email: string) => {
    if (!group || !isTeacherOwner) return;

    if (email === group.teacherEmail) {
      alert("You cannot remove the teacher from the group.");
      return;
    }

    if (!confirm(`Remove ${email} from this group?`)) return;

    try {
      setUpdatingMembers(true);

      await updateDoc(doc(db, "groups", group.id), {
        members: arrayRemove(email),
      });

      setGroup({
        ...group,
        members: currentMembers.filter((member) => member !== email),
      });
    } catch (err: any) {
      alert(err?.message || "Failed to remove student.");
    } finally {
      setUpdatingMembers(false);
    }
  };

  const deleteGroup = async () => {
    if (!group || !isTeacherOwner) return;

    const typed = prompt(`Type DELETE to permanently delete "${group.name}".`);

    if (typed !== "DELETE") return;

    try {
      setDeleting(true);

      await deleteDoc(doc(db, "groups", group.id));
      router.push("/groups");
    } catch (err: any) {
      alert(err?.message || "Failed to delete group.");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <SeftonShell
        currentUser={currentUser}
        active={"groups" as any}
        title="Group Settings"
      >
        <Card>Loading group settings...</Card>
      </SeftonShell>
    );
  }

  if (!group) {
    return (
      <SeftonShell
        currentUser={currentUser}
        active={"groups" as any}
        title="Group Settings"
      >
        <Card>Group not found.</Card>
      </SeftonShell>
    );
  }

  if (!isTeacherOwner) {
    return (
      <SeftonShell
        currentUser={currentUser}
        active={"groups" as any}
        title="Group Settings"
      >
        <Card>
          <p style={{ color: "#b91c1c", fontWeight: 800 }}>
            Only the teacher who created this group can edit settings.
          </p>

          <Link href={`/messages?groupId=${group.id}`}>
            <SecondaryButton>Back to Group Chat</SecondaryButton>
          </Link>
        </Card>
      </SeftonShell>
    );
  }

  return (
    <SeftonShell
      currentUser={currentUser}
      active={"groups" as any}
      title="Group Settings"
      subtitle={`${group.name} — add students by HSC subject tags.`}
    >
      <div style={pageGrid}>
        <div style={{ display: "grid", gap: "18px" }}>
          <Card>
            <div style={topActions}>
              <Link href="/messages">
                <SecondaryButton>Inbox</SecondaryButton>
              </Link>

              <Link href={`/messages?groupId=${group.id}`}>
                <SecondaryButton>Back to Group Chat</SecondaryButton>
              </Link>
            </div>

            <h2 style={{ marginTop: 0 }}>Group Details</h2>

            <label style={labelStyle}>Group Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={inputStyle}
            />

            <label style={labelStyle}>Subject</label>
            <select
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setSubjectFilter(e.target.value);
              }}
              style={inputStyle}
            >
              <option value="">Select a HSC subject</option>
              {HSC_SUBJECTS.map((subjectOption) => (
                <option key={subjectOption} value={subjectOption}>
                  {subjectOption}
                </option>
              ))}
            </select>

            <label style={labelStyle}>Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ ...inputStyle, minHeight: 100 }}
              placeholder="Explain what this group is for..."
            />

            <label style={labelStyle}>Important Links</label>
            <input
              value={importantLinks}
              onChange={(e) => setImportantLinks(e.target.value)}
              placeholder="Comma separated links"
              style={inputStyle}
            />

            <PrimaryButton onClick={saveGroupDetails}>
              {savingDetails ? "Saving..." : "Save Details"}
            </PrimaryButton>
          </Card>

          <Card>
            <div style={sectionHeader}>
              <div>
                <h2 style={{ margin: 0 }}>Current Members</h2>
                <p style={mutedText}>
                  {currentMembers.length} total member
                  {currentMembers.length === 1 ? "" : "s"} including teacher.
                </p>
              </div>
            </div>

            <div style={teacherBox}>
              <strong>{group.teacherEmail}</strong>
              <span style={{ color: "#64748b" }}> — teacher</span>
            </div>

            <input
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Search current members..."
              style={inputStyle}
            />

            {memberStudents.length === 0 ? (
              <p style={mutedText}>No students match this search.</p>
            ) : (
              memberStudents.map((student) => (
                <StudentRow
                  key={student.email}
                  student={student}
                  action={
                    <ActionButton
                      disabled={updatingMembers}
                      onClick={() => removeStudent(student.email)}
                    >
                      Remove
                    </ActionButton>
                  }
                />
              ))
            )}
          </Card>

          <Card>
            <div style={sectionHeader}>
              <div>
                <h2 style={{ margin: 0 }}>Add Students by Subject Tags</h2>
                <p style={mutedText}>
                  {availableStudents.length} available student
                  {availableStudents.length === 1 ? "" : "s"} match your filters.
                </p>
              </div>

              <ActionButton
                disabled={updatingMembers || availableStudents.length === 0}
                onClick={addAllFilteredStudents}
              >
                Add All Filtered
              </ActionButton>
            </div>

            <label style={labelStyle}>Filter Students</label>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              style={inputStyle}
            >
              <option value="">Show all available students</option>
              {HSC_SUBJECTS.map((subjectOption) => (
                <option key={subjectOption} value={subjectOption}>
                  {subjectOption}
                </option>
              ))}
            </select>

            <input
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="Search available students..."
              style={inputStyle}
            />

            {availableStudents.length === 0 ? (
              <p style={mutedText}>
                No available students match this subject tag or search.
              </p>
            ) : (
              availableStudents.map((student) => (
                <StudentRow
                  key={student.email}
                  student={student}
                  action={
                    <ActionButton
                      disabled={updatingMembers}
                      primary
                      onClick={() => addStudent(student.email)}
                    >
                      Add
                    </ActionButton>
                  }
                />
              ))
            )}
          </Card>

          <Card>
            <h2 style={{ color: "#b91c1c", marginTop: 0 }}>Danger Zone</h2>

            <p style={mutedText}>
              Deleting this group cannot be undone. Students will lose access to
              this group chat and group settings.
            </p>

            <button
              disabled={deleting}
              onClick={deleteGroup}
              style={{
                ...dangerButton,
                opacity: deleting ? 0.6 : 1,
                cursor: deleting ? "not-allowed" : "pointer",
              }}
            >
              {deleting ? "Deleting..." : "Delete Group"}
            </button>
          </Card>
        </div>

        <div style={{ display: "grid", gap: "18px", alignContent: "start" }}>
          <Card>
            <h3 style={{ marginTop: 0 }}>Group Summary</h3>

            <p>
              <strong>Name:</strong> {name || "Untitled group"}
            </p>

            <p>
              <strong>Subject:</strong> {subject || "No subject selected"}
            </p>

            <p>
              <strong>Teacher:</strong> {group.teacherEmail}
            </p>

            <p>
              <strong>Students:</strong> {memberStudents.length}
            </p>

            <p>
              <strong>Tag filter:</strong> {subjectFilter || "All students"}
            </p>
          </Card>

          <Card>
            <h3 style={{ marginTop: 0 }}>Important Links Preview</h3>

            {parsedLinks.length === 0 ? (
              <p style={mutedText}>No links added.</p>
            ) : (
              <div style={{ display: "grid", gap: "8px" }}>
                {parsedLinks.map((link) => (
                  <a
                    key={link}
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={linkStyle}
                  >
                    {link}
                  </a>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </SeftonShell>
  );
}

function StudentRow({
  student,
  action,
}: {
  student: UserType;
  action: React.ReactNode;
}) {
  const tags = student.subjectTags || student.subjects || [];

  return (
    <div style={memberRowStyle}>
      <div style={{ minWidth: 0 }}>
        <strong>{student.name || student.email}</strong>
        <div style={smallMuted}>{student.email}</div>

        {tags.length > 0 && (
          <div style={tagRow}>
            {tags.slice(0, 8).map((tag) => (
              <span key={tag} style={tagStyle}>
                {tag}
              </span>
            ))}

            {tags.length > 8 && (
              <span style={tagStyle}>+{tags.length - 8} more</span>
            )}
          </div>
        )}
      </div>

      {action}
    </div>
  );
}

function ActionButton({
  children,
  onClick,
  disabled = false,
  primary = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      style={{
        padding: "10px 14px",
        borderRadius: "12px",
        border: primary ? "none" : "1px solid #e2e8f0",
        background: primary ? "#2563eb" : "white",
        color: primary ? "white" : "#0f172a",
        cursor: disabled ? "not-allowed" : "pointer",
        fontWeight: 800,
        opacity: disabled ? 0.6 : 1,
      }}
    >
      {children}
    </button>
  );
}

const pageGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 340px",
  gap: "18px",
  alignItems: "start",
};

const topActions: React.CSSProperties = {
  display: "flex",
  gap: "10px",
  flexWrap: "wrap",
  marginBottom: "20px",
};

const sectionHeader: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "12px",
  flexWrap: "wrap",
  marginBottom: "14px",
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

const mutedText: React.CSSProperties = {
  color: "#64748b",
  margin: "6px 0 0",
};

const smallMuted: React.CSSProperties = {
  color: "#64748b",
  fontSize: 13,
  marginTop: 2,
};

const teacherBox: React.CSSProperties = {
  padding: "12px",
  borderRadius: 14,
  background: "#f8fafc",
  marginBottom: 10,
  border: "1px solid #e5e7eb",
};

const memberRowStyle: React.CSSProperties = {
  padding: "12px",
  border: "1px solid #e5e7eb",
  borderRadius: "14px",
  background: "#f8fafc",
  marginBottom: "10px",
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  alignItems: "center",
};

const tagRow: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: "6px",
  marginTop: "8px",
};

const tagStyle: React.CSSProperties = {
  padding: "4px 8px",
  borderRadius: "999px",
  background: "#e0f2fe",
  color: "#0369a1",
  fontSize: "12px",
  fontWeight: 800,
};

const linkStyle: React.CSSProperties = {
  color: "#2563eb",
  fontWeight: 800,
  textDecoration: "none",
  wordBreak: "break-all",
};

const dangerButton: React.CSSProperties = {
  padding: "10px 14px",
  borderRadius: "12px",
  border: "none",
  background: "#b91c1c",
  color: "white",
  fontWeight: 800,
};