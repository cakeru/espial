import crypto from "crypto";

export interface DevMessage {
  id: string;
  type: "email" | "sms";
  to: string;
  subject?: string;
  body: string;
  htmlBody?: string;
  createdAt: string;
}

const messages: DevMessage[] = [];

export function addDevMessage(msg: Omit<DevMessage, "id" | "createdAt">) {
  messages.unshift({ ...msg, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
  if (messages.length > 50) messages.pop();
}

export function getDevMessages(): DevMessage[] {
  return [...messages];
}

export function clearDevMessages() {
  messages.length = 0;
}
