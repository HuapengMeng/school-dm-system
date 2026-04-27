"use client";

import { useMemo, useState } from "react";
import { auth, db } from "@/lib/firebase";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
} from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useRouter } from "next/navigation";

type AuthMode = "login" | "signup";
type Role = "student" | "teacher";

export default function Login() {
  const router = useRouter();

  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");

  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("student");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const isSignup = mode === "signup";

  const passwordStrength = useMemo(() => {
    if (!password) return "";

    if (password.length < 6) return "Weak";
    if (password.length < 10) return "Okay";
    return "Strong";
  }, [password]);

  const validateForm = () => {
    if (!email.trim()) {
      setErrorMessage("Please enter your email.");
      return false;
    }

    if (!email.includes("@")) {
      setErrorMessage("Please enter a valid email address.");
      return false;
    }

    if (!password) {
      setErrorMessage("Please enter your password.");
      return false;
    }

    if (isSignup && password.length < 6) {
      setErrorMessage("Password must be at least 6 characters.");
      return false;
    }

    if (isSignup && !name.trim()) {
      setErrorMessage("Please enter your name.");
      return false;
    }

    setErrorMessage("");
    return true;
  };

  const friendlyError = (err: any) => {
    const code = err?.code || "";

    if (code.includes("auth/invalid-credential")) {
      return "Incorrect email or password.";
    }

    if (code.includes("auth/user-not-found")) {
      return "No account found with this email.";
    }

    if (code.includes("auth/wrong-password")) {
      return "Incorrect password.";
    }

    if (code.includes("auth/email-already-in-use")) {
      return "An account already exists with this email.";
    }

    if (code.includes("auth/weak-password")) {
      return "Password is too weak.";
    }

    if (code.includes("auth/invalid-email")) {
      return "Invalid email address.";
    }

    return err?.message || "Something went wrong.";
  };

  const login = async () => {
    if (!validateForm()) return;

    try {
      setLoading(true);
      setErrorMessage("");

      await signInWithEmailAndPassword(auth, email.trim(), password);

      router.push("/dashboard");
    } catch (err: any) {
      setErrorMessage(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const signup = async () => {
    if (!validateForm()) return;

    try {
      setLoading(true);
      setErrorMessage("");

      const res = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      await setDoc(doc(db, "users", res.user.uid), {
  email: email.trim(),
  firstName: firstName.trim(),
  lastName: lastName.trim(),
  name: `${firstName.trim()} ${lastName.trim()}`.trim(),
  role,
  bio: "",
  subjects: [],
  subjectTags: [],
  tags: [],
  photoURL: "",
  followers: [],
  following: [],
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

      router.push("/dashboard");
    } catch (err: any) {
      setErrorMessage(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const submit = () => {
    if (isSignup) {
      signup();
    } else {
      login();
    }
  };

  return (
    <main style={pageStyle}>
      <section style={heroStyle}>
        <div style={logoBox}>SS</div>

        <h1 style={heroTitle}>Sefton Scholar</h1>

        <div style={betaBadge}>beta</div>

        <p style={heroText}>
          A central school communication portal for class groups, teacher
          messages, shared resources, assignments and student support.
        </p>

        <div style={featureGrid}>
          <Feature title="Class Groups" text="Organise students by subject tags." />
          <Feature title="Assignments" text="Post, submit and track work." />
          <Feature title="Messages" text="Keep teacher-student communication clear." />
        </div>
      </section>

      <section style={formSection}>
        <div style={formCard}>
          <div style={modeTabs}>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMessage("");
              }}
              style={{
                ...tabButton,
                background: mode === "login" ? "#2563eb" : "transparent",
                color: mode === "login" ? "white" : "#475569",
              }}
            >
              Login
            </button>

            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setErrorMessage("");
              }}
              style={{
                ...tabButton,
                background: mode === "signup" ? "#2563eb" : "transparent",
                color: mode === "signup" ? "white" : "#475569",
              }}
            >
              Signup
            </button>
          </div>

          <h2 style={formTitle}>
            {isSignup ? "Create your account" : "Welcome back"}
          </h2>

          <p style={formSubtitle}>
            {isSignup
              ? "Set up your Sefton Scholar profile."
              : "Access your Sefton Scholar workspace."}
          </p>

          {errorMessage && (
            <div style={errorBox}>
              {errorMessage}
            </div>
          )}

          {isSignup && (
            <>
              <label style={labelStyle}>Name</label>
              <input
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={inputStyle}
              />
            </>
          )}

          <label style={labelStyle}>Email</label>
          <input
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={inputStyle}
          />

          <label style={labelStyle}>Password</label>
          <div style={passwordWrap}>
            <input
              placeholder="Password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
              style={{ ...inputStyle, margin: 0, paddingRight: "90px" }}
            />

            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              style={showButton}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>

          {isSignup && password && (
            <p style={passwordHint}>
              Password strength: <strong>{passwordStrength}</strong>
            </p>
          )}

          {isSignup && (
            <>
              <label style={labelStyle}>Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                style={inputStyle}
              >
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
              </select>
            </>
          )}

          <button
            disabled={loading}
            onClick={submit}
            style={{
              ...primaryStyle,
              opacity: loading ? 0.7 : 1,
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            {loading
              ? isSignup
                ? "Creating..."
                : "Logging in..."
              : isSignup
                ? "Create Account"
                : "Login"}
          </button>

          <p style={switchText}>
            {isSignup ? "Already have an account?" : "New to Sefton Scholar?"}{" "}
            <button
              type="button"
              onClick={() => {
                setMode(isSignup ? "login" : "signup");
                setErrorMessage("");
              }}
              style={switchButton}
            >
              {isSignup ? "Login instead" : "Create an account"}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}

function Feature({ title, text }: { title: string; text: string }) {
  return (
    <div style={featureCard}>
      <strong>{title}</strong>
      <p style={{ margin: "6px 0 0", color: "#cbd5e1", lineHeight: 1.5 }}>
        {text}
      </p>
    </div>
  );
}

const pageStyle: React.CSSProperties = {
  minHeight: "100vh",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 440px",
  background: "#0f172a",
  fontFamily:
    "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
};

const heroStyle: React.CSSProperties = {
  color: "white",
  padding: "60px",
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  background:
    "radial-gradient(circle at 20% 20%, rgba(37,99,235,0.45), transparent 35%), radial-gradient(circle at 80% 70%, rgba(124,58,237,0.35), transparent 35%)",
};

const logoBox: React.CSSProperties = {
  width: "58px",
  height: "58px",
  borderRadius: "18px",
  background: "linear-gradient(135deg, #2563eb, #7c3aed)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontWeight: 900,
  fontSize: "20px",
  marginBottom: "24px",
};

const heroTitle: React.CSSProperties = {
  fontSize: "54px",
  lineHeight: 1,
  letterSpacing: "-0.07em",
  margin: 0,
};

const betaBadge: React.CSSProperties = {
  display: "inline-block",
  width: "fit-content",
  marginTop: "14px",
  fontSize: "13px",
  color: "#bfdbfe",
  background: "rgba(59,130,246,0.2)",
  padding: "5px 11px",
  borderRadius: "999px",
  fontWeight: 800,
};

const heroText: React.CSSProperties = {
  color: "#cbd5e1",
  maxWidth: "560px",
  fontSize: "18px",
  lineHeight: 1.7,
};

const featureGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
  gap: "12px",
  maxWidth: "650px",
  marginTop: "20px",
};

const featureCard: React.CSSProperties = {
  padding: "14px",
  borderRadius: "18px",
  background: "rgba(255,255,255,0.08)",
  border: "1px solid rgba(255,255,255,0.12)",
};

const formSection: React.CSSProperties = {
  background: "#f8fafc",
  padding: "38px",
  display: "flex",
  alignItems: "center",
};

const formCard: React.CSSProperties = {
  width: "100%",
  background: "white",
  border: "1px solid #e5e7eb",
  borderRadius: "24px",
  padding: "28px",
  boxShadow: "0 24px 80px rgba(15,23,42,0.18)",
};

const modeTabs: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  background: "#f1f5f9",
  borderRadius: "16px",
  padding: "4px",
  marginBottom: "20px",
};

const tabButton: React.CSSProperties = {
  border: "none",
  borderRadius: "13px",
  padding: "10px",
  fontWeight: 900,
  cursor: "pointer",
};

const formTitle: React.CSSProperties = {
  margin: 0,
  fontSize: "28px",
  letterSpacing: "-0.04em",
};

const formSubtitle: React.CSSProperties = {
  color: "#64748b",
  marginBottom: "20px",
};

const labelStyle: React.CSSProperties = {
  fontWeight: 800,
  color: "#334155",
  fontSize: "14px",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px",
  margin: "8px 0 15px",
  borderRadius: "14px",
  border: "1px solid #e2e8f0",
  background: "#f8fafc",
};

const passwordWrap: React.CSSProperties = {
  position: "relative",
  margin: "8px 0 15px",
};

const showButton: React.CSSProperties = {
  position: "absolute",
  right: "8px",
  top: "50%",
  transform: "translateY(-50%)",
  border: "none",
  background: "#e2e8f0",
  color: "#334155",
  borderRadius: "10px",
  padding: "7px 10px",
  fontWeight: 800,
  cursor: "pointer",
};

const passwordHint: React.CSSProperties = {
  color: "#64748b",
  fontSize: "13px",
  marginTop: "-6px",
};

const errorBox: React.CSSProperties = {
  padding: "12px",
  borderRadius: "14px",
  background: "#fee2e2",
  color: "#991b1b",
  fontWeight: 800,
  marginBottom: "16px",
};

const primaryStyle: React.CSSProperties = {
  width: "100%",
  padding: "12px",
  borderRadius: "14px",
  border: "none",
  background: "#2563eb",
  color: "white",
  fontWeight: 900,
  marginTop: "4px",
};

const switchText: React.CSSProperties = {
  color: "#64748b",
  textAlign: "center",
  marginBottom: 0,
};

const switchButton: React.CSSProperties = {
  border: "none",
  background: "transparent",
  color: "#2563eb",
  fontWeight: 900,
  cursor: "pointer",
};