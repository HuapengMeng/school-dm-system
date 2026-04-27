"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import {
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import {
  Card,
  PrimaryButton,
  SecondaryButton,
  SeftonShell,
} from "@/components/SeftonShell";
import { HSC_SUBJECTS } from "@/lib/hscSubjects";

type UserType = {
  email: string;
  role: string;
  name?: string;
  subjectTags?: string[];
  subjects?: string[];
  photoURL?: string;
};

export default function CreateGroupPage() {
  const router = useRouter();

  const [currentEmail, setCurrentEmail] = useState("");
  const [currentRole, setCurrentRole] = useState("");
  const [students, setStudents] = useState<UserType[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);

  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [importantLinks, setImportantLinks] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [studentSearch, setStudentSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user?.email) {
        router.push("/login");
        return;
      }

      setCurrentEmail(user.email);

      const currentQ = query(
        collection(db, "users"),
        where("email", "==", user.email)
      );

      const currentSnap = await getDocs(currentQ);

      if (!currentSnap.empty) {
        const data = currentSnap.docs[0].data() as UserType;
        setCurrentRole(data.role);
      }

      setLoading(false);
    });

    return () => unsub();
  }, [router]);

  useEffect(() => {
    const loadStudents = async () => {
      const q = query(collection(db, "users"), where("role", "==", "student"));
      const snapshot = await getDocs(q);

      const list = snapshot.docs.map((doc) => {
        const data = doc.data() as UserType;

        return {
          ...data,
          subjectTags: data.subjectTags || data.subjects || [],
        };
      });

      setStudents(list);
    };

    loadStudents();
  }, []);

  const parsedLinks = useMemo(() => {
    return importantLinks
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
  }, [importantLinks]);

  const filteredStudents = useMemo(() => {
    let list = [...students];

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
  }, [students, subjectFilter, studentSearch]);

  const selectedStudentProfiles = useMemo(() => {
    return students.filter((student) => selectedStudents.includes(student.email));
  }, [students, selectedStudents]);

  const toggleStudent = (email: string) => {
    setSelectedStudents((prev) =>
      prev.includes(email)
        ? prev.filter((studentEmail) => studentEmail !== email)
        : [...prev, email]
    );
  };

  const selectAllFiltered = () => {
    const emails = filteredStudents.map((student) => student.email);

    setSelectedStudents((prev) => Array.from(new Set([...prev, ...emails])));
  };

  const clearSelected = () => {
    setSelectedStudents([]);
  };

  const createGroup = async () => {
    if (currentRole !== "teacher") {
      alert("Only teachers can create class groups.");
      return;
    }

    if (!name.trim() || !subject.trim()) {
      alert("Please enter group name and subject.");
      return;
    }

    try {
      setCreating(true);

      const members = Array.from(new Set([currentEmail, ...selectedStudents]));

      const docRef = await addDoc(collection(db, "groups"), {
        name: name.trim(),
        subject: subject.trim(),
        subjectTag: subjectFilter || subject.trim(),
        description: description.trim(),
        importantLinks: parsedLinks,
        teacherEmail: currentEmail,
        members,
        createdAt: serverTimestamp(),
      });

      router.push(`/messages?groupId=${docRef.id}`);
    } catch (err: any) {
      alert(err?.message || "Failed to create group.");
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <SeftonShell
        currentUser={currentEmail}
        active={"groups" as any}
        title="Create Class Group"
      >
        <Card>Loading...</Card>
      </SeftonShell>
    );
  }

  return (
    <SeftonShell
      currentUser={currentEmail}
      active={"groups" as any}
      title="Create Class Group"
      subtitle="Filter students by HSC subject tags and add the right students quickly."
    >
      <div style={pageGrid}>
        <div style={{ display: "grid", gap: "18px" }}>
          <Card>
            {currentRole && currentRole !== "teacher" && (
              <p style={{ color: "#b91c1c", fontWeight: 800 }}>
                Only teachers can create groups.
              </p>
            )}

            <h2 style={{ marginTop: 0 }}>Group Details</h2>

            <label style={labelStyle}>Group Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Year 11 Chemistry"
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
              placeholder="Class description, expectations, assessment notes..."
              style={{ ...inputStyle, minHeight: 100 }}
            />

            <label style={labelStyle}>Important Links</label>
            <input
              value={importantLinks}
              onChange={(e) => setImportantLinks(e.target.value)}
              placeholder="Comma separated links"
              style={inputStyle}
            />
          </Card>

          <Card>
            <div style={sectionHeader}>
              <div>
                <h2 style={{ margin: 0 }}>Add Students</h2>
                <p style={mutedText}>
                  {filteredStudents.length} student
                  {filteredStudents.length === 1 ? "" : "s"} match your filters.
                </p>
              </div>

              <div style={actionRow}>
                <SecondaryButton onClick={selectAllFiltered}>
                  Add All Filtered
                </SecondaryButton>

                <SecondaryButton onClick={clearSelected}>
                  Clear Selected
                </SecondaryButton>
              </div>
            </div>

            <label style={labelStyle}>Filter Students</label>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              style={inputStyle}
            >
              <option value="">Show all students</option>
              {HSC_SUBJECTS.map((subjectOption) => (
                <option key={subjectOption} value={subjectOption}>
                  {subjectOption}
                </option>
              ))}
            </select>

            <input
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="Search by student name, email, or tag..."
              style={inputStyle}
            />

            <div style={selectedCountBox}>
              Selected: <strong>{selectedStudents.length}</strong>
            </div>

            <div style={{ display: "grid", gap: "8px", marginBottom: "18px" }}>
              {filteredStudents.length === 0 ? (
                <p style={mutedText}>No students match this subject tag or search.</p>
              ) : (
                filteredStudents.map((student) => {
                  const selected = selectedStudents.includes(student.email);

                  return (
                    <StudentSelectCard
                      key={student.email}
                      student={student}
                      selected={selected}
                      onToggle={() => toggleStudent(student.email)}
                    />
                  );
                })
              )}
            </div>

            <PrimaryButton
              disabled={creating || currentRole !== "teacher"}
              onClick={createGroup}
            >
              {creating ? "Creating..." : "Create Group"}
            </PrimaryButton>
          </Card>
        </div>

        <div style={{ display: "grid", gap: "18px", alignContent: "start" }}>
          <Card>
            <h3 style={{ marginTop: 0 }}>Group Preview</h3>

            <div style={previewBox}>
              <span style={subjectBadge}>
                {subject || "No subject selected"}
              </span>

              <h2 style={{ marginBottom: "6px" }}>
                {name.trim() || "Group name"}
              </h2>

              <p style={mutedText}>
                Teacher: {currentEmail || "Loading..."}
              </p>

              <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
                {description.trim() || "Group description will appear here."}
              </p>

              <hr style={lineStyle} />

              <p>
                <strong>Selected students:</strong> {selectedStudents.length}
              </p>

              <p>
                <strong>Total members:</strong> {selectedStudents.length + 1}
              </p>
            </div>
          </Card>

          <Card>
            <h3 style={{ marginTop: 0 }}>Selected Students</h3>

            {selectedStudentProfiles.length === 0 ? (
              <p style={mutedText}>No students selected yet.</p>
            ) : (
              <div style={{ display: "grid", gap: "8px" }}>
                {selectedStudentProfiles.map((student) => (
                  <div key={student.email} style={miniStudentRow}>
                    <div>
                      <strong>{student.name || student.email}</strong>
                      <div style={smallMuted}>{student.email}</div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleStudent(student.email)}
                      style={removeButton}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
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

function StudentSelectCard({
  student,
  selected,
  onToggle,
}: {
  student: UserType;
  selected: boolean;
  onToggle: () => void;
}) {
  const tags = student.subjectTags || student.subjects || [];

  return (
    <label
      style={{
        ...studentCard,
        border: selected ? "1px solid #2563eb" : "1px solid #e5e7eb",
        background: selected ? "#eff6ff" : "#f8fafc",
      }}
    >
      <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
        <input type="checkbox" checked={selected} onChange={onToggle} />

        <div>
          <strong>{student.name || student.email}</strong>
          <div style={smallMuted}>{student.email}</div>
        </div>
      </div>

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
    </label>
  );
}

const pageGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 340px",
  gap: "18px",
  alignItems: "start",
};

const sectionHeader: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "12px",
  flexWrap: "wrap",
  marginBottom: "14px",
};

const actionRow: React.CSSProperties = {
  display: "flex",
  gap: "8px",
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

const selectedCountBox: React.CSSProperties = {
  padding: "10px 12px",
  borderRadius: "14px",
  background: "#f8fafc",
  border: "1px solid #e5e7eb",
  color: "#475569",
  marginBottom: "14px",
};

const studentCard: React.CSSProperties = {
  display: "block",
  padding: "12px",
  borderRadius: "14px",
};

const tagRow: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: "6px",
  marginTop: "8px",
  marginLeft: "26px",
};

const tagStyle: React.CSSProperties = {
  padding: "4px 8px",
  borderRadius: "999px",
  background: "#e0f2fe",
  color: "#0369a1",
  fontSize: "12px",
  fontWeight: 800,
};

const previewBox: React.CSSProperties = {
  padding: "14px",
  borderRadius: "16px",
  background: "#f8fafc",
  border: "1px solid #e5e7eb",
};

const subjectBadge: React.CSSProperties = {
  display: "inline-block",
  padding: "5px 10px",
  borderRadius: "999px",
  background: "#eff6ff",
  color: "#1d4ed8",
  fontWeight: 900,
  fontSize: "12px",
};

const lineStyle: React.CSSProperties = {
  border: "none",
  borderTop: "1px solid #e5e7eb",
  margin: "14px 0",
};

const miniStudentRow: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "10px",
  alignItems: "center",
  padding: "10px",
  borderRadius: "14px",
  background: "#f8fafc",
  border: "1px solid #e5e7eb",
};

const removeButton: React.CSSProperties = {
  width: "28px",
  height: "28px",
  borderRadius: "999px",
  border: "none",
  background: "#fee2e2",
  color: "#991b1b",
  cursor: "pointer",
  fontWeight: 900,
};

const linkStyle: React.CSSProperties = {
  color: "#2563eb",
  fontWeight: 800,
  textDecoration: "none",
  wordBreak: "break-all",
};