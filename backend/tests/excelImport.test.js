const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const XLSX = require('xlsx');
const { parseWorkbookRows } = require('../utils/excelImport');

test('parseWorkbookRows reads the first worksheet rows', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'erp-import-'));
  const filePath = path.join(dir, 'data.xlsx');
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([['name', 'age'], ['Alice', 30], ['Bob', 25]]);
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  XLSX.writeFile(wb, filePath);

  const rows = parseWorkbookRows(filePath);
  assert.deepEqual(rows, [{ name: 'Alice', age: 30 }, { name: 'Bob', age: 25 }]);
});
