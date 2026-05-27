import fs from "fs";
import path from "path";
import { env } from "../config";

export const UPLOADS_DIR = path.join(process.cwd(), "uploads");

export function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

export function uploadsUrl(key: string) {
  return `${env.APP_BASE_URL}/media/${key}`;
}

export async function saveFile(key: string, buffer: Buffer): Promise<string> {
  const dest = path.join(UPLOADS_DIR, key);
  ensureDir(path.dirname(dest));
  await fs.promises.writeFile(dest, buffer);
  return uploadsUrl(key);
}

export async function deleteFileByUrl(url: string): Promise<void> {
  const prefix = `${env.APP_BASE_URL}/media/`;
  if (!url.startsWith(prefix)) return;
  const key = url.slice(prefix.length);
  const full = path.join(UPLOADS_DIR, key);
  // Resolve and verify the path stays within UPLOADS_DIR to defend against traversal
  const resolved = path.resolve(full);
  if (!resolved.startsWith(path.resolve(UPLOADS_DIR) + path.sep)) return;
  await fs.promises.unlink(resolved).catch(() => {});
}
