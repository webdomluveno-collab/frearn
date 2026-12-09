import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";
function secret(name: string) {
  const value = process.env[name];
  if (!value || !/^[a-fA-F0-9]{64}$/.test(value))
    throw new Error("rewards_secrets_unavailable");
  return Buffer.from(value, "hex");
}
export function normalizeKey(key: string) {
  const clean = key.trim().toUpperCase();
  if (!/^[A-Z0-9]{5}(?:-[A-Z0-9]{5}){2,4}$/.test(clean))
    throw new Error("invalid_key_format");
  return clean;
}
export function encryptKey(key: string) {
  const clean = normalizeKey(key),
    iv = randomBytes(12);
  const cipher = createCipheriv(
    "aes-256-gcm",
    secret("WEEKLY_REWARDS_ENCRYPTION_KEY"),
    iv,
  );
  cipher.setAAD(Buffer.from("freearn-weekly-rewards:v1"));
  const ciphertext = Buffer.concat([
    cipher.update(clean, "utf8"),
    cipher.final(),
  ]);
  return {
    fingerprint: createHmac("sha256", secret("WEEKLY_REWARDS_FINGERPRINT_KEY"))
      .update(clean)
      .digest("hex"),
    encrypted_key: [
      "v1",
      iv.toString("base64"),
      cipher.getAuthTag().toString("base64"),
      ciphertext.toString("base64"),
    ].join("."),
  };
}
export function decryptKey(encrypted: string) {
  const [version, iv, tag, data] = encrypted.split(".");
  if (version !== "v1" || !iv || !tag || !data)
    throw new Error("invalid_ciphertext");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    secret("WEEKLY_REWARDS_ENCRYPTION_KEY"),
    Buffer.from(iv, "base64"),
  );
  decipher.setAAD(Buffer.from("freearn-weekly-rewards:v1"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(data, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
