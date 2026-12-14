export type LeadPriorityValue = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type LeadStatusValue =
  | "NEW"
  | "CONTACTED"
  | "QUALIFIED"
  | "PROPOSAL"
  | "CONVERTED"
  | "LOST";

export interface ParsedLeadImportRow {
  firstName: string;
  lastName: string;
  companyName: string | null;
  email: string | null;
  phone: string | null;
  source: string;
  serviceRequired: string | null;
  dealValue: number | null;
  priority: LeadPriorityValue;
  status: LeadStatusValue;
  score: number;
  assignedOwnerName: string | null;
  city: string | null;
  partnerType: string | null;
  notes: string | null;
  tags: string[];
  lostReason: string | null;
}

const VALID_PRIORITIES = new Set<LeadPriorityValue>(["LOW", "MEDIUM", "HIGH", "URGENT"]);
const VALID_STATUSES = new Set<LeadStatusValue>([
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "PROPOSAL",
  "CONVERTED",
  "LOST",
]);

export function normalizeLeadPriority(value: unknown): LeadPriorityValue {
  if (typeof value !== "string") return "MEDIUM";
  const cleaned = value.trim().toUpperCase().replace(/[\s_-]+/g, " ");
  if (!cleaned) return "MEDIUM";
  if (VALID_PRIORITIES.has(cleaned as LeadPriorityValue)) {
    return cleaned as LeadPriorityValue;
  }
  if (cleaned === "CRITICAL" || cleaned === "HOT" || cleaned === "P0" || cleaned === "IMMEDIATE") {
    return "URGENT";
  }
  if (cleaned === "P1" || cleaned === "HIGH PRIORITY") {
    return "HIGH";
  }
  if (cleaned === "MED" || cleaned === "NORMAL" || cleaned === "WARM" || cleaned === "P2") {
    return "MEDIUM";
  }
  if (cleaned === "COLD" || cleaned === "P3" || cleaned === "LOW PRIORITY") {
    return "LOW";
  }
  return "MEDIUM";
}

export function normalizeLeadStatus(value: unknown): LeadStatusValue {
  if (typeof value !== "string") return "NEW";
  const cleaned = value.trim().toUpperCase().replace(/[\s_-]+/g, " ");
  if (!cleaned) return "NEW";
  if (VALID_STATUSES.has(cleaned as LeadStatusValue)) {
    return cleaned as LeadStatusValue;
  }
  if (cleaned === "OPEN" || cleaned === "INCOMING" || cleaned === "FRESH" || cleaned === "ENQUIRY") {
    return "NEW";
  }
  if (
    cleaned === "FOLLOW UP" ||
    cleaned === "FOLLOWUP" ||
    cleaned === "CALLED" ||
    cleaned === "IN PROGRESS" ||
    cleaned === "REACHED"
  ) {
    return "CONTACTED";
  }
  if (cleaned === "INTERESTED" || cleaned === "SQL" || cleaned === "MQL" || cleaned === "HOT") {
    return "QUALIFIED";
  }
  if (
    cleaned === "PROPOSAL SENT" ||
    cleaned === "QUOTE" ||
    cleaned === "QUOTATION" ||
    cleaned === "NEGOTIATION"
  ) {
    return "PROPOSAL";
  }
  if (cleaned === "WON" || cleaned === "CLOSED WON" || cleaned === "CUSTOMER" || cleaned === "DEALER") {
    return "CONVERTED";
  }
  if (
    cleaned === "CLOSED LOST" ||
    cleaned === "DEAD" ||
    cleaned === "JUNK" ||
    cleaned === "DISQUALIFIED" ||
    cleaned === "NOT INTERESTED"
  ) {
    return "LOST";
  }
  return "NEW";
}

/**
 * RFC-4180 compliant CSV parser.
 * Handles UTF-8 BOM, quoted fields with commas, escaped quotes (""),
 * embedded newlines inside quotes, and CRLF/LF/CR line endings.
 */
export function parseCsv(rawText: string): string[][] {
  if (!rawText) return [];
  const text = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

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
      if (field.length === 0) {
        inQuotes = true;
      } else {
        field += ch;
      }
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") {
        i++;
      }
      row.push(field.trim());
      field = "";
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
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

type CanonicalField =
  | "firstName"
  | "lastName"
  | "fullName"
  | "companyName"
  | "email"
  | "phone"
  | "source"
  | "serviceRequired"
  | "dealValue"
  | "priority"
  | "status"
  | "score"
  | "assignedOwner"
  | "city"
  | "partnerType"
  | "notes"
  | "tags"
  | "lostReason";

function normalizeHeaderKey(header: string): string {
  return header
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const HEADER_ALIASES: Record<string, CanonicalField> = {
  "first name": "firstName",
  firstname: "firstName",
  "last name": "lastName",
  lastname: "lastName",
  "contact person": "fullName",
  "contact name": "fullName",
  "full name": "fullName",
  fullname: "fullName",
  name: "fullName",
  person: "fullName",
  company: "companyName",
  "company name": "companyName",
  companyname: "companyName",
  "business name": "companyName",
  "lead business name": "companyName",
  "lead name": "companyName",
  firm: "companyName",
  dealership: "companyName",
  organization: "companyName",
  org: "companyName",
  email: "email",
  "email address": "email",
  "e mail": "email",
  phone: "phone",
  "phone number": "phone",
  mobile: "phone",
  "mobile number": "phone",
  "contact number": "phone",
  whatsapp: "phone",
  tel: "phone",
  telephone: "phone",
  source: "source",
  "lead source": "source",
  channel: "source",
  "utm source": "source",
  "service required": "serviceRequired",
  servicerequired: "serviceRequired",
  requirement: "serviceRequired",
  "product requirement": "serviceRequired",
  product: "serviceRequired",
  service: "serviceRequired",
  "deal value": "dealValue",
  dealvalue: "dealValue",
  "est order value": "dealValue",
  "order value": "dealValue",
  value: "dealValue",
  amount: "dealValue",
  budget: "dealValue",
  priority: "priority",
  urgency: "priority",
  status: "status",
  stage: "status",
  "lead stage": "status",
  "pipeline stage": "status",
  score: "score",
  "lead score": "score",
  owner: "assignedOwner",
  "assigned owner": "assignedOwner",
  "assigned to": "assignedOwner",
  "sales rep": "assignedOwner",
  rep: "assignedOwner",
  city: "city",
  location: "city",
  "city location": "city",
  address: "city",
  state: "city",
  "partner type": "partnerType",
  partnertype: "partnerType",
  "business type": "partnerType",
  category: "partnerType",
  notes: "notes",
  note: "notes",
  remarks: "notes",
  comments: "notes",
  comment: "notes",
  description: "notes",
  tags: "tags",
  tag: "tags",
  "lost reason": "lostReason",
  lostreason: "lostReason",
};

function parseNumericValue(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[₹$,\s]/g, "");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function splitFullName(full: string): { firstName: string; lastName: string } {
  const trimmed = full.trim().replace(/\s+/g, " ");
  if (!trimmed) return { firstName: "Prospect", lastName: "" };
  const parts = trimmed.split(" ");
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: "" };
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
  };
}

export function mapCsvToLeadRows(
  rawText: string,
  options?: { defaultService?: string }
): ParsedLeadImportRow[] {
  const matrix = parseCsv(rawText);
  if (matrix.length === 0) return [];

  const firstRow = matrix[0];
  const columnMap = new Map<CanonicalField, number>();

  firstRow.forEach((cell, idx) => {
    const key = normalizeHeaderKey(cell);
    const mapped = HEADER_ALIASES[key];
    if (mapped && !columnMap.has(mapped)) {
      columnMap.set(mapped, idx);
    }
  });

  // Treat row 0 as a header if at least 2 known columns match
  const hasHeader = columnMap.size >= 2;
  const dataRows = hasHeader ? matrix.slice(1) : matrix;

  const getCell = (row: string[], field: CanonicalField): string => {
    const idx = columnMap.get(field);
    if (idx === undefined) return "";
    return (row[idx] ?? "").trim();
  };

  const results: ParsedLeadImportRow[] = [];

  for (const row of dataRows) {
    if (!row.some((c) => c.length > 0)) continue;

    if (!hasHeader) {
      const firstName = row[0] || "Prospect";
      const lastName = row[1] || "";
      const dealVal = parseNumericValue(row[7]);
      const scoreVal = parseNumericValue(row[9]);

      results.push({
        firstName,
        lastName,
        companyName: row[2] || null,
        email: row[3] || null,
        phone: row[4] || null,
        source: row[5] || "CSV Import",
        serviceRequired: row[6] || options?.defaultService || null,
        dealValue: dealVal,
        priority: normalizeLeadPriority(row[8]),
        status: "NEW",
        score: scoreVal !== null ? Math.max(0, Math.min(100, Math.round(scoreVal))) : 50,
        assignedOwnerName: null,
        city: null,
        partnerType: null,
        notes: null,
        tags: [],
        lostReason: null,
      });
      continue;
    }

    const explicitFirst = getCell(row, "firstName");
    const explicitLast = getCell(row, "lastName");
    const fullName = getCell(row, "fullName");
    const companyName = getCell(row, "companyName") || null;

    let firstName = explicitFirst;
    let lastName = explicitLast;

    if (!firstName && !lastName) {
      const nameSource = fullName || companyName || "";
      const split = splitFullName(nameSource);
      firstName = split.firstName;
      lastName = split.lastName;
    } else if (!firstName && lastName) {
      firstName = lastName;
      lastName = "";
    }

    const emailRaw = getCell(row, "email");
    // Only treat as email if it looks plausible (avoid dumping addresses into email)
    const email = emailRaw && emailRaw.includes("@") ? emailRaw.toLowerCase() : null;
    let phone = getCell(row, "phone") || null;
    if (!phone) {
      const phonePattern = /^\+?\d[\d\s-]{8,14}$/;
      if (fullName && phonePattern.test(fullName)) {
        phone = fullName;
      } else if (companyName && phonePattern.test(companyName)) {
        phone = companyName;
      }
    }
    const source = getCell(row, "source") || "CSV Import";
    const serviceRequired = getCell(row, "serviceRequired") || options?.defaultService || null;
    const dealValue = parseNumericValue(getCell(row, "dealValue"));
    const priority = normalizeLeadPriority(getCell(row, "priority"));
    const status = normalizeLeadStatus(getCell(row, "status"));
    const parsedScore = parseNumericValue(getCell(row, "score"));
    const score = parsedScore !== null ? Math.max(0, Math.min(100, Math.round(parsedScore))) : 50;
    const assignedOwnerName = getCell(row, "assignedOwner") || null;
    const city = getCell(row, "city") || null;
    const partnerType = getCell(row, "partnerType") || null;
    const notes = getCell(row, "notes") || null;
    const lostReason = getCell(row, "lostReason") || null;

    const tagsRaw = getCell(row, "tags");
    const tags = new Set<string>();
    if (tagsRaw) {
      tagsRaw
        .split(/[;|]/)
        .map((t) => t.trim())
        .filter(Boolean)
        .forEach((t) => tags.add(t));
    }
    if (partnerType) {
      tags.add(partnerType);
    }

    results.push({
      firstName: firstName || "Prospect",
      lastName: lastName || "",
      companyName,
      email,
      phone,
      source,
      serviceRequired,
      dealValue,
      priority,
      status,
      score,
      assignedOwnerName,
      city,
      partnerType,
      notes,
      tags: Array.from(tags),
      lostReason,
    });
  }

  return results;
}
