import { useState, useEffect, useMemo, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import {
  MoreVertical,
  ExternalLink,
  CreditCard,
  CalendarDays,
  Crown,
  User,
  UserMinus,
  Trash2,
  Building2,
  Layers,
  RefreshCw,
  Wifi,
  WifiOff,
  Clock,
  ArrowRight,
  CloudUpload,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  readUserScopedBusinesses,
  writeUserScopedBusinesses,
  RECENT_BUSINESSES_KEY,
  FAVORITE_BUSINESSES_KEY,
} from "@/lib/user-scoped-storage";
import { useAdmin } from "@/contexts/useAdmin";
import { useRuntime, type DesktopBusinessState } from "@/lib/runtime";
import { useSync } from "@/contexts/SyncProvider";
import { apiService } from "@/services/api";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  BusinessCardSkeleton,
  HoldToConfirmButton,
  LiquidStar,
  navigateWithSharedElement,
  PremiumCrossfade,
  premiumTiltProps,
} from "@/components/ui/premium-look";

export type Entitlement = {
  companyId?: string;
  planId?: string | null;
  isSubscribed?: boolean;
  subscriptionStatus?: string | null;
  trialEndsAt?: string | null;
  currentPeriodEnd?: string | null;
  plan?: { name?: string } | null;
};

export type EntitlementsMap = Record<string, Entitlement>;

type BusinessCardData = {
  id: string;
  name: string;
  slug?: string | null;
  businessType?: string | null;
  createdBy?: string | null;
  accessType?: "owned" | "shared";
  memberRole?: "MANAGER" | "CASHIER" | string | null;
  branches?: Array<{ id: string; name?: string }>;
  _count?: { branches?: number };
  updatedAt?: string | null;
};

export function normalizeStatus(status?: string | null): "active" | "trial" | "expired" | "inactive" | "pending" {
  const value = String(status || "").trim().toLowerCase();
  if (["active", "trial"].includes(value)) return value as "active" | "trial";
  if (["grace"].includes(value)) return "pending";
  if (["expired"].includes(value)) return "expired";
  if (["pending", "pending_payment", "pending_payment_approval", "payment_pending_approval", "awaiting approval", "waiting for approval"].includes(value)) return "pending";
  return "inactive";
}

export const statusStyle: Record<string, { label: string; cls: string; dot: string }> = {
  active: { label: "Active", cls: "border-green-500/15 bg-green-500/[0.08] text-green-600", dot: "bg-green-500" },
  trial: { label: "Trial", cls: "border-orange-500/15 bg-orange-500/[0.08] text-orange-600", dot: "bg-orange-500" },
  pending: { label: "Pending", cls: "border-amber-500/15 bg-amber-500/[0.08] text-amber-600", dot: "bg-amber-500" },
  expired: { label: "Expired", cls: "border-red-500/15 bg-red-500/[0.08] text-red-600", dot: "bg-red-500" },
  inactive: { label: "Inactive", cls: "border-gray-500/15 bg-gray-500/[0.08] text-gray-500", dot: "bg-gray-400" },
};

export function roleFor(business: BusinessCardData, user: any): string {
  if (business.accessType === "shared" || (business.memberRole && String(business.createdBy || "") !== String(user?.id || ""))) {
    return String(business.memberRole || "MANAGER");
  }
  return "Owner";
}

export function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  } catch {
    return "—";
  }
}

/** Correct expiry date for a business card based on its subscription status. */
export function expiryLabel(status: string, ent: Entitlement): string {
  const trialDate = ent.trialEndsAt || null;
  const periodDate = ent.currentPeriodEnd || null;
  if (status === "trial") {
    return trialDate ? `Trial ends ${formatDate(trialDate)}` : periodDate ? `Expires ${formatDate(periodDate)}` : "Trial";
  }
  if (status === "active") {
    return periodDate ? `Renews ${formatDate(periodDate)}` : trialDate ? `Renews ${formatDate(trialDate)}` : "Active";
  }
  if (status === "expired") {
    return periodDate ? `Expired ${formatDate(periodDate)}` : trialDate ? `Expired ${formatDate(trialDate)}` : "Expired";
  }
  if (status === "pending") {
    return periodDate ? `Expires ${formatDate(periodDate)}` : trialDate ? `Expires ${formatDate(trialDate)}` : "Pending";
  }
  return periodDate ? `Expires ${formatDate(periodDate)}` : trialDate ? `Expires ${formatDate(trialDate)}` : "Inactive";
}

/** Best available "last synced" date for a business card. */
function lastSyncedFor(business: BusinessCardData, desktopState: DesktopBusinessState | undefined, isDesktop: boolean): string | null {
  if (isDesktop && desktopState?.lastSyncedAt) return desktopState.lastSyncedAt;
  if (business.updatedAt) return business.updatedAt;
  return null;
}

export function BusinessCardGrid({ excludeBusinessId }: { excludeBusinessId?: string } = {}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { allCompanies, refreshCompanies } = useAdmin();
  const runtime = useRuntime();
  const { triggerSync } = useSync();
  const [entitlements, setEntitlements] = useState<EntitlementsMap>({});
  const [loading, setLoading] = useState(true);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [confirmAction, setConfirmAction] = useState<null | { type: "delete" | "leave"; business: BusinessCardData }>(null);
  const [deleting, setDeleting] = useState(false);
  const [syncingBusinessId, setSyncingBusinessId] = useState<string | null>(null);

  const desktopByBusiness = new Map<string, DesktopBusinessState>((runtime.desktopBusinessStates || []).map((s) => [s.businessId, s]));

  // Memoized on purpose: the entitlements effect below depends on this
  // array's identity. A fresh .filter() result every render refired the
  // effect after every render, and its setEntitlements(new map) caused
  // the next render — an endless fetch/render loop (~1 request/sec,
  // measured live 2026-10-20; it made the tab grind and Chrome hang).
  const businessList = useMemo(
    () => (allCompanies || []).filter((c: any) => !excludeBusinessId || c.id !== excludeBusinessId),
    [allCompanies, excludeBusinessId]
  );

  // Load favorites on mount — user-scoped (see lib/user-scoped-storage):
  // only the signed-in account's own favorites are read.
  useEffect(() => {
    setFavorites(readUserScopedBusinesses(FAVORITE_BUSINESSES_KEY, user?.id).map((b) => b.id));
  }, [user?.id]);

  // Load entitlements for visible businesses (capped to avoid bursts)
  useEffect(() => {
    if (businessList.length === 0) return;
    let cancelled = false;
    (async () => {
      const map: EntitlementsMap = {};
      await Promise.allSettled(
        businessList.slice(0, 20).map(async (c: any) => {
          try {
            const res = await apiService.getBusinessEntitlements(c.id);
            if (res.success && res.data) map[c.id] = res.data as Entitlement;
          } catch {
            /* ignore per-business entitlement errors */
          }
        })
      );
      if (!cancelled) setEntitlements(map);
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [businessList]);

  const toggleFavorite = (b: BusinessCardData) => {
    const next = favorites.includes(b.id) ? favorites.filter((id) => id !== b.id) : [...favorites, b.id];
    setFavorites(next);
    const list = readUserScopedBusinesses(FAVORITE_BUSINESSES_KEY, user?.id);
    const filtered = list.filter((x) => x.id !== b.id);
    if (next.includes(b.id)) {
      filtered.push({ id: b.id, name: b.name, slug: b.slug || null });
    }
    writeUserScopedBusinesses(FAVORITE_BUSINESSES_KEY, user?.id, filtered);
  };

  const openWorkspace = (b: BusinessCardData) => {
    const slug = b.slug?.trim();
    if (slug) {
      // Premium look 4 (shared element): the card's initial tile
      // morphs into the dashboard header tile (same
      // view-transition-name); plain instant navigate elsewhere.
      navigateWithSharedElement(
        navigate,
        `/business/${encodeURIComponent(slug)}/dashboard`
      );
    } else {
      navigate("/zapeera/my-businesses");
    }
    // Record the visit in the OWNER-TAGGED recents list — readable only
    // by this same account later (see lib/user-scoped-storage).
    const list = readUserScopedBusinesses(RECENT_BUSINESSES_KEY, user?.id);
    const filtered = list.filter((x) => x.id !== b.id);
    filtered.unshift({ id: b.id, name: b.name, slug: b.slug || null });
    writeUserScopedBusinesses(RECENT_BUSINESSES_KEY, user?.id, filtered.slice(0, 5));
  };

  const handleSyncNow = async (b: BusinessCardData) => {
    setSyncingBusinessId(b.id);
    try {
      const res = await apiService.request<{ success?: boolean; message?: string }>("/sync/push", {
        method: "POST",
        body: JSON.stringify({ businessId: b.id }),
      });
      if (res?.success !== false) {
        toast({ title: "Sync started", description: `${b.name} data is being synced to cloud.` });
      } else {
        toast({ title: "Sync failed", description: (res as any)?.message || "Could not start sync.", variant: "destructive" });
      }
    } catch (e: any) {
      toast({ title: "Sync failed", description: e.message || "Could not start sync.", variant: "destructive" });
    } finally {
      setSyncingBusinessId(null);
    }
  };

  const handleDelete = async () => {
    if (!confirmAction || confirmAction.type !== "delete") return;
    setDeleting(true);
    try {
      const res = await apiService.deleteCompany(confirmAction.business.id);
      if (res.success) {
        toast({ title: "Business deleted", description: `${confirmAction.business.name} was deleted.` });
        await refreshCompanies();
      } else {
        toast({ title: "Delete failed", description: res.message || "Could not delete business.", variant: "destructive" });
      }
    } catch (e: any) {
      toast({ title: "Delete failed", description: e.message || "Could not delete business.", variant: "destructive" });
    } finally {
      setDeleting(false);
      setConfirmAction(null);
    }
  };

  const handleLeave = () => {
    if (!confirmAction || confirmAction.type !== "leave") return;
    setConfirmAction(null);
    toast({
      title: "Leave request",
      description: "Only the business owner can remove members. Please contact the owner to be removed.",
    });
  };

  if (loading && businessList.length === 0) {
    return (
      <div className="grid grid-cols-1 gap-4" role="status" aria-busy="true" aria-label="Loading businesses">
        {[1, 2, 3].map((i) => (
          <BusinessCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (businessList.length === 0) {
    // When a business is excluded (it is rendered as the page hero), an
    // empty remainder is expected — render nothing instead of the
    // first-run empty state.
    if (excludeBusinessId) return null;
    return (
      <div className="rounded-2xl border border-dashed border-[rgba(3,33,37,0.12)] bg-white/60 p-10 text-center">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-[#0B363B]/10 to-[#437278]/10 text-[#0B363B]">
          <Building2 className="h-7 w-7" />
        </div>
        <h3 className="text-lg font-bold text-[#032125]">Create Your First Business</h3>
        <p className="mx-auto mt-1 max-w-sm text-sm text-[#437278]">
          Start managing sales, inventory and staff in minutes. Or join an existing business with an invitation.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/zapeera?create=1")}
            className="inline-flex items-center gap-2 rounded-[10px] bg-gradient-to-br from-[#0B363B] to-[#437278] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_4px_16px_rgba(11,54,59,0.25)] hover:opacity-95"
          >
            Create Your First Business
          </button>
          <button
            type="button"
            onClick={() => navigate("/zapeera/invitations")}
            className="inline-flex items-center gap-2 rounded-[10px] border border-[rgba(3,33,37,0.1)] bg-white px-5 py-2.5 text-sm font-semibold text-[#354D51] hover:bg-[#EAFDE8]"
          >
            Join Existing Business
          </button>
        </div>
      </div>
    );
  }

  const isOwner = (b: BusinessCardData) => String(b.createdBy || "") === String(user?.id || "");

  return (
    <>
      <PremiumCrossfade cacheKey="business-cards" className="grid grid-cols-1 gap-4">
        {businessList.map((b: any) => {
          const ent = entitlements[b.id] || {};
          const status = normalizeStatus(ent.subscriptionStatus);
          const style = statusStyle[status];
          // While this business's entitlements are still loading, the
          // empty ent object normalizes to "inactive" — paying customers
          // saw a false "Inactive" chip on every page load until the
          // fetch landed. Show a neutral placeholder instead; the real
          // status renders as soon as the fetch resolves (Round-2 fix).
          const entLoading = loading && !entitlements[b.id];
          const desktopState = desktopByBusiness.get(b.id);
          const role = roleFor(b, user);
          const branchCount = b._count?.branches ?? b.branches?.length ?? 0;
          const isFav = favorites.includes(b.id);
          const owned = isOwner(b);

          return (
            <div
              key={b.id}
              {...premiumTiltProps()}
              className="group relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-[rgba(3,33,37,0.06)] bg-white p-6 shadow-[0_1px_4px_rgba(0,0,0,0.03),0_8px_32px_rgba(0,0,0,0.04)] transition-[transform,box-shadow] duration-300 hover:shadow-[0_14px_44px_rgba(0,0,0,0.09)] focus-within:-translate-y-0.5 focus-within:shadow-[0_14px_44px_rgba(0,0,0,0.09)] active:-translate-y-0.5 motion-reduce:transition-none motion-reduce:transform-none md:flex-row md:items-center md:gap-6"
            >
              <div className="min-w-0 md:flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#0B363B] to-[#437278] text-lg font-bold text-white shadow-[0_6px_18px_rgba(11,54,59,0.25)]"
                    style={{ viewTransitionName: `business-tile-${b.id}` } as CSSProperties}
                  >
                    {b.name?.charAt(0).toUpperCase() || "B"}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-base font-bold tracking-tight text-[#032125]">{b.name}</p>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(b)}
                        aria-label={isFav ? "Unpin business" : "Pin business"}
                        className="shrink-0"
                      >
                        <LiquidStar filled={isFav} className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="truncate text-xs text-[#437278]">
                      {String(b.businessType || "").replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) || "Business"}
                    </p>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#437278] transition-colors hover:bg-[#EAFDE8] hover:text-[#032125]"
                      aria-label="Quick actions"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-[210px] rounded-xl border border-[rgba(3,33,37,0.06)] p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.1)]">
                    <DropdownMenuItem onClick={() => openWorkspace(b)} className="cursor-pointer gap-2.5 rounded-lg py-2 text-sm font-semibold text-[#0B363B]">
                      <ExternalLink className="h-4 w-4" />
                      Open Workspace
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => b.slug && navigate(`/business/${encodeURIComponent(b.slug)}/subscription`)}
                      className="cursor-pointer gap-2.5 rounded-lg py-2 text-sm font-medium text-[#354D51]"
                    >
                      <CreditCard className="h-4 w-4 opacity-60" />
                      Manage Subscription
                    </DropdownMenuItem>
                    {/* Sync Now is desktop-only (2026-10-28): on web the
                        button POSTs /sync/push to the cloud, which
                        succeeds with zero rows moved (web writes go
                        direct to Postgres — there is no local SQLite to
                        push from). Same gate as launchpad / widgets /
                        DesktopStatus (runtime.isDesktop). */}
                    {runtime.isDesktop && (
                      <DropdownMenuItem
                        onClick={() => handleSyncNow(b)}
                        disabled={syncingBusinessId === b.id}
                        className="cursor-pointer gap-2.5 rounded-lg py-2 text-sm font-medium text-[#354D51]"
                      >
                        {syncingBusinessId === b.id ? (
                          <RefreshCw className="h-4 w-4 animate-spin opacity-60" />
                        ) : (
                          <CloudUpload className="h-4 w-4 opacity-60" />
                        )}
                        {syncingBusinessId === b.id ? "Syncing…" : "Sync Now"}
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    {!owned && (
                      <DropdownMenuItem onClick={() => setConfirmAction({ type: "leave", business: b })} className="cursor-pointer gap-2.5 rounded-lg py-2 text-sm font-medium text-amber-600 focus:text-amber-600">
                        <UserMinus className="h-4 w-4" />
                        Leave Business
                      </DropdownMenuItem>
                    )}
                    {owned && (
                      <DropdownMenuItem onClick={() => setConfirmAction({ type: "delete", business: b })} className="cursor-pointer gap-2.5 rounded-lg py-2 text-sm font-medium text-red-600 focus:text-red-600">
                        <Trash2 className="h-4 w-4" />
                        Delete Business
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAFDE8] px-2.5 py-1 text-[11px] font-semibold text-[#354D51]">
                  <User className="h-3 w-3 opacity-60" /> {role}
                </span>
                {entLoading ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-500/15 bg-gray-500/[0.06] px-2.5 py-1 text-[11px] font-semibold text-gray-400">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gray-300" />
                    Checking plan…
                  </span>
                ) : (
                  <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold", style.cls)}>
                    {status === "trial" ? <Crown className="h-3 w-3" /> : <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} />}
                    {ent.plan?.name ? `${ent.plan.name} · ${style.label}` : style.label}
                  </span>
                )}
              </div>
              </div>

              <div className="shrink-0 md:w-72">
              <div className="grid grid-cols-2 gap-3 text-[13px] md:flex md:flex-col md:gap-2">
                <div className="flex items-center gap-2 text-[#354D51]">
                  <Layers className="h-4 w-4 text-[#437278]" />
                  {branchCount} {branchCount === 1 ? "Branch" : "Branches"}
                </div>
                <div className="flex items-center gap-2 text-[#354D51]">
                  <CalendarDays className="h-4 w-4 text-[#437278]" />
                  <span className="truncate">{entLoading ? "Checking plan…" : expiryLabel(status, ent)}</span>
                </div>
              </div>

              {/* Desktop sync status */}
              <div className="mt-3 flex items-center gap-2 border-t border-[rgba(3,33,37,0.05)] pt-3 text-xs text-[#437278]">
                {runtime.isDesktop ? (
                  desktopState?.availableOffline ? (
                    <>
                      <Wifi className="h-3.5 w-3.5 text-green-500" />
                      <span className="text-green-600">Available offline</span>
                      <span className="mx-1">·</span>
                      <Clock className="h-3.5 w-3.5" />
                      <span>{formatDate(desktopState.lastSyncedAt)}</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3.5 w-3.5 text-amber-500" />
                      <span className="text-amber-600">Cloud only</span>
                      <span className="mx-1">·</span>
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Sync pending</span>
                    </>
                  )
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Last synced {formatDate(lastSyncedFor(b, desktopState, runtime.isDesktop))}</span>
                  </>
                )}
              </div>
              </div>

              <div className="flex gap-2 md:shrink-0">
                <button
                  type="button"
                  onClick={() => openWorkspace(b)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-soft transition-all hover:-translate-y-px hover:bg-primary/90 hover:shadow-medium md:w-56 md:flex-none"
                >
                  Open Workspace
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </PremiumCrossfade>

      <AlertDialog open={confirmAction !== null} onOpenChange={(o) => !o && setConfirmAction(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.type === "delete" ? `Delete ${confirmAction?.business.name}?` : `Leave ${confirmAction?.business.name}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.type === "delete"
                ? "This will permanently delete the business and all of its data. This action cannot be undone."
                : "You will lose access to this business unless the owner re-invites you."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-lg">Cancel</AlertDialogCancel>
            {confirmAction?.type === "delete" ? (
              <HoldToConfirmButton
                onConfirm={handleDelete}
                busy={deleting}
                busyLabel="Deleting…"
                className="rounded-lg bg-red-600 text-white hover:bg-red-700"
                aria-label="Hold for 1 second to delete this business"
              >
                Hold to Delete
              </HoldToConfirmButton>
            ) : (
              <AlertDialogAction onClick={handleLeave} className="rounded-lg">
                Leave
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
