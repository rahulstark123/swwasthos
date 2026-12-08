"use client";

import Script from "next/script";
import { useEffect } from "react";

/**
 * Tawk.to live chat for the public landing page only. It loads after the page becomes interactive,
 * so it does not slow the first paint.
 *
 * The script stays on the page after a visitor moves into the app (client-side navigation), so the chat is
 * hidden whenever this component is not on screen. The app will get its own chat later.
 */

type TawkWindow = Window & {
  Tawk_API?: { hideWidget?: () => void; showWidget?: () => void };
  __swwasthLanding?: boolean;
};

export default function TawkChat() {
  useEffect(() => {
    const w = window as TawkWindow;
    w.__swwasthLanding = true;
    w.Tawk_API?.showWidget?.();
    return () => {
      w.__swwasthLanding = false;
      w.Tawk_API?.hideWidget?.();
    };
  }, []);

  return (
    <Script id="tawk-to" strategy="afterInteractive">
      {`
var Tawk_API = Tawk_API || {}, Tawk_LoadStart = new Date();
// If the visitor has already left the landing page when the chat finishes loading, keep it hidden.
Tawk_API.onLoad = function () {
  if (!window.__swwasthLanding) Tawk_API.hideWidget();
};
(function () {
  var s1 = document.createElement("script"), s0 = document.getElementsByTagName("script")[0];
  s1.async = true;
  s1.src = "https://embed.tawk.to/6b113b87e2258aa1a4458789/1k8tl13c0";
  s1.charset = "UTF-8";
  s1.setAttribute("crossorigin", "*");
  s0.parentNode.insertBefore(s1, s0);
})();
`}
    </Script>
  );
}
