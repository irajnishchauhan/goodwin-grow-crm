import crypto from "crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getTenantContext } from "@/lib/tenant/context";
import { normalizeLeadPriority, normalizeLeadStatus } from "@/lib/csv";

const BATCH_SIZE = 500;
export const maxDuration = 60;

function cleanOptionalString(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseDealValue(val: unknown): Prisma.Decimal | null {
  if (val === null || val === undefined || val === "") return null;
  const num =
    typeof val === "number"
      ? val
      : Number(String(val).replace(/[₹$,\s]/g, ""));
  if (!Number.isFinite(num) || num < 0) return null;
  return new Prisma.Decimal(num.toFixed(2));
}

function parseScore(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 50;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export async function POST(req: Request) {
  try {
    const tenantCtx = await getTenantContext();
    if (!tenantCtx) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    if (tenantCtx.isClientUser) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    if (!tenantCtx.hasPermission("leads:write")) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const tenantId = tenantCtx.tenant.id;
    const body = await req.json();
    const rows: any[] = body.leads;

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ success: false, error: "No leads provided in payload" }, { status: 400 });
    }

    // Extract unique non-empty emails and phones for duplicate check
    const incomingEmailSet = new Set<string>();
    const incomingPhoneSet = new Set<string>();
    const requestedOwnerNames = new Set<string>();

    for (const r of rows) {
      const em = cleanOptionalString(r?.email)?.toLowerCase();
      if (em && em.includes("@")) incomingEmailSet.add(em);

      const ph = cleanOptionalString(r?.phone);
      if (ph) incomingPhoneSet.add(ph);

      const ownerName = cleanOptionalString(r?.assignedOwnerName ?? r?.assignedOwner ?? r?.owner);
      if (ownerName) requestedOwnerNames.add(ownerName.toLowerCase());
    }

    const existingEmailSet = new Set<string>();
    const existingPhoneSet = new Set<string>();

    if (incomingEmailSet.size > 0 || incomingPhoneSet.size > 0) {
      const orClauses: Prisma.LeadWhereInput[] = [];
      if (incomingEmailSet.size > 0) {
        orClauses.push({ email: { in: Array.from(incomingEmailSet), mode: "insensitive" } });
      }
      if (incomingPhoneSet.size > 0) {
        orClauses.push({ phone: { in: Array.from(incomingPhoneSet) } });
      }

      const existingLeads = await prisma.lead.findMany({
        where: {
          tenantId,
          OR: orClauses,
        },
        select: { email: true, phone: true },
      });

      for (const l of existingLeads) {
        if (l.email) existingEmailSet.add(l.email.toLowerCase().trim());
        if (l.phone) existingPhoneSet.add(l.phone.trim());
      }
    }

    // Resolve assigned owner names against active members of this tenant
    const ownerLookup = new Map<string, string>();
    if (requestedOwnerNames.size > 0) {
      const memberships = await prisma.tenantMembership.findMany({
        where: { tenantId, status: "ACTIVE" },
        select: {
          userId: true,
          user: { select: { fullName: true, email: true } },
        },
      });
      for (const m of memberships) {
        if (m.user.fullName) {
          ownerLookup.set(m.user.fullName.trim().toLowerCase(), m.userId);
        }
        if (m.user.email) {
          ownerLookup.set(m.user.email.trim().toLowerCase(), m.userId);
        }
      }
    }

    const leadsToInsert: Prisma.LeadCreateManyInput[] = [];
    const notesToInsert: Prisma.NoteCreateManyInput[] = [];
    const duplicateRecords: string[] = [];

    for (const row of rows) {
      if (!row || typeof row !== "object") continue;

      const rawEmail = cleanOptionalString(row.email)?.toLowerCase() ?? null;
      const email = rawEmail && rawEmail.includes("@") ? rawEmail : null;
      const phone = cleanOptionalString(row.phone);

      if ((email && existingEmailSet.has(email)) || (phone && existingPhoneSet.has(phone))) {
        duplicateRecords.push(email || phone || "Unknown duplicate");
        continue;
      }

      const fallbackName = cleanOptionalString(row.name) ?? "";
      const firstName =
        cleanOptionalString(row.firstName) ||
        fallbackName.split(/\s+/)[0] ||
        cleanOptionalString(row.companyName) ||
        cleanOptionalString(row.company) ||
        "Lead";
      const lastName =
        cleanOptionalString(row.lastName) ??
        (fallbackName ? fallbackName.split(/\s+/).slice(1).join(" ") : "");

      const companyName = cleanOptionalString(row.companyName ?? row.company);
      const source = cleanOptionalString(row.source) || "CSV Import";
      const serviceRequired = cleanOptionalString(row.serviceRequired ?? row.requirement);
      const dealValue = parseDealValue(row.dealValue);
      const priority = normalizeLeadPriority(row.priority);
      const status = normalizeLeadStatus(row.status ?? row.stage);
      const score = parseScore(row.score);
      const lostReason = cleanOptionalString(row.lostReason);

      const ownerQuery = cleanOptionalString(row.assignedOwnerName ?? row.assignedOwner ?? row.owner);
      const assignedOwnerId =
        (ownerQuery ? ownerLookup.get(ownerQuery.toLowerCase()) : undefined) ??
        tenantCtx.user.id;

      const tagsSet = new Set<string>();
      if (Array.isArray(row.tags)) {
        for (const t of row.tags) {
          const cleaned = cleanOptionalString(t);
          if (cleaned) tagsSet.add(cleaned);
        }
      }
      const partnerType = cleanOptionalString(row.partnerType);
      if (partnerType) tagsSet.add(partnerType);

      const leadId = crypto.randomUUID();

      leadsToInsert.push({
        id: leadId,
        tenantId,
        firstName,
        lastName,
        companyName,
        email,
        phone,
        source,
        serviceRequired,
        dealValue,
        priority,
        score,
        status,
        lostReason,
        tags: Array.from(tagsSet),
        assignedOwnerId,
      });

      // Preserve location / partner type / notes from CSV as an initial lead note
      const noteParts: string[] = [];
      const city = cleanOptionalString(row.city ?? row.location);
      const notesText = cleanOptionalString(row.notes);
      if (city) noteParts.push(`Location: ${city}`);
      if (partnerType) noteParts.push(`Partner Type: ${partnerType}`);
      if (notesText) noteParts.push(notesText);

      if (noteParts.length > 0) {
        notesToInsert.push({
          tenantId,
          leadId,
          createdById: tenantCtx.user.id,
          content: noteParts.join(" | "),
        });
      }

      if (email) existingEmailSet.add(email);
      if (phone) existingPhoneSet.add(phone);
    }

    for (let i = 0; i < leadsToInsert.length; i += BATCH_SIZE) {
      await prisma.lead.createMany({
        data: leadsToInsert.slice(i, i + BATCH_SIZE),
      });
    }

    for (let i = 0; i < notesToInsert.length; i += BATCH_SIZE) {
      await prisma.note.createMany({
        data: notesToInsert.slice(i, i + BATCH_SIZE),
      });
    }

    return NextResponse.json({
      success: true,
      message: `Successfully imported ${leadsToInsert.length} leads${
        duplicateRecords.length > 0 ? ` (${duplicateRecords.length} duplicates skipped)` : ""
      }.`,
      data: {
        count: leadsToInsert.length,
        importedCount: leadsToInsert.length,
        skippedCount: duplicateRecords.length,
        duplicateRecords: duplicateRecords.slice(0, 50),
      },
    });
  } catch (err: any) {
    console.error("[POST /api/leads/import] Failed:", err);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to import CSV leads. Please verify your file format and try again.",
      },
      { status: 500 }
    );
  }
}
