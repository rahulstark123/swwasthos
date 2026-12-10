import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

// The preview card shown when a Swwasth OS link is shared (WhatsApp, LinkedIn, X, Slack, search results).
export const alt = `${SITE_NAME}: ${SITE_TAGLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PILLS = ["OPD token queue", "Online booking", "e-Prescriptions", "Billing"];

export default async function Image() {
  const logo = await readFile(join(process.cwd(), "public/rasim-labs-logo.svg"));
  const logoSrc = `data:image/svg+xml;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#0a0a0a", padding: 64, color: "#ffffff" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ display: "flex", width: 84, height: 84, borderRadius: 20, background: "#ffffff", alignItems: "center", justifyContent: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img only */}
            <img src={logoSrc} width={64} height={64} alt="" />
          </div>
          <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: 1 }}>{SITE_NAME}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 60, fontWeight: 700, lineHeight: 1.1, maxWidth: 1072 }}>The complete operating system for clinics and hospitals.</div>
          <div style={{ fontSize: 30, color: "#cdeee2" }}>{SITE_TAGLINE}</div>
        </div>
        <div style={{ display: "flex", gap: 14 }}>
          {PILLS.map((p) => (
            <div key={p} style={{ display: "flex", fontSize: 24, padding: "10px 22px", borderRadius: 999, background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.25)" }}>
              {p}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
