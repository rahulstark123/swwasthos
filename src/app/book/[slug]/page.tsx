import { connection } from "next/server";
import BookingFlow from "@/components/booking/booking-flow";
import { getPublicBookingPage } from "@/lib/public-booking";

// Reads the clinic's live services, doctors and free times, so it cannot be prerendered.
export const instant = false;

export default async function BookPage({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  const page = await getPublicBookingPage(slug);

  if (!page) {
    return (
      <div className="mx-auto max-w-md px-gutter-md py-section text-center">
        <p className="font-headline text-headline-md text-on-surface">Booking page not found</p>
        <p className="mt-2 font-body text-body-md text-on-surface-variant">Check the link your clinic shared with you.</p>
      </div>
    );
  }

  return <BookingFlow page={page} />;
}
