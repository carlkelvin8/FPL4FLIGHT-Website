import { describe, expect, it } from "vitest";
import type { FormSchema } from "@pilotforms/shared";
import { createDefaultSchema, updateSchemaMetadata, validateSchema } from "../features/form-builder/schema-builder";

function schemaWithFieldIds(...ids: string[]): FormSchema {
  const schema = updateSchemaMetadata(createDefaultSchema(), {
    formType: "inspection",
    estimatedMinutes: 5,
  });
  return {
    ...schema,
    sections: [
      {
        id: "section-1",
        title: "Details",
        fields: ids.map((id) => ({ id, type: "text" as const, label: id, required: false })),
      },
    ],
  };
}

describe("validateSchema field ids", () => {
  it("accepts a template whose field ids are unique", () => {
    expect(validateSchema(schemaWithFieldIds("pilot", "aircraft"))).toEqual({
      valid: true,
      errors: [],
    });
  });

  it("reports a repeated field id once", () => {
    expect(validateSchema(schemaWithFieldIds("pilot", "pilot")).errors).toEqual([
      'Duplicate field id "pilot".',
    ]);
  });
});
