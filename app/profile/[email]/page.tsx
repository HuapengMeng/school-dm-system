"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { Card, PrimaryButton, SecondaryButton, SeftonShell } from "@/components/SeftonShell";

type UserProfile = {
  email: string;
  role: string;
  name?: string;
  displayName?: string;
  bio?: string;
  subjects?: string[];
  subjectTags?: string[];
  followers?: string[];
  following?: string[];
  photoURL?: string;
};

export default function ProfilePage() {
  const params = useParams();
  const router = useRouter();
  const profileEmail = decodeURIComponent(params.email as string);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileDocId, setProfileDocId] = useState("");
  const [currentProfile, setCurrentProfile] = useState<UserProfile | null>(null);
  const [currentDocId, setCurrentDocId] = useState("");
  const [currentEmail, setCurrentEmail] = useState("");
  const [isFollowing, setIsFollowing] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user?.email) return;

      setCurrentEmail(user.email);

      const currentQ = query(
        collection(db, "users"),
        where("email", "==", user.email)
      );

      const currentSnap = await getDocs(currentQ);

      if (!currentSnap.empty) {
        setCurrentDocId(currentSnap.docs[0].id);
        setCurrentProfile(currentSnap.docs[0].data() as UserProfile);
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    const loadProfile = async () => {
      const q = query(
        collection(db, "users"),
        where("email", "==", profileEmail)
      );

      const snapshot = await getDocs(q);

      if (!snapshot.empty) {
        const docSnap = snapshot.docs[0];
        const data = docSnap.data() as UserProfile;

        setProfile(data);
        setProfileDocId(docSnap.id);

        if (currentEmail && data.followers?.includes(currentEmail)) {
          setIsFollowing(true);
        } else {
          setIsFollowing(false);
        }
      }
    };

    loadProfile();
  }, [profileEmail, currentEmail]);

  const canMessage = () => {
    if (!profile || !currentProfile) return false;
    if (currentEmail === profile.email) return false;

    if (currentProfile.role === "student" && profile.role === "teacher") {
      return currentProfile.following?.includes(profile.email);
    }

    if (currentProfile.role === "teacher" && profile.role === "student") {
      return profile.following?.includes(currentProfile.email);
    }

    return false;
  };

  const handleFollow = async () => {
    if (!profile || !currentEmail || !profileDocId || !currentDocId) return;
    if (currentEmail === profile.email) return;

    const currentRef = doc(db, "users", currentDocId);
    const targetRef = doc(db, "users", profileDocId);

    if (isFollowing) {
      await updateDoc(currentRef, {
        following: arrayRemove(profile.email),
      });

      await updateDoc(targetRef, {
        followers: arrayRemove(currentEmail),
      });

      setIsFollowing(false);
    } else {
      await updateDoc(currentRef, {
        following: arrayUnion(profile.email),
      });

      await updateDoc(targetRef, {
        followers: arrayUnion(currentEmail),
      });

      setIsFollowing(true);
    }
  };

  if (!profile) {
    return (
      <SeftonShell currentUser={currentEmail} active="profile" title="Profile">
        <Card>Loading profile...</Card>
      </SeftonShell>
    );
  }

  const displayName = profile.name || profile.displayName || profile.email;
  const tags = profile.subjectTags || profile.subjects || [];
  const followersCount = profile.followers?.length || 0;
  const followingCount = profile.following?.length || 0;
  const allowedToMessage = canMessage();

  return (
    <SeftonShell currentUser={currentEmail} active="profile" title="Profile">
      <Card>
        <div style={{ display: "flex", gap: "20px", alignItems: "center", marginBottom: "20px" }}>
          {profile.photoURL ? (
            <img
              src={profile.photoURL}
              alt={displayName}
              style={{ width: 110, height: 110, borderRadius: "999px", objectFit: "cover" }}
            />
          ) : (
            <div
              style={{
                width: 110,
                height: 110,
                borderRadius: "999px",
                background: "#e5e7eb",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 38,
                fontWeight: 900,
              }}
            >
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}

          <div>
            <h1 style={{ margin: "0 0 8px", letterSpacing: "-0.04em" }}>{displayName}</h1>
            <p style={{ color: "#64748b", margin: "0 0 8px" }}>{profile.email}</p>
            <span
              style={{
                display: "inline-block",
                padding: "4px 10px",
                borderRadius: "999px",
                background: profile.role === "teacher" ? "#dbeafe" : "#dcfce7",
                color: profile.role === "teacher" ? "#1d4ed8" : "#166534",
                fontSize: "12px",
                fontWeight: 900,
                textTransform: "uppercase",
              }}
            >
              {profile.role}
            </span>
          </div>
        </div>

        <p><strong>Bio:</strong> {profile.bio || "No bio yet."}</p>

        <h3>Subject Tags</h3>
        {tags.length ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "16px" }}>
            {tags.map((tag) => (
              <span
                key={tag}
                style={{
                  padding: "7px 10px",
                  borderRadius: "999px",
                  background: "#eff6ff",
                  color: "#1d4ed8",
                  fontWeight: 800,
                  fontSize: "13px",
                }}
              >
                {tag}
              </span>
            ))}
          </div>
        ) : (
          <p style={{ color: "#64748b" }}>No subject tags added yet.</p>
        )}

        <p><strong>Followers:</strong> {followersCount}</p>
        <p><strong>Following:</strong> {followingCount}</p>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "18px" }}>
          {currentEmail && currentEmail !== profile.email && (
            <>
              <SecondaryButton onClick={handleFollow}>
                {isFollowing ? "Unfollow" : "Follow"}
              </SecondaryButton>

              <PrimaryButton
                disabled={!allowedToMessage}
                onClick={() => router.push("/messages")}
              >
                {allowedToMessage ? "Message" : "Follow required to message"}
              </PrimaryButton>
            </>
          )}

          {currentEmail === profile.email && (
            <Link href="/edit-profile">
              <PrimaryButton>Edit Profile Tags</PrimaryButton>
            </Link>
          )}
        </div>
      </Card>
    </SeftonShell>
  );
}
