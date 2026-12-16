"use client";

import { useState } from "react";

export function DeleteMyData() {
  const [state, setState] = useState<"idle" | "confirm" | "busy" | "done" | "error">("idle");
  const run = async () => {
    setState("busy");
    try {
      const res = await fetch("/api/me", { method: "DELETE" });
      if (!res.ok) throw new Error(String(res.status));
      try {
        for (const k of Object.keys(localStorage)) if (k.startsWith("knack:")) localStorage.removeItem(k);
      } catch {}
      setState("done");
    } catch {
      setState("error");
    }
  };
  if (state === "done") return <p className="mt-3 font-semibold text-[var(--ink)]">Done. Everything tied to your player id was deleted. Reloading gives you a fresh id.</p>;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      {state === "confirm" ? (
        <>
          <button className="btn" onClick={run}>Yes, delete everything</button>
          <button className="btn btn-ghost" onClick={() => setState("idle")}>Cancel</button>
        </>
      ) : (
        <button className="btn btn-ghost" onClick={() => setState("confirm")} disabled={state === "busy"}>
          {state === "busy" ? "Deleting…" : "Delete my data"}
        </button>
      )}
      {state === "error" && <span className="text-[14px] text-[#C2410C]">That did not work. Please try again.</span>}
    </div>
  );
}
