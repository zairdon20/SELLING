"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ShoppingCart } from "lucide-react";
import type { SplashScene } from "@/lib/splash-scene";

/**
 * Full-screen brand splash shown once per browser session: a 3D shopper runs
 * down the street behind a trolley of gadgets (see `lib/splash-scene.ts`).
 *
 *   - closes by itself DURATION_MS after the 3D scene is ready
 *   - MAX_WAIT_MS caps the total time, so a slow download never blocks the store
 *   - click, or press Escape, to skip
 *   - without WebGL a plain cart icon is shown instead
 *   - with "reduce motion" enabled the scene is a still frame
 */
const STORAGE_KEY = "twendachina-splash-seen";
const DURATION_MS = 3800;
const MAX_WAIT_MS = 7000;

function alreadySeen() {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false; // storage can be blocked in private mode
  }
}

export function SplashScreen() {
  const [show, setShow] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "unsupported">("loading");
  const stageRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  const dismiss = useCallback(() => {
    setShow(false);
    try {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!alreadySeen()) setShow(true);
  }, []);

  // Three.js is only downloaded when the splash is actually going to be shown.
  useEffect(() => {
    if (!show) return;
    let cancelled = false;
    let scene: SplashScene | undefined;

    import("@/lib/splash-scene")
      .then(({ createSplashScene }) => {
        if (cancelled || !stageRef.current) return;
        scene = createSplashScene(stageRef.current, { still: !!reduceMotion });
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("unsupported");
      });

    return () => {
      cancelled = true;
      // Keep the last frames on screen while the overlay fades out.
      setTimeout(() => scene?.dispose(), 600);
    };
  }, [show, reduceMotion]);

  useEffect(() => {
    if (!show) return;
    const timer = setTimeout(dismiss, MAX_WAIT_MS);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [show, dismiss]);

  useEffect(() => {
    if (!show || status === "loading") return;
    const timer = setTimeout(dismiss, DURATION_MS);
    return () => clearTimeout(timer);
  }, [show, status, dismiss]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[100] flex cursor-pointer select-none flex-col items-center justify-end overflow-hidden pb-[7vh] bg-gradient-to-b from-sky-100 via-white to-emerald-50"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.5, ease: "easeInOut" } }}
          onClick={dismiss}
          aria-hidden="true"
          data-splash={status}
        >
          <motion.div
            ref={stageRef}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: status === "ready" ? 1 : 0 }}
            transition={{ duration: 0.4 }}
          />
          {status === "unsupported" && (
            <ShoppingCart className="absolute top-1/3 h-24 w-24 text-blue-700" />
          )}

          <div className="relative px-4 text-center">
            <p className="text-4xl font-extrabold tracking-tight sm:text-5xl">
              <span className="bg-gradient-to-r from-blue-700 via-violet-600 to-emerald-600 bg-clip-text text-transparent">
                TwendaChina
              </span>
            </p>
            <p className="mt-2 text-sm font-medium text-neutral-600">
              Phones · Tablets · Computers
            </p>
          </div>

          <div className="relative mt-6 h-1.5 w-48 overflow-hidden rounded-full bg-neutral-200">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500"
              initial={{ x: "-100%" }}
              animate={{ x: status === "loading" ? "-90%" : "0%" }}
              transition={{
                duration: status === "loading" ? 0.5 : DURATION_MS / 1000,
                ease: "easeInOut",
              }}
            />
          </div>

          <p className="relative mt-6 text-xs text-neutral-500">Tap to skip</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
