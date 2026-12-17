export type FleetTruckCsvRow = {
  plate: string;
  truck_type: string;
  make: string | null;
  model: string | null;
  year: number | null;
  depot_name: string;
  depot_address: string;
  depot_latitude: number;
  depot_longitude: number;
};

export type FleetCsvError =
  | "empty"
  | "malformed"
  | "headers"
  | "tooManyRows"
  | "rowShape"
  | "invalidPlate"
  | "duplicatePlate"
  | "invalidYear"
  | "invalidLocation"
  | "invalidText"
  | "countMismatch";

const HEADERS = [
  "plate",
  "truck_type",
  "make",
  "model",
  "year",
  "depot_name",
  "depot_address",
  "depot_latitude",
  "depot_longitude",
] as const;

export const MAX_FLEET_CSV_BYTES = 512 * 1024;
export const MAX_FLEET_CSV_ROWS = 500;

function parseRecords(input: string): string[][] | null {
  const records: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let quoteClosed = false;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (inQuotes) {
      if (char === '"' && input[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
        quoteClosed = true;
      } else {
        field += char;
      }
      continue;
    }

    if (char === ',') {
      row.push(field);
      field = "";
      continue;
    }
    if (char === "\r" || char === "\n") {
      if (char === "\r" && input[i + 1] === "\n") i += 1;
      row.push(field);
      records.push(row);
      row = [];
      field = "";
      quoteClosed = false;
      continue;
    }
    if (char === '"' && field.length === 0 && !quoteClosed) {
      inQuotes = true;
      continue;
    }
    if (quoteClosed && char.trim() !== "") return null;
    field += char;
  }

  if (inQuotes) return null;
  if (field.length || row.length || quoteClosed) {
    row.push(field);
    records.push(row);
  }
  return records;
}

export function parseFleetTruckCsv(
  source: string,
  expectedCount: number,
): { rows: FleetTruckCsvRow[]; error?: FleetCsvError } {
  const csv = source.replace(/^\uFEFF/, "");
  if (!csv.trim()) return { rows: [], error: "empty" };
  const records = parseRecords(csv);
  if (!records || records.length === 0) return { rows: [], error: "malformed" };

  const headers = records[0].map((value) => value.trim().toLowerCase());
  if (headers.length !== HEADERS.length || HEADERS.some((header) => !headers.includes(header))) {
    return { rows: [], error: "headers" };
  }

  const dataRows = records.slice(1).filter((record) => record.some((value) => value.trim() !== ""));
  if (dataRows.length > MAX_FLEET_CSV_ROWS) return { rows: [], error: "tooManyRows" };
  if (dataRows.length !== expectedCount) return { rows: [], error: "countMismatch" };

  const index = new Map(headers.map((header, position) => [header, position]));
  const seenPlates = new Set<string>();
  const rows: FleetTruckCsvRow[] = [];

  for (const record of dataRows) {
    if (record.length !== headers.length) return { rows: [], error: "rowShape" };
    const get = (header: (typeof HEADERS)[number]) => (record[index.get(header)!] ?? "").trim();
    const plate = get("plate").toLocaleUpperCase("tr-TR");
    const truckType = get("truck_type");
    const make = get("make");
    const model = get("model");
    const yearText = get("year");
    const depotName = get("depot_name");
    const depotAddress = get("depot_address");
    const latitude = Number(get("depot_latitude"));
    const longitude = Number(get("depot_longitude"));

    if (!plate || plate.length > 32) return { rows: [], error: "invalidPlate" };
    const normalizedPlate = plate.replace(/\s+/g, "");
    if (seenPlates.has(normalizedPlate)) return { rows: [], error: "duplicatePlate" };
    seenPlates.add(normalizedPlate);
    if (!truckType || truckType.length > 60 || make.length > 60 || model.length > 60 || depotName.length > 120 || depotAddress.length > 240) {
      return { rows: [], error: "invalidText" };
    }

    let year: number | null = null;
    if (yearText) {
      year = Number(yearText);
      if (!Number.isInteger(year) || year < 1950 || year > 2100) return { rows: [], error: "invalidYear" };
    }
    if (
      !depotName ||
      !depotAddress ||
      !get("depot_latitude") ||
      !get("depot_longitude") ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 || latitude > 90 ||
      longitude < -180 || longitude > 180
    ) {
      return { rows: [], error: "invalidLocation" };
    }

    rows.push({
      plate,
      truck_type: truckType,
      make: make || null,
      model: model || null,
      year,
      depot_name: depotName,
      depot_address: depotAddress,
      depot_latitude: latitude,
      depot_longitude: longitude,
    });
  }

  return rows.length === expectedCount ? { rows } : { rows: [], error: "countMismatch" };
}
