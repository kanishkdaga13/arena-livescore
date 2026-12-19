import type { ScoringTemplate } from "../scoring/types";

/** Minutes to allow for a match when the fixture doesn't say. */
export const DEFAULT_MINUTES: Record<ScoringTemplate, number> = {
  cricket: 180, goals: 90, basketball: 60, sets: 60, tennis: 60, kabaddi: 60, race: 20, field: 60, chess: 120, lifting: 120, frames: 60, points: 60,
};
