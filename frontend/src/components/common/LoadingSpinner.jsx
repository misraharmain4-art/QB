export default function LoadingSpinner({ fullscreen = false, size = 'md' }) {
  const sizes = { sm: 'h-4 w-4', md: 'h-8 w-8', lg: 'h-12 w-12' };

  const spinner = (
    <div
      className={`${sizes[size]} animate-spin rounded-full border-2 border-mint border-t-primary`}
      role="status"
      aria-label="Loading"
    />
  );

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
        <div className="flex flex-col items-center gap-4">
          {spinner}
          <span className="text-sm text-text-muted font-medium">Loading…</span>
        </div>
      </div>
    );
  }

  return <div className="flex justify-center py-8">{spinner}</div>;
}
