// Google Apps Script Web App cho thư mục SOLIEU trên Google Drive
// Triển khai: Deploy -> New deployment (hoặc Manage deployments -> Edit) -> Web app
// Execute as: Me | Who has access: Anyone (Bất kỳ ai)

const API_TOKEN = 'NHAP_MA_KICH_HOAT_CUA_BAN'; // Trùng với "Mã kích hoạt đồng bộ" trên web
const DEFAULT_FOLDER_NAME = 'solieu';

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function findTargetFolder(folderName) {
  const targetLower = String(folderName || DEFAULT_FOLDER_NAME).trim().toLowerCase();
  const folders = DriveApp.getFolders();
  while (folders.hasNext()) {
    const f = folders.next();
    if (f.getName().trim().toLowerCase() === targetLower) {
      return f;
    }
  }
  return null;
}

function isSupportedSpreadsheetFile(fileName) {
  const lower = String(fileName || '').toLowerCase();
  return lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv');
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const token = String(params.token || '').trim();
    if (!API_TOKEN || token !== API_TOKEN) {
      return jsonResponse({ ok: false, error: 'Unauthorized: invalid token' });
    }

    const mode = String(params.mode || 'all').toLowerCase();
    const folderName = String(params.folder || DEFAULT_FOLDER_NAME).trim();

    if (mode === 'file' && params.fileId) {
      const file = DriveApp.getFileById(String(params.fileId));
      const base64 = Utilities.base64Encode(file.getBlob().getBytes());
      return jsonResponse({
        ok: true,
        fileName: file.getName(),
        updatedAt: file.getLastUpdated().toISOString(),
        base64: base64,
      });
    }

    const folder = findTargetFolder(folderName);
    if (!folder) {
      return jsonResponse({
        ok: false,
        error: 'Không tìm thấy thư mục "' + folderName + '" trên Google Drive.',
      });
    }

    const fileIterator = folder.getFiles();
    const entries = [];
    while (fileIterator.hasNext()) {
      const file = fileIterator.next();
      if (!isSupportedSpreadsheetFile(file.getName())) {
        continue;
      }
      entries.push({
        id: file.getId(),
        fileName: file.getName(),
        updatedAt: file.getLastUpdated().toISOString(),
        _updatedMs: file.getLastUpdated().getTime(),
      });
    }

    // Sắp xếp mới nhất lên đầu
    entries.sort(function (a, b) {
      return b._updatedMs - a._updatedMs;
    });

    const cleanList = entries.map(function (item) {
      return {
        id: item.id,
        fileName: item.fileName,
        updatedAt: item.updatedAt,
      };
    });

    return jsonResponse({
      ok: true,
      files: cleanList,
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}
