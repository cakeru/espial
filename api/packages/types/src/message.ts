export type MessageSender = "user" | "provider";

export interface Message {
  id: string;
  threadId: string;
  senderType: MessageSender;
  senderId: string;
  content: string;
  read: boolean;
  createdAt: string;
}

export interface MessageThread {
  id: string;
  userId: string;
  providerId: string;
  providerName: string;
  providerSlug: string;
  unreadCount: number;
  lastMessage: string | null;
  lastMessageAt: string | null;
  messages?: Message[];
}
