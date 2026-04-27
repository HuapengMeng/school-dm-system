"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import {
  arrayUnion,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  Card,
  PrimaryButton,
  SecondaryButton,
  SeftonShell,
} from "@/components/SeftonShell";

type UserProfile = {
  email: string;
  role?: "student" | "teacher";
  name?: string;
};

type GroupType = {
  id: string;
  name: string;
  subject: string;
  subjectTag?: string;
  teacherEmail: string;
  members: string[];
  description?: string;
  importantLinks?: string[];
  createdAt?: any;
};

export default function GroupsPage() {
  const [currentEmail, setCurrentEmail] = useState("");
  const [currentRole, setCurrentRole] = useState("");
  const [groups, setGroups] = useState<GroupType[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user?.email) {
        window.location.href = "/login";
        return;
      }

      setCurrentEmail(user.email);

      const userQ = query(
        collection(db, "users"),
        where("email", "==", user.email)
      );

      const userSnap = await getDocs(userQ);

      if (!userSnap.empty) {
        const profile = userSnap.docs[0].data() as UserProfile;
        setCurrentRole(profile.role || "");
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!currentEmail || !currentRole) return;

    const groupsQuery =
      currentRole === "teacher"
        ? query(collection(db, "groups"))
        : query(
            collection(db, "groups"),
            where("members", "array-contains", currentEmail)
          );

    const unsub = onSnapshot(groupsQuery, (snapshot) => {
      const list = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<GroupType, "id">),
      }));

      list.sort((a, b) => a.name.localeCompare(b.name));
      setGroups(list);
    });

    return () => unsub();
  }, [currentEmail, currentRole]);

  const subjects = useMemo(() => {
    return Array.from(new Set(groups.map((group) => group.subject))).sort();
  }, [groups]);

  const filteredGroups = useMemo(() => {
    let list = [...groups];

    if (subjectFilter !== "all") {
      list = list.filter((group) => group.subject === subjectFilter);
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();

      list = list.filter((group) => {
        return (
          group.name.toLowerCase().includes(term) ||
          group.subject.toLowerCase().includes(term) ||
          group.teacherEmail.toLowerCase().includes(term) ||
          group.description?.toLowerCase().includes(term)
        );
      });
    }

    return list;
  }, [groups, subjectFilter, searchTerm]);

  const stats = useMemo(() => {
    const owned = groups.filter(
      (group) => group.teacherEmail === currentEmail
    ).length;

    const joined = groups.filter((group) =>
      group.members?.includes(currentEmail)
    ).length;

    const available =
      currentRole === "teacher"
        ? groups.filter((group) => !group.members?.includes(currentEmail)).length
        : 0;

    const totalMembers = groups.reduce(
      (sum, group) => sum + (group.members?.length || 0),
      0
    );

    return {
      total: groups.length,
      owned,
      joined,
      available,
      totalMembers,
    };
  }, [groups, currentEmail, currentRole]);

  const joinGroup = async (groupId: string) => {
    if (!currentEmail) return;

    await updateDoc(doc(db, "groups", groupId), {
      members: arrayUnion(currentEmail),
    });

    alert("You joined the group.");
  };

  return (
    <SeftonShell
      currentUser={currentEmail}
      active={"groups" as any}
      title="Class Groups"
      subtitle={
        currentRole === "teacher"
          ? "View all class groups and join the ones you need."
          : "View your class group spaces."
      }
    >
      <div style={{ display: "grid", gap: "18px" }}>
        <div style={statsGrid}>
          <Stat label="Total Groups" value={stats.total} />
          <Stat label="Owned by You" value={stats.owned} />
          <Stat label="Joined Groups" value={stats.joined} />
          {currentRole === "teacher" && (
            <Stat label="Available to Join" value={stats.available} />
          )}
        </div>

        <Card>
          <div style={topBar}>
            <div>
              <h2 style={{ margin: 0 }}>
                {currentRole === "teacher" ? "All Groups" : "Your Groups"}
              </h2>
              <p style={mutedText}>
                {currentRole === "teacher"
                  ? "Teachers can view all groups and join any classroom."
                  : "Open a group chat for your class groups."}
              </p>
            </div>

            {currentRole === "teacher" && (
              <Link href="/groups/create">
                <PrimaryButton>Create Group</PrimaryButton>
              </Link>
            )}
          </div>

          <div style={controlsGrid}>
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search groups..."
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

          {filteredGroups.length === 0 ? (
            <div style={emptyBox}>No groups found.</div>
          ) : (
            <div style={groupGrid}>
              {filteredGroups.map((group) => {
                const isOwner = group.teacherEmail === currentEmail;
                const isMember = group.members?.includes(currentEmail);

                return (
                  <Card key={group.id}>
                    <div style={groupIcon}>#</div>

                    <div style={badgeRow}>
                      <span style={subjectBadge}>{group.subject}</span>
                      {isOwner && <span style={ownerBadge}>Owner</span>}
                      {isMember && !isOwner && (
                        <span style={memberBadge}>Member</span>
                      )}
                      {!isMember && currentRole === "teacher" && (
                        <span style={availableBadge}>Available</span>
                      )}
                    </div>

                    <h2 style={{ margin: "8px 0 6px" }}>{group.name}</h2>

                    <p style={descriptionText}>
                      {group.description
                        ? group.description.slice(0, 120)
                        : "No description added."}
                      {group.description && group.description.length > 120
                        ? "..."
                        : ""}
                    </p>

                    <div style={metaBox}>
                      <p>
                        <strong>Teacher:</strong> {group.teacherEmail}
                      </p>
                      <p>
                        <strong>Members:</strong> {group.members?.length || 0}
                      </p>
                      <p>
                        <strong>Links:</strong>{" "}
                        {group.importantLinks?.length || 0}
                      </p>
                    </div>

                    <div style={buttonRow}>
                      {isMember ? (
                        <Link href={`/messages?groupId=${group.id}`}>
                          <PrimaryButton>Open Chat</PrimaryButton>
                        </Link>
                      ) : currentRole === "teacher" ? (
                        <PrimaryButton onClick={() => joinGroup(group.id)}>
                          Join / Invite Yourself
                        </PrimaryButton>
                      ) : null}

                      {isOwner && (
                        <Link href={`/groups/${group.id}/settings`}>
                          <SecondaryButton>Settings</SecondaryButton>
                        </Link>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </SeftonShell>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <div style={{ color: "#64748b", fontSize: "13px", fontWeight: 800 }}>
        {label}
      </div>
      <div style={{ fontSize: "26px", fontWeight: 950 }}>{value}</div>
    </Card>
  );
}

const statsGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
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

const groupGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: "16px",
};

const groupIcon: React.CSSProperties = {
  width: "42px",
  height: "42px",
  borderRadius: "14px",
  background: "linear-gradient(135deg, #10b981, #2563eb)",
  color: "white",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontWeight: 900,
  marginBottom: "14px",
};

const badgeRow: React.CSSProperties = {
  display: "flex",
  gap: "8px",
  flexWrap: "wrap",
};

const subjectBadge: React.CSSProperties = {
  display: "inline-block",
  padding: "4px 8px",
  borderRadius: "999px",
  background: "#eff6ff",
  color: "#1d4ed8",
  fontSize: "12px",
  fontWeight: 900,
};

const ownerBadge: React.CSSProperties = {
  ...subjectBadge,
  background: "#dcfce7",
  color: "#166534",
};

const memberBadge: React.CSSProperties = {
  ...subjectBadge,
  background: "#fef3c7",
  color: "#92400e",
};

const availableBadge: React.CSSProperties = {
  ...subjectBadge,
  background: "#f1f5f9",
  color: "#475569",
};

const descriptionText: React.CSSProperties = {
  color: "#475569",
  fontSize: "14px",
  lineHeight: 1.5,
  minHeight: "42px",
};

const metaBox: React.CSSProperties = {
  marginTop: "12px",
  padding: "12px",
  borderRadius: "14px",
  background: "#f8fafc",
  color: "#475569",
  fontSize: "13px",
};

const buttonRow: React.CSSProperties = {
  display: "flex",
  gap: "8px",
  flexWrap: "wrap",
  marginTop: "14px",
};

const mutedText: React.CSSProperties = {
  color: "#64748b",
  margin: "6px 0 0",
};

const emptyBox: React.CSSProperties = {
  padding: "20px",
  border: "1px dashed #cbd5e1",
  borderRadius: "16px",
  color: "#64748b",
  background: "#f8fafc",
};