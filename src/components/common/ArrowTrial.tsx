import { ArrowUpRight, Lightbulb, RotateCcw } from "lucide-react";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  boards,
  type Direction,
  directions,
  hint,
  label,
  type Move,
  path,
  play,
  position,
  size,
  swipe,
  type Tile,
  tilesFor,
} from "@/lib/trial";
import { markTrial } from "@/lib/trial-events";
import "./arrow-trial.css";

const cells = Array.from({ length: size * size }, (_, id) => id);
const layouts = boards.map((board) => tilesFor(board.rows));

function Arrow() {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path
        d="M24 39V10M10.5 23.5 24 10l13.5 13.5"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type Feedback = Move | { kind: "hint"; tile: Tile };

function message(note: Feedback | null, left: number) {
  if (!note) return "Tap an arrow or swipe it along a clear path.";
  if (note.kind === "hint") return `Try ${label(note.tile)}. The way is clear.`;
  if (note.kind === "blocked") return `${label(note.obstacle)} is in the way. Clear it first.`;
  if (note.kind === "direction")
    return `Follow the arrow. Swipe ${directions[note.tile.direction].name}.`;
  if (!left) return "All clear!";
  return left === 1 ? "One last arrow!" : `${left} left. Find another open path.`;
}

export function ArrowTrial({ store, artwork }: { store: string; artwork: () => void }) {
  const [board, setBoard] = useState(0);
  const [tiles, setTiles] = useState(layouts[0]);
  const [note, setNote] = useState<Feedback | null>(null);
  const [hints, setHints] = useState(0);
  const [started, setStarted] = useState(false);
  const [ready, setReady] = useState(false);
  const gesture = useRef<{ pointer: number; x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const region = useRef<HTMLDivElement>(null);
  const focusNext = useRef<number | null>(null);
  const receipt = useRef<HTMLHeadingElement>(null);
  const left = tiles.length;
  const total = layouts[board].length;
  const level = boards[board];
  const highlight = note?.kind === "hint" || note?.kind === "blocked" ? path(note.tile) : [];
  const obstacle = note?.kind === "blocked" ? note.obstacle.id : null;

  useEffect(() => setReady(true), []);
  useEffect(() => {
    if (!left) receipt.current?.focus({ preventScroll: true });
    else if (focusNext.current !== null)
      region.current
        ?.querySelector<HTMLButtonElement>(`[data-tile="${focusNext.current}"]`)
        ?.focus({ preventScroll: true });
    focusNext.current = null;
  }, [tiles, left, note]);

  function reset(index: number) {
    setBoard(index);
    setTiles([...layouts[index]]);
    setNote(null);
    setHints(0);
    setStarted(false);
    gesture.current = null;
    swiped.current = false;
    focusNext.current = layouts[index][0].id;
  }

  function attempt(id: number, direction: Direction | null, keyboard: boolean) {
    const move = play(tiles, id, direction);
    if (!move) return;
    if (!started) {
      markTrial("start", board);
      setStarted(true);
    }
    setNote(move);
    if (move.kind !== "exit") return;
    const rest = move.remaining;
    setTiles(rest);
    if (!rest.length) markTrial("clear", board);
    else if (keyboard) focusNext.current = (rest.find((t) => t.id > id) ?? rest[0]).id;
  }

  function begin(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    gesture.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
    swiped.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function end(event: PointerEvent<HTMLButtonElement>, id: number) {
    const start = gesture.current;
    if (!start || start.pointer !== event.pointerId) return;
    gesture.current = null;
    const direction = swipe(event.clientX - start.x, event.clientY - start.y);
    if (direction) {
      swiped.current = true;
      attempt(id, direction, false);
    }
  }
  function suggest() {
    const next = hint(tiles);
    if (!next) return;
    focusNext.current = next.id;
    setHints((n) => n + 1);
    setNote({ kind: "hint", tile: next });
  }

  return (
    <section className="arrow-trial" aria-label="Arrow Out web puzzle" data-board={board}>
      <div className="arrow-trial__head">
        <div>
          <span>
            Board 0{board + 1} / 0{boards.length}
          </span>
          <h2>{level.name}</h2>
        </div>
        <div className="arrow-trial__tools">
          <button type="button" disabled={!left || !ready} onClick={suggest} aria-label="Hint">
            <Lightbulb aria-hidden="true" size={17} />
            Hint
          </button>
          <button
            type="button"
            disabled={!ready}
            onClick={() => reset(board)}
            aria-label="Restart this board"
          >
            <RotateCcw aria-hidden="true" size={17} />
          </button>
        </div>
      </div>
      <div
        className="arrow-trial__track"
        role="progressbar"
        aria-label="Arrows cleared"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={total - left}
      >
        <i style={{ width: `${(100 * (total - left)) / total}%` }} />
      </div>
      <div
        className="arrow-trial__message"
        role="status"
        data-warn={note?.kind === "blocked" || note?.kind === "direction"}
      >
        {message(note, left)}
      </div>
      <noscript>
        <a href="/games/arrow-out">Explore Arrow Out without playing the web puzzle →</a>
      </noscript>
      <div className="arrow-trial__board" ref={region}>
        {left > 0 ? (
          cells.map((id) => {
            const tile = tiles.find((t) => t.id === id);
            const selected = note?.tile.id === id;
            const arrow = tile ?? (selected && note?.kind === "exit" ? note.tile : null);
            const { x, y } = position(id);
            const onRoute =
              highlight.includes(id) &&
              (obstacle === null || highlight.indexOf(id) < highlight.indexOf(obstacle));
            return (
              <div
                className="arrow-trial__cell"
                key={id}
                data-route={onRoute || undefined}
                data-direction={arrow?.direction}
              >
                {tile && (
                  <button
                    type="button"
                    className="arrow-trial__tile"
                    disabled={!ready}
                    data-tile={tile.id}
                    aria-label={`${label(tile)}, column ${x + 1}, row ${y + 1}`}
                    data-feedback={obstacle === id ? "obstacle" : selected ? note?.kind : undefined}
                    onPointerDown={begin}
                    onPointerCancel={(e) => {
                      if (gesture.current?.pointer === e.pointerId) gesture.current = null;
                    }}
                    onPointerUp={(e) => end(e, id)}
                    onClick={(e) => {
                      if (e.detail === 0 || !swiped.current) attempt(tile.id, null, e.detail === 0);
                      swiped.current = false;
                    }}
                  >
                    <Arrow />
                  </button>
                )}
                {!tile && arrow && (
                  <span className="arrow-trial__tile arrow-trial__flight" aria-hidden="true">
                    <Arrow />
                  </span>
                )}
              </div>
            );
          })
        ) : (
          <div className="arrow-trial__win">
            <div className="arrow-trial__medal" aria-hidden="true">
              <Arrow />
            </div>
            <h3 tabIndex={-1} ref={receipt}>
              {board === boards.length - 1 ? "All three clear!" : "All clear!"}
            </h3>
            <p>
              {total} arrows · {hints === 0 ? "No hints" : `${hints} hint${hints === 1 ? "" : "s"}`}
            </p>
            <a
              href={store}
              onClick={() => markTrial("store_open", board)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Arrow Out on Google Play <ArrowUpRight size={17} aria-hidden="true" />
            </a>
            <button type="button" onClick={() => reset((board + 1) % boards.length)}>
              {board === boards.length - 1 ? "Play again" : "Next board"} →
            </button>
          </div>
        )}
      </div>
      <div className="arrow-trial__foot">
        <Link to="/games/arrow-out">
          Arrow Out <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
        <button type="button" onClick={artwork}>
          View artwork
        </button>
      </div>
    </section>
  );
}
