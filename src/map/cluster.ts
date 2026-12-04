/**
 * Pins too close to tell apart merge into a count bubble (the map boards' bubble: a number in a 36 px circle).
 * Clustering is in screen pixels, so it depends only on the zoom.
 */

/**
 * Pins closer than this merge. A pin is 48 px across, so pins this far apart overlap by a third at most and both
 * stay easy to see and pick; closer than this, one hides most of the other.
 */
export const CLUSTER_PX = 32;

/** From this zoom every pin stands on its own. The closest two meadows are 6.6 km apart, about 80 px at zoom 10. */
export const NO_CLUSTER_ZOOM = 12;

export interface Placed<T> {
  item: T;
  x: number;
  y: number;
}

export interface Group<T> {
  members: T[];
  /** Where the group stands: the mean of its members' points. */
  x: number;
  y: number;
}

/**
 * Merges the closest two groups while any two are closer than `radius`, each group standing at the mean of its
 * members' points. Items `alone` marks (the selected meadow) never merge, so they always show as themselves.
 */
export function clusterPoints<T>(points: Placed<T>[], radius: number, alone: (item: T) => boolean = () => false): Group<T>[] {
  const groups = points.map((p) => ({ members: [p], x: p.x, y: p.y, fixed: alone(p.item) }));
  const limit = radius * radius;
  for (;;) {
    let a = -1;
    let b = -1;
    let best = limit;
    for (let i = 0; i < groups.length; i++) {
      if (groups[i]!.fixed) continue;
      for (let j = i + 1; j < groups.length; j++) {
        if (groups[j]!.fixed) continue;
        const dx = groups[i]!.x - groups[j]!.x;
        const dy = groups[i]!.y - groups[j]!.y;
        const d = dx * dx + dy * dy;
        if (d < best) {
          best = d;
          a = i;
          b = j;
        }
      }
    }
    if (a < 0) break;
    const members = [...groups[a]!.members, ...groups[b]!.members];
    groups[a] = {
      members,
      x: members.reduce((s, p) => s + p.x, 0) / members.length,
      y: members.reduce((s, p) => s + p.y, 0) / members.length,
      fixed: false,
    };
    groups.splice(b, 1);
  }
  return groups.map((g) => ({ members: g.members.map((p) => p.item), x: g.x, y: g.y }));
}
