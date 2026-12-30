"use client";

import { useId, useState } from "react";

import { ChevronDownIcon } from "@/components/icons";

export type AccordionItem = { id: string; title: string; body: string };

export function Accordion({
  items,
  defaultOpenIds = [],
}: {
  items: AccordionItem[];
  defaultOpenIds?: string[];
}) {
  const uid = useId();
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set(defaultOpenIds));

  const toggle = (id: string) => {
    setOpenIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map((item, index) => {
        const isOpen = openIds.has(item.id);
        const buttonId = `${uid}-button-${index}`;
        const panelId = `${uid}-panel-${index}`;
        return (
          <div key={item.id} id={item.id} className="scroll-mt-28">
            <h3>
              <button
                type="button"
                id={buttonId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(item.id)}
                className="flex min-h-11 w-full items-start justify-between gap-6 py-5 text-left text-[15.5px] font-extrabold tracking-[-0.005em] text-ink transition hover:text-clay focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                <span>{item.title}</span>
                <ChevronDownIcon
                  className={`mt-0.5 h-5 w-5 shrink-0 text-ink-mute transition-transform ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              hidden={!isOpen}
              className="pb-6 pr-2 md:pr-10"
            >
              <p className="max-w-2xl text-[14.5px] leading-relaxed text-ink-soft">{item.body}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
