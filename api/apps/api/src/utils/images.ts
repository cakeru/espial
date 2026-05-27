import type { MultipartFile } from "@fastify/multipart";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED: Record<string, "jpg" | "png" | "webp"> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

class UploadError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function sniffMagic(buf: Buffer): "jpg" | "png" | "webp" | null {
  // JPEG starts with FF D8 FF
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  // PNG starts with 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) return "png";
  // WebP: "RIFF" ... "WEBP" at bytes 8-11
  if (
    buf.length >= 12 && buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) return "webp";
  return null;
}

/**
 * Read a multipart upload, enforce size + content-type whitelist, and verify the file's
 * actual magic bytes. Returns `{ ext, buffer }` for safe persisting.
 *
 * Throws UploadError with .status = 400 on rejection — callers translate to badRequest.
 */
export async function validateImageUpload(data: MultipartFile | undefined): Promise<{ ext: "jpg" | "png" | "webp"; buffer: Buffer }> {
  if (!data) throw new UploadError("No file provided");

  const declared = ALLOWED[data.mimetype];
  if (!declared) {
    throw new UploadError("Only JPEG, PNG, or WebP images are accepted.");
  }

  const buffer = await data.toBuffer();
  if (buffer.length > MAX_BYTES) {
    throw new UploadError("Image is larger than 5 MB. Please upload a smaller file.");
  }

  const sniffed = sniffMagic(buffer);
  // Reject mismatches: a file claiming image/png but starting with non-PNG bytes is suspicious
  // (could be a renamed executable, HTML payload, etc.).
  if (!sniffed) {
    throw new UploadError("This file isn't a valid image.");
  }
  // Allow declared jpg ↔ sniffed jpg (and webp/png matches); they should agree.
  if (sniffed !== declared) {
    throw new UploadError("File content doesn't match its declared type.");
  }

  return { ext: declared, buffer };
}

export { UploadError };
