// CSV parsing for Google's published-sheet output (RFC 4180 style).
// Summaries can hold commas, quotes and line breaks, so a split(',') parser is not enough.

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  // A byte order mark would otherwise stick to the first header.
  const s = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  // Last line without a trailing newline.
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  // Line breaks inside a cell usually come through as \n, but normalise any \r\n too.
  return rows.map((r) => r.map((f) => f.replace(/\r\n?/g, '\n')));
}

// 0 -> A, 25 -> Z, 26 -> AA. Used for "Fix this in cell E3" references.
export function columnLetter(index) {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

// rowIndex is 0-based into the CSV rows; sheets count from 1.
export const cellRef = (rowIndex, colIndex) => `${columnLetter(colIndex)}${rowIndex + 1}`;
