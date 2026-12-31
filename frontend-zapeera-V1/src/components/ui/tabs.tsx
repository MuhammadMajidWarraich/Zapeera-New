import * as React from "react"
import * as TabsPrimitive from "@radix-ui/react-tabs"

import { cn } from "@/lib/utils"

const Tabs = TabsPrimitive.Root

// Premium look 2 (tab pill glide): one pill slides between tabs on a
// spring, about 300ms, instead of the active background snapping.
// The pill is measured from the active trigger (Radix marks it
// data-state="active") and moved with transform only. Triggers keep
// their own active text colour; their active background is now
// transparent so the pill shows through.
const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, children, ...props }, ref) => {
  const listRef = React.useRef<HTMLDivElement | null>(null)
  const [pill, setPill] = React.useState<{
    x: number
    y: number
    w: number
    h: number
  } | null>(null)

  const measure = React.useCallback(() => {
    const list = listRef.current
    if (!list) return
    const active = list.querySelector<HTMLElement>(
      '[data-state="active"][role="tab"]'
    )
    if (!active) {
      setPill(null)
      return
    }
    setPill({
      x: active.offsetLeft,
      y: active.offsetTop,
      w: active.offsetWidth,
      h: active.offsetHeight,
    })
  }, [])

  React.useLayoutEffect(() => {
    measure()
    const list = listRef.current
    if (!list) return
    // Active tab changes flip data-state attributes; resizes move the
    // pill's target. Both just re-measure — the CSS spring does the
    // gliding, and clicking a tab is never delayed by it.
    const mo = new MutationObserver(measure)
    mo.observe(list, {
      attributes: true,
      attributeFilter: ["data-state"],
      subtree: true,
    })
    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measure)
      ro.observe(list)
    }
    return () => {
      mo.disconnect()
      ro?.disconnect()
    }
  }, [measure])

  return (
    <TabsPrimitive.List
      ref={(el) => {
        listRef.current = el
        if (typeof ref === "function") ref(el)
        else if (ref) (ref as React.MutableRefObject<any>).current = el
      }}
      className={cn(
        "relative inline-flex h-10 items-center justify-center rounded-md bg-muted p-1 text-muted-foreground",
        className
      )}
      {...props}
    >
      {pill && (
        <span
          aria-hidden="true"
          className="premium-pill pointer-events-none absolute left-0 top-0 w-[100px] origin-top-left rounded-sm bg-background shadow-sm"
          style={{
            height: pill.h,
            transform: `translate(${pill.x}px, ${pill.y}px) scaleX(${pill.w / 100})`,
          }}
        />
      )}
      {children}
    </TabsPrimitive.List>
  )
})
TabsList.displayName = TabsPrimitive.List.displayName

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      "relative z-10 inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:text-foreground",
      className
    )}
    {...props}
  />
))
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      "mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      className
    )}
    {...props}
  />
))
TabsContent.displayName = TabsPrimitive.Content.displayName

export { Tabs, TabsList, TabsTrigger, TabsContent }
