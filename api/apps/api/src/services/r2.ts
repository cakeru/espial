import { AwsClient } from "aws4fetch";
import { env } from "../config";

function getClient() {
  if (!env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY) {
    throw new Error("R2 credentials not configured");
  }
  return new AwsClient({
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    service: "s3",
    region: "auto",
  });
}

export async function getPresignedUploadUrl(key: string, expiresInSeconds = 600) {
  const client = getClient();
  const url = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}/${key}`;

  const signed = await client.sign(
    new Request(url, { method: "PUT" }),
    { aws: { signQuery: true } }
  );

  return {
    uploadUrl: signed.url,
    fileUrl: `${env.R2_PUBLIC_URL}/${key}`,
  };
}
