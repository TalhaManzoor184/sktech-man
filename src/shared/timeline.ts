import type { EpisodeProps } from "./episode";

export const LEAD_IN_SECONDS = 0.25;

export type Timeline = {
  /** Start of each beat in seconds. */
  beatStarts: number[];
  /** Start of the outro card in seconds. */
  outroStart: number;
  totalSeconds: number;
  totalFrames: number;
};

export function computeTimeline(p: Pick<EpisodeProps, "beats" | "gapSeconds" | "outroSeconds" | "fps" | "coldOpenSeconds">): Timeline {
  const beatStarts: number[] = [];
  let t = (p.coldOpenSeconds ?? 0) + LEAD_IN_SECONDS;
  p.beats.forEach((b, i) => {
    beatStarts.push(t);
    t += b.duration + (i < p.beats.length - 1 ? p.gapSeconds : 0.15);
  });
  const outroStart = t;
  const totalSeconds = t + p.outroSeconds;
  return { beatStarts, outroStart, totalSeconds, totalFrames: Math.ceil(totalSeconds * p.fps) };
}

/** The beat the cold open flashes forward to: the last "boom" reaction, else the last beat. */
export function climaxBeat(p: Pick<EpisodeProps, "beats">): number {
  for (let i = p.beats.length - 1; i >= 0; i--) if (p.beats[i].sfx === "boom") return i;
  return p.beats.length - 1;
}
