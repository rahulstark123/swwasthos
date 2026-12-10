export default function AdminLoading() {
  return (
    <div className="flex flex-col gap-gutter-lg" aria-busy="true" aria-label="Loading">
      <div className="h-9 w-64 animate-pulse rounded-md bg-surface-container-high motion-reduce:animate-none" />
      <div className="grid grid-cols-2 gap-gutter-md xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-lg bg-surface-container-high motion-reduce:animate-none" />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-lg bg-surface-container-high motion-reduce:animate-none" />
    </div>
  );
}
