"use client";

/**
 * Client registry. Each game's play/result UI is code-split and loaded on demand,
 * so the home page never ships game engines.
 */
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { GameId } from "./types";
import type { PlayProps, ResultProps } from "./ui-types";

const Loading = () => <div className="absolute inset-0 shimmer" />;

type AnyPlay = ComponentType<PlayProps<never, never>>;
type AnyResult = ComponentType<ResultProps<never, never, never>>;

function lazyGame(load: () => Promise<{ Play: unknown; Result: unknown; Mini: unknown; Line?: unknown; Detail?: unknown }>, line = false, detail = false) {
  return {
    Play: dynamic(() => load().then((m) => m.Play as AnyPlay), { ssr: false, loading: Loading }) as AnyPlay,
    Result: dynamic(() => load().then((m) => m.Result as AnyResult), { ssr: false, loading: Loading }) as AnyResult,
    Mini: dynamic(() => load().then((m) => m.Mini as AnyResult), { ssr: false }) as AnyResult,
    /** Optional row for the final recap (a game whose rounds read better as a list). */
    Line: line ? (dynamic(() => load().then((m) => m.Line as AnyResult), { ssr: false }) as AnyResult) : null,
    /** Optional page for the final recap's round sheet, instead of repeating the round's reveal. */
    Detail: detail ? (dynamic(() => load().then((m) => m.Detail as AnyResult), { ssr: false }) as AnyResult) : null,
    preload: () => void load(),
  };
}

export const GAME_UI: Record<GameId, ReturnType<typeof lazyGame>> = {
  color: lazyGame(() => import("./color/ui")),
  time: lazyGame(() => import("./time/ui")),
  pattern: lazyGame(() => import("./pattern/ui")),
  dots: lazyGame(() => import("./dots/ui")),
  flash: lazyGame(() => import("./flash/ui")),
  spot: lazyGame(() => import("./spot/ui")),
  speed: lazyGame(() => import("./speed/ui")),
  ratio: lazyGame(() => import("./ratio/ui")),
  difference: lazyGame(() => import("./difference/ui")),
  price: lazyGame(() => import("./price/ui"), true),
  match: lazyGame(() => import("./match/ui"), true),
  when: lazyGame(() => import("./when/ui")),
  higher: lazyGame(() => import("./higher/ui")),
  lean: lazyGame(() => import("./lean/ui"), true, true),
  trend: lazyGame(() => import("./trend/ui")),
  bars: lazyGame(() => import("./bars/ui")),
  slice: lazyGame(() => import("./slice/ui")),
  percent: lazyGame(() => import("./percent/ui")),
  country: lazyGame(() => import("./country/ui")),
  flags: lazyGame(() => import("./flags/ui")),
  scale: lazyGame(() => import("./scale/ui")),
  versus: lazyGame(() => import("./versus/ui")),
  mystery: lazyGame(() => import("./mystery/ui")),
  rankings: lazyGame(() => import("./rankings/ui")),
  where: lazyGame(() => import("./where/ui"), true),
};
