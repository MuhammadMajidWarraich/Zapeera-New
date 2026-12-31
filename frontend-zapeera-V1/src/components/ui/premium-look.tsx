// Premium look pass (1.0.23.2) — shared micro-interaction primitives.
//
// Adapted from the @samajhgaya.tech reel's 10 features to a POS work
// tool (see index.css "Premium look pass" for the CSS half):
//   1. Skeleton handoff — shape skeletons below + .premium-crossfade
//      (200ms) on the content that replaces them.
//   2. Tab pill glide — <PillTabs> (one pill, spring ~300ms) and the
//      same pill inside the Radix <TabsList> (ui/tabs.tsx).
//   3. Liquid fill — <LiquidStar> (favorite star) + ui/switch.tsx.
//   4. Shared element — navigateWithSharedElement() (View Transitions).
//   5. Velocity tilt — premiumTiltProps(), hub cards only, never POS.
//   6. Haptic detents — lib/haptics.ts (Android only).
//   7. Number roll — <NumberRoll> (only changed digits roll).
//   8. Stack recede — useStackRecede() (dialog/sheet primitives).
//   9. Hold to confirm — <HoldToConfirmButton> (destructive only,
//      NEVER on POS Pay).
//  10. Button to progress — <ProgressButton> (loader -> checkmark).
//
// Hard rules: polish only, nothing blocks input/navigation/data
// (INSTANT RULE); transform/opacity animations only; every primitive
// respects prefers-reduced-motion; no animation library — CSS/WAAPI
// and these small helpers are enough.

import * as React from "react";
import { flushSync } from "react-dom";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = React.useState<boolean>(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  return reduced;
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/* ------------------------------------------------------------------ */
/* 1. Skeleton handoff — skeletons in the exact shape of the cards.    */
/* ------------------------------------------------------------------ */

/** Dashboard stat-card + panel shapes (BusinessDashboard layout). */
export function DashboardSkeleton({
  businessId,
  businessInitial,
}: {
  businessId?: string | null;
  businessInitial?: string | null;
} = {}) {
  return (
    <div className="min-h-full bg-[#EAFDE8]" role="status" aria-busy="true" aria-label="Loading dashboard">
      <div className="space-y-6 px-6 pb-14 pt-9 md:px-11">
        <div className="flex items-start gap-3.5">
          {/* Shared-element landing tile: when the business id is already
              known, render the named tile in the skeleton header so the
              hub card morph lands here instead of vanishing on a cold
              dashboard. Without an id there is nothing truthful to name,
              so the plain skeleton header stays. */}
          {businessId ? (
            <div
              aria-hidden="true"
              className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#0B363B] to-[#437278] text-base font-bold text-white shadow-[0_6px_18px_rgba(11,54,59,0.25)]"
              style={{ viewTransitionName: `business-tile-${businessId}` } as React.CSSProperties}
            >
              {businessInitial || ""}
            </div>
          ) : null}
          <div aria-hidden="true">
            <Skeleton className="h-8 w-64 max-w-full rounded-lg" />
            <Skeleton className="mt-2 h-4 w-96 max-w-full rounded" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-2xl border border-[rgba(3,33,37,0.06)] bg-white p-6"
            >
              <Skeleton className="mb-2 h-4 w-28 rounded" />
              <Skeleton className="mb-2 h-7 w-40 max-w-full rounded" />
              <Skeleton className="h-6 w-32 rounded-full" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-[1.4fr_1fr]" aria-hidden="true">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="rounded-2xl border border-[rgba(3,33,37,0.06)] bg-white px-7 py-5"
            >
              <Skeleton className="mb-4 h-5 w-36 rounded" />
              {[0, 1, 2, 3].map((r) => (
                <div key={r} className="flex items-center justify-between py-2.5">
                  <Skeleton className="h-4 w-40 max-w-[55%] rounded" />
                  <Skeleton className="h-4 w-20 rounded" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Business-card row shape (hub / My Businesses card layout). */
export function BusinessCardSkeleton() {
  return (
    <div
      className="flex flex-col gap-4 rounded-2xl border border-[rgba(3,33,37,0.06)] bg-white p-6 md:flex-row md:items-center md:gap-6"
      aria-hidden="true"
    >
      <div className="min-w-0 md:flex-1">
        <div className="flex items-center gap-3">
          <Skeleton className="h-14 w-14 shrink-0 rounded-2xl" />
          <div className="min-w-0">
            <Skeleton className="h-4 w-44 max-w-full rounded" />
            <Skeleton className="mt-2 h-3 w-24 rounded" />
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-28 rounded-full" />
        </div>
      </div>
      <Skeleton className="h-11 w-full shrink-0 rounded-xl md:w-56" />
    </div>
  );
}

/** Table-row skeletons in the shape of product/invoice rows. */
export function TableRowsSkeleton({
  rows = 6,
  columns = 6,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <>
      <tr className="sr-only">
        <td colSpan={columns}>
          <span role="status" aria-label="Loading rows" />
        </td>
      </tr>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r} aria-hidden="true" className="[&:not(:last-child)_td]:border-b [&:not(:last-child)_td]:border-[rgba(3,33,37,0.06)]">
          {Array.from({ length: columns }).map((__, c) => (
            <td key={c} className="px-4 py-4 align-middle">
              <Skeleton
                className={cn(
                  "h-4 rounded",
                  c === 0 ? "w-40 max-w-full" : c === columns - 1 ? "ml-auto w-16" : "w-20 max-w-full"
                )}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

const crossfadeSeen = new Set<string>();

/**
 * Skeleton-handoff crossfade that plays only on the first mount of a
 * given key per session. Cached revisits (dashboard, business grid)
 * render at full opacity immediately — no replay flash — and content
 * is interactive throughout either way.
 */
export function PremiumCrossfade({
  cacheKey,
  className,
  children,
}: {
  cacheKey: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [animate] = React.useState(() => !crossfadeSeen.has(cacheKey));
  React.useEffect(() => {
    crossfadeSeen.add(cacheKey);
  }, [cacheKey]);
  return <div className={cn(animate && "premium-crossfade", className)}>{children}</div>;
}

/* ------------------------------------------------------------------ */
/* 2. Tab pill glide — one pill slides between tabs on a spring.       */
/* ------------------------------------------------------------------ */

export type PillTab = { id: string; label: React.ReactNode };

export function PillTabs({
  tabs,
  value,
  onChange,
  className,
  pillClassName,
  buttonClassName,
  activeClassName,
  inactiveClassName,
  ariaLabel,
}: {
  tabs: PillTab[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  pillClassName?: string;
  buttonClassName?: string;
  activeClassName?: string;
  inactiveClassName?: string;
  ariaLabel?: string;
}) {
  const listRef = React.useRef<HTMLDivElement | null>(null);
  const btnRefs = React.useRef(new Map<string, HTMLButtonElement>());
  const [pill, setPill] = React.useState<{ x: number; y: number; w: number; h: number } | null>(null);

  const measure = React.useCallback(() => {
    const btn = btnRefs.current.get(value);
    if (!btn) return;
    setPill({ x: btn.offsetLeft, y: btn.offsetTop, w: btn.offsetWidth, h: btn.offsetHeight });
  }, [value]);

  React.useLayoutEffect(() => {
    measure();
  }, [measure, tabs]);

  React.useEffect(() => {
    const el = listRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  return (
    <div
      ref={listRef}
      role="group"
      aria-label={ariaLabel}
      className={cn("relative inline-flex items-center", className)}
    >
      {pill && (
        <span
          aria-hidden="true"
          className={cn(
            "premium-pill pointer-events-none absolute left-0 top-0 w-[100px] origin-top-left rounded-full",
            pillClassName
          )}
          style={{
            height: pill.h,
            transform: `translate(${pill.x}px, ${pill.y}px) scaleX(${pill.w / 100})`,
          }}
        />
      )}
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              if (el) btnRefs.current.set(tab.id, el);
              else btnRefs.current.delete(tab.id);
            }}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              "relative z-10 rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
              buttonClassName,
              active ? activeClassName : inactiveClassName
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Liquid fill — favorite star fills from the bottom, soft bounce.  */
/* ------------------------------------------------------------------ */

export function LiquidStar({
  filled,
  className,
}: {
  filled: boolean;
  className?: string;
}) {
  const ref = React.useRef<HTMLSpanElement | null>(null);
  const prevRef = React.useRef(filled);
  React.useEffect(() => {
    const was = prevRef.current;
    prevRef.current = filled;
    // Bounce via WAAPI on the wrapper — never remount (a key change
    // would kill the liquid-fill clip-path transition mid-flight).
    if (was === filled || !filled || prefersReducedMotion()) return;
    ref.current?.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(1.28)", offset: 0.4 },
        { transform: "scale(0.94)", offset: 0.7 },
        { transform: "scale(1)" },
      ],
      { duration: 420, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" }
    );
  }, [filled]);
  return (
    <span ref={ref} className={cn("relative inline-block", className)} aria-hidden="true">
      <Star className="h-full w-full text-[#c3cadb]" />
      <Star
        className="premium-liquid absolute inset-0 h-full w-full fill-amber-400 text-amber-400"
        style={{ clipPath: filled ? "inset(0% 0 0 0)" : "inset(100% 0 0 0)" }}
      />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Shared element — morph the tapped card into the next screen.     */
/* ------------------------------------------------------------------ */

/**
 * Navigate inside a View Transition so an element carrying the same
 * view-transition-name on both screens morphs (business card tile ->
 * dashboard tile). Falls back to a plain instant navigate everywhere
 * else; navigation is never delayed waiting for an animation.
 */
export function navigateWithSharedElement(navigate: (to: string) => void, to: string): void {
  const doc = typeof document !== "undefined" ? (document as any) : null;
  if (doc?.startViewTransition && !prefersReducedMotion()) {
    try {
      const transition = doc.startViewTransition(() => {
        flushSync(() => navigate(to));
      });
      // A skipped/aborted morph rejects these promises; navigation has
      // already happened, so swallow them — never an unhandled rejection.
      transition?.finished?.catch?.(() => {});
      transition?.ready?.catch?.(() => {});
      transition?.updateCallbackDone?.catch?.(() => {});
      return;
    } catch {
      /* fall through to plain navigate */
    }
  }
  navigate(to);
}

/* ------------------------------------------------------------------ */
/* 5. Velocity tilt — hub business cards only (never POS screens).     */
/* ------------------------------------------------------------------ */

/**
 * Very subtle pointer tilt (max ~2deg) that springs back on leave.
 * Fine pointers only; touch and reduced-motion get nothing. The card
 * keeps its hover lift by folding translateY(-2px) into the transform.
 */
const tiltState = new WeakMap<
  HTMLElement,
  { rect: DOMRect | null; raf: number; x: number; y: number }
>();

export function premiumTiltProps() {
  return {
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType !== "mouse" || prefersReducedMotion()) return;
      tiltState.set(e.currentTarget, {
        rect: e.currentTarget.getBoundingClientRect(),
        raf: 0,
        x: e.clientX,
        y: e.clientY,
      });
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType !== "mouse" || prefersReducedMotion()) return;
      const el = e.currentTarget;
      let st = tiltState.get(el);
      if (!st) {
        st = { rect: el.getBoundingClientRect(), raf: 0, x: e.clientX, y: e.clientY };
        tiltState.set(el, st);
      }
      st.x = e.clientX;
      st.y = e.clientY;
      if (st.raf) return; // rAF-throttled: one transform per frame
      st.raf = requestAnimationFrame(() => {
        st.raf = 0;
        let rect = st.rect;
        // Refresh the cached rect only if the pointer fell outside it
        // (scroll/resize mid-hover); otherwise no layout read per move.
        if (
          !rect ||
          st.x < rect.left ||
          st.x > rect.right ||
          st.y < rect.top ||
          st.y > rect.bottom
        ) {
          rect = el.getBoundingClientRect();
          st.rect = rect;
        }
        if (!rect.width || !rect.height) return;
        const px = (st.x - rect.left) / rect.width - 0.5;
        const py = (st.y - rect.top) / rect.height - 0.5;
        el.style.transition = "transform 90ms ease-out";
        // px/py are ±0.5, so ×3 caps the tilt at 1.5° per axis.
        el.style.transform = `perspective(900px) translateY(-2px) rotateX(${(-py * 3).toFixed(2)}deg) rotateY(${(px * 3).toFixed(2)}deg)`;
      });
    },
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => {
      const el = e.currentTarget;
      const st = tiltState.get(el);
      if (st?.raf) cancelAnimationFrame(st.raf);
      tiltState.delete(el);
      el.style.transition = "transform 320ms cubic-bezier(0.34, 1.4, 0.64, 1)";
      el.style.transform = "";
    },
  };
}

/* ------------------------------------------------------------------ */
/* 7. Number roll — only the digits that changed roll.                 */
/* ------------------------------------------------------------------ */

/**
 * Renders a formatted number string ("PKR 1,250.00"); on change, only
 * digit positions whose character changed animate (roll up when the
 * value rose, down when it fell). Interruptible by construction: a
 * fast qty change simply re-renders with the newest digits — there is
 * no queue and the displayed value is always the current one.
 */
export function NumberRoll({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const prevRef = React.useRef<string>(text);
  const prev = prevRef.current;
  const reduced = usePrefersReducedMotion();

  React.useEffect(() => {
    prevRef.current = text;
  }, [text]);

  // Screen readers always get the exact final text (sr-only); the
  // animated digit layer is aria-hidden, so there is no live-region
  // chatter and no role-less aria-label.
  if (reduced || prev === text) {
    return (
      <span className={cn("tabular-nums", className)}>
        <span className="sr-only">{text}</span>
        <span aria-hidden="true">{text}</span>
      </span>
    );
  }

  // Direction only (visual): robust to currency prefixes ("Rs. 1,250",
  // "PKR 1,250.00"), en-PK grouping commas and parentheses negatives
  // ("(1,250)").
  const num = (s: string) => {
    const t = s.trim();
    const negative = /^\(.*\)$/.test(t) || /-\s*[\d(]/.test(t);
    const m = t.replace(/,/g, "").match(/\d+(?:\.\d+)?/);
    const v = m ? parseFloat(m[0]) : 0;
    return negative ? -v : v;
  };
  const down = num(text) < num(prev);
  // Align from the right so digit positions line up across lengths.
  const prevPadded = prev.padStart(text.length, " ");
  const chars = text.split("");

  return (
    <span className={cn("tabular-nums", className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {chars.map((ch, i) => {
          const fromRight = chars.length - 1 - i;
          const changed = /\d/.test(ch) && prevPadded[i] !== ch;
          if (!changed) return <React.Fragment key={fromRight}>{ch}</React.Fragment>;
          return (
            <span
              key={`${fromRight}-${ch}`}
              className={down ? "premium-digit-down" : "premium-digit-up"}
            >
              {ch}
            </span>
          );
        })}
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* 8. Stack recede — modal/sheet open scales + dims the screen behind. */
/* ------------------------------------------------------------------ */

let recedeCount = 0;

/**
 * While any dialog/sheet/alert/drawer content is mounted, the app
 * behind it recedes (scale 0.98 desktop / 0.92 mobile + dim, CSS in
 * index.css). Refcounted so stacked modals don't un-recede early.
 * Portals render outside #root, so the modal itself is unaffected.
 *
 * On the first recede we pin --premium-scroll-y so CSS can scale
 * about the VIEWPORT centre (50% calc(scrollY + 50dvh)) instead of
 * the document centre — on document-scroll pages (hub) scaling about
 * the document centre shifted visible content by ~80px on mobile.
 */
export function useStackRecede(active: boolean = true): void {
  React.useEffect(() => {
    if (!active) return;
    if (recedeCount === 0 && typeof window !== "undefined") {
      document.documentElement.style.setProperty(
        "--premium-scroll-y",
        `${window.scrollY || 0}px`
      );
    }
    recedeCount += 1;
    document.documentElement.classList.add("premium-modal-open");
    return () => {
      recedeCount = Math.max(0, recedeCount - 1);
      if (recedeCount === 0) {
        document.documentElement.classList.remove("premium-modal-open");
        document.documentElement.style.removeProperty("--premium-scroll-y");
      }
    };
  }, [active]);
}

/* ------------------------------------------------------------------ */
/* 9 + 10. Hold to confirm / button to progress.                       */
/* ------------------------------------------------------------------ */

export type ProgressState = "idle" | "loading" | "success";

function ProgressOverlay({ state }: { state: ProgressState }) {
  if (state === "idle") return null;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
    >
      {state === "loading" ? (
        <span className="premium-spinner" />
      ) : (
        <svg
          className="premium-check h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4.5 12.5 L9.5 17.5 L19.5 6.5" />
        </svg>
      )}
    </span>
  );
}

/**
 * The button becomes its own loader, then draws a checkmark.
 * Disabled while loading/success, so double-submit is impossible.
 * The label fades out under the overlay; the button keeps its size.
 */
export const ProgressButton = React.forwardRef<
  HTMLButtonElement,
  ButtonProps & { state: ProgressState }
>(({ state, children, className, disabled, ...props }, ref) => (
  <Button
    ref={ref}
    {...props}
    disabled={disabled || state !== "idle"}
    aria-busy={state === "loading"}
    className={cn("relative overflow-hidden", className)}
  >
    <span
      className={cn(
        "inline-flex items-center justify-center gap-2 transition-opacity duration-150",
        state !== "idle" && "opacity-0"
      )}
    >
      {children}
    </span>
    <ProgressOverlay state={state} />
    <span className="sr-only" aria-live="polite">
      {state === "loading" ? "Working…" : state === "success" ? "Done" : ""}
    </span>
  </Button>
));
ProgressButton.displayName = "ProgressButton";

/**
 * 1-second hold to confirm a destructive/irreversible action;
 * releasing early cancels. Keyboard: hold Enter/Space the same way.
 * Switch/SR users who cannot sustain a hold get a subtle two-step
 * tap alternative ("Can't hold? Tap to confirm instead" -> armed
 * Confirm/Cancel). NEVER use this on POS Pay — billing speed is
 * sacred; Pay stays a single instant tap (ProgressButton only).
 */
export const HoldToConfirmButton = React.forwardRef<
  HTMLButtonElement,
  Omit<ButtonProps, "onClick"> & {
    onConfirm: () => void;
    holdMs?: number;
    busy?: boolean;
    busyLabel?: string;
  }
>(
  (
    { onConfirm, holdMs = 1000, busy = false, busyLabel, children, className, disabled, ...props },
    ref
  ) => {
    const [holding, setHolding] = React.useState(false);
    const [armed, setArmed] = React.useState(false);
    const timerRef = React.useRef<number | null>(null);
    const confirmedRef = React.useRef(false);

    const cancel = React.useCallback(() => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setHolding(false);
    }, []);

    const start = React.useCallback(() => {
      if (disabled || busy || timerRef.current !== null) return;
      confirmedRef.current = false;
      setHolding(true);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        confirmedRef.current = true;
        setHolding(false);
        onConfirm();
      }, holdMs);
    }, [disabled, busy, holdMs, onConfirm]);

    React.useEffect(() => cancel, [cancel]);
    // Busy/error reset: never leave the tap alternative armed across
    // a submission (success closes the dialog; error returns unarmed).
    React.useEffect(() => {
      if (busy || disabled) setArmed(false);
    }, [busy, disabled]);

    return (
      <span className="inline-flex flex-col items-stretch gap-1.5">
        <Button
          ref={ref}
          {...props}
          disabled={disabled || busy}
          aria-busy={busy}
          className={cn("relative touch-none select-none overflow-hidden", className)}
          style={{ ["--premium-hold-ms" as any]: `${holdMs}ms` }}
          onClick={(e) => e.preventDefault()}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            if (e.button === 0) start();
          }}
          onPointerUp={cancel}
          onPointerLeave={cancel}
          onPointerCancel={cancel}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
              e.preventDefault();
              start();
            }
          }}
          onKeyUp={(e) => {
            if (e.key === "Enter" || e.key === " ") cancel();
          }}
          onBlur={cancel}
        >
          <span
            aria-hidden="true"
            className={cn(
              "premium-hold-fill pointer-events-none absolute inset-0 origin-left bg-white/25",
              holding && "premium-hold-filling"
            )}
          />
          <span className="relative inline-flex items-center justify-center gap-2">
            {busy ? (
              <>
                <span className="premium-spinner" aria-hidden="true" />
                {busyLabel ?? children}
              </>
            ) : (
              children
            )}
          </span>
        </Button>
        {!armed ? (
          <button
            type="button"
            disabled={disabled || busy}
            aria-expanded={false}
            onClick={() => setArmed(true)}
            className="self-center text-[11px] font-medium text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            Can&rsquo;t hold? Tap to confirm instead
          </button>
        ) : (
          <span className="inline-flex items-center justify-center gap-2" role="group" aria-label="Tap confirmation">
            <button
              type="button"
              disabled={disabled || busy}
              onClick={() => {
                setArmed(false);
                onConfirm();
              }}
              className="rounded-md bg-red-600 px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              Confirm
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setArmed(false)}
              className="rounded-md border border-border bg-background px-3 py-1 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
          </span>
        )}
      </span>
    );
  }
);
HoldToConfirmButton.displayName = "HoldToConfirmButton";
