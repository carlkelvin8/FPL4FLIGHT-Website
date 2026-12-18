"use client";

import type { FormField, FormSchema } from "@pilotforms/shared";
import { FIELD_TYPE_LABELS } from "../schema-builder";

const inputClass =
  "w-full rounded-lg border border-runway-300 bg-white px-3 py-2 text-sm text-runway-900 placeholder-runway-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:bg-runway-100 disabled:text-runway-500";

/**
 * Templates can be authored here (admin vocabulary: numeric/dropdown/date/…)
 * or by the mobile builder / seed migrations (text/textarea/number/select/
 * datetime/…). Map both to the HTML controls the preview understands so every
 * template renders instead of silently vanishing.
 */
type PreviewType =
  | "text"
  | "numeric"
  | "date"
  | "time"
  | "datetime-local"
  | "dropdown"
  | "checkbox"
  | "signature"
  | "photo";

const PREVIEW_TYPE_MAP: Record<string, PreviewType> = {
  text: "text",
  textarea: "text",
  numeric: "numeric",
  number: "numeric",
  date: "date",
  time: "time",
  datetime: "datetime-local",
  "datetime-local": "datetime-local",
  dropdown: "dropdown",
  select: "dropdown",
  checkbox: "checkbox",
  signature: "signature",
  photo: "photo",
};

function toPreviewType(type: string): PreviewType {
  return PREVIEW_TYPE_MAP[type] ?? "text";
}

function typeLabel(field: FormField): string {
  return FIELD_TYPE_LABELS[field.type] ?? field.type;
}

function PreviewInput({ field }: { field: FormField }) {
  const previewType = toPreviewType(field.type);
  switch (previewType) {
    case "text":
      return <input type="text" disabled placeholder={(field as { placeholder?: string }).placeholder ?? ""} className={inputClass} />;
    case "numeric":
      return <input type="number" disabled placeholder={(field as { unit?: string }).unit ? `In ${(field as { unit?: string }).unit}` : ""} className={inputClass} />;
    case "date":
      return <input type="date" disabled className={inputClass} />;
    case "time":
      return <input type="time" disabled className={inputClass} />;
    case "datetime-local":
      return <input type="datetime-local" disabled className={inputClass} />;
    case "dropdown":
      return (
        <select disabled className={inputClass}>
          <option>Select…</option>
          {((field as { options?: string[] }).options ?? []).map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      );
    case "checkbox":
      return (
        <label className="flex items-center gap-2 text-sm text-runway-700">
          <input type="checkbox" disabled className="h-4 w-4 rounded border-runway-300" />
          {field.label}
        </label>
      );
    case "signature":
      return (
        <div className="flex h-20 items-center justify-center rounded-lg border-2 border-dashed border-runway-300 bg-runway-50 text-xs text-runway-400">
          Signature capture
        </div>
      );
    case "photo": {
      const maxPhotos = (field as { maxPhotos?: number }).maxPhotos ?? 10;
      return (
        <div className="flex h-16 items-center justify-center rounded-lg border-2 border-dashed border-runway-300 bg-runway-50 text-xs text-runway-400">
          {maxPhotos} photo{maxPhotos === 1 ? "" : "s"}
        </div>
      );
    }
  }
}

export function SchemaPreview({ schema }: { schema: FormSchema }) {
  const metadata = schema.metadata ?? {};
  const { formType = "Form", estimatedMinutes = 0 } = metadata;
  const hasEstimate = typeof estimatedMinutes === "number" && Number.isFinite(estimatedMinutes) && estimatedMinutes > 0;

  return (
    <div className="rounded-xl border border-runway-200 bg-white p-6">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm font-semibold text-runway-900">Form Preview</p>
        <span className="rounded-full bg-runway-100 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-runway-500">
          {formType}
        </span>
      </div>

      {hasEstimate && (
        <p className="mb-4 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">
          Estimated completion: ~{estimatedMinutes} min
        </p>
      )}

      {schema.sections.length === 0 && (
        <p className="py-8 text-center text-sm text-runway-400">Add a section to start building.</p>
      )}

      <div className="space-y-6">
        {schema.sections.map((section, i) => (
          <div key={section.id}>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-runway-900">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-runway-100 text-[10px] font-bold text-runway-500">{i + 1}</span>
              {section.title || "Untitled section"}
            </h3>
            {section.fields.length === 0 && (
              <p className="text-xs text-runway-400">No fields.</p>
            )}
            <div className="space-y-3">
              {section.fields.map((field) => (
                <div key={field.id}>
                  {toPreviewType(field.type) === "checkbox" ? (
                    <div className="flex items-center justify-between gap-2">
                      <PreviewInput field={field} />
                      <span className="text-xs font-normal text-runway-400">{typeLabel(field)}</span>
                    </div>
                  ) : (
                    <>
                      <label className="mb-1 block text-xs font-medium text-runway-700">
                        {field.label || "Untitled field"}
                        {field.required && <span className="ml-0.5 text-red-500">*</span>}
                        <span className="ml-2 font-normal text-runway-400">{typeLabel(field)}</span>
                      </label>
                      <PreviewInput field={field} />
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}