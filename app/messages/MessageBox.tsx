"use client";

import { useEffect, useRef, useState } from "react";
import {
  formatMessageTime,
  getFullName,
  isImageFile,
  UserProfile,
} from "@/lib/messageUtils";

type Message = {
  id: string;
  sender: string;
  text?: string;
  fileUrl?: string;
  fileName?: string;
  createdAt: any;
  reactions?: Record<string, string[]>;
  replyTo?: {
    messageId: string;
    sender: string;
    text: string;
  } | null;
  announcement?: boolean;
  pinned?: boolean;
  deleted?: boolean;
};

export default function MessageBox({
  messages,
  currentUser,
  users,
  onReact,
  onReply,
}: {
  messages: Message[];
  currentUser: string;
  users: UserProfile[];
  onReact: (messageId: string, emoji: string) => void;
  onReply: (msg: Message) => void;
}) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [hoveredId, setHoveredId] = useState("");

  const getUser = (email: string) => users.find((u) => u.email === email);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "auto" });
  }, [messages.length]);

  return (
    <div style={container}>
      {messages.length === 0 ? (
        <div style={emptyState}>No messages yet.</div>
      ) : (
        messages.map((msg) => {
          const isMine = msg.sender === currentUser;
          const hovered = hoveredId === msg.id;
          const displayName = isMine ? "You" : getFullName(getUser(msg.sender));

          return (
            <div
              key={msg.id}
              onMouseEnter={() => setHoveredId(msg.id)}
              onMouseLeave={() => setHoveredId("")}
              style={{ ...messageRow, justifyContent: isMine ? "flex-end" : "flex-start" }}
            >
              {!isMine && <Avatar user={getUser(msg.sender)} email={msg.sender} />}

              <div style={{ ...messageStack, alignItems: isMine ? "flex-end" : "flex-start" }}>
                <div style={{ ...senderLine, textAlign: isMine ? "right" : "left" }}>
                  <strong>{displayName}</strong>
                  <span>{formatMessageTime(msg.createdAt)}</span>
                </div>

                <div style={bubbleOuter}>
                  {hovered && !msg.deleted && (
                    <div
                      style={{
                        ...sideMenu,
                        left: isMine ? "-132px" : "calc(100% + 8px)",
                      }}
                    >
                      <button type="button" onClick={() => onReply(msg)} style={sideButton}>
                        Reply
                      </button>

                      {["👍", "❤️", "😂"].map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => onReact(msg.id, emoji)}
                          style={emojiButton}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}

                  <div
                    style={{
                      ...bubble,
                      background: msg.announcement ? "#fef3c7" : isMine ? "#111827" : "#f1f5f9",
                      color: msg.announcement ? "#78350f" : isMine ? "white" : "#111827",
                      border: msg.announcement
                        ? "1px solid #f59e0b"
                        : msg.pinned
                          ? "1px solid #10b981"
                          : "1px solid transparent",
                    }}
                  >
                    {msg.announcement && <div style={systemLabel}>📣 Teacher announcement</div>}
                    {msg.pinned && <div style={systemLabel}>📌 Pinned</div>}

                    {msg.replyTo && (
                      <div
                        style={{
                          ...replyPreview,
                          background: isMine ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.06)",
                        }}
                      >
                        <strong>{getFullName(getUser(msg.replyTo.sender))}</strong>
                        <p style={{ margin: 0 }}>
                          {msg.replyTo.text.slice(0, 90)}
                          {msg.replyTo.text.length > 90 ? "..." : ""}
                        </p>
                      </div>
                    )}

                    {msg.deleted ? (
                      <em style={{ opacity: 0.65 }}>Message deleted</em>
                    ) : (
                      <>
                        {msg.text && <p style={textStyle}>{msg.text}</p>}

                        {msg.fileUrl && isImageFile(msg.fileName) && (
                          <a href={msg.fileUrl} target="_blank" rel="noopener noreferrer">
                            <img
                              src={msg.fileUrl}
                              alt={msg.fileName || "Uploaded image"}
                              style={imageStyle}
                            />
                          </a>
                        )}

                        {msg.fileUrl && !isImageFile(msg.fileName) && (
                          <a
                            href={getFileHref(msg.fileUrl, msg.fileName)}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ ...fileLink, color: isMine ? "#bfdbfe" : "#2563eb" }}
                          >
                            📎 {msg.fileName || "Open file"}
                          </a>
                        )}
                      </>
                    )}
                  </div>

                  {msg.reactions && (
                    <div style={{ ...reactionRow, justifyContent: isMine ? "flex-end" : "flex-start" }}>
                      {Object.entries(msg.reactions)
                        .filter(([, reactionUsers]) => reactionUsers.length > 0)
                        .map(([emoji, reactionUsers]) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => onReact(msg.id, emoji)}
                            style={reactionButton}
                          >
                            {emoji} {reactionUsers.length}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              </div>

              {isMine && <Avatar user={getUser(currentUser)} email={currentUser} isMine />}
            </div>
          );
        })
      )}

      <div ref={bottomRef} />
    </div>
  );
}

function Avatar({
  user,
  email,
  isMine = false,
}: {
  user?: UserProfile;
  email: string;
  isMine?: boolean;
}) {
  const name = getFullName(user || { email });

  if (user?.photoURL) {
    return <img src={user.photoURL} alt={name} title={name} style={avatarImage} />;
  }

  return (
    <div
      title={name}
      style={{
        ...avatar,
        background: isMine ? "#111827" : "#dbeafe",
        color: isMine ? "white" : "#1d4ed8",
      }}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

function getFileHref(fileUrl?: string, fileName?: string) {
  if (!fileUrl) return "#";
  const isPdf = fileName?.toLowerCase().endsWith(".pdf") || fileUrl.includes("/raw/upload/");
  return isPdf ? `${fileUrl}?fl_attachment=true` : fileUrl;
}

const container: React.CSSProperties = {
  minHeight: "100%",
  display: "flex",
  flexDirection: "column",
  gap: "14px",
  padding: "18px 28px",
};
const emptyState: React.CSSProperties = { color: "#64748b", padding: "20px", textAlign: "center" };
const messageRow: React.CSSProperties = { width: "100%", display: "flex", alignItems: "flex-end", gap: "10px" };
const messageStack: React.CSSProperties = { display: "flex", flexDirection: "column", maxWidth: "68%", minWidth: 0 };
const senderLine: React.CSSProperties = { display: "flex", gap: "8px", alignItems: "center", marginBottom: "4px", color: "#64748b", fontSize: "12px" };
const bubbleOuter: React.CSSProperties = { position: "relative", maxWidth: "100%" };
const bubble: React.CSSProperties = { padding: "11px 14px", borderRadius: "18px", boxShadow: "0 8px 20px rgba(15,23,42,0.05)", wordBreak: "break-word" };
const textStyle: React.CSSProperties = { margin: 0, lineHeight: 1.5, fontSize: "15px" };
const avatar: React.CSSProperties = { width: "32px", height: "32px", borderRadius: "999px", display: "grid", placeItems: "center", fontSize: "13px", fontWeight: 950, flexShrink: 0 };
const avatarImage: React.CSSProperties = { width: "32px", height: "32px", borderRadius: "999px", objectFit: "cover", flexShrink: 0 };
const sideMenu: React.CSSProperties = { position: "absolute", top: "50%", transform: "translateY(-50%)", display: "flex", alignItems: "center", gap: "6px", padding: "6px 8px", borderRadius: "999px", background: "white", border: "1px solid #e5e7eb", boxShadow: "0 12px 30px rgba(15,23,42,0.16)", zIndex: 10, whiteSpace: "nowrap" };
const sideButton: React.CSSProperties = { border: "none", background: "#f1f5f9", color: "#334155", borderRadius: "999px", padding: "5px 9px", cursor: "pointer", fontSize: "12px", fontWeight: 800 };
const emojiButton: React.CSSProperties = { border: "none", background: "transparent", cursor: "pointer", fontSize: "15px" };
const reactionRow: React.CSSProperties = { display: "flex", gap: "5px", flexWrap: "wrap", marginTop: "-6px", paddingLeft: "8px", paddingRight: "8px" };
const reactionButton: React.CSSProperties = { border: "1px solid #e2e8f0", background: "white", borderRadius: "999px", padding: "2px 8px", cursor: "pointer", fontSize: "12px", boxShadow: "0 4px 12px rgba(15,23,42,0.08)" };
const replyPreview: React.CSSProperties = { padding: "8px", borderRadius: "12px", fontSize: "12px", marginBottom: "8px", borderLeft: "3px solid rgba(37,99,235,0.7)" };
const systemLabel: React.CSSProperties = { fontSize: "11px", fontWeight: 900, marginBottom: "5px" };
const fileLink: React.CSSProperties = { display: "inline-block", marginTop: "6px", fontWeight: 800, textDecoration: "none" };
const imageStyle: React.CSSProperties = { display: "block", maxWidth: "240px", maxHeight: "240px", borderRadius: "14px", marginTop: "8px", objectFit: "cover" };
