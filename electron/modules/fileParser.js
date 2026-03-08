const fs = require('fs');
const path = require('path');
const Papa = require('papaparse');
const XLSX = require('xlsx');
const pdfParse = require('pdf-parse');

async function parseFile(filePath) {
  const name = path.basename(filePath);
  const ext = path.extname(filePath).toLowerCase().replace('.', '');
  const type = ext === 'xls' ? 'excel' : ext === 'xlsx' ? 'excel' : ext;

  try {
    let raw;

    if (ext === 'csv') {
      const text = fs.readFileSync(filePath, 'utf-8');
      const result = Papa.parse(text, { header: true, skipEmptyLines: true });
      if (result.errors.length > 0) {
        const errorMsg = result.errors.map((e) => e.message).join('; ');
        return { name, type, raw: result.data, status: 'success', error: null, parseWarnings: errorMsg };
      }
      raw = result.data;
    } else if (ext === 'xlsx' || ext === 'xls') {
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      raw = XLSX.utils.sheet_to_json(sheet);
    } else if (ext === 'pdf') {
      const buffer = fs.readFileSync(filePath);
      const data = await pdfParse(buffer);
      raw = data.text;
    } else {
      return { name, type: ext, raw: null, status: 'error', error: `Unsupported file type: .${ext}` };
    }

    return { name, type, raw, status: 'success', error: null };
  } catch (err) {
    return { name, type, raw: null, status: 'error', error: err.message };
  }
}

module.exports = { parseFile };
