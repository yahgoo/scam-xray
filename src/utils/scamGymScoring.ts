import type { GymScoreBreakdown, GymTap, RedFlag } from '../types/scam';

/**
 * Scores a user's taps (normalized 0-1000 coordinates) against hidden Scam Gym red-flag boxes.
 * Allows a small forgiving margin (~22/1000 units) around each bounding box for finger/mouse accuracy.
 */
export function scoreGymTaps(
  taps: GymTap[],
  flags: RedFlag[],
  margin = 22
): GymScoreBreakdown {
  const targetFlags = flags.filter((f) => Boolean(f.box_2d));
  if (targetFlags.length === 0) {
    return {
      score: 0,
      hits: [],
      missed: [],
      falseAlarms: taps.length,
      gradeLabel: 'No target boxes available',
    };
  }

  const hitSet = new Set<number>();
  let falseAlarms = 0;

  for (const tap of taps) {
    let matchedAny = false;
    for (const flag of targetFlags) {
      const [ymin, xmin, ymax, xmax] = flag.box_2d!;
      const inside =
        tap.y >= ymin - margin &&
        tap.y <= ymax + margin &&
        tap.x >= xmin - margin &&
        tap.x <= xmax + margin;

      if (inside) {
        hitSet.add(flag.id);
        matchedAny = true;
      }
    }
    if (!matchedAny) {
      falseAlarms++;
    }
  }

  const hits = targetFlags
    .filter((f) => hitSet.has(f.id))
    .map((f) => f.id);
  const missed = targetFlags
    .filter((f) => !hitSet.has(f.id))
    .map((f) => f.id);

  const recallRatio = hits.length / targetFlags.length;
  const penalty = Math.min(30, falseAlarms * 10);
  const rawScore = Math.round(recallRatio * 100 - penalty);
  const score = Math.max(0, Math.min(100, rawScore));

  const gradeLabel =
    score >= 85
      ? 'Eagle Eye — spotted nearly every trap'
      : score >= 60
        ? 'Sharp Spotter — caught the main hooks'
        : 'Needs Practice — review the missed boxes';

  return {
    score,
    hits,
    missed,
    falseAlarms,
    gradeLabel,
  };
}
