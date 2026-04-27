"use client";

import { useEffect, useMemo, useState } from "react";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import {
  Card,
  PrimaryButton,
  SecondaryButton,
  SeftonShell,
} from "@/components/SeftonShell";
import { HSC_SUBJECTS } from "@/lib/hscSubjects";

type UserProfile = {
  email?: string;
  name?: string;
  bio?: string;
  role?: "student" | "teacher";
  subjects?: string[];
  subjectTags?: string[];
  photoURL?: string;
};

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
  const [uid, setUid] = useState("");
  const [role, setRole] = useState<"student" | "teacher" | "">("");
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [customSubject, setCustomSubject] = useState("");
  const [photoURL, setPhotoURL] = useState("");
  const [profileFile, setProfileFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user?.email) {
        window.location.href = "/login";
        return;
      }

      setEmail(user.email);
      setUid(user.uid);

      const ref = doc(db, "users", user.uid);
      const snap = await getDoc(ref);

      if (snap.exists()) {
        const data = snap.data() as UserProfile;

        setName(data.name || "");
        setBio(data.bio || "");
        setRole(data.role || "");
        setSelectedSubjects(data.subjectTags || data.subjects || []);
        setPhotoURL(data.photoURL || "");
      }

      setLoading(false);
    });

    return () => unsub();
  }, []);

  const previewURL = useMemo(() => {
    if (!profileFile) return photoURL;
    return URL.createObjectURL(profileFile);
  }, [profileFile, photoURL]);

  const fileSizeText = useMemo(() => {
    if (!profileFile) return "";

    const sizeMb = profileFile.size / 1024 / 1024;
    return `${sizeMb.toFixed(2)} MB`;
  }, [profileFile]);

  const sortedSubjects = useMemo(() => {
    return [...HSC_SUBJECTS].sort((a, b) => a.localeCompare(b));
  }, []);

  const selectedSubjectsSorted = useMemo(() => {
    return [...selectedSubjects].sort((a, b) => a.localeCompare(b));
  }, [selectedSubjects]);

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

    const alreadyExists = selectedSubjects.some(
      (subject) => subject.toLowerCase() === cleaned.toLowerCase()
    );

    if (!alreadyExists) {
      setSelectedSubjects((prev) => [...prev, cleaned]);
    }

    setCustomSubject("");
  };

  const removeSubject = (subject: string) => {
    setSelectedSubjects((prev) => prev.filter((item) => item !== subject));
  };

  const removePhoto = () => {
    setPhotoURL("");
    setProfileFile(null);
  };

  const saveProfile = async () => {
    const user = auth.currentUser;

    if (!user) return;

    if (!name.trim()) {
      alert("Please enter your name.");
      return;
    }

    if (bio.length > 500) {
      alert("Bio must be under 500 characters.");
      return;
    }

    if (profileFile && profileFile.size > 5 * 1024 * 1024) {
      alert("Profile picture must be under 5MB.");
      return;
    }

    try {
      setSaving(true);

      let finalPhotoURL = photoURL;

      if (profileFile) {
        finalPhotoURL = await uploadProfilePicture(profileFile);
      }

      const cleanedSubjects = selectedSubjects
        .map((subject) => subject.trim())
        .filter(Boolean);

      await setDoc(
        doc(db, "users", user.uid),
        {
          email: user.email,
          name: name.trim(),
          bio: bio.trim(),
          role: role || "student",
          subjects: cleanedSubjects,
          subjectTags: cleanedSubjects,
          tags: cleanedSubjects,
          photoURL: finalPhotoURL,
          updatedAt: new Date(),
        },
        { merge: true }
      );

      setPhotoURL(finalPhotoURL);
      setProfileFile(null);
      alert("Profile updated.");
    } catch (err: any) {
      alert(err?.message || "Profile update failed.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SeftonShell
        currentUser={email}
        active={"profile" as any}
        title="Edit Profile"
      >
        <Card>Loading profile...</Card>
      </SeftonShell>
    );
  }

  return (
    <SeftonShell
      currentUser={email}
      active={"profile" as any}
      title="Edit Profile"
      subtitle="Add your HSC subject tags so teachers can place you into the correct class groups."
    >
      <div style={pageGrid}>
        <Card>
          <h2 style={{ marginTop: 0 }}>Profile Details</h2>

          <div style={profileHeader}>
            {previewURL ? (
              <img
                src={previewURL}
                alt="Profile"
                style={avatarImage}
              />
            ) : (
              <div style={avatarFallback}>
                {(name || email || "?").charAt(0).toUpperCase()}
              </div>
            )}

            <div>
              <strong>{email}</strong>

              <div style={roleBadge}>
                {role || "student"}
              </div>

              <p style={mutedText}>
                Your subjects appear as profile tags and help teachers find you.
              </p>
            </div>
          </div>

          <label style={labelStyle}>Profile Picture</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setProfileFile(e.target.files?.[0] || null)}
            style={inputStyle}
          />

          {profileFile && (
            <div style={filePreviewBox}>
              <div>
                <strong>{profileFile.name}</strong>
                <p style={smallMutedText}>{fileSizeText}</p>
              </div>

              <SecondaryButton onClick={() => setProfileFile(null)}>
                Remove File
              </SecondaryButton>
            </div>
          )}

          {(photoURL || profileFile) && (
            <div style={{ marginBottom: "18px" }}>
              <SecondaryButton onClick={removePhoto}>
                Remove Profile Picture
              </SecondaryButton>
            </div>
          )}

          <label style={labelStyle}>Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter your name"
            style={inputStyle}
          />

          <label style={labelStyle}>Bio</label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Write a short profile bio..."
            style={{ ...inputStyle, minHeight: 120 }}
          />

          <div style={characterCount}>
            {bio.length}/500 characters
          </div>

          <h3>HSC Subject Tags</h3>

          <p style={mutedText}>
            Select the subjects you are studying. Teachers can filter by these tags when creating groups.
          </p>

          <div style={subjectGrid}>
            {sortedSubjects.map((subject) => {
              const active = selectedSubjects.includes(subject);

              return (
                <button
                  key={subject}
                  type="button"
                  onClick={() => toggleSubject(subject)}
                  style={{
                    ...subjectButton,
                    border: active ? "1px solid #2563eb" : "1px solid #e2e8f0",
                    background: active ? "#dbeafe" : "white",
                    color: active ? "#1d4ed8" : "#334155",
                    fontWeight: active ? 900 : 700,
                  }}
                >
                  {active ? "✓ " : ""}
                  {subject}
                </button>
              );
            })}
          </div>

          <label style={labelStyle}>Add Custom Subject</label>

          <div style={customSubjectRow}>
            <input
              value={customSubject}
              onChange={(e) => setCustomSubject(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomSubject();
                }
              }}
              placeholder="e.g. Extension History"
              style={{ ...inputStyle, margin: 0 }}
            />

            <SecondaryButton onClick={addCustomSubject}>
              Add
            </SecondaryButton>
          </div>

          {selectedSubjects.length > 0 && (
            <>
              <h4>Selected Tags</h4>

              <div style={selectedTagBox}>
                {selectedSubjectsSorted.map((subject) => (
                  <span key={subject} style={selectedTag}>
                    {subject}

                    <button
                      type="button"
                      onClick={() => removeSubject(subject)}
                      style={removeTagButton}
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

        <Card>
          <h3 style={{ marginTop: 0 }}>Live Preview</h3>

          <div style={previewCard}>
            {previewURL ? (
              <img
                src={previewURL}
                alt="Preview"
                style={previewAvatar}
              />
            ) : (
              <div style={previewAvatarFallback}>
                {(name || email || "?").charAt(0).toUpperCase()}
              </div>
            )}

            <h2 style={{ marginBottom: "4px" }}>
              {name.trim() || "Your Name"}
            </h2>

            <p style={{ color: "#64748b", marginTop: 0 }}>
              {email}
            </p>

            <div style={roleBadge}>
              {role || "student"}
            </div>

            <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
              {bio.trim() || "Your bio will appear here."}
            </p>

            <hr style={lineStyle} />

            <h4>Subjects</h4>

            {selectedSubjects.length === 0 ? (
              <p style={mutedText}>No subject tags selected yet.</p>
            ) : (
              <div style={selectedTagBox}>
                {selectedSubjectsSorted.map((subject) => (
                  <span key={subject} style={previewTag}>
                    {subject}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div style={infoBox}>
            Teachers can use these subject tags to find students for HSC groups.
          </div>
        </Card>
      </div>
    </SeftonShell>
  );
}

const pageGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 360px",
  gap: "18px",
  alignItems: "start",
};

const profileHeader: React.CSSProperties = {
  display: "flex",
  gap: "18px",
  alignItems: "center",
  marginBottom: "20px",
};

const avatarImage: React.CSSProperties = {
  width: 96,
  height: 96,
  borderRadius: "999px",
  objectFit: "cover",
};

const avatarFallback: React.CSSProperties = {
  width: 96,
  height: 96,
  borderRadius: "999px",
  background: "#e5e7eb",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 32,
  fontWeight: 900,
};

const previewAvatar: React.CSSProperties = {
  width: 110,
  height: 110,
  borderRadius: "999px",
  objectFit: "cover",
  display: "block",
  marginBottom: "14px",
};

const previewAvatarFallback: React.CSSProperties = {
  width: 110,
  height: 110,
  borderRadius: "999px",
  background: "#dbeafe",
  color: "#1d4ed8",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 38,
  fontWeight: 950,
  marginBottom: "14px",
};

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

const labelStyle: React.CSSProperties = {
  fontWeight: 800,
  color: "#334155",
};

const mutedText: React.CSSProperties = {
  color: "#64748b",
  marginTop: "6px",
};

const smallMutedText: React.CSSProperties = {
  color: "#64748b",
  margin: "4px 0 0",
  fontSize: "13px",
};

const characterCount: React.CSSProperties = {
  textAlign: "right",
  color: "#64748b",
  fontSize: "13px",
  marginTop: "-10px",
  marginBottom: "16px",
};

const roleBadge: React.CSSProperties = {
  display: "inline-block",
  marginTop: "6px",
  padding: "4px 9px",
  borderRadius: "999px",
  background: "#eff6ff",
  color: "#1d4ed8",
  fontSize: "11px",
  fontWeight: 900,
  textTransform: "uppercase",
};

const filePreviewBox: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "12px",
  padding: "12px",
  borderRadius: "14px",
  background: "#f8fafc",
  border: "1px solid #e2e8f0",
  marginBottom: "16px",
};

const subjectGrid: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: "8px",
  marginBottom: "18px",
};

const subjectButton: React.CSSProperties = {
  padding: "8px 11px",
  borderRadius: "999px",
  cursor: "pointer",
};

const customSubjectRow: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  gap: "10px",
  marginBottom: "18px",
};

const selectedTagBox: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: "8px",
  marginBottom: "20px",
};

const selectedTag: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  padding: "7px 10px",
  borderRadius: "999px",
  background: "#eff6ff",
  color: "#1d4ed8",
  fontWeight: 800,
  fontSize: "13px",
};

const previewTag: React.CSSProperties = {
  ...selectedTag,
  background: "#f1f5f9",
  color: "#475569",
};

const removeTagButton: React.CSSProperties = {
  border: "none",
  background: "transparent",
  color: "#1d4ed8",
  cursor: "pointer",
  fontWeight: 900,
};

const previewCard: React.CSSProperties = {
  padding: "16px",
  borderRadius: "18px",
  background: "#f8fafc",
  border: "1px solid #e5e7eb",
};

const lineStyle: React.CSSProperties = {
  border: "none",
  borderTop: "1px solid #e5e7eb",
  margin: "16px 0",
};

const infoBox: React.CSSProperties = {
  marginTop: "14px",
  padding: "12px",
  borderRadius: "14px",
  background: "#eff6ff",
  color: "#1d4ed8",
  fontWeight: 800,
  lineHeight: 1.5,
};