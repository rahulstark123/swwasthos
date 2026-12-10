/** Sends a landing-page demo request to /api/demo-requests. Used by the hero form and the demo dialog. */

export type DemoRequestInput = {
  source: "hero" | "demo-modal";
  name: string;
  workEmail: string;
  organisation?: string;
  /** ISO country code chosen for the phone number, e.g. "IN". Optional. */
  phoneCountry?: string;
  /** National number as typed. Spaces are allowed. */
  phone?: string;
};

export async function sendDemoRequest(input: DemoRequestInput): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/demo-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      cache: "no-store",
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const first = body?.fieldErrors ? (Object.values(body.fieldErrors)[0] as string | undefined) : undefined;
      return { ok: false, error: first ?? body?.error ?? "Could not send your request. Try again." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Oops, looks like your internet is not working. Check the connection and try again." };
  }
}
