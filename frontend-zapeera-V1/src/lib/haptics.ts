// Premium look pass (1.0.23.2) — feature 6, haptic detents, adapted:
// a light tick on POS quantity +/- and unit-level change, Android
// (Capacitor) only. Web and desktop are a strict no-op, and the tick
// never blocks or delays the tap that triggered it (INSTANT RULE).
//
// @capacitor/haptics is loaded lazily and only on a native platform,
// so the web/desktop bundle pays nothing for it. The native plugin
// ships with the next APK build (cap sync picks the dependency up);
// until then impact() rejects and we fall back to a short vibrate,
// which itself no-ops where unsupported.

export function hapticTick(): void {
  try {
    if (typeof window === "undefined") return;
    const cap = (window as any).Capacitor;
    if (!cap?.isNativePlatform?.()) return;
    void import("@capacitor/haptics")
      .then((m) => m.Haptics.impact({ style: m.ImpactStyle.Light }))
      .catch(() => {
        try {
          navigator.vibrate?.(8);
        } catch {
          /* no haptics on this device — stay silent */
        }
      });
  } catch {
    /* never let a haptic tick break billing */
  }
}
