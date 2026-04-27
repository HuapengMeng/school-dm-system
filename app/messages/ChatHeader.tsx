"use client";

type UserProfile = {
  email: string;
  name?: string;
};

type GroupType = {
  id: string;
  name: string;
  subject: string;
  teacherEmail: string;
};

export default function ChatHeader({
  selectedUser,
  selectedGroup,
  users,
  groups,
  currentUser,
  onOpenFiles,
  onToggleAnnouncements,
  isAnnouncementMode,
}: {
  selectedUser?: string;
  selectedGroup?: string;
  users: UserProfile[];
  groups: GroupType[];
  currentUser: string;
  onOpenFiles: () => void;
  onToggleAnnouncements?: () => void;
  isAnnouncementMode?: boolean;
}) {
  const user = users.find((u) => u.email === selectedUser);
  const group = groups.find((g) => g.id === selectedGroup);

  const isGroup = !!group;
  const isOwner = group?.teacherEmail === currentUser;

  return (
    <div style={header}>
      <div style={left}>
        {isGroup ? (
          <>
            <div style={groupIcon}>#</div>

            <div>
              <h2 style={title}>{group.name}</h2>
              <p style={subtitle}>{group.subject}</p>
            </div>
          </>
        ) : user ? (
          <>
            <div style={avatar}>
              {(user.name || user.email).charAt(0).toUpperCase()}
            </div>

            <div>
              <h2 style={title}>{user.name || user.email}</h2>
              <p style={subtitle}>{user.email}</p>
            </div>
          </>
        ) : (
          <p style={subtitle}>Select a conversation</p>
        )}
      </div>

      <div style={right}>
        <button onClick={onOpenFiles} style={actionButton}>
          Files
        </button>

        {isGroup && isOwner && onToggleAnnouncements && (
          <button
            onClick={onToggleAnnouncements}
            style={{
              ...actionButton,
              background: isAnnouncementMode ? "#111827" : "white",
              color: isAnnouncementMode ? "white" : "#111827",
            }}
          >
            {isAnnouncementMode ? "Announcement ON" : "Announcement"}
          </button>
        )}
      </div>
    </div>
  );
}

const header: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "14px 18px",
  borderBottom: "1px solid #e5e7eb",
  background: "white",
};

const left: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
};

const right: React.CSSProperties = {
  display: "flex",
  gap: "8px",
};

const title: React.CSSProperties = {
  margin: 0,
  fontSize: "16px",
};

const subtitle: React.CSSProperties = {
  margin: 0,
  fontSize: "12px",
  color: "#64748b",
};

const avatar: React.CSSProperties = {
  width: "38px",
  height: "38px",
  borderRadius: "999px",
  background: "#dbeafe",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontWeight: 900,
};

const groupIcon: React.CSSProperties = {
  width: "38px",
  height: "38px",
  borderRadius: "10px",
  background: "#e0f2fe",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontWeight: 900,
};

const actionButton: React.CSSProperties = {
  padding: "8px 12px",
  borderRadius: "10px",
  border: "1px solid #cbd5e1",
  background: "white",
  cursor: "pointer",
  fontWeight: 800,
};