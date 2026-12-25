import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const inputPath = path.join(rootDir, 'companies.csv');
const outputPath = path.join(rootDir, 'src', 'data', 'companies.json');

/**
 * RFC 4180 compliant CSV line parser (handles quoted fields and escaped quotes).
 */
function parseCsv(content) {
  const rows = [];
  let current = '';
  let row = [];
  let inQuotes = false;

  // Strip UTF-8 BOM if present
  const text = content.replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(current);
      current = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(current);
      rows.push(row);
      row = [];
      current = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(current);
      rows.push(row);
      row = [];
      current = '';
    } else {
      current += ch;
    }
  }

  if (current.length > 0 || row.length > 0) {
    row.push(current);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

function normalizeDate(value) {
  const trimmed = (value || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

function main() {
  if (!fs.existsSync(inputPath)) {
    console.error(`Input CSV not found at ${inputPath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(inputPath, 'utf-8');
  const rows = parseCsv(raw);
  if (rows.length < 2) {
    console.error('CSV has no data rows.');
    process.exit(1);
  }

  const headers = rows[0].map((h) => h.trim());
  const expected = [
    'company_number',
    'name',
    'old_name',
    'state',
    'incorporated',
    'status',
    'paid_up_capital_inr',
  ];

  for (const col of expected) {
    if (!headers.includes(col)) {
      console.error(`Missing expected column: ${col}`);
      process.exit(1);
    }
  }

  const idx = Object.fromEntries(headers.map((h, i) => [h, i]));
  const seenIds = new Set();
  const records = [];

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const companyNumber = (r[idx.company_number] || '').trim();
    if (!companyNumber) continue;
    if (seenIds.has(companyNumber)) {
      console.warn(`Duplicate company_number skipped at row ${i + 1}: ${companyNumber}`);
      continue;
    }
    seenIds.add(companyNumber);

    const oldNameRaw = (r[idx.old_name] || '').trim();
    const capitalRaw = (r[idx.paid_up_capital_inr] || '').replace(/[^\d.]/g, '');
    const capitalNum = capitalRaw ? Number(capitalRaw) : 0;

    records.push({
      company_number: companyNumber,
      name: (r[idx.name] || '').trim(),
      old_name: oldNameRaw || null,
      state: (r[idx.state] || '').trim(),
      incorporated: normalizeDate(r[idx.incorporated]),
      status: (r[idx.status] || '').trim(),
      paid_up_capital_inr: Number.isFinite(capitalNum) ? capitalNum : 0,
    });
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(records, null, 2), 'utf-8');
  console.log(`Converted ${records.length} company records to ${path.relative(rootDir, outputPath)}`);
}

main();
