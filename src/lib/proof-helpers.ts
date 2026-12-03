import { z } from "zod";
import type { BadgeTone } from "@/components/ui/badge";
import type { PlaceholderRule, ProofStatus } from "@/types/domain";
import type {
  CsvFittedFieldPreview,
  CsvPreviewRow,
  CsvRowValidationError,
  ProofAuditAction,
  ProofVersionView,
} from "@/types/proofs";

export const MAX_CSV_UPLOAD_BYTES = 10 * 1024 * 1024;

export const changeRequestCommentSchema = z.object({
  comment: z
    .string()
    .trim()
    .min(3, "Enter specific revision notes (at least 3 characters).")
    .max(2000, "Revision notes cannot exceed 2000 characters."),
});

export function validateChangeRequestComment(
  comment: string
): { valid: true; comment: string } | { valid: false; error: string } {
  const parsed = changeRequestCommentSchema.safeParse({ comment });
  if (!parsed.success) {
    return {
      valid: false,
      error:
        parsed.error.issues[0]?.message ??
        "Enter revision notes before submitting a change request.",
    };
  }
  return { valid: true, comment: parsed.data.comment };
}

export function validateCsvUploadFile(
  file: Pick<File, "name" | "size" | "type">
): { valid: true } | { valid: false; error: string } {
  if (file.size <= 0) {
    return { valid: false, error: "Selected CSV file is empty." };
  }
  if (file.size > MAX_CSV_UPLOAD_BYTES) {
    return {
      valid: false,
      error: "CSV file exceeds the 10 MB upload limit.",
    };
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const mime = file.type.toLowerCase();
  const isCsvExt = ext === "csv";
  const isCsvMime =
    mime === "" ||
    mime === "text/csv" ||
    mime === "text/plain" ||
    mime === "application/csv" ||
    mime === "application/vnd.ms-excel";

  if (!isCsvExt && !mime.includes("csv")) {
    return {
      valid: false,
      error: "Upload a valid .csv file with variable-data columns.",
    };
  }
  if (!isCsvMime && !isCsvExt) {
    return {
      valid: false,
      error: `Unsupported file type "${file.type}". Upload a .csv file.`,
    };
  }

  return { valid: true };
}

export function formatProofTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "UTC",
    hour12: false,
  }).format(parsed) + " UTC";
}

export function getProofStatusDisplay(status: ProofStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case "approved":
      return { label: "Approved", tone: "success" };
    case "changes_requested":
      return { label: "Changes Requested", tone: "warning" };
    case "superseded":
      return { label: "Superseded", tone: "neutral" };
    default:
      return { label: "Pending Review", tone: "accent" };
  }
}

export function getAuditActionDisplay(action: ProofAuditAction): {
  label: string;
  tone: BadgeTone;
} {
  switch (action) {
    case "approved":
      return { label: "Proof Approved", tone: "success" };
    case "changes_requested":
      return { label: "Changes Requested", tone: "warning" };
    case "invalidated":
      return { label: "Invalidated by Edit", tone: "error" };
    default:
      return { label: "Proof Generated", tone: "neutral" };
  }
}

function escapeCsvCell(raw: string): string {
  if (raw.includes(",") || raw.includes('"') || raw.includes("\n")) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

function sampleValueForKey(key: string, rowNumber: number): string {
  const lower = key.toLowerCase();
  if (lower.includes("number") || lower.includes("bib") || lower.includes("plate")) {
    return String(1000 + rowNumber);
  }
  if (lower.includes("rider") || lower.includes("runner") || lower.includes("name")) {
    const names = ["ALICE WALKER", "BENJAMIN CARTER", "CLAIRE BENNETT"];
    return names[rowNumber - 1] ?? `COMPETITOR ${rowNumber}`;
  }
  if (lower.includes("category") || lower.includes("class") || lower.includes("wave")) {
    const cats = ["ELITE MEN", "OPEN WOMEN", "MASTERS 40+"];
    return cats[rowNumber - 1] ?? `CATEGORY ${rowNumber}`;
  }
  return `SAMPLE_${rowNumber}`;
}

/**
 * Generates an RFC 4180 CSV template string matching the order product's
 * `variable_text` placeholders so customers upload exact expected headers.
 */
export function buildSampleCsvContent(
  variablePlaceholders: readonly Pick<PlaceholderRule, "key" | "field_type">[],
  orderedQuantity = 3
): string {
  const variableKeys = variablePlaceholders
    .filter((p) => p.field_type === "variable_text")
    .map((p) => p.key);

  const headers =
    variableKeys.length > 0 ? variableKeys : ["bib_number", "runner_name"];
  const rowCount = Math.max(1, Math.min(3, orderedQuantity));
  const lines: string[] = [headers.map(escapeCsvCell).join(",")];

  for (let i = 1; i <= rowCount; i += 1) {
    lines.push(headers.map((k) => escapeCsvCell(sampleValueForKey(k, i))).join(","));
  }

  return `${lines.join("\n")}\n`;
}

function isFittedField(raw: unknown): raw is CsvFittedFieldPreview {
  if (typeof raw !== "object" || raw === null) {
    return false;
  }
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.placeholder_key === "string" &&
    typeof obj.value === "string" &&
    typeof obj.resolved_font_size_pt === "number" &&
    typeof obj.resolved_tracking_em === "number" &&
    Array.isArray(obj.lines) &&
    typeof obj.fits === "boolean"
  );
}

/**
 * Safely extracts `csv_preview_rows` (rows 1-3 with fitted solver metrics)
 * stored inside a proof version's immutable `source_snapshot`.
 */
export function extractCsvPreviewRows(
  proof: Pick<ProofVersionView, "source_snapshot"> | null | undefined
): CsvPreviewRow[] {
  if (!proof) {
    return [];
  }
  const rawList = proof.source_snapshot["csv_preview_rows"];
  if (!Array.isArray(rawList)) {
    return [];
  }

  const rows: CsvPreviewRow[] = [];
  for (const item of rawList) {
    if (typeof item !== "object" || item === null) {
      continue;
    }
    const obj = item as Record<string, unknown>;
    if (
      typeof obj.row_number !== "number" ||
      typeof obj.values !== "object" ||
      obj.values === null ||
      !Array.isArray(obj.fitted_fields)
    ) {
      continue;
    }

    const cleanValues: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj.values as Record<string, unknown>)) {
      cleanValues[k] = typeof v === "string" ? v : String(v ?? "");
    }

    rows.push({
      row_number: obj.row_number,
      values: cleanValues,
      fitted_fields: obj.fitted_fields.filter(isFittedField),
    });
  }

  return rows;
}

/**
 * Extracts structured row-level CSV validation errors returned by `422 CSV_VALIDATION_FAILED`.
 */
export function extractCsvValidationErrors(details: unknown): CsvRowValidationError[] {
  if (typeof details !== "object" || details === null) {
    return [];
  }
  const rawErrors = (details as Record<string, unknown>).errors;
  if (!Array.isArray(rawErrors)) {
    return [];
  }

  const parsed: CsvRowValidationError[] = [];
  for (const err of rawErrors) {
    if (typeof err !== "object" || err === null) {
      continue;
    }
    const obj = err as Record<string, unknown>;
    if (
      typeof obj.row_number === "number" &&
      typeof obj.field === "string" &&
      typeof obj.message === "string"
    ) {
      parsed.push({
        row_number: obj.row_number,
        csv_line: typeof obj.csv_line === "number" ? obj.csv_line : obj.row_number + 1,
        field: obj.field,
        code:
          obj.code === "REQUIRED_VALUE_MISSING" ||
          obj.code === "TEXT_OVERFLOW" ||
          obj.code === "FORMULA_INJECTION_BLOCKED"
            ? obj.code
            : "TEXT_OVERFLOW",
        value_preview:
          typeof obj.value_preview === "string" ? obj.value_preview : "",
        message: obj.message,
      });
    }
  }
  return parsed;
}
