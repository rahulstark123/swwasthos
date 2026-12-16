"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./ui";

type HelpItem = { label: string; desc: string; icon: string; href?: string };
type HelpSection = { title: string; items: HelpItem[] };

/** Items without an href are not built yet. They show a "Soon" tag instead of a link. */
const SECTIONS: HelpSection[] = [
  {
    title: "Get help",
    items: [
      { label: "Watch the video", desc: "A quick look at how the app works", icon: "smart_display" },
      { label: "Contact support", desc: "Send your question to our support team", icon: "support_agent", href: "/support" },
    ],
  },
  {
    title: "Learn",
    items: [
      { label: "Tutorials", desc: "Step-by-step guides for the things you do most", icon: "video_library", href: "/help/tutorials" },
      { label: "Help center", desc: "Guides and answers to common questions", icon: "menu_book" },
    ],
  },
  {
    title: "Updates & rewards",
    items: [
      { label: "Announcements", desc: "News from the Swwasth OS team", icon: "campaign", href: "/help/announcements" },
      { label: "What's new", desc: "The latest changes to the app", icon: "new_releases", href: "/help/whats-new" },
    ],
  },
];

function MenuRow({ item, onPicked }: { item: HelpItem; onPicked: () => void }) {
  const content = (
    <>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-surface-container-low text-on-surface-variant">
        <Icon name={item.icon} className="text-title-md" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-label text-label-lg text-on-surface">{item.label}</span>
        <span className="block font-body text-body-sm text-on-surface-variant">{item.desc}</span>
      </span>
    </>
  );

  if (item.href) {
    return (
      <Link href={item.href} onClick={onPicked} className="flex items-center gap-gutter-md rounded-sm px-gutter-md py-2 hover:bg-surface-container-low">
        {content}
      </Link>
    );
  }
  return (
    <span aria-disabled="true" className="flex cursor-not-allowed items-center gap-gutter-md rounded-sm px-gutter-md py-2 text-on-surface-variant/70">
      {content}
      <span className="rounded-full bg-surface-container-high px-2 py-0.5 font-label text-label-sm text-on-surface-variant">Soon</span>
    </span>
  );
}

/** The "Help & more" button in the top bar. It opens a panel of help, learning and updates. */
export default function HelpMenu() {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Help and more"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-outline-variant bg-surface px-gutter-sm font-label text-label-lg text-on-surface-variant hover:border-outline hover:bg-surface-container-low hover:text-on-surface md:px-gutter-md"
      >
        <Icon name="help" className="text-title-md" />
        <span className="hidden xl:inline">Help &amp; more</span>
        {/* Hidden on small screens through a wrapper: the icon's own display class is not reliable for that. */}
        <span className="hidden md:inline-flex">
          <Icon name="expand_more" className="text-title-md" />
        </span>
      </button>

      {open && (
        <div
          id={panelId}
          className="smooth-scroll absolute right-0 top-full z-50 mt-2 max-h-[70vh] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto rounded-md border border-outline-variant bg-surface py-gutter-sm shadow-lg"
        >
          {SECTIONS.map((section, i) => (
            <div key={section.title} className={`flex flex-col gap-1 px-gutter-sm py-gutter-sm ${i > 0 ? "border-t border-outline-variant" : ""}`}>
              <p className="px-gutter-md pb-1 font-label text-label-sm uppercase tracking-wider text-on-surface-variant">{section.title}</p>
              {section.items.map((item) => (
                <MenuRow key={item.label} item={item} onPicked={() => setOpen(false)} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
