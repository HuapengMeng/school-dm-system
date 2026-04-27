"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { SeftonShell } from "@/components/SeftonShell";

import ConversationSidebar from "./ConversationSidebar";
import ChatHeader from "./ChatHeader";
import MessageBox from "./MessageBox";
import MessageInput from "./MessageInput";
import SharedFilesPanel from "./SharedFilesPanel";

import {
  createChatId,
  DMMessage,
  GroupMessage,
  GroupType,
  uploadToCloudinary,
  UserProfile,
  extractMentions,
} from "@/lib/messageUtils";

import { createNotification, notifyMany } from "@/lib/notifications";

type ReplyTo = {
  messageId: string;
  sender: string;
  text: string;
};

type TypingUser = {
  email: string;
  name?: string;
  photoURL?: string;
  preview: string;
};

function MessagesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const groupIdFromUrl = searchParams.get("groupId");
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

  const [currentUser, setCurrentUser] = useState("");
  const [currentProfile, setCurrentProfile] = useState<UserProfile | null>(null);

  const [allowedUsers, setAllowedUsers] = useState<UserProfile[]>([]);
  const [groups, setGroups] = useState<GroupType[]>([]);
  const [dmMessages, setDmMessages] = useState<DMMessage[]>([]);
  const [groupMessagesByGroup, setGroupMessagesByGroup] = useState<Record<string, GroupMessage[]>>({});

  const [selectedType, setSelectedType] = useState<"dm" | "group" | null>(null);
  const [selectedUserEmail, setSelectedUserEmail] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState("");

  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isSending, setIsSending] = useState(false);

  const [showFilesPanel, setShowFilesPanel] = useState(false);
  const [announcementMode, setAnnouncementMode] = useState(false);
  const [conversationSearch, setConversationSearch] = useState("");
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);
  const [replyTo, setReplyTo] = useState<ReplyTo | null>(null);

  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedUser = useMemo(() => {
    return allowedUsers.find((u) => u.email === selectedUserEmail) || null;
  }, [allowedUsers, selectedUserEmail]);

  const selectedGroup = useMemo(() => {
    return groups.find((g) => g.id === selectedGroupId) || null;
  }, [groups, selectedGroupId]);

  const selectedChatId =
    selectedType === "dm" && selectedUser
      ? createChatId(currentUser, selectedUser.email)
      : "";

  const selectedDmMessages = useMemo(() => {
    return dmMessages
      .filter((m) => m.chatId === selectedChatId)
      .sort((a, b) => getMessageTime(a.createdAt) - getMessageTime(b.createdAt));
  }, [dmMessages, selectedChatId]);

  const selectedGroupMessages = useMemo(() => {
    if (!selectedGroup) return [];
    return groupMessagesByGroup[selectedGroup.id] || [];
  }, [groupMessagesByGroup, selectedGroup]);

  const activeMessages =
    selectedType === "dm" ? selectedDmMessages : selectedGroupMessages;

  const sharedFiles = activeMessages.filter((msg) => msg.fileUrl && !msg.deleted);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user?.email) {
        router.push("/login");
        return;
      }

      setCurrentUser(user.email);

      const q = query(collection(db, "users"), where("email", "==", user.email));
      const snap = await getDocs(q);

      if (!snap.empty) {
        setCurrentProfile(snap.docs[0].data() as UserProfile);
      }
    });

    return () => unsub();
  }, [router]);

  useEffect(() => { 
    if (!currentUser || !currentProfile) return;

    const unsub = onSnapshot(collection(db, "users"), (snap) => {
      const allUsers = snap.docs.map((doc) => doc.data() as UserProfile);

      setAllUsers(allUsers);

      const allowed = allUsers
        .filter((u) => u.email !== currentUser)
        .filter((u) => {
          if (currentProfile.role === "student" && u.role === "teacher") {
            return currentProfile.following?.includes(u.email);
          }

          if (currentProfile.role === "teacher") {
  return true; // teacher can message anyone
}

return false;
        });

      setAllowedUsers(allowed);
    });

    return () => unsub();
  }, [currentUser, currentProfile]);

  useEffect(() => {
    if (!currentUser) return;

    const unsub = onSnapshot(collection(db, "messages"), (snap) => {
      const list = snap.docs
        .map((doc) => ({
          id: doc.id,
          ...(doc.data() as Omit<DMMessage, "id">),
        }))
        .filter((m) => m.sender === currentUser || m.receiver === currentUser);

      setDmMessages(list);
    });

    return () => unsub();
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) return;

    const q = query(
      collection(db, "groups"),
      where("members", "array-contains", currentUser)
    );

    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<GroupType, "id">),
      }));

      setGroups(list);
    });

    return () => unsub();
  }, [currentUser]);

  useEffect(() => {
    if (groups.length === 0) {
      setGroupMessagesByGroup({});
      return;
    }

    const unsubs = groups.map((group) =>
      onSnapshot(collection(db, "groups", group.id, "messages"), (snap) => {
        const list = snap.docs
          .map((doc) => ({
            id: doc.id,
            ...(doc.data() as Omit<GroupMessage, "id">),
          }))
          .sort((a, b) => getMessageTime(a.createdAt) - getMessageTime(b.createdAt));

        setGroupMessagesByGroup((prev) => ({
          ...prev,
          [group.id]: list,
        }));
      })
    );

    return () => unsubs.forEach((unsub) => unsub());
  }, [groups]);

  useEffect(() => {
    if (!groupIdFromUrl || groups.length === 0) return;

    const found = groups.find((g) => g.id === groupIdFromUrl);
    if (!found) return;

    setSelectedType("group");
    setSelectedGroupId(found.id);
    setSelectedUserEmail("");
  }, [groupIdFromUrl, groups]);

  const getTypingId = () => {
    if (selectedType === "dm" && selectedChatId) return `dm_${selectedChatId}`;
    if (selectedType === "group" && selectedGroup) return `group_${selectedGroup.id}`;
    return "";
  };

  useEffect(() => {
    const typingId = getTypingId();

    if (!typingId || !currentUser) {
      setTypingUsers([]);
      return;
    }

    const unsub = onSnapshot(doc(db, "typing", typingId), (snap) => {
      if (!snap.exists()) {
        setTypingUsers([]);
        return;
      }

      const users = snap.data().users || [];

      setTypingUsers(
        users.filter((item: TypingUser) => item.email !== currentUser)
      );
    });

    return () => unsub();
  }, [selectedType, selectedChatId, selectedGroup, currentUser]);

  const handleTyping = async (value: string) => {
    setText(value);

    const typingId = getTypingId();
    if (!typingId || !currentUser) return;

    const ref = doc(db, "typing", typingId);

    const typingItem: TypingUser = {
      email: currentUser,
      name: currentProfile?.name || currentUser,
      photoURL: currentProfile?.photoURL || "",
      preview: value.slice(0, 45),
    };

    const snap = await getDoc(ref);
    const existingUsers = snap.exists() ? snap.data().users || [] : [];

    const filteredUsers = existingUsers.filter(
      (item: TypingUser) => item.email !== currentUser
    );

    await setDoc(
      ref,
      {
        users: [...filteredUsers, typingItem],
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    typingTimeoutRef.current = setTimeout(async () => {
      const latestSnap = await getDoc(ref);
      if (!latestSnap.exists()) return;

      const users = latestSnap.data().users || [];

      await setDoc(
        ref,
        {
          users: users.filter((item: TypingUser) => item.email !== currentUser),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }, 1200);
  };

  useEffect(() => {
    if (!currentUser || selectedType !== "dm") return;

    selectedDmMessages.forEach((msg) => {
      if (msg.sender !== currentUser && !msg.readBy?.includes(currentUser)) {
        updateDoc(doc(db, "messages", msg.id), {
          readBy: arrayUnion(currentUser),
        });
      }
    });
  }, [currentUser, selectedType, selectedDmMessages]);

  useEffect(() => {
    if (!currentUser || selectedType !== "group" || !selectedGroup) return;

    selectedGroupMessages.forEach((msg) => {
      if (msg.sender !== currentUser && !msg.readBy?.includes(currentUser)) {
        updateDoc(doc(db, "groups", selectedGroup.id, "messages", msg.id), {
          readBy: arrayUnion(currentUser),
        });
      }
    });
  }, [currentUser, selectedType, selectedGroup, selectedGroupMessages]);

  const getUnreadDMCountForUser = (email: string) => {
    const chatId = createChatId(currentUser, email);

    return dmMessages.filter(
      (msg) =>
        msg.chatId === chatId &&
        msg.sender !== currentUser &&
        !msg.readBy?.includes(currentUser)
    ).length;
  };

  const getUnreadGroupCount = (groupId: string) => {
    return (groupMessagesByGroup[groupId] || []).filter(
      (msg) => msg.sender !== currentUser && !msg.readBy?.includes(currentUser)
    ).length;
  };

  const filteredUsers = useMemo(() => {
    let list = [...allowedUsers];

    if (conversationSearch.trim()) {
      const term = conversationSearch.toLowerCase();

      list = list.filter(
        (user) =>
          user.name?.toLowerCase().includes(term) ||
          user.email.toLowerCase().includes(term)
      );
    }

    if (showUnreadOnly) {
      list = list.filter((user) => getUnreadDMCountForUser(user.email) > 0);
    }

    return list;
  }, [allowedUsers, conversationSearch, showUnreadOnly, dmMessages]);

  const filteredGroups = useMemo(() => {
    let list = [...groups];

    if (conversationSearch.trim()) {
      const term = conversationSearch.toLowerCase();

      list = list.filter(
        (group) =>
          group.name.toLowerCase().includes(term) ||
          group.subject.toLowerCase().includes(term)
      );
    }

    if (showUnreadOnly) {
      list = list.filter((group) => getUnreadGroupCount(group.id) > 0);
    }

    return list;
  }, [groups, conversationSearch, showUnreadOnly, groupMessagesByGroup]);

  const openUser = (email: string) => {
    setSelectedType("dm");
    setSelectedUserEmail(email);
    setSelectedGroupId("");
    setText("");
    setFile(null);
    setReplyTo(null);
    setAnnouncementMode(false);
    router.push("/messages");
  };

  const openGroup = (groupId: string) => {
    setSelectedType("group");
    setSelectedGroupId(groupId);
    setSelectedUserEmail("");
    setText("");
    setFile(null);
    setReplyTo(null);
    router.push(`/messages?groupId=${groupId}`);
  };

  const sendMessage = async () => {
    if (isSending || (!text.trim() && !file) || !currentUser) return;

    try {
      setIsSending(true);

      const uploaded = file ? await uploadToCloudinary(file) : null;

      if (selectedType === "dm" && selectedUser) {
        await addDoc(collection(db, "messages"), {
          chatId: selectedChatId,
          sender: currentUser,
          receiver: selectedUser.email,
          text: text.trim(),
          fileUrl: uploaded?.fileUrl || "",
          fileName: uploaded?.fileName || "",
          readBy: [currentUser],
          deleted: false,
          pinned: false,
          announcement: false,
          reactions: {},
          replyTo: replyTo || null,
          createdAt: serverTimestamp(),
        });

        await createNotification({
          userEmail: selectedUser.email,
          title: "New message",
          message: text.trim() || uploaded?.fileName || "New file",
          type: "message",
          link: "/messages",
        });
      }

      if (selectedType === "group" && selectedGroup) {
        await addDoc(collection(db, "groups", selectedGroup.id, "messages"), {
          sender: currentUser,
          text: text.trim(),
          fileUrl: uploaded?.fileUrl || "",
          fileName: uploaded?.fileName || "",
          readBy: [currentUser],
          deleted: false,
          pinned: false,
          announcement: announcementMode,
          reactions: {},
          replyTo: replyTo || null,
          createdAt: serverTimestamp(),
        });

        const mentionedUsers = extractMentions(
  text.trim(),
  selectedGroup.members,
  allUsers // ✅ ADD THIS
).filter((email) => email !== currentUser);

        if (mentionedUsers.length > 0) {
          await notifyMany(mentionedUsers, {
            title: `You were mentioned in ${selectedGroup.name}`,
            message: text.trim(),
            type: "group",
            link: `/messages?groupId=${selectedGroup.id}`,
          });
        } else {
          await notifyMany(
            selectedGroup.members.filter((email) => email !== currentUser),
            {
              title: selectedGroup.name,
              message: text.trim() || uploaded?.fileName || "New group message",
              type: "group",
              link: `/messages?groupId=${selectedGroup.id}`,
            }
          );
        }
      }

      setText("");
      setFile(null);
      setReplyTo(null);
      setAnnouncementMode(false);
    } catch (err: any) {
      alert(err?.message || "Message failed.");
    } finally {
      setIsSending(false);
    }
  };

  const reactToMessage = async (messageId: string, emoji: string) => {
    if (!currentUser) return;

    const msg = activeMessages.find((m) => m.id === messageId);
    if (!msg) return;

    const current = msg.reactions || {};
    const users = current[emoji] || [];

    const updatedUsers = users.includes(currentUser)
      ? users.filter((u) => u !== currentUser)
      : [...users, currentUser];

    const updatedReactions = {
      ...current,
      [emoji]: updatedUsers,
    };

    if (selectedType === "dm") {
      await updateDoc(doc(db, "messages", messageId), {
        reactions: updatedReactions,
      });
    }

    if (selectedType === "group" && selectedGroup) {
      await updateDoc(doc(db, "groups", selectedGroup.id, "messages", messageId), {
        reactions: updatedReactions,
      });
    }
  };

  const startReply = (msg: DMMessage | GroupMessage) => {
    setReplyTo({
      messageId: msg.id,
      sender: msg.sender,
      text: msg.text || msg.fileName || "File",
    });
  };

  return (
    <SeftonShell
      currentUser={currentUser}
      active={"messages" as any}
      title="Inbox"
      subtitle="Direct messages and class groups for Sefton Scholar."
    >
      <div style={layout}>
        <ConversationSidebar
          users={filteredUsers}
          groups={filteredGroups}
          selectedUser={selectedUserEmail}
          selectedGroup={selectedGroupId}
          onSelectUser={openUser}
          onSelectGroup={openGroup}
          search={conversationSearch}
          setSearch={setConversationSearch}
          showUnreadOnly={showUnreadOnly}
          setShowUnreadOnly={setShowUnreadOnly}
        />

        <div style={chatArea}>
          {!selectedType ? (
            <div style={emptyState}>
              <div>
                <h2>Select a conversation</h2>
                <p>Choose a direct message or class group from the sidebar.</p>
              </div>
            </div>
          ) : (
            <>
              <ChatHeader
                selectedUser={selectedUserEmail}
                selectedGroup={selectedGroupId}
                users={allowedUsers}
                groups={groups}
                currentUser={currentUser}
                onOpenFiles={() => setShowFilesPanel(true)}
                onToggleAnnouncements={() =>
                  setAnnouncementMode((prev) => !prev)
                }
                isAnnouncementMode={announcementMode}
              />

              <div style={messagesWrap}>
                <MessageBox
                  messages={activeMessages}
                  currentUser={currentUser}
                  users={allUsers}  
                  onReact={reactToMessage}
                  onReply={startReply}
                />
              </div>

              {typingUsers.length > 0 && (
                <div style={typingPreviewWrap}>
                  {typingUsers.map((user) => (
                    <div key={user.email} style={typingPreviewItem}>
                      {user.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt={user.name || user.email}
                          style={typingAvatar}
                        />
                      ) : (
                        <div style={typingAvatarFallback}>
                          {(user.name || user.email).charAt(0).toUpperCase()}
                        </div>
                      )}

                      <span>
                        <strong>{user.name || user.email}</strong>{" "}
                        is typing{user.preview ? `: ${user.preview}...` : "..."}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <MessageInput
                text={text}
                setText={handleTyping}
                file={file}
                setFile={setFile}
                sendMessage={sendMessage}
                isSending={isSending}
                announcementMode={announcementMode}
                replyTo={replyTo}
                clearReply={() => setReplyTo(null)}
              />
            </>
          )}
        </div>

        {showFilesPanel && (
          <SharedFilesPanel
            files={sharedFiles}
            onClose={() => setShowFilesPanel(false)}
          />
        )}
      </div>
    </SeftonShell>
  );
}

function getMessageTime(value: any) {
  if (!value) return 0;
  if (value.toMillis) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  return 0;
}

const layout: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "320px minmax(0, 1fr)",
  height: "calc(100vh - 210px)",
  minHeight: "620px",
  background: "white",
  border: "1px solid #e5e7eb",
  borderRadius: "22px",
  overflow: "hidden",
  boxShadow: "0 24px 70px rgba(15,23,42,0.08)",
};

const chatArea: React.CSSProperties = {
  minWidth: 0,
  minHeight: 0,
  height: "100%",
  display: "flex",
  flexDirection: "column",
  background: "#f8fafc",
};

const messagesWrap: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflowY: "auto",
  overflowX: "hidden",
};

const emptyState: React.CSSProperties = {
  flex: 1,
  display: "grid",
  placeItems: "center",
  textAlign: "center",
  color: "#64748b",
};

const typingPreviewWrap: React.CSSProperties = {
  padding: "8px 22px",
  display: "grid",
  gap: "6px",
  background: "#f8fafc",
};

const typingPreviewItem: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "#64748b",
  fontSize: "13px",
};

const typingAvatar: React.CSSProperties = {
  width: "24px",
  height: "24px",
  borderRadius: "999px",
  objectFit: "cover",
};

const typingAvatarFallback: React.CSSProperties = {
  width: "24px",
  height: "24px",
  borderRadius: "999px",
  background: "#dbeafe",
  color: "#1d4ed8",
  display: "grid",
  placeItems: "center",
  fontSize: "11px",
  fontWeight: 900,
};

export default function MessagesPage() {
  return (
    <Suspense fallback={<div style={{ padding: 40 }}>Loading messages...</div>}>
      <MessagesPageContent />
    </Suspense>
  );
}