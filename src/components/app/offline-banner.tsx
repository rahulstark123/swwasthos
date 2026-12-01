"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "./ui";

// Subscribes to the browser's online/offline events. Server render assumes online, so nothing flashes.
const subscribe = (onChange: () => void) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};
const isOnline = () => navigator.onLine;

/** A banner across the top of the app while the device has no internet connection. */
export default function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, isOnline, () => true);
  if (online) return null;
  return (
    <div role="alert" className="fixed inset-x-0 top-0 z-50 flex items-center gap-gutter-sm bg-error-container px-gutter-lg py-gutter-sm font-body text-body-sm text-on-error-container">
      <Icon name="wifi_off" className="text-title-md" />
      <span>Oops, looks like your internet is not working. Pages will refresh once you are back online.</span>
    </div>
  );
}
