/**
 * Round types (ready · set · go modifiers) the player has already confirmed once.
 * A new one waits for a tap on "Got it" so there is time to read it; known ones run on
 * their own. Stored per device; "*" in the list marks every type as known (e2e tests).
 */
const KEY = "knack:mods";

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function isKnownModifier(key: string): boolean {
  const list = read();
  return list.includes("*") || list.includes(key);
}

export function markModifierKnown(key: string) {
  try {
    const list = read();
    if (!list.includes(key)) localStorage.setItem(KEY, JSON.stringify([...list, key]));
  } catch {}
}
