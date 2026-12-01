import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { absoluteUrl } from "@/lib/site";

/**
 * Every public page, plus each clinic's online booking page that has at least one bookable service.
 * Booking pages help patients find their clinic on Google, and are already public by design.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Clinic pages change as clinics join, so this is built when it is requested, not at build time.
  await connection();
  const now = new Date();

  const pages: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/about"), lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: absoluteUrl("/signup"), lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: absoluteUrl("/login"), lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: absoluteUrl("/privacy"), lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: absoluteUrl("/terms"), lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  try {
    const clinics = await db.workspace.findMany({
      where: { bookingSlug: { not: null }, bookingTypes: { some: { active: true } } },
      select: { bookingSlug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 45_000,
    });
    for (const c of clinics) {
      if (c.bookingSlug) pages.push({ url: absoluteUrl(`/book/${c.bookingSlug}`), lastModified: c.updatedAt, changeFrequency: "daily", priority: 0.8 });
    }
  } catch (err) {
    // A database hiccup should never break the sitemap: the public pages above are still listed.
    console.warn("[sitemap] could not list clinic booking pages:", err instanceof Error ? err.message : err);
  }

  return pages;
}
