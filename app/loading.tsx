export default function Loading() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-10 animate-pulse space-y-8">
      <div className="h-56 bg-slate-200 rounded-2xl" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-44 bg-slate-200 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
