import { describe, expect, it } from 'vitest';
import { clusterPoints, CLUSTER_PX } from '../src/map/cluster.ts';

const at = (item: string, x: number, y: number) => ({ item, x, y });
const ids = (groups: { members: string[] }[]) => groups.map((g) => [...g.members].sort().join('+')).sort();

describe('map pins that overlap merge into a count bubble', () => {
  it('merges pins closer than a pin is wide and leaves the rest alone', () => {
    const groups = clusterPoints([at('whistler', 100, 100), at('blackcomb', 110, 104), at('taylor', 96, 120), at('heather', 300, 100)], CLUSTER_PX);
    expect(ids(groups)).toEqual(['blackcomb+taylor+whistler', 'heather']);
    const bubble = groups.find((g) => g.members.length === 3)!;
    expect(bubble.x).toBeCloseTo(102);
    expect(bubble.y).toBeCloseTo(108);
  });

  it('merges the closest pair first and stops once nothing overlaps', () => {
    // A and B are 24 px apart, B and C 30: A and B merge at 12, which leaves C 42 px from the bubble.
    expect(ids(clusterPoints([at('a', 0, 0), at('b', 24, 0), at('c', 54, 0)], CLUSTER_PX))).toEqual(['a+b', 'c']);
  });

  it('keeps the selected meadow as its own pin', () => {
    const groups = clusterPoints([at('mits', 0, 0), at('trophy', 10, 0), at('rogers', 12, 6)], CLUSTER_PX, (id) => id === 'mits');
    expect(ids(groups)).toEqual(['mits', 'rogers+trophy']);
  });

  it('leaves pins that just touch apart', () => {
    expect(ids(clusterPoints([at('a', 0, 0), at('b', CLUSTER_PX, 0)], CLUSTER_PX))).toEqual(['a', 'b']);
  });
});
