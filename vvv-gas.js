// ============================================
// VVV KPI Điều hành — Google Apps Script API
// Paste vào Extensions → Apps Script → Code.gs
// ============================================

const SHEET_CONFIG = "CONFIG";
const SHEET_DATA = "KPI_DATA";

// --- CORS headers ---
function createCorsResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// --- GET: Đọc data ---
function doGet(e) {
  try {
    const action = e.parameter.action;

    if (action === "getConfig") {
      return createCorsResponse({ ok: true, data: getConfig() });
    }

    if (action === "getData") {
      const month = parseInt(e.parameter.month);
      const year = parseInt(e.parameter.year);
      return createCorsResponse({ ok: true, data: getData(month, year) });
    }

    if (action === "getMonths") {
      return createCorsResponse({ ok: true, data: getMonths() });
    }

    return createCorsResponse({ ok: false, error: "Unknown action" });
  } catch (err) {
    return createCorsResponse({ ok: false, error: err.message });
  }
}

// --- POST: Ghi data ---
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const action = body.action;

    if (action === "saveData") {
      saveData(body.month, body.year, body.employees, body.paxActual);
      return createCorsResponse({ ok: true });
    }

    if (action === "saveConfig") {
      saveConfig(body.config);
      return createCorsResponse({ ok: true });
    }

    if (action === "saveHR") {
      saveHR(body.month, body.year, body.hr);
      return createCorsResponse({ ok: true });
    }

    return createCorsResponse({ ok: false, error: "Unknown action" });
  } catch (err) {
    return createCorsResponse({ ok: false, error: err.message });
  }
}

// --- Helper: Đọc CONFIG ---
function getConfig() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ws = ss.getSheetByName(SHEET_CONFIG);
  const data = ws.getDataRange().getValues();
  const cfg = {};
  data.forEach(row => {
    if (row[0]) cfg[row[0]] = row[1];
  });
  return cfg;
}

// --- Helper: Ghi CONFIG ---
function saveConfig(config) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ws = ss.getSheetByName(SHEET_CONFIG);
  ws.clearContents();
  const keys = Object.keys(config);
  const values = keys.map(k => [k, config[k]]);
  if (values.length > 0) {
    ws.getRange(1, 1, values.length, 2).setValues(values);
  }
}

// --- Helper: Đọc KPI data theo tháng ---
function getData(month, year) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ws = ss.getSheetByName(SHEET_DATA);
  const all = ws.getDataRange().getValues();

  if (all.length <= 1) return [];

  const headers = all[0];
  const rows = all.slice(1);
  const result = [];

  rows.forEach(row => {
    if (parseInt(row[0]) === month && parseInt(row[1]) === year) {
      const obj = {};
      headers.forEach((h, i) => { obj[h] = row[i]; });
      result.push(obj);
    }
  });

  return result;
}

// --- Helper: Lấy danh sách tháng đã có data ---
function getMonths() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ws = ss.getSheetByName(SHEET_DATA);
  const all = ws.getDataRange().getValues();

  if (all.length <= 1) return [];

  const set = new Set();
  all.slice(1).forEach(row => {
    if (row[0] && row[1]) set.add(`${row[0]}/${row[1]}`);
  });

  return Array.from(set).sort();
}

// --- Helper: Lưu KPI data (upsert theo month+year+empId) ---
function saveData(month, year, employees, paxActual) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ws = ss.getSheetByName(SHEET_DATA);
  const all = ws.getDataRange().getValues();
  const headers = all[0];
  const now = new Date().toISOString();

  // Xoá rows cũ của tháng này
  const rowsToDelete = [];
  for (let i = all.length - 1; i >= 1; i--) {
    if (parseInt(all[i][0]) === month && parseInt(all[i][1]) === year) {
      rowsToDelete.push(i + 1); // 1-indexed
    }
  }
  rowsToDelete.forEach(r => ws.deleteRow(r));

  // Ghi rows mới
  const colMap = {};
  headers.forEach((h, i) => { colMap[h] = i; });

  employees.forEach(emp => {
    const row = new Array(headers.length).fill("");
    row[colMap["month"]] = month;
    row[colMap["year"]] = year;
    row[colMap["paxActual"]] = paxActual || 0;
    row[colMap["updatedAt"]] = now;

    Object.keys(emp).forEach(k => {
      if (colMap[k] !== undefined) row[colMap[k]] = emp[k];
    });

    ws.appendRow(row);
  });
}

// --- Helper: Lưu HR data cho Ngân (ghi vào cùng row NV06) ---
function saveHR(month, year, hr) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ws = ss.getSheetByName(SHEET_DATA);
  const all = ws.getDataRange().getValues();
  const headers = all[0];

  const colMap = {};
  headers.forEach((h, i) => { colMap[h] = i; });

  for (let i = 1; i < all.length; i++) {
    if (parseInt(all[i][0]) === month &&
        parseInt(all[i][1]) === year &&
        all[i][colMap["empId"]] === "NV06") {
      // Update HR scores
      Object.keys(hr).forEach(k => {
        if (colMap[k] !== undefined) {
          ws.getRange(i + 1, colMap[k] + 1).setValue(hr[k]);
        }
      });
      ws.getRange(i + 1, colMap["updatedAt"] + 1).setValue(new Date().toISOString());
      break;
    }
  }
}
