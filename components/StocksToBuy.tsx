"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { fmtInt } from "@/lib/format";

const ROW_H = 36;

function normalizeTicker(ticker: string) {
  return ticker.trim().toUpperCase().replace(/\s+/g, ".");
}

export function StocksToBuy({
  heldTickers,
  holdingsLoaded,
  version,
}: {
  heldTickers: string[];
  holdingsLoaded: boolean;
  version: string;
}) {
  const [universe, setUniverse] = useState<string[] | null>(null);
  const [error, setError] = useState(false);
  const [columns, setColumns] = useState(4);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/data/world-tickers.txt?v=" + encodeURIComponent(version))
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load ticker list (${response.status})`);
        return response.text();
      })
      .then((text) => {
        if (cancelled) return;
        const tickers = [...new Set(text.split(/\r?\n/).map((ticker) => ticker.trim().toUpperCase()).filter(Boolean))].sort((a, b) =>
          a.localeCompare(b, "en", { sensitivity: "base" }),
        );
        setUniverse(tickers);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const updateColumns = () => setColumns(Math.max(3, Math.floor(element.clientWidth / 112)));
    const observer = new ResizeObserver(updateColumns);
    observer.observe(element);
    updateColumns();
    return () => observer.disconnect();
  }, []);

  const available = useMemo(() => {
    if (!universe || !holdingsLoaded) return [];
    const held = new Set(heldTickers.map(normalizeTicker));
    return universe.filter((ticker) => !held.has(normalizeTicker(ticker)));
  }, [universe, heldTickers, holdingsLoaded]);

  const rows = useMemo(() => {
    const grouped: string[][] = [];
    for (let i = 0; i < available.length; i += columns) grouped.push(available.slice(i, i + columns));
    return grouped;
  }, [available, columns]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_H,
    overscan: 12,
  });

  return (
    <section className="mt-12" aria-labelledby="stocks-to-buy-title">
      <div className="mb-4">
        <h2 id="stocks-to-buy-title" className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          Stocks to buy <span className="text-clover">{universe && holdingsLoaded ? fmtInt(available.length) : "…"}</span>
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-ink-2">Tickers from the world list, excluding companies already in your portfolio.</p>
      </div>

      {error ? (
        <p className="card p-6 text-sm text-down-text">Could not load the Stocks to buy list. Please refresh.</p>
      ) : !universe || !holdingsLoaded ? (
        <div className="card p-6 text-sm text-muted">Loading Stocks to buy…</div>
      ) : (
        <div ref={scrollRef} className="card relative h-[68vh] min-h-[360px] max-h-[720px] overflow-auto" role="list" aria-label="Stocks to buy tickers">
          <div role="presentation" style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
            {virtualizer.getVirtualItems().map((row) => (
              <div
                key={row.key}
                role="presentation"
                className="absolute left-0 grid w-full border-b border-line/60"
                style={{
                  gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                  height: ROW_H,
                  transform: `translateY(${row.start}px)`,
                }}
              >
                {rows[row.index].map((ticker) => (
                  <div
                    key={ticker}
                    role="listitem"
                    className="num flex items-center justify-center truncate border-r border-line/60 px-2 font-mono text-xs font-semibold text-ink"
                  >
                    {ticker}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
