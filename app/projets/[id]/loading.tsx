export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4" aria-busy="true" aria-label="Chargement">
      <div className="skeleton h-9 w-56" />
      <div className="grid gap-3 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-24 rounded-2xl" />)}</div>
      <div className="skeleton h-64 rounded-2xl" />
    </div>
  );
}
