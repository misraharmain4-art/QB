export function StoreCardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="h-36 skeleton" />
      <div className="p-4 space-y-3">
        <div className="h-4 skeleton rounded w-3/4" />
        <div className="h-3 skeleton rounded w-1/2" />
        <div className="h-3 skeleton rounded w-full" />
        <div className="flex justify-between pt-1">
          <div className="h-3 skeleton rounded w-1/3" />
          <div className="h-3 skeleton rounded w-1/4" />
        </div>
      </div>
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="h-40 skeleton" />
      <div className="p-3 space-y-2.5">
        <div className="h-3 skeleton rounded w-1/3" />
        <div className="h-4 skeleton rounded w-4/5" />
        <div className="h-3 skeleton rounded w-1/2" />
        <div className="flex justify-between items-center pt-2 border-t border-border">
          <div className="h-5 skeleton rounded w-16" />
          <div className="h-7 skeleton rounded-lg w-16" />
        </div>
      </div>
    </div>
  );
}

export function PageHeaderSkeleton() {
  return (
    <div className="space-y-3">
      <div className="h-7 skeleton rounded w-48" />
      <div className="h-4 skeleton rounded w-80" />
    </div>
  );
}
