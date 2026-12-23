"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "framer-motion";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Hand from "@/components/Hand";
import { scatter, SECTIONS, type Piece } from "@/utils/pieces";

export type Phase = "idle" | "reading" | "gathering";

type Props = {
  phase: Phase;
  link: string;
  /** Where the link field sat when it was submitted. */
  from: DOMRect | null;
  pieces: Piece[];
  /** The CV has been written, so the hands can finish. */
  ready: boolean;
  onGathered: () => void;
};

const PILL = { rest: 260, squeezed: 132 };
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type HandValues = { x: MotionValue<number>; y: MotionValue<number>; rotate: MotionValue<number> };

function useHand(): HandValues {
  return { x: useMotionValue(-100), y: useMotionValue(-100), rotate: useMotionValue(0) };
}

export default function Stage({ phase, link, from, pieces, ready, onGathered }: Props) {
  const reduced = useReducedMotion();
  const sheet = useRef<HTMLDivElement>(null);
  const linkText = useRef<HTMLSpanElement>(null);
  const chips = useRef<(HTMLSpanElement | null)[]>([]);
  const rows = useRef<(HTMLLIElement | null)[]>([]);
  const readyRef = useRef(ready);
  readyRef.current = ready;
  const gatheredRef = useRef(onGathered);
  gatheredRef.current = onGathered;

  const [placed, setPlaced] = useState<Set<number>>(new Set());
  const [closed, setClosed] = useState([false, false]);
  const close = (i: number, value: boolean) => setClosed((now) => now.map((v, j) => (j === i ? value : v)));

  const left = useHand();
  const right = useHand();
  const sheetY = useMotionValue(2000);
  const pillX = useMotionValue(0);
  const pillY = useMotionValue(0);
  const pillW = useMotionValue(PILL.rest);
  const pillScale = useMotionValue(0);
  const textWidth = useRef(1);
  const textScale = useTransform(pillW, (w) => Math.min(1, Math.max(0, w - 36) / textWidth.current));

  // Idle: the hands hold the blank sheet up from below the fold.
  const rest = useCallback(() => {
    const el = sheet.current;
    if (!el) return;
    const { innerWidth: w, innerHeight: h } = window;
    const top = Math.max(h * 0.72, 500);
    const half = el.offsetWidth / 2;
    const y = top - (h - el.offsetHeight) / 2;
    const move = { type: "spring", stiffness: 90, damping: 18 } as const;
    const runs = [
      animate(sheetY, y, move),
      animate(left.x, w / 2 - half, move),
      animate(right.x, w / 2 + half, move),
      animate(left.y, top + 44, move),
      animate(right.y, top + 44, move),
      animate(left.rotate, 14, move),
      animate(right.rotate, -14, move),
    ];
    setClosed([true, true]);
    return () => runs.forEach((run) => run.stop());
  }, [left.rotate, left.x, left.y, right.rotate, right.x, right.y, sheetY]);

  useLayoutEffect(() => {
    if (phase !== "idle") return;
    setPlaced(new Set());
    pillScale.set(0);
    let stop = rest();
    const onResize = () => {
      stop?.();
      stop = rest();
    };
    window.addEventListener("resize", onResize);
    return () => {
      stop?.();
      window.removeEventListener("resize", onResize);
    };
  }, [phase, rest, pillScale]);

  // Reading: the link moves to the middle and the hands press it smaller and smaller.
  useEffect(() => {
    if (phase !== "reading") return;
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    textWidth.current = linkText.current?.offsetWidth || 1;
    setClosed([false, false]);

    pillX.set(from ? from.left + from.width / 2 : cx);
    pillY.set(from ? from.top + from.height / 2 : cy);
    pillW.set(from?.width ?? PILL.rest);
    pillScale.set(1);

    const enter = { duration: 0.7, ease: [0.3, 0, 0.1, 1] } as const;
    const runs = [
      animate(sheetY, 0, { duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }),
      animate(pillX, cx, enter),
      animate(pillY, cy, enter),
      animate(left.y, cy, enter),
      animate(right.y, cy, enter),
      animate(left.rotate, 90, enter),
      animate(right.rotate, -90, enter),
      animate(pillW, PILL.rest, enter),
    ];

    // From here the hands follow the edges of the pill.
    const follow = (w: number) => {
      left.x.set(cx - w / 2 - 22);
      right.x.set(cx + w / 2 + 22);
    };
    runs.push(animate(left.x, cx - PILL.rest / 2 - 22, enter), animate(right.x, cx + PILL.rest / 2 + 22, enter));
    let unfollow = () => {};
    const squeeze = setTimeout(() => {
      unfollow = pillW.on("change", follow);
      if (reduced) return;
      runs.push(
        animate(pillW, [PILL.rest, PILL.squeezed, PILL.squeezed + 14, PILL.squeezed, PILL.rest], {
          duration: 1.9,
          times: [0, 0.4, 0.5, 0.6, 1],
          ease: "easeInOut",
          repeat: Infinity,
        }),
      );
    }, 720);

    return () => {
      clearTimeout(squeeze);
      unfollow();
      runs.forEach((run) => run.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Gathering: the link bursts across the page, then each hand fetches pieces to the sheet.
  useEffect(() => {
    if (phase !== "gathering") return;
    let alive = true;
    const running = new Set<{ stop: () => void }>();
    const play = async (...runs: ReturnType<typeof animate>[]) => {
      runs.forEach((run) => running.add(run));
      await Promise.all(runs);
      runs.forEach((run) => running.delete(run));
    };
    const untilReady = async () => {
      while (alive && !readyRef.current) await wait(120);
    };

    async function run() {
      const { innerWidth: w, innerHeight: h } = window;
      const cx = w / 2;
      const cy = h / 2;

      if (reduced || !pieces.length) {
        pillScale.set(0);
        setPlaced(new Set(pieces.map((piece) => piece.id)));
        await untilReady();
        if (alive) gatheredRef.current();
        return;
      }

      // One last hard squeeze.
      sheetY.set(0);
      await play(
        animate(pillW, 40, { duration: 0.32, ease: "easeIn" }),
        animate(left.x, cx - 42, { duration: 0.32, ease: "easeIn" }),
        animate(right.x, cx + 42, { duration: 0.32, ease: "easeIn" }),
      );
      if (!alive) return;

      const spots = scatter(pieces.length, sheet.current!.getBoundingClientRect(), w, h);
      pieces.forEach((piece, i) => {
        const chip = chips.current[piece.id]!;
        chip.style.opacity = "1";
        const edge = chip.offsetWidth / 2 + 14;
        spots[i].x = Math.min(w - edge, Math.max(edge, spots[i].x));
      });
      const fly = { type: "spring", stiffness: 110, damping: 15 } as const;
      await play(
        animate(pillScale, 0, { duration: 0.12 }),
        animate(left.x, w * 0.06, { ...fly }),
        animate(right.x, w * 0.94, { ...fly }),
        animate(left.rotate, 0, fly),
        animate(right.rotate, 0, fly),
        ...pieces.map((piece, i) =>
          animate(
            chips.current[piece.id]!,
            { x: [cx, spots[i].x], y: [cy, spots[i].y], rotate: [0, spots[i].rotate], scale: [0.2, 1] },
            { ...fly, delay: i * 0.012 },
          ),
        ),
      );
      if (!alive) return;

      const waiting = new Map(pieces.map((piece, i) => [piece.id, spots[i]]));
      // Hold a few back until the CV exists, so the hands never finish early.
      const held = Math.min(4, Math.floor(pieces.length / 3));

      const work = async (hand: HandValues, index: number) => {
        const side = index === 0 ? 1 : -1;
        while (alive && waiting.size) {
          if (waiting.size <= held && !readyRef.current) {
            await play(animate(hand.y, hand.y.get() + (hand.y.get() > cy ? -16 : 16), { duration: 0.7, ease: "easeInOut" }));
            continue;
          }
          const [id, spot] = [...waiting].sort(([, a], [, b]) => side * (a.x - b.x))[0];
          waiting.delete(id);
          const chip = chips.current[id]!;
          const row = rows.current[id]!.getBoundingClientRect();
          const target = { x: row.left + row.width / 2, y: row.top + row.height / 2 };
          const speed = readyRef.current ? 0.4 : 1;
          const reach = { duration: 0.5 * speed, ease: [0.4, 0, 0.1, 1] } as const;
          const carry = { duration: 0.7 * speed, ease: [0.5, 0, 0.2, 1] } as const;

          await play(animate(hand.x, spot.x, reach), animate(hand.y, spot.y + 14, reach));
          if (!alive) return;
          close(index, true);
          await play(animate(chip, { scale: 0.94, rotate: 0 }, { duration: 0.12 }));
          await play(
            animate(hand.x, target.x, carry),
            animate(hand.y, target.y + 14, carry),
            animate(hand.rotate, [0, side * 10, 0], carry),
            animate(chip, { x: target.x, y: target.y }, carry),
          );
          if (!alive) return;
          close(index, false);
          setPlaced((now) => new Set(now).add(id));
          await play(animate(chip, { scale: 0.6, opacity: 0 }, { duration: 0.14 }));
        }
      };

      await Promise.all([work(left, 0), work(right, 1)]);
      await untilReady();
      if (!alive) return;
      await play(
        animate(left.x, -80, { duration: 0.45, ease: "easeIn" }),
        animate(right.x, w + 80, { duration: 0.45, ease: "easeIn" }),
      );
      if (alive) gatheredRef.current();
    }

    run();
    return () => {
      alive = false;
      running.forEach((r) => r.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Browsers slow animation down in hidden tabs, so never keep a finished CV waiting on it.
  useEffect(() => {
    if (phase !== "gathering" || !ready) return;
    const timer = setTimeout(() => gatheredRef.current(), 6000);
    return () => clearTimeout(timer);
  }, [phase, ready]);

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
      <div className="absolute inset-0 grid place-items-center">
        <motion.div
          ref={sheet}
          style={{ y: sheetY }}
          className="relative aspect-[1/1.38] w-[min(74vw,calc(62dvh/1.38),400px)] rounded-[3px] border border-rule bg-white px-[clamp(18px,2.4vw,30px)] py-[clamp(20px,2.6vw,34px)] shadow-[0_1px_2px_rgba(0,0,0,.05),0_24px_60px_-12px_rgba(0,0,0,.18)]"
        >
          <Sheet pieces={pieces} placed={placed} rows={rows} />
        </motion.div>
      </div>

      {phase === "gathering" &&
        pieces.map((piece) => (
          <span
            key={piece.id}
            ref={(el) => {
              chips.current[piece.id] = el;
            }}
            style={{ opacity: 0, translate: "-50% -50%" }}
            className={`absolute left-0 top-0 max-w-[240px] truncate whitespace-nowrap rounded-lg border border-rule bg-white px-3 py-1.5 text-sm shadow-[0_4px_12px_rgba(0,0,0,.07)] ${CHIP[piece.section]}`}
          >
            {piece.text}
          </span>
        ))}

      <motion.div
        style={{ x: pillX, y: pillY, width: pillW, scale: pillScale, translate: "-50% -50%" }}
        className="absolute left-0 top-0 flex h-14 items-center justify-center overflow-hidden rounded-full border-2 border-ink bg-white"
      >
        <motion.span ref={linkText} style={{ scaleX: textScale }} className="shrink-0 whitespace-nowrap text-lg text-link underline underline-offset-4">
          {link}
        </motion.span>
      </motion.div>

      {[left, right].map((hand, i) => (
        <motion.div
          key={i}
          style={{ x: hand.x, y: hand.y, rotate: hand.rotate, translate: "-50% -50%" }}
          className="absolute left-0 top-0"
        >
          <Hand closed={closed[i]} flip={i === 1} />
        </motion.div>
      ))}
    </div>
  );
}

const CHIP = {
  Profile: "",
  Projects: "font-semibold",
  Skills: "!bg-ink !border-ink text-white",
  Links: "text-link underline underline-offset-2",
};

function Sheet({
  pieces,
  placed,
  rows,
}: {
  pieces: Piece[];
  placed: Set<number>;
  rows: React.RefObject<(HTMLLIElement | null)[]>;
}) {
  return (
    <>
      <div className="mb-[9%] h-3 w-2/5 rounded-sm bg-ink" />
      {SECTIONS.map((section) => {
        const own = pieces.filter((piece) => piece.section === section);
        const count = pieces.length ? own.length : 4;
        if (!count) return null;
        return (
          <div key={section} className="mb-[6%]">
            <p className="mb-1.5 border-b border-rule pb-0.5 text-[9px] font-semibold">{section}</p>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              {Array.from({ length: count }, (_, i) => {
                const piece = own[i];
                const done = piece && placed.has(piece.id);
                return (
                  <li
                    key={i}
                    ref={(el) => {
                      if (piece) rows.current[piece.id] = el;
                    }}
                    className="relative h-3 min-w-0 text-[8px] leading-3"
                  >
                    <span
                      className={`absolute inset-y-[3px] left-0 rounded-sm bg-[#ececec] transition-opacity ${done ? "opacity-0" : ""}`}
                      style={{ width: `${62 + ((i * 17) % 36)}%` }}
                    />
                    {done && <span className={`block truncate ${section === "Links" ? "text-link" : ""}`}>{piece.text}</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </>
  );
}
