"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

const PAGE_WIDTH = 794; // A4 at 96dpi

export default function Result({ data, sample, onReset }: { data: any; sample: boolean; onReset: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(1123);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / PAGE_WIDTH));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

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
          srcDoc={data.html}
          // No scripts can run in here; the page only measures and prints it.
          sandbox="allow-same-origin allow-modals"
          onLoad={() => setHeight(Math.max(1123, frame.current?.contentDocument?.documentElement.scrollHeight ?? 0))}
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
