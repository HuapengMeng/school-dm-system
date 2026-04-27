"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import {
  Card,
  PrimaryButton,
  SecondaryButton,
  SeftonShell,
} from "@/components/SeftonShell";

type UserProfile = {
  email: string;
  name?: string;
  role?: "student" | "teacher";
  subjects?: string[];
  tags?: string[];
};

export default function Dashboard() {
  const router = useRouter();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [currentUser, setCurrentUser] = useState("");
  const [currentRole, setCurrentRole] = useState("");
  const [currentName, setCurrentName] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (user?.email) {
        setCurrentUser(user.email);
      } else {
        router.push("/login");
      }
    });

    return () => unsubAuth();
  }, [router]);

  useEffect(() => {
    if (!currentUser) return;

    const unsub = onSnapshot(collection(db, "users"), (snapshot) => {
      const data = snapshot.docs.map((doc) => doc.data() as UserProfile);
      const currentProfile = data.find((u) => u.email === currentUser);

      setCurrentRole(currentProfile?.role || "");
      setCurrentName(currentProfile?.name || currentUser);
      setUsers(data.filter((u) => u.email !== currentUser));
    });

    return () => unsub();
  }, [currentUser]);

  const stats = useMemo(() => {
    const teachers = users.filter((u) => u.role === "teacher").length;
    const students = users.filter((u) => u.role === "student").length;

    return {
      total: users.length,
      teachers,
      students,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    let list = [...users];

    if (roleFilter !== "all") {
      list = list.filter((user) => user.role === roleFilter);
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();

      list = list.filter((user) => {
        return (
          user.name?.toLowerCase().includes(term) ||
          user.email.toLowerCase().includes(term) ||
          user.role?.toLowerCase().includes(term) ||
          user.subjects?.some((s) => s.toLowerCase().includes(term)) ||
          user.tags?.some((t) => t.toLowerCase().includes(term))
        );
      });
    }

    return list.sort((a, b) =>
      (a.name || a.email).localeCompare(b.name || b.email)
    );
  }, [users, roleFilter, searchTerm]);

  return (
    <SeftonShell
      currentUser={currentUser}
      active={"dashboard" as any}
      title="Dashboard"
      subtitle="Manage profiles, messages, groups, assignments and teacher moderation from one place."
    >
      <div style={{ display: "grid", gap: "18px" }}>
        <div style={welcomeCard}>
          <div>
            <p style={eyebrow}>Welcome back</p>
            <h1 style={welcomeTitle}>{currentName || "Loading..."}</h1>
            <p style={welcomeSubtitle}>
              Your Sefton Scholar hub for messages, classes, assignments and profiles.
            </p>
          </div>

          <div style={quickActions}>
            <PrimaryButton onClick={() => router.push("/messages")}>
              Inbox
            </PrimaryButton>

            <SecondaryButton
              onClick={() =>
                router.push(`/profile/${encodeURIComponent(currentUser)}`)
              }
            >
              My Profile
            </SecondaryButton>

            <SecondaryButton onClick={() => router.push("/assignments")}>
              Assignments
            </SecondaryButton>

            {currentRole === "teacher" && (
              <>
                <SecondaryButton onClick={() => router.push("/groups")}>
                  Groups
                </SecondaryButton>

                <SecondaryButton onClick={() => router.push("/reports")}>
                  Review Reports
                </SecondaryButton>
              </>
            )}
          </div>
        </div>

        <div style={statsGrid}>
          <Stat label="Current role" value={currentRole || "Loading..."} />
          <Stat label="Visible users" value={stats.total} />
          <Stat label="Teachers" value={stats.teachers} />
          <Stat label="Students" value={stats.students} />
        </div>

        <Card>
          <div style={sectionHeader}>
            <div>
              <h2 style={{ margin: 0 }}>Users</h2>
              <p style={mutedText}>
                Search users, view profiles, and filter by role.
              </p>
            </div>
          </div>

          <div style={controlsGrid}>
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by name, email, role, subject or tag..."
              style={inputStyle}
            />

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              style={inputStyle}
            >
              <option value="all">All roles</option>
              <option value="student">Students</option>
              <option value="teacher">Teachers</option>
            </select>
          </div>

          {filteredUsers.length === 0 ? (
            <div style={emptyBox}>No users found.</div>
          ) : (
            <div style={{ display: "grid", gap: "12px" }}>
              {filteredUsers.map((user) => (
                <div key={user.email} style={userCard}>
                  <div style={{ minWidth: 0 }}>
                    <div style={avatarRow}>
                      <div style={avatarCircle}>
                        {(user.name || user.email).charAt(0).toUpperCase()}
                      </div>

                      <div>
                        <strong>{user.name || user.email}</strong>
                        <div style={smallText}>{user.email}</div>
                      </div>
                    </div>

                    <div style={badgeRow}>
                      <span
                        style={{
                          ...roleBadge,
                          background:
                            user.role === "teacher" ? "#dbeafe" : "#dcfce7",
                          color:
                            user.role === "teacher" ? "#1d4ed8" : "#166534",
                        }}
                      >
                        {user.role || "user"}
                      </span>

                      {user.subjects?.slice(0, 3).map((subject) => (
                        <span key={subject} style={tagBadge}>
                          {subject}
                        </span>
                      ))}

                      {user.tags?.slice(0, 3).map((tag) => (
                        <span key={tag} style={tagBadge}>
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div style={cardActions}>
                    <SecondaryButton
                      onClick={() =>
                        router.push(`/profile/${encodeURIComponent(user.email)}`)
                      }
                    >
                      View Profile
                    </SecondaryButton>

                    <SecondaryButton
                      onClick={() =>
                        router.push(`/messages?to=${encodeURIComponent(user.email)}`)
                      }
                    >
                      Message
                    </SecondaryButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </SeftonShell>
  );
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <Card>
      <div style={{ color: "#64748b", fontSize: "13px", fontWeight: 800 }}>
        {label}
      </div>
      <div style={{ fontSize: "26px", fontWeight: 950 }}>{value}</div>
    </Card>
  );
}

const welcomeCard: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "16px",
  flexWrap: "wrap",
  alignItems: "center",
  padding: "22px",
  borderRadius: "22px",
  background: "linear-gradient(135deg, #eff6ff, #f8fafc)",
  border: "1px solid #dbeafe",
};

const eyebrow: React.CSSProperties = {
  margin: "0 0 6px",
  color: "#2563eb",
  fontWeight: 900,
  fontSize: "13px",
  textTransform: "uppercase",
};

const welcomeTitle: React.CSSProperties = {
  margin: 0,
  fontSize: "32px",
  letterSpacing: "-0.04em",
};

const welcomeSubtitle: React.CSSProperties = {
  margin: "8px 0 0",
  color: "#64748b",
  lineHeight: 1.5,
};

const quickActions: React.CSSProperties = {
  display: "flex",
  gap: "10px",
  flexWrap: "wrap",
};

const statsGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
  gap: "14px",
};

const sectionHeader: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  alignItems: "center",
  flexWrap: "wrap",
  marginBottom: "16px",
};

const mutedText: React.CSSProperties = {
  color: "#64748b",
  margin: "6px 0 0",
};

const controlsGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 200px",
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

const userCard: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "14px",
  alignItems: "center",
  padding: "14px",
  border: "1px solid #e5e7eb",
  borderRadius: "18px",
  background: "#f8fafc",
};

const avatarRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
};

const avatarCircle: React.CSSProperties = {
  width: "42px",
  height: "42px",
  borderRadius: "999px",
  background: "#dbeafe",
  color: "#1d4ed8",
  display: "grid",
  placeItems: "center",
  fontWeight: 950,
};

const smallText: React.CSSProperties = {
  color: "#64748b",
  fontSize: "13px",
  marginTop: "2px",
};

const badgeRow: React.CSSProperties = {
  display: "flex",
  gap: "6px",
  flexWrap: "wrap",
  marginTop: "10px",
};

const roleBadge: React.CSSProperties = {
  display: "inline-block",
  padding: "4px 8px",
  borderRadius: "999px",
  fontSize: "11px",
  fontWeight: 900,
  textTransform: "uppercase",
};

const tagBadge: React.CSSProperties = {
  display: "inline-block",
  padding: "4px 8px",
  borderRadius: "999px",
  background: "#f1f5f9",
  color: "#475569",
  fontSize: "11px",
  fontWeight: 800,
};

const cardActions: React.CSSProperties = {
  display: "flex",
  gap: "8px",
  flexWrap: "wrap",
  justifyContent: "flex-end",
};