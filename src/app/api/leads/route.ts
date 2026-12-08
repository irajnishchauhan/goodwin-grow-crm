import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getTenantContext } from "@/lib/tenant/context";
import { evaluateAutomations } from "@/lib/automation/engine";

function calculateLeadScore(lead: {
  phone?: string | null;
  email?: string | null;
  companyName?: string | null;
  serviceRequired?: string | null;
  dealValue?: number | string | null;
  priority?: string | null;
}): number {
  let score = 20; // Base presence
  if (lead.phone && lead.phone.replace(/\D/g, "").length >= 10) score += 25;
  if (lead.email && lead.email.includes("@")) score += 20;
  if (lead.companyName && lead.companyName.trim().length > 1) score += 15;
  if (lead.serviceRequired && lead.serviceRequired.trim().length > 1) score += 15;
  if (lead.dealValue && Number(lead.dealValue) > 0) score += 15;
  if (lead.priority === "HIGH" || lead.priority === "URGENT") score += 15;
  return Math.min(100, score);
}

export async function GET(req: Request) {
  const tenantCtx = await getTenantContext();
  if (!tenantCtx) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  if (tenantCtx.isClientUser) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q");
  const status = searchParams.get("status");
  const priority = searchParams.get("priority");
  const assignedOwnerId = searchParams.get("assignedOwnerId");
  const clientId = searchParams.get("clientId");

  const whereClause: any = {
    tenantId: tenantCtx.tenant.id,
  };

  if (clientId && clientId !== "ALL") {
    whereClause.clientId = clientId;
  }

  if (status && status !== "ALL") {
    whereClause.status = status;
  }

  if (priority && priority !== "ALL") {
    whereClause.priority = priority;
  }

  if (assignedOwnerId && assignedOwnerId !== "ALL") {
    whereClause.assignedOwnerId = assignedOwnerId === "me" ? tenantCtx.user.id : assignedOwnerId;
  }

  if (q) {
    whereClause.OR = [
      { firstName: { contains: q, mode: "insensitive" } },
      { lastName: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { companyName: { contains: q, mode: "insensitive" } },
      { serviceRequired: { contains: q, mode: "insensitive" } },
    ];
  }

  const leads = await prisma.lead.findMany({
    where: whereClause,
    orderBy: { createdAt: "desc" },
    include: {
      assignedOwner: {
        select: { id: true, fullName: true, email: true },
      },
      client: {
        select: { id: true, name: true, brandName: true },
      },
      activities: {
        orderBy: { occurredAt: "desc" },
        take: 5,
      },
    },
  });

  return NextResponse.json({ success: true, data: leads });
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
      return NextResponse.json(
        { success: false, error: "Forbidden: Missing leads:write permission" },
        { status: 403 }
      );
    }

    const tenantId = tenantCtx.tenant.id;
    const body = await req.json();
    const {
      firstName,
      lastName,
      companyName,
      email,
      phone,
      status = "NEW",
      source,
      serviceRequired,
      dealValue,
      nextFollowUp,
      lostReason,
      clientId,
      priority = "MEDIUM",
      score = 0,
      tags = [],
      assignedOwnerId,
    } = body;

    if (!firstName || !lastName) {
      return NextResponse.json(
        { success: false, error: "First Name and Last Name are required" },
        { status: 400 }
      );
    }

    if (assignedOwnerId) {
      const validMember = await prisma.tenantMembership.findFirst({
        where: { tenantId, userId: assignedOwnerId },
      });
      if (!validMember) {
        return NextResponse.json({ success: false, error: "Invalid assigned owner for this tenant" }, { status: 400 });
      }
    }

    if (clientId) {
      const validClient = await prisma.agencyClient.findFirst({
        where: { id: clientId, tenantId },
      });
      if (!validClient) {
        return NextResponse.json({ success: false, error: "Invalid client for this tenant" }, { status: 400 });
      }
    }

    // Duplicate Detection: Check email and normalized phone in tenant
    const trimmedEmail = email && typeof email === "string" && email.trim().length > 3 ? email.trim() : null;
    const cleanDigits = phone && typeof phone === "string" ? phone.replace(/\D/g, "") : "";
    const normalizedPhoneDigits = cleanDigits.length >= 10 ? cleanDigits.slice(-10) : cleanDigits;
    const trimmedPhone = phone && typeof phone === "string" && phone.trim().length >= 7 ? phone.trim() : null;

    if (trimmedEmail || trimmedPhone) {
      const duplicateConditions: any[] = [];
      if (trimmedEmail) {
        duplicateConditions.push({ email: { equals: trimmedEmail, mode: "insensitive" } });
      }
      if (trimmedPhone) {
        duplicateConditions.push({ phone: { equals: trimmedPhone } });
        if (normalizedPhoneDigits.length === 10) {
          duplicateConditions.push({ phone: { contains: normalizedPhoneDigits } });
        }
      }

      const duplicate = await prisma.lead.findFirst({
        where: {
          tenantId,
          OR: duplicateConditions,
        },
      });

      if (duplicate) {
        const matchedField =
          trimmedEmail && duplicate.email?.toLowerCase() === trimmedEmail.toLowerCase()
            ? `email (${trimmedEmail})`
            : `phone (${trimmedPhone})`;

        return NextResponse.json(
          {
            success: false,
            error: `Duplicate Detected: A lead with this ${matchedField} already exists (${duplicate.firstName} ${duplicate.lastName} at ${duplicate.companyName || "Organization"}).`,
            duplicateId: duplicate.id,
          },
          { status: 409 }
        );
      }
    }

    const targetClientId = clientId || null;

    const utmTags: string[] = [];
    if (body.utm_source) utmTags.push(`utm_source:${body.utm_source}`);
    if (body.utm_medium) utmTags.push(`utm_medium:${body.utm_medium}`);
    if (body.utm_campaign) utmTags.push(`utm_campaign:${body.utm_campaign}`);
    if (body.utm_content) utmTags.push(`utm_content:${body.utm_content}`);
    const resolvedTags = Array.from(new Set([...(Array.isArray(tags) ? tags : []), ...utmTags]));

    const lead = await prisma.lead.create({
      data: {
        tenantId,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        companyName: companyName?.trim() || null,
        email: trimmedEmail,
        phone: trimmedPhone,
        status,
        source: source || (body.utm_source ? body.utm_source.toUpperCase() : null),
        serviceRequired: serviceRequired || (body.utm_campaign ? `Campaign: ${body.utm_campaign}` : null),
        dealValue: dealValue ? Number(dealValue) : null,
        nextFollowUp: nextFollowUp ? new Date(nextFollowUp) : null,
        lostReason: status === "LOST" ? lostReason : null,
        clientId: targetClientId,
        priority,
        score: Number(score) > 0 ? Number(score) : calculateLeadScore({ phone: trimmedPhone, email: trimmedEmail, companyName, serviceRequired, dealValue, priority }),
        tags: resolvedTags,
        assignedOwnerId: assignedOwnerId || tenantCtx.user.id,
      },
      include: {
        assignedOwner: { select: { id: true, fullName: true, email: true } },
        client: { select: { id: true, name: true, brandName: true } },
      },
    });

    // Log Activity for Audit History
    await prisma.activity.create({
      data: {
        tenantId,
        type: "NOTE",
        title: "Lead Created",
        description: `Lead created for ${firstName} ${lastName} (${companyName || "No Company"})${serviceRequired ? ` - Service: ${serviceRequired}` : ""}`,
        performedById: tenantCtx.user.id,
        leadId: lead.id,
      },
    });

    evaluateAutomations({
      tenantId,
      triggerEvent: "LEAD_CREATED",
      entityType: "Lead",
      entityId: lead.id,
      data: lead,
      payload: lead,
    }).catch(() => {});

    return NextResponse.json({ success: true, data: lead });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to create lead" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const tenantCtx = await getTenantContext();
    if (!tenantCtx) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    if (tenantCtx.isClientUser) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }
    if (!tenantCtx.hasPermission("leads:write")) {
      return NextResponse.json({ success: false, error: "Forbidden: Missing leads:write permission" }, { status: 403 });
    }

    const tenantId = tenantCtx.tenant.id;
    const body = await req.json();
    const { ids, status, priority, assignedOwnerId, autoDistribute } = body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ success: false, error: "Valid array of lead IDs required" }, { status: 400 });
    }

    // Zoho CRM Round-Robin Bulk Auto-Distribution Macro
    if (autoDistribute) {
      const activeMembers = await prisma.tenantMembership.findMany({
        where: { tenantId, status: "ACTIVE" },
        select: { userId: true },
        orderBy: { createdAt: "asc" },
      });
      if (activeMembers.length === 0) {
        return NextResponse.json({ success: false, error: "No active team members available for distribution" }, { status: 400 });
      }
      const memberIds = activeMembers.map((m) => m.userId);
      const loadCounts = await Promise.all(
        memberIds.map(async (uid) => ({
          userId: uid,
          count: await prisma.lead.count({
            where: { tenantId, assignedOwnerId: uid, status: { notIn: ["LOST", "CONVERTED"] } },
          }),
        }))
      );
      loadCounts.sort((a, b) => a.count - b.count);

      let updatedCount = 0;
      for (const leadId of ids) {
        const target = loadCounts[0];
        const res = await prisma.lead.updateMany({
          where: { id: leadId, tenantId },
          data: { assignedOwnerId: target.userId },
        });
        updatedCount += res.count;
        target.count += 1;
        loadCounts.sort((a, b) => a.count - b.count);
      }

      return NextResponse.json({
        success: true,
        message: `Round-robin distributed ${updatedCount} leads across ${memberIds.length} team members`,
        count: updatedCount,
      });
    }

    const dataToUpdate: any = {};
    if (status) dataToUpdate.status = status;
    if (priority) dataToUpdate.priority = priority;
    if (assignedOwnerId !== undefined) dataToUpdate.assignedOwnerId = assignedOwnerId || null;

    const result = await prisma.lead.updateMany({
      where: {
        id: { in: ids },
        tenantId,
      },
      data: dataToUpdate,
    });

    return NextResponse.json({
      success: true,
      message: `Updated ${result.count} leads`,
      count: result.count,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const tenantCtx = await getTenantContext();
    if (!tenantCtx) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    if (tenantCtx.isClientUser) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }
    if (!tenantCtx.hasPermission("leads:delete") && !tenantCtx.hasPermission("leads:write")) {
      return NextResponse.json({ success: false, error: "Forbidden: Missing leads:delete permission" }, { status: 403 });
    }

    const tenantId = tenantCtx.tenant.id;
    const body = await req.json();
    const { ids } = body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ success: false, error: "Valid array of lead IDs required" }, { status: 400 });
    }

    // Clean up dependent activities, notes, and tasks
    await prisma.activity.deleteMany({ where: { leadId: { in: ids }, tenantId } }).catch(() => {});
    await prisma.note.deleteMany({ where: { leadId: { in: ids }, tenantId } }).catch(() => {});

    const deleted = await prisma.lead.deleteMany({
      where: {
        id: { in: ids },
        tenantId,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Deleted ${deleted.count} leads`,
      deletedCount: deleted.count,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

