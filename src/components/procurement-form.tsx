"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { PlusCircle, Trash2, FileDown, Loader2 } from "lucide-react";

// ─── Types ────────────────────────────────────────────
type TemplateId =
  | "type1" | "type2" | "type3"
  | "loan-request-memo" | "loan-agreement" | "purchase-order-form"
  | "ingredient-report" | "payment-certificate"
  | "cooking-supervisor-report" | "hire-order"
  | "disbursement-approval" | "budget-estimate"
  | "off-budget-ledger" | "inspection-report" | "receipt"
  | "catering-delivery-note" | "catering-supervisor-report"
  | "catering-inspection-report" | "catering-hire-order"
  | "alternate-receipt" | "tax-withholding-cert";

interface Item { idx: number; item_name: string; quantity: number; unit_price: number; item_total: number; remark?: string; }
const emptyItem = (idx: number): Item => ({ idx, item_name: "", quantity: 0, unit_price: 0, item_total: 0, remark: "" });

// ─── Form data ────────────────────────────────────────
const today = new Date().toISOString().split("T")[0];

export default function ProcurementForm() {
  const [templateId, setTemplateId] = useState<TemplateId>("type1");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Common fields
  const [f, setF] = useState<Record<string, string>>({
    project_name: "", company_name: "", school_name: "", date: today,
    doc_number: "", officer_name: "", officer_position: "ครู", approver_name: "",
    budget: "", student_count: "", rate_per_head: "", total_days: "",
    budget_remaining: "", cook_wage: "", ingredient_budget: "",
    contractor_name: "", contractor_id: "", contractor_tax_id: "",
    contract_period: "", penalty_rate: "0.2", tor_description: "",
    fund_source: "เงินอุดหนุนอาหารกลางวัน", period_start: "", period_end: "",
    loan_amount: "", loan_amount_text: "", due_date: "", purpose: "",
    payment_purpose: "", payment_amount: "", payment_amount_text: "",
    payee_name: "", payment_date: "", reason_no_receipt: "",
    report_period: "", supervisor_name: "", supervisor_comment: "",
    committee_comment: "", committee_chair: "", committee_members: "",
    committee_member: "", committee_opinion: "", ref_doc: "", ref_date: "",
    procurement_desc: "", inspection_subject: "", fiscal_year: "", semester: "",
    academic_year: "", witness_name: "", department: "", district: "",
    province: "", receipt_book_no: "", receipt_no: "", payer_name: "",
    amount_text: "", amount_number: "", payment_for: "", cooking_date: "",
    menu_list: "", necessity_reason: "", agreement_ref: "", work_phase: "",
    contract_terms: "", order_date: "",
  });

  const [items, setItems] = useState<Item[]>([emptyItem(1)]);

  // ── Field update ──
  const set = (k: string, v: string) => setF(prev => ({ ...prev, [k]: v }));

  const itemChange = (i: number, k: keyof Item, v: string | number) => {
    setItems(prev => {
      const u = [...prev]; u[i] = { ...u[i], [k]: v };
      if (k === "quantity" || k === "unit_price") {
        const q = k === "quantity" ? Number(v) : Number(u[i].quantity);
        const p = k === "unit_price" ? Number(v) : Number(u[i].unit_price);
        u[i].item_total = q * p;
      }
      return u;
    });
  };

  const addItem = () => setItems(prev => [...prev, emptyItem(prev.length + 1)]);
  const delItem = (i: number) => {
    if (items.length <= 1) return;
    setItems(prev => prev.filter((_, j) => j !== i).map((it, j) => ({ ...it, idx: j + 1 })));
  };

  const grandTotal = items.reduce((s, it) => s + (it.item_total || 0), 0);

  // ── Submit ──
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setLoading(true); setError(null);
    try {
      const payload = { ...f, template_id: templateId, items: items.filter(it => it.item_name.trim()), total_amount: grandTotal };
      const res = await fetch("/api/generate-doc", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!res.ok) { const err = await res.json().catch(() => null); throw new Error(err?.error || `Error ${res.status}`); }
      const blob = await res.blob(); const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = `${templateId}-${f.project_name || "doc"}.docx`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
    } catch (err) { setError(err instanceof Error ? err.message : "Unknown error"); }
    finally { setLoading(false); }
  };

  const show = (id: TemplateId) => templateId === id;

  // ── Field helpers ──
  const F = (k: string, label: string, opts?: { type?: string; placeholder?: string; required?: boolean; sm?: boolean }) => (
    <div className={`space-y-2 ${opts?.sm === false ? '' : ''}`} key={k}>
      <Label>{label}{opts?.required !== false ? " *" : ""}</Label>
      <Input type={opts?.type || "text"} placeholder={opts?.placeholder || ""}
        value={f[k] || ""} onChange={e => set(k, e.target.value)} required={opts?.required !== false} />
    </div>
  );
  const TA = (k: string, label: string, rows = 3) => (
    <div className="space-y-2 sm:col-span-2" key={k}>
      <Label>{label}</Label>
      <Textarea placeholder="..." value={f[k] || ""} onChange={e => set(k, e.target.value)} rows={rows} />
    </div>
  );

  // ── Items table ──
  const ItemsTable = ({ itemLabel = "รายการ", showRemark = false }: { itemLabel?: string; showRemark?: boolean }) => (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg">📦 {itemLabel}</CardTitle>
        <Button type="button" variant="outline" size="sm" onClick={addItem}><PlusCircle className="w-4 h-4 mr-1" />เพิ่มรายการ</Button>
      </CardHeader>
      <CardContent className="p-0">
        <div className="hidden sm:block overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>{itemLabel}</TableHead>
                <TableHead className="w-20">จำนวน</TableHead>
                <TableHead className="w-36">ราคา/หน่วย</TableHead>
                <TableHead className="w-36">รวม</TableHead>
                {showRemark && <TableHead className="w-32">หมายเหตุ</TableHead>}
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((it, i) => (
                <TableRow key={i}>
                  <TableCell className="text-center text-muted-foreground">{it.idx}</TableCell>
                  <TableCell><Input placeholder="..." value={it.item_name} onChange={e => itemChange(i, "item_name", e.target.value)} className="border-0 shadow-none h-8 px-0 focus-visible:ring-0" /></TableCell>
                  <TableCell><Input type="number" min="0" placeholder="0" value={it.quantity || ""} onChange={e => itemChange(i, "quantity", e.target.value)} className="border-0 shadow-none h-8 px-0 text-center focus-visible:ring-0" /></TableCell>
                  <TableCell><Input type="number" min="0" step="0.01" placeholder="0.00" value={it.unit_price || ""} onChange={e => itemChange(i, "unit_price", e.target.value)} className="border-0 shadow-none h-8 px-0 text-right focus-visible:ring-0" /></TableCell>
                  <TableCell className="text-right font-medium">{(it.item_total || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}</TableCell>
                  {showRemark && <TableCell><Input placeholder="..." value={it.remark || ""} onChange={e => itemChange(i, "remark", e.target.value)} className="border-0 shadow-none h-8 px-0 focus-visible:ring-0" /></TableCell>}
                  <TableCell><Button type="button" variant="ghost" size="icon" disabled={items.length <= 1} onClick={() => delItem(i)} className="h-8 w-8 text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="sm:hidden space-y-3 p-4">
          {items.map((it, i) => (
            <div key={i} className="border rounded-lg p-3 space-y-2">
              <div className="flex justify-between"><span className="text-xs font-semibold text-muted-foreground">#{it.idx}</span><Button type="button" variant="ghost" size="icon" disabled={items.length <= 1} onClick={() => delItem(i)} className="h-6 w-6"><Trash2 className="w-3 h-3" /></Button></div>
              <Input placeholder="ชื่อรายการ..." value={it.item_name} onChange={e => itemChange(i, "item_name", e.target.value)} />
              <div className="grid grid-cols-2 gap-2">
                <div><Label className="text-xs">จำนวน</Label><Input type="number" min="0" value={it.quantity || ""} onChange={e => itemChange(i, "quantity", e.target.value)} /></div>
                <div><Label className="text-xs">ราคา/หน่วย</Label><Input type="number" min="0" step="0.01" value={it.unit_price || ""} onChange={e => itemChange(i, "unit_price", e.target.value)} /></div>
              </div>
              <div className="text-right text-sm font-medium">รวม: {(it.item_total || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })} บาท</div>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" className="w-full" onClick={addItem}><PlusCircle className="w-4 h-4 mr-1" />เพิ่มรายการ</Button>
        </div>
        <Separator />
        <div className="flex items-center justify-between px-4 py-3 bg-muted/30">
          <span className="font-semibold text-sm">รวมเป็นเงินทั้งสิ้น</span>
          <span className="font-bold text-lg">{grandTotal.toLocaleString("en-US", { minimumFractionDigits: 2 })} บาท</span>
        </div>
      </CardContent>
    </Card>
  );

  // ── Render ──
  return (
    <form onSubmit={submit} className="space-y-8 max-w-4xl mx-auto p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">📄 ระบบสร้างเอกสารจัดซื้อจัดจ้างภาครัฐ</h1>
        <p className="text-muted-foreground mt-1">โครงการอาหารกลางวันนักเรียน — 15 แบบฟอร์ม ครบทุกขั้นตอนตามระเบียบสำนักนายกรัฐมนตรี</p>
      </div>

      {error && <div className="bg-destructive/10 text-destructive border border-destructive/30 rounded-lg px-4 py-3 text-sm">{error}</div>}

      {/* DOCUMENT TYPE SELECTOR */}
      <Card className="border-2 border-primary/20">
        <CardHeader><CardTitle className="text-lg">📝 เลือกประเภทเอกสาร</CardTitle></CardHeader>
        <CardContent>
          <Select value={templateId} onValueChange={v => setTemplateId(v as TemplateId)}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-80">
              <SelectItem value="disabled1" disabled>── การจัดซื้อจัดจ้างหลัก ──</SelectItem>
              <SelectItem value="type1">แบบ 1: จัดซื้อวัตถุดิบประกอบอาหาร</SelectItem>
              <SelectItem value="type2">แบบ 2: จ้างบุคคลประกอบอาหาร</SelectItem>
              <SelectItem value="type3">แบบ 3: จ้างเหมาปรุงสำเร็จ</SelectItem>
              <SelectItem value="disabled2" disabled>── เอกสารการเงิน/บัญชี ──</SelectItem>
              <SelectItem value="loan-request-memo">บันทึกขออนุมัติยืมเงิน</SelectItem>
              <SelectItem value="loan-agreement">สัญญาการยืมเงิน</SelectItem>
              <SelectItem value="purchase-order-form">ใบจัดซื้อวัสดุเครื่องบริโภค</SelectItem>
              <SelectItem value="ingredient-report">ใบรับรายงานวัตถุดิบ (TSL)</SelectItem>
              <SelectItem value="payment-certificate">ใบรับรองการจ่ายเงิน</SelectItem>
              <SelectItem value="disbursement-approval">บันทึกขออนุมัติเบิกจ่ายเงิน</SelectItem>
              <SelectItem value="budget-estimate">แบบประมาณการค่าใช้จ่าย</SelectItem>
              <SelectItem value="off-budget-ledger">ทะเบียนคุมเงินนอกงบประมาณ</SelectItem>
              <SelectItem value="receipt">ใบเสร็จรับเงินในราชการ</SelectItem>
              <SelectItem value="disabled3" disabled>── เอกสารเฉพาะจ้างเหมา (Type 3) ──</SelectItem>
              <SelectItem value="catering-hire-order">ใบสั่งจ้าง (จ้างเหมาปรุงสำเร็จ)</SelectItem>
              <SelectItem value="catering-delivery-note">ใบส่งมอบงาน</SelectItem>
              <SelectItem value="catering-supervisor-report">บันทึกรายงานผู้ควบคุม (จ้างเหมา)</SelectItem>
              <SelectItem value="catering-inspection-report">ใบตรวจรับพัสดุ (จ้างเหมา)</SelectItem>
              <SelectItem value="disabled4" disabled>── เอกสารการเงินเพิ่มเติม ──</SelectItem>
              <SelectItem value="alternate-receipt">ใบสำคัญรับเงิน</SelectItem>
              <SelectItem value="tax-withholding-cert">หนังสือรับรองหักภาษี ณ ที่จ่าย</SelectItem>
              <SelectItem value="disabled5" disabled>── เอกสารกำกับ/ตรวจสอบ ──</SelectItem>
              <SelectItem value="cooking-supervisor-report">บันทึกรายงานผู้ควบคุม (ทั่วไป)</SelectItem>
              <SelectItem value="hire-order">ใบสั่งจ้าง (ทั่วไป)</SelectItem>
              <SelectItem value="inspection-report">รายงานผลการตรวจรับพัสดุ (ทั่วไป)</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* COMMON FIELDS */}
      <Card>
        <CardHeader><CardTitle className="text-lg">📋 ข้อมูลทั่วไป</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {F("project_name", "ชื่อโครงการ", { placeholder: "โครงการอาหารกลางวัน..." })}
          {F("school_name", "โรงเรียน", { placeholder: "โรงเรียน..." })}
          {F("company_name", "หน่วยงาน/อปท.", { placeholder: "อบต./เทศบาล..." })}
          {F("date", "วันที่", { type: "date" })}
          {F("doc_number", "เลขที่เอกสาร", { placeholder: "พัสดุ-2569-001" })}
          {F("officer_name", "ผู้รับผิดชอบ", { placeholder: "นายสมชาย ใจดี" })}
          {F("officer_position", "ตำแหน่ง", { placeholder: "ครู" })}
          {F("approver_name", "ผู้อนุมัติ", { placeholder: "ผู้อำนวยการ..." })}
        </CardContent>
      </Card>

      {/* TYPE-SPECIFIC FIELDS */}
      {show("type1") && (
        <Card><CardHeader><CardTitle className="text-lg">🧾 จัดซื้อวัตถุดิบ</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {F("budget", "วงเงินงบประมาณ (บาท)", { type: "number" })}
            {F("student_count", "จำนวนนักเรียน (คน)", { type: "number" })}
            {F("rate_per_head", "อัตราต่อหัว (บาท)", { type: "number", placeholder: "22" })}
            {F("total_days", "จำนวนวัน", { type: "number", placeholder: "100" })}
            {F("budget_remaining", "วงเงินคงเหลือ", { type: "number", required: false })}
          </CardContent></Card>
      )}

      {show("type2") && (
        <Card><CardHeader><CardTitle className="text-lg">👨‍🍳 จ้างบุคคลประกอบอาหาร</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {F("cook_wage", "ค่าจ้างแม่ครัว (บาท)", { type: "number" })}
            {F("ingredient_budget", "วงเงินค่าวัตถุดิบ (บาท)", { type: "number" })}
            {F("contractor_name", "ชื่อผู้รับจ้าง")}
            {F("contractor_id", "เลขบัตรประชาชน")}
            {F("contract_period", "ระยะเวลาจ้าง")}
            {F("student_count", "จำนวนนักเรียน (คน)", { type: "number" })}
            {TA("tor_description", "ขอบเขตของงาน (TOR)")}
          </CardContent></Card>
      )}

      {show("type3") && (
        <Card><CardHeader><CardTitle className="text-lg">🍱 จ้างเหมาปรุงสำเร็จ</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {F("budget", "วงเงินงบประมาณ (บาท)", { type: "number" })}
            {F("contractor_name", "ชื่อผู้รับจ้าง")}
            {F("contractor_tax_id", "เลขผู้เสียภาษี")}
            {F("contract_period", "ระยะเวลาจ้าง")}
            {F("student_count", "จำนวนนักเรียน (คน)", { type: "number" })}
            {F("penalty_rate", "อัตราค่าปรับ (% ต่อวัน)", { placeholder: "0.2" })}
            {TA("tor_description", "ขอบเขตของงาน (TOR)")}
          </CardContent></Card>
      )}

      {/* FINANCIAL DOCUMENTS FIELDS */}
      {(show("loan-request-memo") || show("loan-agreement")) && (
        <Card><CardHeader><CardTitle className="text-lg">💰 ข้อมูลการยืมเงิน</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {F("fund_source", "แหล่งเงิน", { placeholder: "เงินอุดหนุนอาหารกลางวัน" })}
            {F("loan_amount", "จำนวนเงินยืม (บาท)", { type: "number" })}
            {F("loan_amount_text", "จำนวนเงิน (ตัวอักษร)", { placeholder: "ห้าแสนบาทถ้วน" })}
            {F("period_start", "วันที่เริ่ม")}
            {F("period_end", "วันที่สิ้นสุด")}
            {F("total_days", "จำนวนวัน", { type: "number" })}
            {F("student_count", "จำนวนนักเรียน", { type: "number" })}
            {show("loan-agreement") && F("due_date", "วันครบกำหนด")}
            {show("loan-agreement") && F("purpose", "วัตถุประสงค์")}
            {show("loan-agreement") && F("witness_name", "พยาน")}
            {show("loan-agreement") && F("department", "สังกัด")}
            {show("loan-agreement") && F("district", "อำเภอ")}
            {show("loan-agreement") && F("province", "จังหวัด")}
          </CardContent></Card>
      )}

      {show("payment-certificate") && (
        <Card><CardHeader><CardTitle className="text-lg">🧾 ใบรับรองการจ่ายเงิน</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {F("payment_purpose", "วัตถุประสงค์การจ่าย")}
            {F("payment_amount", "จำนวนเงิน", { type: "number" })}
            {F("payment_amount_text", "จำนวนเงิน (ตัวอักษร)")}
            {F("payee_name", "ผู้รับเงิน")}
            {F("payment_date", "วันที่จ่าย")}
            {F("reason_no_receipt", "เหตุผลที่ไม่มีใบเสร็จ")}
            {F("witness_name", "พยาน")}
          </CardContent></Card>
      )}

      {show("disbursement-approval") && (
        <Card><CardHeader><CardTitle className="text-lg">💵 ขออนุมัติเบิกจ่ายเงิน</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {F("payment_purpose", "เรื่องขอเบิก")}
            {F("payment_amount", "จำนวนเงิน", { type: "number" })}
            {F("payment_amount_text", "จำนวนเงิน (ตัวอักษร)")}
            {F("payee_name", "ผู้รับเงิน")}
            {F("procurement_desc", "รายการที่ดำเนินการ")}
            {F("ref_doc", "เอกสารอ้างอิง")}
            {F("ref_date", "วันที่เอกสารอ้างอิง")}
          </CardContent></Card>
      )}

      {show("budget-estimate") && (
        <Card><CardHeader><CardTitle className="text-lg">📊 แบบประมาณการค่าใช้จ่าย</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {F("semester", "ภาคเรียนที่")}
            {F("academic_year", "ปีการศึกษา")}
            {F("student_count", "จำนวนนักเรียน", { type: "number" })}
            {F("rate_per_head", "อัตราต่อหัว (บาท)", { type: "number" })}
            {F("total_days", "จำนวนวัน", { type: "number" })}
            {F("budget", "รวมงบประมาณ", { type: "number" })}
          </CardContent></Card>
      )}

      {show("ingredient-report") && (
        <Card><CardHeader><CardTitle className="text-lg">📋 ใบรับรายงานวัตถุดิบ (TSL)</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {F("report_period", "ประจำเดือน/สัปดาห์")}
          </CardContent></Card>
      )}

      {show("off-budget-ledger") && (
        <Card><CardHeader><CardTitle className="text-lg">📒 ทะเบียนคุมเงินนอกงบประมาณ</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {F("fiscal_year", "ปีงบประมาณ")}
          </CardContent></Card>
      )}

      {show("receipt") && (
        <Card><CardHeader><CardTitle className="text-lg">🧾 ใบเสร็จรับเงินในราชการ</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {F("receipt_book_no", "เล่มที่")}
            {F("receipt_no", "เลขที่ใบเสร็จ")}
            {F("payer_name", "ผู้จ่ายเงิน")}
            {F("payment_for", "รายการ")}
            {F("amount_text", "จำนวนเงิน (ตัวอักษร)")}
            {F("amount_number", "จำนวนเงิน (ตัวเลข)", { type: "number" })}
          </CardContent></Card>
      )}

      {/* OVERSIGHT DOCUMENTS */}
      {show("cooking-supervisor-report") && (
        <Card><CardHeader><CardTitle className="text-lg">🍳 บันทึกรายงานผู้ควบคุมการประกอบอาหาร</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {F("cooking_date", "วันที่ประกอบอาหาร")}
            {F("supervisor_name", "ผู้ควบคุม")}
            {F("student_count", "จำนวนนักเรียน", { type: "number" })}
            {F("menu_list", "รายการอาหาร")}
            {TA("supervisor_comment", "ความเห็นผู้ควบคุม")}
            {TA("committee_comment", "ความเห็นคณะกรรมการ")}
            {F("committee_chair", "ประธานกรรมการ")}
          </CardContent></Card>
      )}

      {show("hire-order") && (
        <Card><CardHeader><CardTitle className="text-lg">📝 ใบสั่งจ้าง</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {F("agreement_ref", "ตามสัญญา/ข้อตกลง")}
            {F("contractor_name", "ผู้รับจ้าง")}
            {F("contractor_tax_id", "เลขผู้เสียภาษี")}
            {F("contract_period", "ระยะเวลาจ้าง")}
            {F("work_phase", "งวดงาน")}
            {F("contract_terms", "เงื่อนไข")}
            {F("penalty_rate", "อัตราค่าปรับ (% ต่อวัน)", { placeholder: "0.2" })}
            {F("budget", "วงเงินค่าจ้าง (บาท)", { type: "number" })}
          </CardContent></Card>
      )}

      {show("inspection-report") && (
        <Card><CardHeader><CardTitle className="text-lg">✅ รายงานผลการตรวจรับพัสดุ</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {F("order_date", "วันที่ใบสั่งซื้อ")}
            {F("contractor_name", "ผู้ขาย/ผู้รับจ้าง")}
            {F("committee_members", "รายชื่อคณะกรรมการ")}
            {F("committee_chair", "ประธานกรรมการ")}
            {F("committee_member", "กรรมการ")}
            {F("inspection_subject", "สิ่งที่ตรวจรับ")}
            {TA("committee_opinion", "ความเห็นคณะกรรมการ")}
          </CardContent></Card>
      )}

      {/* ITEMS TABLE (for templates that use items) */}
      {["type1","type2","type3","purchase-order-form","ingredient-report","hire-order","disbursement-approval","budget-estimate","inspection-report","loan-agreement","catering-hire-order","catering-delivery-note","alternate-receipt"].includes(templateId) && (
        <ItemsTable itemLabel={show("type3") ? "รายการอาหาร" : "รายการ"} showRemark={show("type3")} />
      )}

      {/* SUBMIT */}
      <div className="flex items-center gap-3 justify-end">
        <Button type="submit" disabled={loading} size="lg">
          {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />กำลังสร้าง...</> : <><FileDown className="w-4 h-4 mr-2" />สร้างและดาวน์โหลด .docx</>}
        </Button>
      </div>
    </form>
  );
}
