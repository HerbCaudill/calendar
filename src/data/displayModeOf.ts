import type { DisplayMode } from "./types"

/** Get how a calendar or group shows: its chosen mode, or events for Herb's own and hidden for other people's. */
export function displayModeOf(
  /** Chosen modes by ID. */
  modes: Record<string, DisplayMode>,
  /** The calendar or group; groups have no kind. */
  source: { id: string; kind?: "mine" | "person" },
): DisplayMode {
  return modes[source.id] ?? (source.kind === "person" ? "hidden" : "detailed")
}
