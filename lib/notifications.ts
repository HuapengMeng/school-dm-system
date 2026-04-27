import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

export async function createNotification({
  userEmail,
  title,
  message,
  type,
  link,
}: {
  userEmail: string;
  title: string;
  message: string;
  type: "message" | "group" | "assignment" | "report";
  link?: string;
}) {
  await addDoc(collection(db, "notifications"), {
    userEmail,
    title,
    message,
    type,
    link: link || "",
    read: false,
    createdAt: serverTimestamp(),
  });
}

export async function notifyMany(
  users: string[],
  data: {
    title: string;
    message: string;
    type: "message" | "group" | "assignment" | "report";
    link?: string;
  }
) {
  await Promise.all(
    users.map((userEmail) =>
      createNotification({
        userEmail,
        ...data,
      })
    )
  );
}
