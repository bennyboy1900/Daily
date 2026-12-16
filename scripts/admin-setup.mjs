#!/usr/bin/env node
/**
 * Creates the Content Studio password and its scrypt hash.
 *
 *   npm run admin:setup            → random strong password
 *   npm run admin:setup -- "mine"  → hash your own password (min. 12 characters)
 *
 * Shows both once. Put ONLY the hash into ADMIN_PASSWORD_HASH (Vercel → Settings →
 * Environment Variables, or .env.local). Keep the password in a password manager.
 */
import { randomBytes, scrypt } from "node:crypto";

const N = 2 ** 15, r = 8, p = 1;
const own = process.argv[2];
const password = own ?? randomBytes(18).toString("base64url");
if (password.length < 12) {
  console.error("Use at least 12 characters.");
  process.exit(1);
}
const salt = randomBytes(16);
scrypt(password, salt, 64, { N, r, p, maxmem: 256 * N * r }, (err, key) => {
  if (err) throw err;
  const hash = `scrypt$${N}$${r}$${p}$${salt.toString("base64url")}$${key.toString("base64url")}`;
  console.log("\nContent Studio credentials (shown once)\n");
  if (!own) console.log(`  Password:            ${password}`);
  console.log(`  ADMIN_PASSWORD_HASH=${hash}\n`);
  console.log("Keep the password in a password manager. Set only the hash as an environment variable.");
});
