import * as React from "react"
import * as SwitchPrimitives from "@radix-ui/react-switch"

import { cn } from "@/lib/utils"

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitives.Root
    className={cn(
      "peer group relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=unchecked]:bg-input",
      className
    )}
    {...props}
    ref={ref}
  >
    {/* Premium look 3 (liquid fill): the checked colour rises from
        the bottom of the track like liquid instead of snapping on,
        and the thumb lands with one soft bounce (spring overshoot).
        Callers with a gradient checked-state pass it as
        --premium-switch-fill so the fill itself carries it. The
        root has no overflow-hidden, so the focus ring is unclipped;
        the fill is rounded-full to stay inside the track. */}
    <span
      aria-hidden="true"
      className="premium-liquid-fill pointer-events-none absolute inset-0 rounded-full group-data-[state=checked]:scale-y-100 group-data-[state=unchecked]:scale-y-0"
    />
    <SwitchPrimitives.Thumb
      className={cn(
        "premium-switch-thumb pointer-events-none relative block h-5 w-5 rounded-full bg-background shadow-lg ring-0 transition-transform duration-300 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0"
      )}
    />
  </SwitchPrimitives.Root>
))
Switch.displayName = SwitchPrimitives.Root.displayName

export { Switch }
