"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { Card, SeftonShell } from "@/components/SeftonShell";

export default function SafetyPage() {
  const [currentUser, setCurrentUser] = useState("");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user?.email) setCurrentUser(user.email);
    });

    return () => unsub();
  }, []);

  return (
    <SeftonShell
      currentUser={currentUser}
      active="safety"
      title="Safety & Terms"
      subtitle="Clear rules for respectful, safe and school-appropriate communication."
    >
      <div style={{ display: "grid", gap: "14px" }}>
        <SafetySection title="Respectful Communication">
          Users must communicate respectfully with students and teachers. Bullying,
          harassment, threats, spam and targeted insults are not allowed.
        </SafetySection>

        <SafetySection title="Reporting Unsafe Messages">
          Messages can be reported if they are inappropriate, harmful, bullying,
          spam or unrelated to learning. Teachers can review reports and mark them
          as resolved or dismissed.
        </SafetySection>

        <SafetySection title="File Upload Rules">
          Users should only upload school-appropriate resources. Do not upload
          copyrighted textbooks, pirated files, private information or harmful content.
        </SafetySection>

        <SafetySection title="Privacy">
          Users should not share personal details such as phone numbers, home addresses,
          passwords, private photos or another person's information.
        </SafetySection>

        <SafetySection title="Intellectual Property">
          Uploaded work should belong to the user or be shared with permission.
          Indigenous Cultural and Intellectual Property should not be shared without
          consent and cultural respect.
        </SafetySection>

        <SafetySection title="Teacher Announcements">
          Teacher announcements are used for important class information such as
          deadlines, reminders, resources and instructions.
        </SafetySection>
      </div>
    </SeftonShell>
  );
}

function SafetySection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <h2 style={{ marginTop: 0 }}>{title}</h2>
      <p style={{ color: "#475569", lineHeight: 1.7, marginBottom: 0 }}>{children}</p>
    </Card>
  );
}
