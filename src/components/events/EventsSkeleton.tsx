/** 活动页 Suspense 占位（与 EventsContent 同轮廓，避免查库期间布局跳动） */
export function EventsSkeleton() {
  return (
    <div
      aria-hidden
      className="mx-auto w-full max-w-7xl flex-1 px-4 motion-safe:animate-pulse md:px-6"
    >
      <div className="flex flex-col gap-6 pb-7 pt-9 md:flex-row md:items-end md:justify-between md:pb-10 md:pt-14">
        <div className="space-y-4">
          <div className="h-3 w-40 rounded bg-surface-2" />
          <div className="h-9 w-28 rounded bg-surface-2" />
          <div className="h-3.5 w-80 max-w-full rounded bg-surface-2" />
        </div>
        <div className="h-16 w-full rounded bg-surface-2 md:w-56" />
      </div>
      <div className="mb-5 space-y-3">
        <div className="h-3 w-24 rounded bg-surface-2" />
        <div className="h-7 w-36 rounded bg-surface-2" />
      </div>
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="min-h-[420px] rounded-2xl border border-line bg-surface lg:col-span-7" />
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
          <div className="min-h-[200px] rounded-xl border border-line bg-surface" />
          <div className="min-h-[200px] rounded-xl border border-line bg-surface" />
        </div>
      </div>
    </div>
  );
}
