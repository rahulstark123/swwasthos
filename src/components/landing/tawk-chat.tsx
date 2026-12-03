"use client";

import Script from "next/script";

/**
 * Tawk.to live chat for the public landing page only. It loads after the page becomes interactive,
 * so it does not slow the first paint. Signed-in app pages do not load it.
 */
export default function TawkChat() {
  return (
    <Script id="tawk-to" strategy="afterInteractive">
      {`
var Tawk_API = Tawk_API || {}, Tawk_LoadStart = new Date();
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
