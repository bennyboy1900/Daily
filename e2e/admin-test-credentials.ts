/**
 * Throwaway credentials for the end-to-end tests only. The hash is derived at test
 * start and passed to the local test server; nothing here works anywhere else.
 */
import { randomBytes, scryptSync } from "node:crypto";

export const ADMIN_TEST_PASSWORD = "e2e-only-password-not-used-anywhere";

export function testHash(): string {
  const N = 2 ** 14, r = 8, p = 1;
  const salt = randomBytes(16);
  const key = scryptSync(ADMIN_TEST_PASSWORD, salt, 64, { N, r, p, maxmem: 256 * N * r });
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}
