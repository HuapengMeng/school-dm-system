"use client";

type UserProfile = {
  email: string;
  name?: string;
};

type GroupType = {
  id: string;
  name: string;
  subject: string;
};

export default function ConversationSidebar({
  users,
  groups,
  selectedUser,
  selectedGroup,
  onSelectUser,
  onSelectGroup,
  search,
  setSearch,
  showUnreadOnly,
  setShowUnreadOnly,
}: {
  users: UserProfile[];
  groups: GroupType[];
  selectedUser?: string;
  selectedGroup?: string;
  onSelectUser: (email: string) => void;
  onSelectGroup: (groupId: string) => void;
  search: string;
  setSearch: (value: string) => void;
  showUnreadOnly: boolean;
  setShowUnreadOnly: (value: boolean) => void;
}) {
  return (
    <aside style={sidebar}>
      <div style={stickyTop}>
        <h2 style={{ margin: 0 }}>Chats</h2>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search conversations..."
          style={inputStyle}
        />

        <label style={checkboxRow}>
          <input
            type="checkbox"
            checked={showUnreadOnly}
            onChange={(e) => setShowUnreadOnly(e.target.checked)}
          />
          Unread only
        </label>
      </div>

      <div style={section}>
        <h3 style={sectionTitle}>Direct Messages</h3>

        {users.length === 0 ? (
          <p style={emptyText}>No direct messages found.</p>
        ) : (
          users.map((user) => {
            const active = selectedUser === user.email;

            return (
              <button
                key={user.email}
                onClick={() => onSelectUser(user.email)}
                style={{
                  ...item,
                  background: active ? "#eff6ff" : "white",
                  border: active ? "1px solid #bfdbfe" : "1px solid #e5e7eb",
                }}
              >
                <div style={avatar}>
                  {(user.name || user.email).charAt(0).toUpperCase()}
                </div>

                <div style={{ textAlign: "left", minWidth: 0 }}>
                  <strong style={ellipsis}>{user.name || user.email}</strong>
                  <div style={smallText}>{user.email}</div>
                </div>
              </button>
            );
          })
        )}
      </div>

      <div style={section}>
        <h3 style={sectionTitle}>Groups</h3>

        {groups.length === 0 ? (
          <p style={emptyText}>No groups found.</p>
        ) : (
          groups.map((group) => {
            const active = selectedGroup === group.id;

            return (
              <button
                key={group.id}
                onClick={() => onSelectGroup(group.id)}
                style={{
                  ...item,
                  background: active ? "#ecfdf5" : "white",
                  border: active ? "1px solid #a7f3d0" : "1px solid #e5e7eb",
                }}
              >
                <div style={groupIcon}>#</div>

                <div style={{ textAlign: "left", minWidth: 0 }}>
                  <strong style={ellipsis}>{group.name}</strong>
                  <div style={smallText}>{group.subject}</div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}

const sidebar: React.CSSProperties = {
  height: "100%",
  minHeight: 0,
  overflowY: "auto",
  padding: "16px",
  borderRight: "1px solid #e5e7eb",
  background: "white",
};

const stickyTop: React.CSSProperties = {
  position: "sticky",
  top: 0,
  background: "white",
  zIndex: 2,
  paddingBottom: "12px",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px",
  borderRadius: "12px",
  border: "1px solid #cbd5e1",
  background: "#f8fafc",
  marginTop: "12px",
};

const checkboxRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "13px",
  marginTop: "12px",
};

const section: React.CSSProperties = {
  display: "grid",
  gap: "8px",
  marginBottom: "20px",
};

const sectionTitle: React.CSSProperties = {
  fontSize: "12px",
  color: "#64748b",
  fontWeight: 900,
  textTransform: "uppercase",
  letterSpacing: "0.08em",
};

const item: React.CSSProperties = {
  width: "100%",
  display: "grid",
  gridTemplateColumns: "42px minmax(0, 1fr)",
  gap: "10px",
  alignItems: "center",
  padding: "12px",
  borderRadius: "16px",
  cursor: "pointer",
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
  borderRadius: "12px",
  background: "#e0f2fe",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontWeight: 900,
};

const ellipsis: React.CSSProperties = {
  display: "block",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

const smallText: React.CSSProperties = {
  fontSize: "12px",
  color: "#64748b",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

const emptyText: React.CSSProperties = {
  color: "#64748b",
  fontSize: "13px",
};