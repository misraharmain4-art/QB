/**
 * DataTable – generic responsive table for dashboard list views.
 * Props:
 *   columns: [{ key, label, render? }]
 *   rows:    array of data objects
 *   loading: bool
 *   emptyMessage: string
 */
import LoadingSpinner from './LoadingSpinner';

export default function DataTable({ columns, rows = [], loading, emptyMessage = 'No data found.' }) {
  if (loading) return <LoadingSpinner />;

  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-background border-b border-border">
            {columns.map((col, idx) => (
              <th key={`${col.key}-${idx}`}
                  className="px-4 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wide whitespace-nowrap">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="text-center text-text-muted py-12 text-sm">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row, i) => (
              <tr key={row.id ?? i}
                  className="border-b border-border last:border-0 hover:bg-background/50 transition-colors">
                {columns.map((col, idx) => (
                  <td key={`${col.key}-${idx}`} className="px-4 py-3 text-text whitespace-nowrap">
                    {col.render ? col.render(row[col.key], row) : row[col.key] ?? '—'}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
