import Image from "next/image";

/** "An initiative by Rasim Labs", shown at the foot of the app sidebar. Links to the parent company. */
export default function RasimLabsCredit() {
  return (
    <a
      href="https://rasimlabs.store"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="An initiative by Rasim Labs, opens rasimlabs.store in a new tab"
      className="mx-gutter-md mb-gutter-sm flex items-center gap-gutter-sm rounded-md px-gutter-sm py-2 transition-colors duration-state-change hover:bg-surface-container-low"
    >
      <Image src="/rasim-labs-logo.svg" alt="" width={20} height={20} unoptimized />
      <span className="font-body text-body-sm text-on-surface-variant">
        An initiative by <span className="font-label text-on-surface">Rasim Labs</span>
      </span>
    </a>
  );
}
