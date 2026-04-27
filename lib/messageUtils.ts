export type UserProfile = {
  email: string;
  role: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  following?: string[];
  photoURL?: string;
};

export type DMMessage = {
  id: string;
  chatId: string;
  sender: string;
  receiver: string;
  text?: string;
  fileUrl?: string;
  fileName?: string;
  createdAt: any;
  readBy?: string[];
  editedAt?: any;
  deleted?: boolean;
  pinned?: boolean;
  announcement?: boolean;
  reactions?: Record<string, string[]>;
  replyTo?: {
    messageId: string;
    sender: string;
    text: string;
  } | null;
};

export type GroupType = {
  id: string;
  name: string;
  subject: string;
  teacherEmail: string;
  members: string[];
  description?: string;
  importantLinks?: string[];
};

export type GroupMessage = {
  id: string;
  sender: string;
  text?: string;
  fileUrl?: string;
  fileName?: string;
  createdAt: any;
  readBy?: string[];
  editedAt?: any;
  deleted?: boolean;
  pinned?: boolean;
  announcement?: boolean;
  reactions?: Record<string, string[]>;
  replyTo?: {
    messageId: string;
    sender: string;
    text: string;
  } | null;
};

export function createChatId(a: string, b: string) {
  return [a, b].sort().join("_");
}

export function getTime(value: any) {
  if (!value) return 0;
  if (value.toMillis) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  return 0;
}

export function isImageFile(fileName?: string) {
  return !!fileName?.match(/\.(jpg|jpeg|png|gif|webp)$/i);
}

export function previewText(text?: string, fileName?: string) {
  if (text?.trim()) return text;
  if (fileName) return `📎 ${fileName}`;
  return "New message";
}

export function formatMessageTime(value: any) {
  const time = getTime(value);
  if (!time) return "";

  return new Date(time).toLocaleString([], {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getFullName(user?: {
  email?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
}) {
  if (!user) return "Unknown";

  const fullName = `${user.firstName || ""} ${user.lastName || ""}`.trim();

  if (fullName) return fullName;
  if (user.name) return user.name;
  if (user.email) return user.email.split("@")[0];

  return "Unknown";
}

export function extractMentions(
  text: string,
  groupMembers: string[],
  users: { email: string; name?: string; firstName?: string; lastName?: string }[]
) {
  const lowerText = text.toLowerCase();
  const compactText = lowerText.replace(/\s+/g, "");

  const mentionedEverybody =
    lowerText.includes("@everybody") ||
    lowerText.includes("@everyone") ||
    lowerText.includes("@all");

  if (mentionedEverybody) {
    return groupMembers;
  }

  return groupMembers.filter((email) => {
    const user = users.find((u) => u.email === email);
    const username = email.split("@")[0].toLowerCase();
    const fullName = getFullName(user).toLowerCase().replace(/\s+/g, "");

    return (
      lowerText.includes(`@${email.toLowerCase()}`) ||
      lowerText.includes(`@${username}`) ||
      compactText.includes(`@${fullName}`)
    );
  });
}

export function validateMessageFile(file: File) {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "application/pdf",
  ];

  const maxSize = 10 * 1024 * 1024;

  if (!allowedTypes.includes(file.type)) {
    throw new Error("Only images and PDF files are allowed.");
  }

  if (file.size > maxSize) {
    throw new Error("File must be under 10MB.");
  }
}

export async function uploadToCloudinary(file: File) {
  validateMessageFile(file);

  const isPdf =
    file.type === "application/pdf" ||
    file.name.toLowerCase().endsWith(".pdf");

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", "chat_upload");

  const uploadUrl = isPdf
    ? "https://api.cloudinary.com/v1_1/dyfnlitca/raw/upload"
    : "https://api.cloudinary.com/v1_1/dyfnlitca/auto/upload";

  const response = await fetch(uploadUrl, {
    method: "POST",
    body: formData,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error?.message || "Cloudinary upload failed");
  }

  return {
    fileUrl: data.secure_url as string,
    fileName: file.name,
  };
}
