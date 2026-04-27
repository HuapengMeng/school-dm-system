"use client";

import Link from "next/link";
import { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";

export function SeftonShell({
  children,
  currentUser,
  active = "",
  title,
  subtitle,
}: {
  children: ReactNode;
  currentUser?: string;
  active?: "dashboard" | "messages" | "groups" | "reports" | "safety" | "profile" | "assignments" | "";
  title?: string;
  subtitle?: string;
}) {
  const router = useRouter();

  const logout = async () => {
    await signOut(auth);
    router.push("/login");
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        gridTemplateColumns: "240px minmax(0, 1fr)",
        background: "#f8fafc",
        color: "#0f172a",
        fontFamily:
          "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      }}
    >
      <aside
        style={{
          background: "#0f172a",
          color: "white",
          minHeight: "100vh",
          padding: "18px",
          display: "flex",
          flexDirection: "column",
          position: "sticky",
          top: 0,
        }}
      >
        <Link
          href="/dashboard"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            textDecoration: "none",
            color: "white",
            marginBottom: "28px",
          }}
        >
          <div
            style={{
              width: "42px",
              height: "42px",
              borderRadius: "14px",
              background: "linear-gradient(135deg, #2563eb, #7c3aed)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 900,
              letterSpacing: "-0.04em",
              boxShadow: "0 10px 24px rgba(37,99,235,0.35)",
            }}
          >
            SS
          </div>

          <div>
            <div style={{ fontSize: "17px", fontWeight: 800, lineHeight: 1 }}>
              Sefton Scholar
            </div>
            <div
              style={{
                display: "inline-block",
                marginTop: "6px",
                fontSize: "11px",
                color: "#bfdbfe",
                background: "rgba(59,130,246,0.2)",
                padding: "3px 8px",
                borderRadius: "999px",
                border: "1px solid rgba(147,197,253,0.25)",
              }}
            >
              beta
            </div>
          </div>
        </Link>

        <nav style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <ShellNavItem href="/dashboard" icon="🏠" label="Dashboard" active={active === "dashboard"} />
          <ShellNavItem href="/messages" icon="💬" label="Inbox" active={active === "messages"} />
          <ShellNavItem href="/groups" icon="📚" label="Groups" active={active === "groups"} />
          <ShellNavItem href="/assignments" icon="📂" label="Assignments" active={active === "assignments"} />
          <ShellNavItem href="/reports" icon="🚨" label="Reports" active={active === "reports"} />
          <ShellNavItem href="/safety" icon="🛡️" label="Safety" active={active === "safety"} />
          {currentUser && (
            <ShellNavItem
              href={`/profile/${encodeURIComponent(currentUser)}`}
              icon="👤"
              label="My Profile"
              active={active === "profile"}
            />
          )}
        </nav>

        <div style={{ flex: 1 }} />

        <div
          style={{
            padding: "14px",
            borderRadius: "18px",
            background: "rgba(15,23,42,0.72)",
            border: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          <div style={{ fontSize: "11px", color: "#94a3b8", marginBottom: "6px" }}>
            Signed in as
          </div>
          <div
            style={{
              fontSize: "13px",
              fontWeight: 700,
              wordBreak: "break-word",
              marginBottom: "12px",
            }}
          >
            {currentUser || "Not signed in"}
          </div>

          {currentUser && (
            <button
              onClick={logout}
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "12px",
                border: "1px solid rgba(255,255,255,0.12)",
                background: "rgba(255,255,255,0.08)",
                color: "white",
                cursor: "pointer",
                fontWeight: 700,
              }}
            >
              Logout
            </button>
          )}
        </div>
      </aside>

      <main style={{ minWidth: 0 }}>
        {(title || subtitle) && (
          <header
            style={{
              padding: "26px 34px 18px",
              borderBottom: "1px solid #e5e7eb",
              background: "rgba(255,255,255,0.82)",
              backdropFilter: "blur(12px)",
            }}
          >
            {title && (
              <h1 style={{ margin: 0, fontSize: "30px", letterSpacing: "-0.05em" }}>
                {title}
              </h1>
            )}
            {subtitle && (
              <p style={{ margin: "8px 0 0", color: "#64748b", fontSize: "14px" }}>
                {subtitle}
              </p>
            )}
          </header>
        )}

        <div style={{ padding: "28px 34px" }}>{children}</div>
      </main>
    </div>
  );
}

function ShellNavItem({
  href,
  icon,
  label,
  active,
}: {
  href: string;
  icon: string;
  label: string;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "10px",
        padding: "11px 12px",
        borderRadius: "14px",
        color: active ? "white" : "#cbd5e1",
        background: active ? "rgba(59,130,246,0.22)" : "transparent",
        textDecoration: "none",
        fontSize: "14px",
        fontWeight: active ? 800 : 650,
        border: active ? "1px solid rgba(147,197,253,0.2)" : "1px solid transparent",
      }}
    >
      <span>{icon}</span>
      <span>{label}</span>
    </Link>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        background: "white",
        border: "1px solid #e5e7eb",
        borderRadius: "20px",
        boxShadow: "0 18px 50px rgba(15,23,42,0.06)",
        padding: "22px",
      }}
    >
      {children}
    </div>
  );
}

export function PrimaryButton({
  children,
  onClick,
  disabled = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: "10px 14px",
        borderRadius: "12px",
        border: "none",
        background: disabled ? "#94a3b8" : "#2563eb",
        color: "white",
        cursor: disabled ? "not-allowed" : "pointer",
        fontWeight: 800,
        boxShadow: disabled ? "none" : "0 10px 22px rgba(37,99,235,0.22)",
      }}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: "10px 14px",
        borderRadius: "12px",
        border: "1px solid #e2e8f0",
        background: "white",
        color: "#0f172a",
        cursor: "pointer",
        fontWeight: 800,
      }}
    >
      {children}
    </button>
  );
}
