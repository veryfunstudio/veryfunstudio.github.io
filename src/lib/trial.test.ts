import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { blocker, boards, hint, path, play, swipe, type Tile, tilesFor } from "./trial.ts";

describe("Arrow Out web trials", () => {
  it("every legal path through each board finishes, even when moves can be taken in any order", () => {
    assert.equal(new Set(boards.map((b) => b.name)).size, 3);
    const depths: number[] = [];
    for (const [index, board] of boards.entries()) {
      const visited = new Set<string>();
      function explore(tiles: Tile[]) {
        const key = tiles.map((t) => t.id).join(",");
        if (visited.has(key) || !tiles.length) return;
        visited.add(key);
        const suggestion = hint(tiles);
        assert.ok(suggestion, board.name + " got stuck at " + key);
        for (const tile of tiles) {
          const next = play(tiles, tile.id, tile.direction);
          assert.ok(next);
          if (next.kind === "exit") {
            assert.equal(next.remaining.length, tiles.length - 1);
            assert.equal(play(next.remaining, tile.id, null), null);
            explore(next.remaining);
          } else {
            assert.equal(next.kind, "blocked");
            assert.notEqual(tile.id, suggestion.id);
            assert.ok(path(tile).includes(next.obstacle.id));
          }
        }
      }
      const start = tilesFor(board.rows);
      assert.equal(start.length, [13, 17, 20][index]);
      explore(start);
      let left = start;
      let depth = 0;
      while (left.length) {
        const blocked = left.filter((t) => blocker(left, t));
        assert.ok(blocked.length < left.length);
        left = blocked;
        depth++;
      }
      depths.push(depth);
    }
    assert.deepEqual(depths, [6, 8, 12]);
  });

  it("skips empty cells, stops at the first blocker and never wraps at an edge", () => {
    const tiles = tilesFor(["R..L.", ".U.U.", ".R..R", "...U.", "....."]);
    assert.equal(blocker(tiles, tiles[0])?.id, 3);
    assert.equal(blocker(tiles, tiles.at(-1)!)?.id, 8);
    assert.deepEqual(path(tiles.find((t) => t.id === 14)!), []);
    assert.equal(play(tiles, 14, "L")?.kind, "direction");
    assert.equal(play(tiles, 14, "R")?.kind, "exit");
    assert.equal(play(tiles, 14, null)?.kind, "exit");
    assert.equal(play(tiles, -1, null), null);
    assert.equal(hint(tilesFor(["R...L", ".....", ".....", ".....", "....."])), undefined);
    assert.throws(() => tilesFor(["..U"]));
    assert.throws(() => tilesFor(Array(5).fill(".....")));
    assert.throws(() => tilesFor(Array(5).fill("....X")));
  });

  it("distinguishes small tap drift from horizontal and vertical flicks", () => {
    assert.equal(swipe(12, -10), null);
    assert.equal(swipe(14, 1), "R");
    assert.equal(swipe(-15, 12), "L");
    assert.equal(swipe(6, -21), "U");
    assert.equal(swipe(8, 15), "D");
  });
});
