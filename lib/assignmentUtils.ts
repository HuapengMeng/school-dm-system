export function getTime(value: any) {
  if (!value) return 0;
  if (value.toMillis) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  return 0;
}

export function formatDateTime(value: any) {
  const time = getTime(value);
  if (!time) return "No date";
  return new Date(time).toLocaleString([], {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function isPastDue(dueDate: any) {
  const time = getTime(dueDate);
  if (!time) return false;
  return Date.now() > time;
}

export function isImageFile(fileName?: string) {
  return !!fileName?.match(/\.(jpg|jpeg|png|gif|webp)$/i);
}

export async function uploadAssignmentFileToCloudinary(file: File) {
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
    throw new Error(data?.error?.message || "File upload failed");
  }

  return {
    fileUrl: data.secure_url as string,
    fileName: file.name,
  };
}
