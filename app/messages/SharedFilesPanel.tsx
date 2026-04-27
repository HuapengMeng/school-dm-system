"use client";

import { isImageFile } from "@/lib/messageUtils";

export default function SharedFilesPanel({
  files,
  onClose,
}: {
  files: any[];
  onClose: () => void;
}) {
  return (
    <div style={overlay}>
      <div style={panel}>
        <div style={header}>
          <div>
            <h2 style={{ margin: 0 }}>Shared Files</h2>
            <p style={mutedText}>{files.length} file(s) in this chat</p>
          </div>

          <button onClick={onClose} style={closeButton}>
            Close
          </button>
        </div>

        {files.length === 0 ? (
          <div style={emptyBox}>No files shared in this chat yet.</div>
        ) : (
          <div style={{ display: "grid", gap: "10px" }}>
            {files.map((file) => {
              const isPdf =
                !!file.fileName?.toLowerCase().endsWith(".pdf") ||
                file.fileUrl?.includes("/raw/upload/");

              const href = isPdf
                ? `${file.fileUrl}?fl_attachment=true`
                : file.fileUrl;

              return (
                <a
                  key={file.id}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={fileCard}
                >
                  <div style={fileIcon}>
                    {isImageFile(file.fileName) ? "🖼️" : "📎"}
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <strong style={fileName}>
                      {file.fileName || "Open file"}
                    </strong>

                    <div style={smallText}>
                      Shared by {file.sender}
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const overlay: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.35)",
  zIndex: 100,
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  padding: "20px",
};

const panel: React.CSSProperties = {
  width: "min(560px, 100%)",
  maxHeight: "80vh",
  overflowY: "auto",
  background: "white",
  borderRadius: "20px",
  padding: "22px",
  boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
};

const header: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  alignItems: "flex-start",
  marginBottom: "18px",
};

const closeButton: React.CSSProperties = {
  height: "36px",
  padding: "0 12px",
  borderRadius: "10px",
  border: "1px solid #cbd5e1",
  background: "white",
  cursor: "pointer",
  fontWeight: 800,
};

const mutedText: React.CSSProperties = {
  color: "#64748b",
  margin: "6px 0 0",
};

const emptyBox: React.CSSProperties = {
  padding: "18px",
  border: "1px dashed #cbd5e1",
  borderRadius: "16px",
  color: "#64748b",
  background: "#f8fafc",
};

const fileCard: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "42px minmax(0, 1fr)",
  gap: "12px",
  alignItems: "center",
  padding: "12px",
  border: "1px solid #e5e7eb",
  borderRadius: "14px",
  color: "#111827",
  textDecoration: "none",
  background: "#f8fafc",
};

const fileIcon: React.CSSProperties = {
  width: "42px",
  height: "42px",
  borderRadius: "14px",
  background: "#eff6ff",
  display: "grid",
  placeItems: "center",
};

const fileName: React.CSSProperties = {
  display: "block",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

const smallText: React.CSSProperties = {
  fontSize: "12px",
  color: "#666",
  marginTop: "4px",
};