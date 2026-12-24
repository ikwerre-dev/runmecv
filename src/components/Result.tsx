"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { STYLES, type StyleId } from "@/data/styles";

// A4 at 96dpi
const PAGE_WIDTH = 794;
const PAGE_HEIGHT = 1123;
const PAGE_MARGIN = 46; // the 12mm bottom margin set in base.css

/** Scales a CV that is a little too long, or a little short, so it fills one page. Longer ones run on to a second. */
function fitToPage(page: Document) {
  const room = PAGE_HEIGHT - PAGE_MARGIN - 4;
  const set = (fit: number) => page.body.style.setProperty("--fit", String(fit));
  const fits = (fit: number) => {
    set(fit);
    return page.body.getBoundingClientRect().height <= room;
  };
  // Whole percentages, because adding up 0.02s drifts and skips the last step. 84% is about 8pt text.
  for (let percent = 112; percent >= 84; percent -= 2) if (fits(percent / 100)) return;
  set(1);
}

type Props = { data: any; sample: boolean; style: StyleId; onStyle: (style: StyleId) => void; onReset: () => void };

export default function Result({ data, sample, style, onStyle, onReset }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(PAGE_HEIGHT);
  const [html, setHtml] = useState<string>(data.html);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / PAGE_WIDTH));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  // The content stays the same, so a new layout only needs drawing, not writing.
  const restyle = async (next: StyleId) => {
    setError("");
    try {
      const response = await fetch("/api/render-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeContent: data.resumeContent, style: next }),
      });
      if (!response.ok) throw new Error();
      setHtml((await response.json()).html);
      onStyle(next);
    } catch {
      setError("That layout didn't load. Try again.");
    }
  };

  const measure = async () => {
    const page = frame.current?.contentDocument;
    if (!page) return;
    await page.fonts.ready;
    fitToPage(page);
    setHeight(Math.max(PAGE_HEIGHT, Math.ceil(page.body.getBoundingClientRect().height) + PAGE_MARGIN));
  };

  const copy = async () => {
    await navigator.clipboard.writeText(JSON.stringify(data.resumeContent, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const review = data.portfolioAnalysis;
  const metrics = data.scrapedData?.metrics;
  const button = "flex h-12 w-full items-center justify-center rounded-full px-6 font-medium transition-colors";

  return (
    <div className="mx-auto grid max-w-[1160px] gap-x-16 gap-y-10 px-5 pb-20 pt-24 lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[auto_1fr]">
      <motion.div
        ref={box}
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 120, damping: 19 }}
        style={{ height: height * scale }}
        className="order-2 self-start overflow-hidden rounded-[3px] bg-white shadow-[0_0_0_1px_#e4e4e4,0_24px_60px_-12px_rgba(0,0,0,.18)] lg:order-1 lg:row-span-2"
      >
        <iframe
          ref={frame}
          title="Your CV"
          srcDoc={html}
          // No scripts can run in here; the page only measures and prints it.
          sandbox="allow-same-origin allow-modals"
          onLoad={measure}
          style={{ width: PAGE_WIDTH, height, transform: `scale(${scale})`, transformOrigin: "0 0" }}
        />
      </motion.div>

      <motion.aside
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="order-1 min-w-0 lg:order-2"
      >
          <h1 className="text-4xl font-display font-bold leading-[1.05]">{sample ? "A sample CV" : "Here's your CV"}</h1>
          <p className="mt-3 text-soft">
            {sample ? "Ada is made up. Paste your own link to get yours." : "Read it through before you send it. AI can get details wrong."}
          </p>

          <div className="mt-7 space-y-3">
            <button className={`${button} bg-ink text-white hover:bg-link`} onClick={() => frame.current?.contentWindow?.print()}>
              Save as PDF
            </button>
            <button className={`${button} border border-rule hover:border-ink`} onClick={onReset}>
              Use another link
            </button>
          </div>

          <fieldset className="mt-7">
            <legend className="font-semibold">Layout</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {STYLES.map((option) => (
                <button
                  key={option.id}
                  aria-pressed={option.id === style}
                  onClick={() => restyle(option.id)}
                  className="h-11 rounded-full border border-rule px-4 text-sm font-medium transition-colors hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
                >
                  {option.name}
                </button>
              ))}
            </div>
            <p aria-live="polite" className="mt-3 text-sm text-soft">
              {error || STYLES.find((option) => option.id === style)?.about}
            </p>
          </fieldset>

      </motion.aside>

      <div className="order-3 min-w-0">
          {review && (
            <section className="border-t border-rule pt-6">
              <h2 className="font-semibold">Your portfolio scored</h2>
              <p className="mt-1 text-6xl font-semibold tracking-tight">
                {review.rating}
                <span className="text-xl text-soft"> / 100</span>
              </p>
              <Points title="What works" items={review.strengths} />
              <Points title="What doesn't" items={review.weaknesses} />
              <Points title="What's missing" items={review.missing} />
              <Points title="Try this" items={review.suggestions} />
            </section>
          )}

          {metrics && (
            <section className="mt-8 border-t first:mt-0 border-rule pt-6">
              <h2 className="font-semibold">Your site</h2>
              <dl className="mt-3 grid grid-cols-2 gap-y-2 text-sm">
                {[
                  ["Read in", `${(metrics.readMs / 1000).toFixed(1)} s`],
                  ["Images", metrics.images],
                  ["Scripts", metrics.scripts],
                  ["Links", metrics.links],
                ].map(([name, value]) => (
                  <div key={name} className="contents">
                    <dt className="text-soft">{name}</dt>
                    <dd className="text-right tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <button onClick={copy} className="mt-6 py-2 text-sm text-link first:mt-0 underline underline-offset-4">
            {copied ? "Copied" : "Copy the CV data as JSON"}
          </button>
      </div>
    </div>
  );
}

function Points({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <>
      <h3 className="mt-5 text-sm font-semibold">{title}</h3>
      <ul className="mt-1 space-y-2 text-[15px] leading-snug text-soft">
        {items.map((item) => (
          <li key={item}>{item.replace(/\*+/g, "")}</li>
        ))}
      </ul>
    </>
  );
}
