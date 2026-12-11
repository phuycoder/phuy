import * as XLSX from 'xlsx';
import { RouterApiError, dispatchFirebaseRoute } from './firebaseRouter';

export function setMemoryToken(_token: string | null): void {
  // Firebase Authentication manages session tokens automatically.
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T = unknown>(
  url: string,
  init: RequestInit = {},
): Promise<T> {
  try {
    return await dispatchFirebaseRoute<T>(url, init);
  } catch (err) {
    if (err instanceof RouterApiError) {
      throw new ApiError(err.message, err.status, err.code);
    }
    if (err instanceof ApiError) {
      throw err;
    }
    const rawMsg = err instanceof Error ? err.message : 'Lỗi kết nối dữ liệu Firebase';
    let parsedMsg = rawMsg;
    try {
      const parsed = JSON.parse(rawMsg) as { error?: string };
      if (parsed?.error) parsedMsg = parsed.error;
    } catch {
      // keep raw message
    }
    throw new ApiError(parsedMsg, 500);
  }
}

export function exportToExcel(
  rows: Array<Record<string, unknown>>,
  sheetName: string,
  filename: string,
): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export async function readExcelRows(file: File): Promise<Array<Record<string, unknown>>> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const ws = wb.Sheets[firstSheet];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
}
