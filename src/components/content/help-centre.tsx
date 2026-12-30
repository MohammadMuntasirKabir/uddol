"use client";

import { useId, useMemo, useState } from "react";

import { CloseIcon, SearchIcon } from "@/components/icons";
import { inputClass, secondaryButtonClass } from "@/components/ui/styles";
import type { FaqCategory, FaqCategoryId, FaqItem } from "@/content/pages";

import { Accordion } from "./accordion";

type CategoryFilter = "all" | FaqCategoryId;

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function HelpCentre({
  categories,
  articles,
}: {
  categories: FaqCategory[];
  articles: FaqItem[];
}) {
  const uid = useId();
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");

  const terms = useMemo(
    () =>
      normalize(query)
        .split(/\s+/)
        .filter(Boolean),
    [query],
  );

  const filtered = useMemo(() => {
    return articles.filter((article) => {
      if (activeCategory !== "all" && article.category !== activeCategory) return false;
      if (terms.length === 0) return true;
      const haystack = normalize(`${article.q} ${article.a}`);
      return terms.every((term) => haystack.includes(term));
    });
  }, [activeCategory, articles, terms]);

  const grouped = useMemo(
    () =>
      categories
        .map((category) => ({
          ...category,
          items: filtered.filter((article) => article.category === category.id),
        }))
        .filter((category) => category.items.length > 0),
    [categories, filtered],
  );

  const countByCategory = useMemo(() => {
    const counts = new Map<FaqCategoryId, number>();
    for (const article of articles) {
      counts.set(article.category, (counts.get(article.category) ?? 0) + 1);
    }
    return counts;
  }, [articles]);

  const countId = `${uid}-count`;
  const resultsId = `${uid}-results`;
  const hasFilters = query.trim().length > 0 || activeCategory !== "all";

  function clearSearch() {
    setQuery("");
  }

  function resetFilters() {
    setQuery("");
    setActiveCategory("all");
  }

  return (
    <div>
      <div role="search" aria-label="Help article search">
        <label htmlFor={`${uid}-search`} className="block text-[13px] font-semibold text-ink-soft">
          Search help articles
        </label>
        <div className="relative mt-1.5 max-w-xl">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-ink-mute"
            aria-hidden
          />
          <input
            id={`${uid}-search`}
            type="text"
            inputMode="search"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try “refund”, “baggage” or “agency”"
            aria-describedby={countId}
            aria-controls={resultsId}
            className={`${inputClass} pr-14 pl-11`}
          />
          {query && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Clear search"
              className="absolute top-1/2 right-1 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-ink-soft transition hover:bg-paper-deep hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <CloseIcon className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter by topic">
        <button
          type="button"
          aria-pressed={activeCategory === "all"}
          onClick={() => setActiveCategory("all")}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[13px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
            activeCategory === "all"
              ? "border-ink bg-ink text-paper"
              : "border-line-strong bg-paper text-ink-soft hover:border-ink hover:text-ink"
          }`}
        >
          All topics
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums ${
              activeCategory === "all" ? "bg-paper/20 text-paper" : "bg-paper-deep text-ink-soft"
            }`}
          >
            {articles.length}
          </span>
        </button>

        {categories.map((category) => {
          const selected = activeCategory === category.id;
          return (
            <button
              key={category.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setActiveCategory(category.id)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[13px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                selected
                  ? "border-ink bg-ink text-paper"
                  : "border-line-strong bg-paper text-ink-soft hover:border-ink hover:text-ink"
              }`}
            >
              {category.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums ${
                  selected ? "bg-paper/20 text-paper" : "bg-paper-deep text-ink-soft"
                }`}
              >
                {countByCategory.get(category.id) ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      <p
        id={countId}
        role="status"
        aria-live="polite"
        className="mt-5 text-[12.5px] leading-relaxed text-ink-soft"
      >
        Showing <strong className="font-bold text-ink">{filtered.length}</strong> of {articles.length}{" "}
        {articles.length === 1 ? "article" : "articles"}
        {activeCategory !== "all"
          ? ` in ${categories.find((category) => category.id === activeCategory)?.label ?? "this topic"}`
          : ""}
        {terms.length > 0 ? ` for “${query.trim()}”` : ""}.
      </p>

      <div id={resultsId} className="mt-8">
        {grouped.length === 0 ? (
          <div
            role="status"
            className="rounded-2xl border border-dashed border-line-strong bg-paper-soft p-6 md:p-8"
          >
            <p className="eyebrow text-ink-mute">No matches</p>
            <h2 className="mt-3 font-display text-[28px] leading-tight">
              No article matches that search.
            </h2>
            <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-ink-soft">
              Try a shorter word, check the spelling, or clear the filters to browse every topic.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" onClick={resetFilters} className={secondaryButtonClass}>
                Clear filters
              </button>
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="inline-flex min-h-11 items-center rounded-xl px-2 text-[13px] font-bold text-ink underline decoration-marigold decoration-2 underline-offset-4"
                >
                  Clear search only
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-10">
            {grouped.map((category) => (
              <section
                key={category.id}
                aria-labelledby={`${uid}-cat-${category.id}`}
                className="scroll-mt-28"
              >
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2
                    id={`${uid}-cat-${category.id}`}
                    className="font-display text-[26px] leading-tight tracking-[-0.005em]"
                  >
                    {category.label}
                  </h2>
                  <span className="text-[12px] font-semibold text-ink-mute">
                    {category.items.length} {category.items.length === 1 ? "article" : "articles"}
                  </span>
                </div>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-soft">
                  {category.blurb}
                </p>
                <div className="mt-4">
                  <Accordion
                    items={category.items.map((article) => ({
                      id: article.id,
                      title: article.q,
                      body: article.a,
                    }))}
                  />
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
