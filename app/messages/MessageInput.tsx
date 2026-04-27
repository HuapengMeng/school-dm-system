"use client";

import { useRef } from "react";
import MentionAutocomplete from "./MentionAutocomplete";
import { UserProfile } from "@/lib/messageUtils";

type ReplyTo = {
  messageId: string;
  sender: string;
  text: string;
};

export default function MessageInput({
  text,
  setText,
  file,
  setFile,
  sendMessage,
  isSending,
  announcementMode = false,
  replyTo,
  clearReply,
  mentionUsers = [],
}: {
  text: string;
  setText: (value: string) => void;
  file: File | null;
  setFile: (value: File | null) => void;
  sendMessage: () => void;
  isSending: boolean;
  announcementMode?: boolean;
  replyTo?: ReplyTo | null;
  clearReply?: () => void;
  mentionUsers?: UserProfile[];
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fileSizeText = file
    ? `${(file.size / 1024 / 1024).toFixed(2)} MB`
    : "";

  return (
    <div style={{ ...wrap, position: "relative" }}>
      <MentionAutocomplete
        text={text}
        users={mentionUsers}
        onSelect={(mentionText) => {
          const updated = text.replace(/@([a-zA-Z0-9._-]*)$/, `${mentionText} `);
          setText(updated);
        }}
      />

      {replyTo && (
        <div style={replyBox}>
          <div>
            <strong>Replying to {replyTo.sender}</strong>
            <p style={{ margin: "4px 0 0", color: "#64748b" }}>
              {replyTo.text.slice(0, 90)}
              {replyTo.text.length > 90 ? "..." : ""}
            </p>
          </div>

          <button type="button" onClick={clearReply} style={smallButton}>
            ×
          </button>
        </div>
      )}

      {file && (
        <div style={fileBox}>
          <div>
            <strong>{file.name}</strong>
            <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: "13px" }}>
              {fileSizeText}
            </p>
          </div>

          <button type="button" onClick={() => setFile(null)} style={smallButton}>
            Remove
          </button>
        </div>
      )}

      <div style={inputRow}>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          style={attachButton}
        >
          📎
        </button>

        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              sendMessage();
            }
          }}
          placeholder={
            announcementMode
              ? "Type an announcement... Use @name or @everybody"
              : "Type a message... Use @name to mention"
          }
          style={textInput}
        />

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.pdf"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          style={{ display: "none" }}
        />

        <button
          disabled={isSending || (!text.trim() && !file)}
          onClick={sendMessage}
          style={{
            ...sendButton,
            opacity: isSending || (!text.trim() && !file) ? 0.55 : 1,
            cursor: isSending || (!text.trim() && !file) ? "not-allowed" : "pointer",
          }}
        >
          {isSending ? "Sending..." : announcementMode ? "Announce" : "Send"}
        </button>
      </div>
    </div>
  );
}

const wrap: React.CSSProperties = {
  padding: "14px 22px 18px",
  borderTop: "1px solid #e5e7eb",
  background: "rgba(255,255,255,0.92)",
};

const inputRow: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "44px minmax(0, 1fr) auto",
  gap: "10px",
  alignItems: "center",
};

const textInput: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px",
  borderRadius: "14px",
  border: "1px solid #cbd5e1",
  background: "#f8fafc",
  outline: "none",
};

const attachButton: React.CSSProperties = {
  height: "44px",
  borderRadius: "14px",
  border: "1px solid #cbd5e1",
  background: "white",
  cursor: "pointer",
  fontWeight: 900,
};

const sendButton: React.CSSProperties = {
  padding: "12px 18px",
  borderRadius: "14px",
  border: "none",
  background: "#111827",
  color: "white",
  fontWeight: 900,
};

const fileBox: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  alignItems: "center",
  padding: "10px 12px",
  borderRadius: "14px",
  background: "#f8fafc",
  border: "1px solid #e5e7eb",
  marginBottom: "10px",
};

const replyBox: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  alignItems: "center",
  padding: "10px 12px",
  borderRadius: "14px",
  background: "#eff6ff",
  border: "1px solid #bfdbfe",
  marginBottom: "10px",
};

const smallButton: React.CSSProperties = {
  border: "1px solid #e2e8f0",
  background: "white",
  borderRadius: "10px",
  padding: "6px 9px",
  cursor: "pointer",
  fontWeight: 900,
};
