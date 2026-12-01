import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

/** Lets the app be installed on phones and desktops, and gives search engines its name and colours. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME}: clinic and hospital management`,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f9f8",
    theme_color: "#123b35",
    lang: "en-IN",
    categories: ["medical", "health", "business", "productivity"],
    icons: [{ src: "/swwasth-logo.png", sizes: "284x260", type: "image/png", purpose: "any" }],
  };
}
