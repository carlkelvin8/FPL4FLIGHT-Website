"use client";

import { useEffect, useRef } from "react";

const REVEAL_SELECTOR = [
  ".section-head",
  ".bento-card",
  ".company-left",
  ".company-story > *",
  ".pillar-card",
  ".faq-left",
  ".faq-list details",
  ".dispatch-shell",
  ".bp-ticket",
  ".channel-card",
  ".arrival-directory > *",
  ".legal-heading",
  ".legal-switch",
  ".legal-website-note",
  ".legal-section",
  ".legal-sidebar",
].join(", ");

const STAGGER_SELECTOR =
  ".bento-card, .company-story > *, .pillar-card, .faq-list details, .channel-card, .arrival-directory > *, .legal-section";

const SPOTLIGHT_SELECTOR = ".bento-card, .pillar-card, .dispatch-panel";

const WAYPOINTS = [
  { id: "top", code: "DEP", label: "Departure" },
  { id: "why-us", code: "FLT", label: "Flight day" },
  { id: "statement", code: "CRZ", label: "Philosophy" },
  { id: "platform", code: "DCK", label: "Platform" },
  { id: "company", code: "OPS", label: "Company" },
  { id: "faq", code: "BRF", label: "FAQ & Contact" },
  { id: "footer", code: "ARR", label: "Arrival" },
] as const;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function formatAltitude(progress: number): string {
  if (progress <= 0.03) return "GND";
  if (progress >= 0.96) return "LDG";
  // Climb smoothly to FL120 around cruise (mid-page), then descend to approach
  const arc = Math.sin(progress * Math.PI);
  const fl = Math.round(arc * 120);
  if (fl < 10) return `${Math.max(1, fl) * 100} FT`;
  return `FL${String(fl).padStart(3, "0")}`;
}

export function SiteMotion() {
  const progress = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLElement>(null);
  const railFillRef = useRef<HTMLSpanElement>(null);
  const altRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let cleanup = () => {};

    function start() {
      cleanup();
      if (preference.matches) return;
      if (typeof IntersectionObserver === "undefined") return;

      const header = document.querySelector<HTMLElement>(".floating-nav-wrap");
      const hero = document.querySelector<HTMLElement>(".departure");
      const footer = document.querySelector<HTMLElement>(".arrival-footer");
      const surfaces = Array.from(document.querySelectorAll<HTMLElement>("[data-surface]"));
      const sheets = Array.from(document.querySelectorAll<HTMLElement>(".sheet"));
      const parallaxNodes = Array.from(
        document.querySelectorAll<HTMLElement>(".channel-visual, .dispatch-grid-bg"),
      );
      const navLinks = Array.from(
        document.querySelectorAll<HTMLAnchorElement>(
          ".pill-nav-links a[href^='#'], .legal-sidebar nav a[href^='#']",
        ),
      );
      const navSections = navLinks
        .map((link) => {
          const id = link.getAttribute("href")?.slice(1);
          const target = id ? document.getElementById(id) : null;
          return target ? { link, target } : null;
        })
        .filter((item): item is { link: HTMLAnchorElement; target: HTMLElement } => item !== null);

      const railDots = Array.from(
        railRef.current?.querySelectorAll<HTMLAnchorElement>(".flight-rail-dot") ?? [],
      );
      const waypointTargets = WAYPOINTS.map((wp) => ({
        wp,
        el: document.getElementById(wp.id),
      })).filter((item): item is { wp: (typeof WAYPOINTS)[number]; el: HTMLElement } => item.el !== null);

      const elements = Array.from(document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR));

      const reveal = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            (entry.target as HTMLElement).dataset.reveal = "visible";
            reveal.unobserve(entry.target);
          }
        },
        { threshold: 0.04, rootMargin: "0px 0px -12px 0px" },
      );

      elements.forEach((element) => {
        if (element.getBoundingClientRect().top < window.innerHeight - 32) return;
        element.dataset.reveal = "pending";
        if (element.matches(STAGGER_SELECTOR)) {
          const siblings = Array.from(element.parentElement?.children ?? []).filter((el) =>
            el.matches(STAGGER_SELECTOR),
          );
          const idx = siblings.indexOf(element);
          if (idx >= 0) {
            const step = element.matches(".bento-card, .pillar-card") ? 65 : 45;
            element.style.setProperty("--reveal-delay", `${(idx % 6) * step}ms`);
          }
        }
        reveal.observe(element);
      });

      // Pointer-tracked instrument spotlight on cards & dispatch panel
      const spotlightCleanup: Array<() => void> = [];
      if (finePointer.matches) {
        const spotlightTargets = Array.from(
          document.querySelectorAll<HTMLElement>(SPOTLIGHT_SELECTOR),
        );
        for (const card of spotlightTargets) {
          const onMove = (event: PointerEvent) => {
            const rect = card.getBoundingClientRect();
            const x = ((event.clientX - rect.left) / Math.max(rect.width, 1)) * 100;
            const y = ((event.clientY - rect.top) / Math.max(rect.height, 1)) * 100;
            card.style.setProperty("--mx", `${x.toFixed(1)}%`);
            card.style.setProperty("--my", `${y.toFixed(1)}%`);
          };
          const onLeave = () => {
            card.style.removeProperty("--mx");
            card.style.removeProperty("--my");
          };
          card.addEventListener("pointermove", onMove, { passive: true });
          card.addEventListener("pointerleave", onLeave, { passive: true });
          spotlightCleanup.push(() => {
            card.removeEventListener("pointermove", onMove);
            card.removeEventListener("pointerleave", onLeave);
            card.style.removeProperty("--mx");
            card.style.removeProperty("--my");
          });
        }
      }

      let scrollFrame = 0;

      function updateScroll() {
        if (scrollFrame) return;
        scrollFrame = requestAnimationFrame(() => {
          scrollFrame = 0;
          const vh = window.innerHeight || 1;
          const scrollY = window.scrollY;
          const distance = document.documentElement.scrollHeight - vh;
          const globalP = distance > 0 ? clamp(scrollY / distance, 0, 1) : 0;

          progress.current?.style.setProperty("--scroll-progress", globalP.toFixed(4));

          if (railFillRef.current) {
            railFillRef.current.style.transform = `scaleY(${globalP.toFixed(4)})`;
          }
          if (altRef.current) {
            altRef.current.textContent = formatAltitude(globalP);
          }

          if (hero) {
            const rect = hero.getBoundingClientRect();
            const heroP = clamp(-rect.top / Math.max(rect.height, 1), 0, 1);
            hero.style.setProperty("--hero-p", heroP.toFixed(4));
          }

          if (footer) {
            const rect = footer.getBoundingClientRect();
            const footerP = clamp(
              (vh - rect.top) / Math.min(rect.height * 0.85, vh * 0.72),
              0,
              1,
            );
            footer.style.setProperty("--footer-p", footerP.toFixed(4));
          }

          // Continuous sheet entrance progress (0 = entering bottom, 1 = settled)
          for (const sheet of sheets) {
            const rect = sheet.getBoundingClientRect();
            if (rect.top < vh * 1.15 && rect.bottom > -vh * 0.2) {
              const enterP = clamp((vh - rect.top) / (vh * 0.72), 0, 1);
              sheet.style.setProperty("--sheet-p", enterP.toFixed(4));
            }
          }

          // Subtle continuous parallax for decorative aviation layers
          for (const node of parallaxNodes) {
            const rect = node.getBoundingClientRect();
            if (rect.top < vh && rect.bottom > 0) {
              const norm = clamp((vh - rect.top) / (vh + rect.height), 0, 1) - 0.5;
              node.style.setProperty("--px-y", norm.toFixed(4));
            }
          }

          // Determine active surface for navbar & right-edge flight rail
          let activeSurface = "dark";
          for (const surface of surfaces) {
            const rect = surface.getBoundingClientRect();
            if (rect.top <= 52 && rect.bottom > 52) {
              activeSurface = surface.dataset.surface || "dark";
            }
          }

          if (header) {
            header.dataset.scrolled = String(scrollY > 36);
            header.dataset.navTheme = activeSurface;
          }

          if (railRef.current) {
            if (waypointTargets.length < 2) {
              railRef.current.dataset.visible = "false";
            } else {
              let railSurface = "dark";
              const railProbe = vh * 0.5;
              for (const surface of surfaces) {
                const rect = surface.getBoundingClientRect();
                if (rect.top <= railProbe && rect.bottom > railProbe) {
                  railSurface = surface.dataset.surface || "dark";
                }
              }
              railRef.current.dataset.railTheme = railSurface;
              railRef.current.dataset.visible = String(scrollY > 120);
            }
          }

          // Update active waypoint on the flight rail
          if (railDots.length > 0 && waypointTargets.length > 0) {
            const probe = vh * 0.44;
            let activeId: string = waypointTargets[0].wp.id;
            for (const { wp, el } of waypointTargets) {
              const rect = el.getBoundingClientRect();
              if (rect.top <= probe) {
                activeId = wp.id;
              }
            }
            for (const dot of railDots) {
              if (dot.dataset.wp === activeId) dot.dataset.active = "true";
              else delete dot.dataset.active;
            }
          }

          // Update top navbar active section
          if (navSections.length > 0) {
            const probe = vh * 0.36;
            let activeLink: HTMLAnchorElement | null = null;
            for (const { link, target } of navSections) {
              const rect = target.getBoundingClientRect();
              if (rect.top <= probe && rect.bottom > probe * 0.35) {
                activeLink = link;
              }
            }
            for (const { link } of navSections) {
              if (link === activeLink) link.dataset.active = "true";
              else delete link.dataset.active;
            }
          }
        });
      }

      window.addEventListener("scroll", updateScroll, { passive: true });
      window.addEventListener("resize", updateScroll, { passive: true });
      updateScroll();

      cleanup = () => {
        reveal.disconnect();
        cancelAnimationFrame(scrollFrame);
        window.removeEventListener("scroll", updateScroll);
        window.removeEventListener("resize", updateScroll);
        spotlightCleanup.forEach((fn) => fn());
        hero?.style.removeProperty("--hero-p");
        footer?.style.removeProperty("--footer-p");
        sheets.forEach((s) => s.style.removeProperty("--sheet-p"));
        parallaxNodes.forEach((n) => n.style.removeProperty("--px-y"));
        if (header) {
          delete header.dataset.scrolled;
          delete header.dataset.navTheme;
        }
        if (railRef.current) {
          delete railRef.current.dataset.railTheme;
          delete railRef.current.dataset.visible;
        }
        navLinks.forEach((link) => delete link.dataset.active);
        railDots.forEach((dot) => delete dot.dataset.active);
        elements.forEach((element) => {
          delete element.dataset.reveal;
          element.style.removeProperty("--reveal-delay");
        });
        progress.current?.style.removeProperty("--scroll-progress");
      };
    }

    start();
    preference.addEventListener("change", start);
    return () => {
      cleanup();
      preference.removeEventListener("change", start);
    };
  }, []);

  return (
    <>
      <div className="scroll-progress" ref={progress} aria-hidden="true" />
      <aside
        className="flight-rail"
        ref={railRef}
        aria-label="Flight progress navigation"
        data-rail-theme="dark"
      >
        <span className="flight-rail-alt" ref={altRef} aria-hidden="true">
          GND
        </span>
        <div className="flight-rail-track">
          <span className="flight-rail-fill" ref={railFillRef} aria-hidden="true" />
          {WAYPOINTS.map((wp) => (
            <a
              key={wp.id}
              href={`#${wp.id}`}
              className="flight-rail-dot"
              data-wp={wp.id}
              aria-label={`Jump to ${wp.label}`}
            >
              <span className="flight-rail-pip" />
              <span className="flight-rail-code">{wp.code}</span>
            </a>
          ))}
        </div>
      </aside>
    </>
  );
}
