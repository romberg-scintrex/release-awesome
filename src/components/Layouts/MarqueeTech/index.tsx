"use client";

import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Tool } from "@/lib/types";

interface MarqueeTechClientProps {
  tools: Tool[];
}

export function MarqueeTech({ tools }: MarqueeTechClientProps) {
  const rows = [...tools, ...tools];
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const isHoveringRef = useRef(false);
  const activeIndexRef = useRef<number | null>(null);

  useEffect(() => {
    let rafId = 0;

    const syncHoveredTech = () => {
      if (!isHoveringRef.current) {
        rafId = window.requestAnimationFrame(syncHoveredTech);
        return;
      }

      const hovered = document.elementFromPoint(pointerRef.current.x, pointerRef.current.y);
      const card = hovered?.closest("[data-tech-index]") as HTMLElement | null;
      const nextIndex = card ? Number(card.dataset.techIndex) : null;

      if (nextIndex !== null && nextIndex !== activeIndexRef.current) {
        activeIndexRef.current = nextIndex;
        setActiveIndex(nextIndex);
      }

      if (nextIndex === null && activeIndexRef.current !== null) {
        activeIndexRef.current = null;
        setActiveIndex(null);
      }

      rafId = window.requestAnimationFrame(syncHoveredTech);
    };

    rafId = window.requestAnimationFrame(syncHoveredTech);

    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <section className="relative overflow-hidden border-y border-black/10 py-12 dark:border-white/10">

      <ul className="sr-only" aria-label="Tech stack">
        {tools.map((tech) => (
          <li key={tech.id || tech.name}>
            <strong>{tech.name}</strong>: {tech.tagline || tech.description}
          </li>
        ))}
      </ul>

      <div className="container">
        <p className="mb-6 text-center text-xs font-medium uppercase tracking-[0.24em] text-ink-400">
          Tools which I use on a daily basis.
        </p>
      </div>

      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-[rgb(var(--bg))] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-[rgb(var(--bg))] to-transparent" />

        <div
          aria-hidden
          className="flex w-max items-center gap-8 whitespace-nowrap px-4 animate-marquee"
          style={{ "--marquee-duration": "120s" } as React.CSSProperties}
          onPointerEnter={() => {
            isHoveringRef.current = true;
          }}
          onPointerMove={(event) => {
            pointerRef.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerLeave={() => {
            isHoveringRef.current = false;
            activeIndexRef.current = null;
            setActiveIndex(null);
          }}
        >
          {rows.map((label, i) => {
            const isActive = activeIndex === i;
            const hasExternalUrl = Boolean(label.externalUrl && label.externalUrl.trim() !== "");

            return (
              <div key={`${label.id || label.slug}-${i}`} className="relative flex flex-col items-center">
                <motion.div
                  layout
                  whileHover={{ y: -2, scale: 1.01 }}
                  transition={{ type: "spring", stiffness: 300, damping: 24 }}                  
                  data-tech-index={i}                  
                  className={`relative flex h-20 w-20 items-center justify-center rounded-[2rem] border border-black/5 bg-white/80 shadow-[0_8px_20px_rgba(0,0,0,0.05)] dark:border-white/10 dark:bg-white/[0.05] ${
                    hasExternalUrl ? "cursor-pointer" : ""
                  }`}
                  onClick={() => {
                    if (hasExternalUrl) {
                      window.open(label.externalUrl!, "_blank", "noopener,noreferrer");
                    }
                  }}
                  onPointerEnter={() => setActiveIndex(i)}
                  onPointerMove={() => setActiveIndex(i)}
                  onPointerLeave={() => setActiveIndex(null)}
                >
                  <motion.div
                    aria-hidden
                    className="absolute inset-0 rounded-[2rem] bg-white/70 dark:bg-white/[0.07]"
                    initial={false}
                    animate={{ opacity: isActive ? 1 : 0 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                  />

                  {label.icon ? (
                    <Image
                      src={label.icon}
                      alt={label.name || label.description || "Tool icon"}
                      width={48}
                      height={48}
                      unoptimized
                      className="relative z-10 h-12 w-12 object-contain transition-transform duration-300 ease-out dark:invert"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <span className="relative z-10 text-sm font-bold tracking-tight text-ink-950 dark:text-white">
                      {label.name ? label.name.slice(0, 2).toUpperCase() : "TL"}
                    </span>
                  )}
                </motion.div>

                <AnimatePresence mode="wait">
                  {isActive && (
                    <motion.div
                      key={`${label.id || label.slug}-${i}-tooltip`}
                      initial={{ opacity: 0, y: 10, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.98 }}
                      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                      className="pointer-events-none absolute left-1/2 top-[calc(100%+0.80rem)] z-20 w-[14rem] -translate-x-1/2"
                      style={{ marginLeft: "calc(50% - 5rem)", marginRight: "calc(50% - 5rem)" }}
                    >
                      <p className="mt-1 text-[10px] leading-4 text-ink-500 dark:text-ink-300">
                        {label.tagline || label.description}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}