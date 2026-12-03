import type { DesignTable } from '../types';

/** Grid of inputs for a table's cells, with buttons to add and remove rows and columns. */
export function TableGridEditor({
  table,
  onChange,
}: {
  table: DesignTable;
  onChange: (table: DesignTable) => void;
}) {
  const columns = table.rows[0]?.length || 1;
  const setRows = (rows: string[][]) => onChange({ ...table, rows });
  return (
    <div className="dz-table-editor">
      <div className="dz-table-grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {table.rows.map((row, rowIndex) =>
          row.map((cell, columnIndex) => (
            <input
              key={`${rowIndex}-${columnIndex}`}
              className={table.header && rowIndex === 0 ? 'is-header' : ''}
              value={cell}
              aria-label={`Row ${rowIndex + 1}, column ${columnIndex + 1}`}
              onChange={(event) =>
                setRows(
                  table.rows.map((r, ri) =>
                    ri === rowIndex ? r.map((c, ci) => (ci === columnIndex ? event.target.value : c)) : r,
                  ),
                )
              }
            />
          )),
        )}
      </div>
      <div className="dz-table-actions">
        <button type="button" onClick={() => setRows([...table.rows, Array<string>(columns).fill('')])}>
          + Row
        </button>
        <button
          type="button"
          disabled={table.rows.length <= 1}
          onClick={() => setRows(table.rows.slice(0, -1))}
        >
          − Row
        </button>
        <button
          type="button"
          disabled={columns >= 8}
          onClick={() => setRows(table.rows.map((row) => [...row, '']))}
        >
          + Column
        </button>
        <button
          type="button"
          disabled={columns <= 1}
          onClick={() => setRows(table.rows.map((row) => row.slice(0, -1)))}
        >
          − Column
        </button>
      </div>
    </div>
  );
}
