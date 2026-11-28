"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, RefreshCw, Share, WifiOff, X } from "lucide-react";
import { toast } from "sonner";
import { useOnlineStatus } from "@/lib/useOnlineStatus";

// Not in lib.dom.d.ts yet
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "marginalia.pwaInstallDismissed.v1";
const DISMISS_DAYS = 14;

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

// iOS Safari has no install prompt: the user must use Share > Add to Home Screen
function isIosSafari(): boolean {
  const ua = navigator.userAgent;

  const isIos =
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  const otherBrowser = /crios|fxios|edgios|opios/i.test(ua);

  return isIos && !otherBrowser;
}

function recentlyDismissed(): boolean {
  try {
    const raw = window.localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < DISMISS_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

export default function PwaManager() {
  const online = useOnlineStatus();
  const wasOffline = useRef(false);

  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(
    null,
  );
  const [installEvent, setInstallEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [installDismissed, setInstallDismissed] = useState(true); // hidden until checked

  // ---------- Service worker registration (production only) ----------
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;

    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloading = false;

    // After the user accepts an update the new worker takes over: reload once.
    // (Skipped on the very first install, where there is nothing to replace.)
    const onControllerChange = () => {
      if (!hadController || reloading) return;
      reloading = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      onControllerChange,
    );

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((registration) => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(registration.waiting);
        }

        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          if (!worker) return;

          worker.addEventListener("statechange", () => {
            if (
              worker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setWaitingWorker(worker);
            }
          });
        });
      })
      .catch((error) => {
        console.error("Service worker registration failed:", error);
      });

    return () => {
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange,
      );
    };
  }, []);

  // ---------- Install prompt ----------
  useEffect(() => {
    if (isStandalone()) return; // already installed

    setInstallDismissed(recentlyDismissed());

    const onBeforeInstall = (e: Event) => {
      e.preventDefault(); // keep it for our own button
      setInstallEvent(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setInstallEvent(null);
      setShowIosHint(false);
      toast.success("Marginalia installed");
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    if (isIosSafari()) setShowIosHint(true);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // ---------- "Back online" toast ----------
  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
    } else if (wasOffline.current) {
      wasOffline.current = false;
      toast.success("Back online");
    }
  }, [online]);

  const dismissInstall = useCallback(() => {
    setInstallDismissed(true);

    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  }, []);

  const handleInstall = useCallback(async () => {
    if (!installEvent) return;

    await installEvent.prompt();
    const { outcome } = await installEvent.userChoice;

    setInstallEvent(null); // the event can only be used once

    if (outcome === "dismissed") dismissInstall();
  }, [installEvent, dismissInstall]);

  const applyUpdate = useCallback(() => {
    waitingWorker?.postMessage({ type: "SKIP_WAITING" });
  }, [waitingWorker]);

  const canInstall = !installDismissed && (installEvent || showIosHint);

  return (
    <>
      {/* Offline bar */}
      {!online && (
        <div
          role="status"
          className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-ink px-4 pb-1.5 pt-[max(0.375rem,env(safe-area-inset-top))] text-[12.5px] font-medium text-canvas"
        >
          <WifiOff className="h-3.5 w-3.5" strokeWidth={2.25} />
          You're offline. Changes can't be saved until you reconnect.
        </div>
      )}

      {/* Update available (has priority over the install banner) */}
      {waitingWorker && (
        <Banner
          icon={<RefreshCw className="h-5 w-5" strokeWidth={2} />}
          title="Update available"
          text="A new version of Marginalia is ready."
          actionLabel="Refresh"
          onAction={applyUpdate}
        />
      )}

      {/* Install */}
      {!waitingWorker && canInstall && installEvent && (
        <Banner
          icon={<Download className="h-5 w-5" strokeWidth={2} />}
          title="Install Marginalia"
          text="Add it to your home screen for quick, full-screen access."
          actionLabel="Install"
          onAction={handleInstall}
          onClose={dismissInstall}
        />
      )}

      {/* Install hint for iOS Safari */}
      {!waitingWorker && canInstall && !installEvent && showIosHint && (
        <Banner
          icon={<Share className="h-5 w-5" strokeWidth={2} />}
          title="Install Marginalia"
          text="Tap Share, then “Add to Home Screen”."
          onClose={dismissInstall}
        />
      )}
    </>
  );
}

function Banner({
  icon,
  title,
  text,
  actionLabel,
  onAction,
  onClose,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose?: () => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4 sm:bottom-6">
      <div
        role="region"
        aria-label={title}
        className="pointer-events-auto flex w-full max-w-md animate-fade-in items-center gap-3 rounded-card border-theme border-border bg-surface-solid px-4 py-3 shadow-card-hover"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
          {icon}
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold leading-tight text-ink">
            {title}
          </p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-ink-soft">
            {text}
          </p>
        </div>

        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="tap-scale shrink-0 rounded-control bg-accent px-3.5 py-1.5 text-[13px] font-semibold text-on-accent transition-colors hover:bg-accent-hover"
          >
            {actionLabel}
          </button>
        )}

        {onClose && (
          <button
            type="button"
            aria-label="Dismiss"
            onClick={onClose}
            className="tap-scale flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-accent-soft hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        )}
      </div>
    </div>
  );
}