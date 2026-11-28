"use client";

import { useState } from "react";
import { DISCORD_URL, GITHUB_URL } from "./site-links";

// Mobile menu (hamburger). Hidden on desktop (CSS); on mobile (<=780px) it
// replaces .nav-menu + .nav-actions, which are hidden — so section links don't
// disappear on phones. Same destinations as desktop nav + socials + SUPPORT.
type Item = { href: string; label: string; external?: boolean };

const ITEMS: Item[] = [
  { href: "#recursos", label: "FEATURES" },
  { href: "#exemplos", label: "EXAMPLES" },
  { href: "#download", label: "DOWNLOAD" },
  { href: "#custo", label: "COST" },
  { href: "#liberdade", label: "OPEN SOURCE" },
  { href: GITHUB_URL, label: "GITHUB", external: true },
  { href: DISCORD_URL, label: "DISCORD", external: true },
  { href: "/apoiar", label: "SUPPORT" },
];

export function MobileNav() {
  const [open, setOpen] = useState(false);

  return (
    <div className="mobile-nav">
      <button
        type="button"
        className="mobile-nav-toggle"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="mobile-nav-menu"
        onClick={() => setOpen((v) => !v)}
      >
        <span className={`burger${open ? " is-open" : ""}`} aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>

      {open && (
        <>
          {/* transparent backdrop: clicking outside closes the menu */}
          <button
            type="button"
            className="mobile-nav-backdrop"
            aria-hidden="true"
            tabIndex={-1}
            onClick={() => setOpen(false)}
          />
          <div className="mobile-nav-menu" id="mobile-nav-menu">
            {ITEMS.map((it) => (
              <a
                key={it.label}
                href={it.href}
                onClick={() => setOpen(false)}
                {...(it.external
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
              >
                {it.label}
              </a>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
