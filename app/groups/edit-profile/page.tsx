"use client";

import { useEffect, useState } from "react";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { Card, PrimaryButton, SeftonShell } from "@/components/SeftonShell";
import { HSC_SUBJECTS } from "@/lib/hscSubjects";

async function uploadProfilePicture(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", "chat_upload");

  const response = await fetch(
    "https://api.cloudinary.com/v1_1/dyfnlitca/image/upload",
    {
      method: "POST",
      body: formData,
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error?.message || "Profile picture upload failed");
  }

  return data.secure_url as string;
}

export default function EditProfile() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [customSubject, setCustomSubject] = useState("");
  const [photoURL, setPhotoURL] = useState("");
  const [profileFile, setProfileFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user?.email) return;

      setEmail(user.email);

      const ref = doc(db, "users", user.uid);
      const snap = await getDoc(ref);

      if (snap.exists()) {
        const data = snap.data();
        setName(data.name || "");
        setBio(data.bio || "");
        setSelectedSubjects(data.subjectTags || data.subjects || []);
        setPhotoURL(data.photoURL || "");
      }
    });

    return () => unsub();
  }, []);

  const toggleSubject = (subject: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(subject)
        ? prev.filter((item) => item !== subject)
        : [...prev, subject]
    );
  };

  const addCustomSubject = () => {
    const cleaned = customSubject.trim();
    if (!cleaned) return;

    if (!selectedSubjects.includes(cleaned)) {
      setSelectedSubjects((prev) => [...prev, cleaned]);
    }

    setCustomSubject("");
  };

  const removeSubject = (subject: string) => {
    setSelectedSubjects((prev) => prev.filter((item) => item !== subject));
  };

  const saveProfile = async () => {
    const user = auth.currentUser;
    if (!user) return;

    try {
      setSaving(true);

      let finalPhotoURL = photoURL;

      if (profileFile) {
        finalPhotoURL = await uploadProfilePicture(profileFile);
      }

      await setDoc(
        doc(db, "users", user.uid),
        {
          email: user.email,
          name,
          bio,
          subjects: selectedSubjects,
          subjectTags: selectedSubjects,
          photoURL: finalPhotoURL,
        },
        { merge: true }
      );

      setPhotoURL(finalPhotoURL);
      setProfileFile(null);
      alert("Profile updated");
    } catch (err: any) {
      alert(err?.message || "Profile update failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SeftonShell
      currentUser={email}
      active="profile"
      title="Edit Profile"
      subtitle="Add your HSC subject tags so teachers can place you into the correct class groups."
    >
      <Card>
        <div style={{ display: "flex", gap: "18px", alignItems: "center", marginBottom: "20px" }}>
          {photoURL ? (
            <img
              src={photoURL}
              alt="Profile"
              style={{ width: 96, height: 96, borderRadius: "999px", objectFit: "cover" }}
            />
          ) : (
            <div
              style={{
                width: 96,
                height: 96,
                borderRadius: "999px",
                background: "#e5e7eb",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 32,
                fontWeight: 900,
              }}
            >
              {(name || email || "?").charAt(0).toUpperCase()}
            </div>
          )}

          <div>
            <strong>{email}</strong>
            <p style={{ color: "#64748b", margin: "6px 0 0" }}>
              Your subjects appear as profile tags and help teachers find you.
            </p>
          </div>
        </div>

        <label>Profile Picture</label>
        <input
          type="file"
          accept="image/*"
          onChange={(e) => setProfileFile(e.target.files?.[0] || null)}
          style={inputStyle}
        />

        <label>Name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} />

        <label>Bio</label>
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          style={{ ...inputStyle, minHeight: 110 }}
        />

        <h3>HSC Subject Tags</h3>
        <p style={{ color: "#64748b", marginTop: 0 }}>
          Select the subjects you are studying. Teachers can filter by these tags when creating groups.
        </p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "18px" }}>
          {HSC_SUBJECTS.map((subject) => {
            const active = selectedSubjects.includes(subject);

            return (
              <button
                key={subject}
                type="button"
                onClick={() => toggleSubject(subject)}
                style={{
                  padding: "8px 11px",
                  borderRadius: "999px",
                  border: active ? "1px solid #2563eb" : "1px solid #e2e8f0",
                  background: active ? "#dbeafe" : "white",
                  color: active ? "#1d4ed8" : "#334155",
                  cursor: "pointer",
                  fontWeight: active ? 900 : 700,
                }}
              >
                {active ? "✓ " : ""}{subject}
              </button>
            );
          })}
        </div>

        <label>Add Custom Subject</label>
        <div style={{ display: "flex", gap: "10px", marginBottom: "18px" }}>
          <input
            value={customSubject}
            onChange={(e) => setCustomSubject(e.target.value)}
            placeholder="e.g. Extension History"
            style={{ ...inputStyle, margin: 0 }}
          />
          <button
            type="button"
            onClick={addCustomSubject}
            style={{
              padding: "10px 14px",
              borderRadius: "12px",
              border: "1px solid #e2e8f0",
              background: "white",
              cursor: "pointer",
              fontWeight: 800,
            }}
          >
            Add
          </button>
        </div>

        {selectedSubjects.length > 0 && (
          <>
            <h4>Selected Tags</h4>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "20px" }}>
              {selectedSubjects.map((subject) => (
                <span
                  key={subject}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "7px 10px",
                    borderRadius: "999px",
                    background: "#eff6ff",
                    color: "#1d4ed8",
                    fontWeight: 800,
                    fontSize: "13px",
                  }}
                >
                  {subject}
                  <button
                    type="button"
                    onClick={() => removeSubject(subject)}
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "#1d4ed8",
                      cursor: "pointer",
                      fontWeight: 900,
                    }}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </>
        )}

        <PrimaryButton disabled={saving} onClick={saveProfile}>
          {saving ? "Saving..." : "Save Profile"}
        </PrimaryButton>
      </Card>
    </SeftonShell>
  );
}

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: "12px",
  margin: "8px 0 16px",
  borderRadius: "14px",
  border: "1px solid #e2e8f0",
  background: "#f8fafc",
};
