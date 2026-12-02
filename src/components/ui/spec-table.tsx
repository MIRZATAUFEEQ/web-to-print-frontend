export interface SpecRow {
  label: string;
  value: string;
  note?: string;
}

export interface SpecTableProps {
  caption?: string;
  rows: SpecRow[];
  className?: string;
}

/**
 * Dense, mobile-friendly specification table using tabular numerals for alignment.
 */
export function SpecTable({ caption, rows, className = "" }: SpecTableProps) {
  return (
    <div className={["w-full overflow-x-auto", className].filter(Boolean).join(" ")}>
      <table className="w-full border-collapse text-left text-sm">
        {caption ? (
          <caption className="mb-2 text-left font-mono text-[11px] uppercase tracking-wider text-muted">
            {caption}
          </caption>
        ) : null}
        <tbody className="divide-y divide-border border-y border-border">
          {rows.map((row) => (
            <tr key={row.label} className="align-top">
              <th
                scope="row"
                className="py-2.5 pr-4 font-sans text-xs font-medium uppercase tracking-wide text-muted sm:w-44"
              >
                {row.label}
              </th>
              <td className="py-2.5 font-mono text-xs font-medium text-ink tabular-nums">
                <div>{row.value}</div>
                {row.note ? (
                  <div className="mt-0.5 font-sans text-xs font-normal text-muted">
                    {row.note}
                  </div>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
