"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useRef, useState } from "react";
import Result from "@/components/Result";
import Stage, { type Phase } from "@/components/Stage";
import { STYLES, type StyleId } from "@/data/styles";
import { toPieces, type Piece } from "@/utils/pieces";

const INDUSTRIES = ["Tech", "Finance", "Healthcare", "Education", "Creative"];

async function post(path: string, body: unknown) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong. Try again in a minute.");
  return data;
}

export default function Home() {
  const [phase, setPhase] = useState<Phase | "done">("idle");
  const [link, setLink] = useState("");
  const [style, setStyle] = useState<StyleId>(STYLES[0].id);
  const [industry, setIndustry] = useState(INDUSTRIES[0]);
  const [review, setReview] = useState(true);
  const [error, setError] = useState("");
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [result, setResult] = useState<any>(null);
  const [sample, setSample] = useState(false);
  const [from, setFrom] = useState<DOMRect | null>(null);
  const field = useRef<HTMLDivElement>(null);

  const host = sample ? "ada.example" : link.trim().replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

  const reset = () => {
    setPhase("idle");
    setPieces([]);
    setResult(null);
    setSample(false);
  };

  const run = async (isSample: boolean, read: () => Promise<any>, write: (site: any) => Promise<any>) => {
    setError("");
    setSample(isSample);
    setResult(null);
    setPieces([]);
    setFrom(field.current?.getBoundingClientRect() ?? null);
    setPhase("reading");
    try {
      const [site] = await Promise.all([read(), new Promise((r) => setTimeout(r, 2600))]);
      setPieces(toPieces(site, window.innerWidth < 700 ? 12 : 22));
      setPhase("gathering");
      setResult(await write(site));
    } catch (problem) {
      reset();
      setError(problem instanceof Error ? problem.message : "Something went wrong. Try again in a minute.");
    }
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const typed = link.trim();
    const url = /^https?:\/\//i.test(typed) ? typed : `https://${typed}`;
    if (!URL.canParse(url) || !new URL(url).hostname.includes(".")) {
      setError("That doesn't look like a web address. Try something like yourname.com");
      return;
    }
    run(
      false,
      async () => (await post("/api/read-portfolio", { url })).scrapedData,
      (scrapedData) =>
        post("/api/generate-resume", { scrapedData, style, targetIndustry: industry, needsReview: review }),
    );
  };

  const showSample = () => {
    const load = fetch(`/api/sample?style=${style}`).then((response) => {
      if (!response.ok) throw new Error("The sample didn't load. Try again.");
      return response.json();
    });
    run(true, async () => (await load).scrapedData, () => load);
  };

  const status =
    phase === "reading"
      ? `Reading ${host}`
      : phase === "gathering"
        ? result
          ? "Finishing up"
          : `Found ${pieces.length} good bits. Writing your CV`
        : "";

  return (
    <main className={phase === "done" ? "" : "relative h-dvh min-h-[560px] overflow-hidden"}>
      <header className="absolute inset-x-0 top-0 z-20 flex h-16 items-center justify-between px-5 sm:px-8">
        <a href="/" className="flex items-center gap-2 font-display text-xl font-bold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark.svg" alt="" width={34} height={34} />
          RunMeCV
        </a>
        <nav className="flex gap-5 text-sm text-soft">
          <a className="py-3 hover:text-ink" href="https://robinsonhonour.me" target="_blank" rel="noopener noreferrer">
            Who built this?
          </a>
          <a className="py-3 hover:text-ink" href="https://github.com/ikwerre-dev/runmecv" target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        </nav>
      </header>

      {phase === "done" ? (
        <Result data={result} sample={sample} style={style} onStyle={setStyle} onReset={reset} />
      ) : (
        <Stage phase={phase} link={host} from={from} pieces={pieces} ready={!!result} onGathered={() => setPhase("done")} />
      )}

      <AnimatePresence initial={false}>
        {phase === "idle" && (
          <motion.form
            key="form"
            onSubmit={submit}
            noValidate
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            className="absolute inset-x-0 top-[max(88px,15dvh)] z-10 mx-auto w-full max-w-[640px] px-5 text-center"
          >
            <h1 className="text-balance md:-mx-24 text-[clamp(2.5rem,7vw,4.5rem)] font-display font-bold leading-[1] tracking-[-0.015em]">
              Convert your portfolio to a resume
            </h1>

            <div
              ref={field}
              className="mt-8 flex h-16 items-center rounded-full border-2 border-ink bg-white pl-6 pr-1.5 focus-within:border-link"
            >
              <input
                id="link"
                aria-label="Your portfolio link"
                aria-invalid={!!error}
                aria-describedby="link-error"
                type="text"
                inputMode="url"
                autoComplete="url"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="yourname.com"
                value={link}
                onChange={(event) => {
                  setLink(event.target.value);
                  setError("");
                }}
                className="h-full min-w-0 flex-1 bg-transparent text-lg text-link outline-none placeholder:text-[#8a8a8a]"
              />
              <button className="h-12 shrink-0 rounded-full bg-ink px-5 font-medium text-white transition-colors hover:bg-link sm:px-6">
                Make my CV
              </button>
            </div>

            <p id="link-error" role="alert" className="text-sm text-[#c4210b] [&:not(:empty)]:mt-3">
              {error}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6 text-sm text-soft">
              <Pick id="style" label="Style" value={style} options={STYLES} onChange={(id) => setStyle(id as StyleId)} />
              <Pick id="industry" label="For" value={industry} options={INDUSTRIES.map((name) => ({ id: name, name }))} onChange={setIndustry} />
              <label className="flex h-11 cursor-pointer items-center gap-2">
                <input id="review" type="checkbox" checked={review} onChange={(e) => setReview(e.target.checked)} className="size-4 accent-ink" />
                Review my site too
              </label>
              <button type="button" onClick={showSample} className="h-11 text-link underline underline-offset-4">
                See a sample
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      <p aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-7 z-10 px-5 text-center font-medium">
        {status}
      </p>
    </main>
  );
}

function Pick({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly { id: string; name: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex h-11 items-center gap-1.5">
      {label}
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="h-full bg-transparent font-medium text-ink [field-sizing:content]">
        {options.map((option) => (
          <option key={option.id} value={option.id}>{option.name}</option>
        ))}
      </select>
    </label>
  );
}
