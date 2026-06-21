import { NextResponse } from "next/server";
import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";
import { readFile } from "fs/promises";
import path from "path";

export const runtime = "nodejs";

// ─── Template Registry ─────────────────────────────────
// Maps template_id → filename. Supports both procurement types AND standalone forms.
const TEMPLATE_MAP: Record<string, string> = {
  // Main procurement types
  "type1": "type1-buy-ingredients.docx",
  "type2": "type2-hire-cook.docx",
  "type3": "type3-catering.docx",
  // Financial documents
  "loan-request-memo": "loan-request-memo.docx",
  "loan-agreement": "loan-agreement.docx",
  "purchase-order-form": "purchase-order-form.docx",
  "ingredient-report": "ingredient-report.docx",
  "payment-certificate": "payment-certificate.docx",
  "disbursement-approval": "disbursement-approval.docx",
  "budget-estimate": "budget-estimate.docx",
  "off-budget-ledger": "off-budget-ledger.docx",
  "receipt": "receipt.docx",
  // Oversight documents
  "cooking-supervisor-report": "cooking-supervisor-report.docx",
  "hire-order": "hire-order.docx",
  "inspection-report": "inspection-report.docx",
  // Type 3 Catering-specific (ภาคผนวก ค หน้า 172-205)
  "catering-delivery-note": "catering-delivery-note.docx",
  "catering-supervisor-report": "catering-supervisor-report.docx",
  "catering-inspection-report": "catering-inspection-report.docx",
  "catering-hire-order": "catering-hire-order.docx",
  // Additional financial forms
  "alternate-receipt": "alternate-receipt.docx",
  "tax-withholding-cert": "tax-withholding-cert.docx",
};

// ─── Common fields always accepted ─────────────────────
const COMMON_FIELDS = [
  "project_name", "company_name", "school_name", "date",
  "officer_name", "officer_position", "approver_name",
  "student_count", "doc_number", "budget",
];

// ─── Helpers ───────────────────────────────────────────
function fmt(n: number): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function processItems(items: unknown[] = []) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return items.map((item: any, index: number) => ({
    idx: item.idx || index + 1,
    item_name: item.item_name || "",
    quantity: Number(item.quantity) || 0,
    unit_price: Number(item.unit_price) || 0,
    item_total:
      Number(item.item_total) ||
      Number(item.quantity) * Number(item.unit_price),
    remark: item.remark || "",
  }));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildTemplateData(body: any, items: any[], total: number) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: Record<string, any> = {};

  // Copy all body fields directly (docxtemplater ignores unused tags)
  for (const [key, value] of Object.entries(body)) {
    if (key === "items" || key === "total_amount") continue;
    data[key] = value;
  }

  // Formatted amounts
  data.total_amount = fmt(total);
  if (body.budget) data.budget = fmt(Number(body.budget));
  if (body.cook_wage) data.cook_wage = fmt(Number(body.cook_wage));
  if (body.ingredient_budget) data.ingredient_budget = fmt(Number(body.ingredient_budget));
  if (body.loan_amount) data.loan_amount = fmt(Number(body.loan_amount));
  if (body.payment_amount) data.payment_amount = fmt(Number(body.payment_amount));
  if (body.ingredient_total) data.ingredient_total = fmt(Number(body.ingredient_total));

  // Items (for various loop tags)
  const formattedItems = items.map((item) => ({
    ...item,
    unit_price: fmt(item.unit_price),
    item_total: fmt(item.item_total),
  }));

  data.items = formattedItems;
  data.loan_items = formattedItems;
  data.ingredient_items = formattedItems;
  data.work_items = formattedItems;
  data.payment_items = formattedItems;
  data.estimate_items = formattedItems;
  data.inspected_items = formattedItems;

  // Ledger entries
  if (body.entries) {
    data.entries = body.entries;
  }

  return data;
}

// ─── POST Handler ──────────────────────────────────────
export async function POST(request: Request) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body: any = await request.json();

    // Determine template: try template_id first, then procurement_type
    const templateId: string =
      body.template_id || body.procurement_type || "";

    if (!templateId || !TEMPLATE_MAP[templateId]) {
      const valid = Object.keys(TEMPLATE_MAP).join(", ");
      return NextResponse.json(
        { error: `Invalid template_id. Must be one of: ${valid}` },
        { status: 400 }
      );
    }

    // Process items
    const items = processItems(body.items || []);
    const total =
      body.total_amount ||
      items.reduce((sum: number, item: { item_total: number }) => sum + item.item_total, 0);

    // Read template
    const templateName = TEMPLATE_MAP[templateId];
    const templatePath = path.join(
      process.cwd(), "public", "templates", templateName
    );

    let templateBuffer: Buffer;
    try {
      templateBuffer = await readFile(templatePath);
    } catch {
      return NextResponse.json(
        { error: `Template "${templateName}" not found.` },
        { status: 500 }
      );
    }

    // Docxtemplater
    const zip = new PizZip(templateBuffer);
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      nullGetter: () => "",
    });

    const data = buildTemplateData(body, items, total);
    doc.setData(data);
    doc.render();

    const outputBuffer = doc.getZip().generate({
      type: "nodebuffer",
      compression: "DEFLATE",
    });

    const fileName = `${templateId}-${(body.project_name || "document").replace(/\s+/g, "_")}.docx`;

    return new NextResponse(new Uint8Array(outputBuffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(fileName)}"`,
        "Content-Length": String(outputBuffer.length),
      },
    });
  } catch (error) {
    console.error("Document generation error:", error);
    if (error instanceof Error) {
      const msg = error.message || "Unknown error";
      if (msg.includes("Multi error") || msg.includes("Tag")) {
        return NextResponse.json(
          { error: "Template rendering error.", details: msg },
          { status: 422 }
        );
      }
      return NextResponse.json({ error: msg }, { status: 500 });
    }
    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 }
    );
  }
}
