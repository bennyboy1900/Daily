/** The measure that counts for an object in "difference" v4 (size it up). */
export type SizeDim = "height" | "length" | "width" | "diameter";

/** One catalogue entry (scripts/difference/sizeup.mjs). */
export interface SizeupObject {
  id: string;
  name: string;
  /** Phosphor icon traced into SIZEUP_RINGS, or "circle" / "box" drawn by the game. */
  icon: string;
  dim: SizeDim;
  /** Real size of `dim` in centimetres. */
  cm: number;
  /** Real width / height of the side shown; the outline is stretched to it. */
  ar?: number;
  /** Outline axis of `dim` when it is not the usual one (planes from above: length is "y"). */
  axis?: "x" | "y";
  /** Good as the fixed reference: familiar and exactly defined. */
  ref?: boolean;
  src: string;
  note: string;
}

/** What a round shows of an object. The target's cm, src and note stay on the server until answered. */
export type SizeupItem = Omit<SizeupObject, "ref" | "cm" | "src" | "note"> & { cm?: number; src?: string; note?: string };

export interface SizeupChallenge {
  v: 4;
  ref: SizeupItem & { cm: number };
  target: SizeupItem;
  /** Guess range for the target, in cm of its `dim` (log scale between them). */
  lo: number;
  hi: number;
}

export interface SizeupAnswer {
  cm: number;
}

export interface SizeupDetail {
  actual: number;
  guess: number;
  /** guess / actual. */
  ratio: number;
}
