import type { DeviceCategory } from "@cyvra/shared";

export const VALID_DEVICE_CATEGORIES: readonly DeviceCategory[] = [
  "LAPTOP",
  "DESKTOP",
  "MOBILE",
  "TABLET",
  "SERVER",
  "NETWORKING",
  "PERIPHERAL",
] as const;

const CATEGORY_SET = new Set<string>(VALID_DEVICE_CATEGORIES);

const CATEGORY_ALIASES: Record<string, DeviceCategory> = {
  LAPTOPS: "LAPTOP",
  NOTEBOOK: "LAPTOP",
  MACBOOK: "LAPTOP",
  DESKTOPS: "DESKTOP",
  PC: "DESKTOP",
  WORKSTATION: "DESKTOP",
  MOBILES: "MOBILE",
  PHONE: "MOBILE",
  SMARTPHONE: "MOBILE",
  IPHONE: "MOBILE",
  ANDROID: "MOBILE",
  TABLETS: "TABLET",
  IPAD: "TABLET",
  SERVERS: "SERVER",
  NETWORK: "NETWORKING",
  ROUTER: "NETWORKING",
  SWITCH: "NETWORKING",
  PERIPHERALS: "PERIPHERAL",
  MONITOR: "PERIPHERAL",
  PRINTER: "PERIPHERAL",
};

/** Exact column headers matching the fields on My devices and Our devices. */
export const DEVICE_CSV_HEADERS = [
  "Category",
  "Brand",
  "Model",
  "Serial number",
  "Condition notes",
  "Accessories",
] as const;

export interface ParsedDeviceRow {
  rowNumber: number;
  rawCategory: string;
  category: DeviceCategory | null;
  manufacturer: string;
  model: string;
  serialNumber?: string;
  conditionNotes?: string;
  accessories?: string;
  errors: string[];
}

/** RFC 4180 CSV parser supporting UTF-8 BOM, quoted fields with commas, escaped quotes, and CRLF. */
function parseCsvMatrix(raw: string): string[][] {
  const text = raw.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function resolveCategory(raw: string): DeviceCategory | null {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z]/g, "");
  if (CATEGORY_SET.has(cleaned)) return cleaned as DeviceCategory;
  return CATEGORY_ALIASES[cleaned] ?? null;
}

/** Parses an uploaded or pasted CSV into validated rows ready for batch device creation. */
export function parseDeviceCsv(text: string): ParsedDeviceRow[] {
  const matrix = parseCsvMatrix(text);
  if (matrix.length === 0) return [];

  // Default column positions matching DEVICE_CSV_HEADERS
  let colMap = {
    category: 0,
    brand: 1,
    model: 2,
    serialNumber: 3,
    conditionNotes: 4,
    accessories: 5,
  };
  let startIndex = 0;

  const firstNormalized = matrix[0]!.map(normalizeHeader);
  const looksLikeHeader =
    firstNormalized.includes("category") ||
    firstNormalized.includes("brand") ||
    firstNormalized.includes("manufacturer") ||
    firstNormalized.includes("model");

  if (looksLikeHeader) {
    startIndex = 1;
    const findIdx = (...names: string[]) => firstNormalized.findIndex((h) => names.includes(h));
    const catIdx = findIdx("category", "devicecategory", "type");
    const brandIdx = findIdx("brand", "manufacturer", "make");
    const modelIdx = findIdx("model", "devicemodel", "modelname");
    const serialIdx = findIdx("serialnumber", "serial", "serialassettag", "assettag", "imei", "sn");
    const condIdx = findIdx("conditionnotes", "condition", "notes");
    const accIdx = findIdx("accessories", "accessory", "includedaccessories");

    colMap = {
      category: catIdx >= 0 ? catIdx : 0,
      brand: brandIdx >= 0 ? brandIdx : 1,
      model: modelIdx >= 0 ? modelIdx : 2,
      serialNumber: serialIdx >= 0 ? serialIdx : 3,
      conditionNotes: condIdx >= 0 ? condIdx : 4,
      accessories: accIdx >= 0 ? accIdx : 5,
    };
  }

  const parsed: ParsedDeviceRow[] = [];
  for (let i = startIndex; i < matrix.length; i++) {
    const cells = matrix[i]!;
    const rawCategory = (cells[colMap.category] ?? "").trim();
    const manufacturer = (cells[colMap.brand] ?? "").trim();
    const model = (cells[colMap.model] ?? "").trim();
    const serialNumber = (cells[colMap.serialNumber] ?? "").trim() || undefined;
    const conditionNotes = (cells[colMap.conditionNotes] ?? "").trim() || undefined;
    const accessories = (cells[colMap.accessories] ?? "").trim() || undefined;

    if (!rawCategory && !manufacturer && !model && !serialNumber && !conditionNotes && !accessories) {
      continue;
    }

    const category = resolveCategory(rawCategory);
    const errors: string[] = [];
    if (!category) {
      errors.push(
        `Invalid Category "${rawCategory || "(blank)"}". Use: ${VALID_DEVICE_CATEGORIES.join(", ")}`,
      );
    }
    if (!manufacturer) {
      errors.push("Brand is required");
    } else if (manufacturer.length > 80) {
      errors.push("Brand must be 80 characters or fewer");
    }
    if (!model) {
      errors.push("Model is required");
    } else if (model.length > 80) {
      errors.push("Model must be 80 characters or fewer");
    }
    if (serialNumber && serialNumber.length > 100) {
      errors.push("Serial number must be 100 characters or fewer");
    }
    if (conditionNotes && conditionNotes.length > 2000) {
      errors.push("Condition notes must be 2000 characters or fewer");
    }
    if (accessories && accessories.length > 1000) {
      errors.push("Accessories must be 1000 characters or fewer");
    }

    parsed.push({
      rowNumber: i + 1,
      rawCategory,
      category,
      manufacturer,
      model,
      serialNumber,
      conditionNotes,
      accessories,
      errors,
    });
  }

  return parsed;
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

/** Generates an Excel-ready UTF-8 BOM CSV template matching My devices / Our devices fields. */
export function buildDeviceCsvTemplate(): string {
  const sampleRows: string[][] = [
    [
      "LAPTOP",
      "Lenovo",
      "ThinkPad T14 Gen 2",
      "PF3SAMPLE01",
      "Good condition, minor lid wear, battery healthy",
      "Original 65W USB-C charger, sleeve",
    ],
    [
      "MOBILE",
      "Samsung",
      "Galaxy S23 5G",
      "359001SAMPLE02",
      "Screen clean, unlocked, ready for CYVRA Erase",
      "Box, USB-C cable",
    ],
  ];

  const lines = [
    DEVICE_CSV_HEADERS.map(escapeCsvCell).join(","),
    ...sampleRows.map((r) => r.map(escapeCsvCell).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

/** Triggers a browser download of the Excel-compatible CSV template. */
export function downloadDeviceCsvTemplate(fileName = "cyvra-bidx-devices-template.csv"): void {
  const csv = buildDeviceCsvTemplate();
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
