const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

function parseWorkbookRows(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return [];
  const workbook = XLSX.readFile(filePath, { cellDates: true });
  const firstSheetName = workbook.SheetNames[0];
  const firstSheet = workbook.Sheets[firstSheetName];
  if (!firstSheet) return [];

  const rows = XLSX.utils.sheet_to_json(firstSheet, {
    defval: '',
    blankrows: false,
    raw: false,
  });

  return rows.filter((row) => row && Object.values(row).some((value) => value !== '' && value !== null && value !== undefined));
}

function parseWorkbook(filePath) {
  const rows = parseWorkbookRows(filePath);
  return { fileName: path.basename(filePath), rows };
}

module.exports = { parseWorkbook, parseWorkbookRows };
