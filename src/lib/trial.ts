export const boards = [
  { name: "First light", rows: ["..D..", ".DRU.", "DLLUL", ".RRU.", "..R.."] },
  { name: "Roundabout", rows: [".RRD.", "LL.DL", "U.D.U", "UU.DL", ".URR."] },
  { name: "Switchback", rows: ["RDD.D", "L.LLL", "RRD.D", "U.RUD", "U.RUR"] },
] as const;

export const size = 5;
export const directions = {
  U: { dx: 0, dy: -1, name: "up" },
  D: { dx: 0, dy: 1, name: "down" },
  L: { dx: -1, dy: 0, name: "left" },
  R: { dx: 1, dy: 0, name: "right" },
} as const;
export type Direction = keyof typeof directions;
export interface Tile {
  id: number;
  direction: Direction;
}
export function tilesFor(rows: readonly string[]): Tile[] {
  if (rows.length !== size || rows.some((row) => row.length !== size || /[^.UDLR]/.test(row)))
    throw Error("Invalid trial board");
  const tiles = Array.from(rows.join("")).flatMap((direction, id) =>
    direction === "." ? [] : [{ id, direction: direction as Direction }],
  );
  if (!tiles.length) throw Error("Empty trial board");
  return tiles;
}

export function position(id: number) {
  return { x: id % size, y: Math.floor(id / size) };
}

export function label(tile: Tile) {
  const { x, y } = position(tile.id);
  return `${String.fromCharCode(65 + x)}${y + 1} · ${directions[tile.direction].name}`;
}

export function path(tile: Tile) {
  const { dx, dy } = directions[tile.direction];
  const { x, y } = position(tile.id);
  const route: number[] = [];
  for (
    let col = x + dx, row = y + dy;
    col >= 0 && row >= 0 && col < size && row < size;
    col += dx, row += dy
  ) {
    route.push(row * size + col);
  }
  return route;
}

export function blocker(tiles: Tile[], tile: Tile) {
  for (const id of path(tile)) {
    const occupying = tiles.find((t) => t.id === id);
    if (occupying) return occupying;
  }
  return null;
}

export function hint(tiles: Tile[]) {
  return tiles.find((tile) => !blocker(tiles, tile));
}

export function swipe(x: number, y: number): Direction | null {
  if (Math.max(Math.abs(x), Math.abs(y)) < 14) return null;
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? "R" : "L";
  return y > 0 ? "D" : "U";
}

export type Move =
  | { kind: "exit"; tile: Tile; remaining: Tile[] }
  | { kind: "blocked"; tile: Tile; obstacle: Tile }
  | { kind: "direction"; tile: Tile };

export function play(tiles: Tile[], id: number, direction: Direction | null): Move | null {
  const tile = tiles.find((t) => t.id === id);
  if (!tile) return null;
  if (direction && direction !== tile.direction) return { kind: "direction", tile };
  const obstacle = blocker(tiles, tile);
  if (obstacle) return { kind: "blocked", tile, obstacle };
  return { kind: "exit", tile, remaining: tiles.filter((t) => t.id !== id) };
}
