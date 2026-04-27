"use client";

import { getFullName, UserProfile } from "@/lib/messageUtils";

export default function MentionAutocomplete({
  text,
  users,
  onSelect,
}: {
  text: string;
  users: UserProfile[];
  onSelect: (mentionText: string) => void;
}) {
  const match = text.match(/@([a-zA-Z0-9._-]*)$/);
  if (!match) return null;

  const query = match[1].toLowerCase();

  const filtered = users
    .filter((user) => {
      const name = getFullName(user).toLowerCase();
      const email = user.email.toLowerCase();
      const username = user.email.split("@")[0].toLowerCase();

      return (
        name.includes(query) ||
        email.includes(query) ||
        username.includes(query)
      );
    })
    .slice(0, 6);

  const options = [
    { label: "Everybody", value: "@everybody", subtitle: "Notify everyone in this group" },
    ...filtered.map((user) => ({
      label: getFullName(user),
      value: `@${user.email.split("@")[0]}`,
      subtitle: user.email,
    })),
  ];

  return (
    <div style={box}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onSelect(option.value)}
          style={item}
        >
          <div style={{ minWidth: 0 }}>
            <strong style={labelText}>{option.label}</strong>
            <span style={small}>{option.subtitle}</span>
          </div>
          <span style={mentionText}>{option.value}</span>
        </button>
      ))}
    </div>
  );
}

const box: React.CSSProperties = {
  position: "absolute",
  left: "22px",
  bottom: "76px",
  width: "320px",
  background: "white",
  border: "1px solid #e5e7eb",
  borderRadius: "16px",
  boxShadow: "0 18px 50px rgba(15,23,42,0.18)",
  padding: "8px",
  zIndex: 20,
};

const item: React.CSSProperties = {
  width: "100%",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  gap: "10px",
  alignItems: "center",
  padding: "10px",
  border: "none",
  background: "white",
  borderRadius: "12px",
  cursor: "pointer",
  textAlign: "left",
};

const labelText: React.CSSProperties = {
  display: "block",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

const small: React.CSSProperties = {
  display: "block",
  color: "#64748b",
  fontSize: "12px",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

const mentionText: React.CSSProperties = {
  color: "#2563eb",
  fontSize: "12px",
  fontWeight: 900,
};
