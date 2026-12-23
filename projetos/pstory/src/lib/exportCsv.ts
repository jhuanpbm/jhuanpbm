export function downloadCsv(filename: string, rows: object[]): void {
  const headers = Object.keys(rows[0] ?? { aviso: 'sem dados' });
  const escape = (value: unknown) => {
    const text = value === null || value === undefined ? '' : String(value);
    return '"' + text.replace(/"/g, '""') + '"';
  };
  const csv = [headers.join(';'), ...rows.map((row) => {
    const record = row as Record<string, unknown>;
    return headers.map((header) => escape(record[header])).join(';');
  })].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
