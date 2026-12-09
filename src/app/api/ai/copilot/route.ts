import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getTenantContext } from "@/lib/tenant/context";

export async function GET() {
  try {
    const tenantCtx = await getTenantContext();
    if (!tenantCtx) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    if (tenantCtx.isClientUser) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const tenantId = tenantCtx.tenant.id;
    const isBatteries = tenantCtx.tenant.code === "goodwin-batteries";
    const now = new Date();

    const [leads, deals, tasks, collections, invoices] = await Promise.all([
      prisma.lead.findMany({
        where: { tenantId },
        include: { assignedOwner: { select: { id: true, fullName: true } } },
        orderBy: { score: "desc" },
      }),
      prisma.deal.findMany({
        where: { tenantId },
        include: {
          stage: true,
          company: { select: { name: true } },
          assignedOwner: { select: { id: true, fullName: true } },
        },
        orderBy: { value: "desc" },
      }),
      prisma.task.findMany({
        where: { tenantId, status: { not: "COMPLETED" } },
        orderBy: { dueDate: "asc" },
      }),
      isBatteries
        ? prisma.batteryCollection.findMany({
            where: { tenantId, status: { in: ["OVERDUE", "PARTIAL", "PENDING"] } },
            include: { partner: { select: { businessName: true } } },
          })
        : Promise.resolve([]),
      !isBatteries
        ? prisma.agencyInvoice.findMany({
            where: { tenantId, status: { in: ["OVERDUE", "SENT"] } },
            include: { client: { select: { name: true, brandName: true } } },
          })
        : Promise.resolve([]),
    ]);

    const openLeads = leads.filter((l) => !["CONVERTED", "LOST"].includes(l.status));
    const unassignedLeads = openLeads.filter((l) => !l.assignedOwnerId);
    const overdueLeads = openLeads.filter((l) => l.nextFollowUp && new Date(l.nextFollowUp) < now);
    const hotLeads = openLeads.filter((l) => (Number(l.score) || 0) >= 75);

    const openDeals = deals.filter((d) => d.status === "OPEN");
    const overdueDeals = openDeals.filter((d) => d.expectedCloseDate && new Date(d.expectedCloseDate) < now);
    const totalPipelineVal = openDeals.reduce((s, d) => s + Number(d.value || 0), 0);
    const weightedForecast = openDeals.reduce(
      (s, d) => s + Number(d.value || 0) * ((Number(d.probability) || Number(d.stage?.winProbability) || 0) / 100),
      0
    );

    const overdueTasks = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < now);

    const overdueReceivables = isBatteries
      ? (collections as any[]).reduce((s, c) => s + Math.max(0, Number(c.amountDue) - Number(c.amountPaid)), 0)
      : (invoices as any[]).reduce((s, i) => s + Number(i.totalAmount || 0), 0);

    // Compute AI Workspace Health Score (0-100)
    let healthScore = 100;
    healthScore -= Math.min(25, unassignedLeads.length * 4);
    healthScore -= Math.min(25, overdueLeads.length * 5);
    healthScore -= Math.min(20, overdueDeals.length * 5);
    healthScore -= Math.min(15, overdueTasks.length * 3);
    healthScore = Math.max(25, Math.round(healthScore));

    // Risk Radar Alerts
    const risks: Array<{
      id: string;
      severity: "HIGH" | "MEDIUM" | "INFO";
      title: string;
      description: string;
      href: string;
      actionId?: string;
      actionLabel?: string;
    }> = [];

    if (unassignedLeads.length > 0) {
      risks.push({
        id: "unassigned-leads",
        severity: "HIGH",
        title: `${unassignedLeads.length} Unassigned Inbound Lead${unassignedLeads.length > 1 ? "s" : ""}`,
        description: "Leads waiting without an owner lose conversion velocity rapidly. Let AI distribute them evenly via Round-Robin.",
        href: "/app/leads",
        actionId: "EXECUTE_AUTO_ASSIGN",
        actionLabel: "Auto-Assign via Round-Robin",
      });
    }

    if (overdueLeads.length > 0) {
      risks.push({
        id: "overdue-leads",
        severity: "HIGH",
        title: `${overdueLeads.length} Overdue Lead Follow-Up${overdueLeads.length > 1 ? "s" : ""}`,
        description: "Follow-up SLA breached on active prospects. Generate urgent follow-up tasks automatically.",
        href: "/app/leads",
        actionId: "EXECUTE_CREATE_OVERDUE_TASKS",
        actionLabel: "Auto-Schedule SLA Tasks",
      });
    }

    if (overdueDeals.length > 0) {
      risks.push({
        id: "overdue-deals",
        severity: "MEDIUM",
        title: `${overdueDeals.length} Stalled Deal${overdueDeals.length > 1 ? "s" : ""} Past Close Date`,
        description: `₹${overdueDeals.reduce((s, d) => s + Number(d.value || 0), 0).toLocaleString("en-IN")} in open pipeline needs immediate close-date review.`,
        href: "/app/deals",
      });
    }

    if (overdueReceivables > 0) {
      risks.push({
        id: "receivables",
        severity: "MEDIUM",
        title: isBatteries
          ? `₹${overdueReceivables.toLocaleString("en-IN")} Pending Dealer Receivables`
          : `₹${overdueReceivables.toLocaleString("en-IN")} Unpaid Client Invoices`,
        description: isBatteries
          ? "Review ageing buckets and trigger WhatsApp/PDC payment follow-ups."
          : "Send automated retainer invoice reminders to protect agency cashflow.",
        href: isBatteries ? "/app/collections" : "/app/invoices",
      });
    }

    if (risks.length === 0) {
      risks.push({
        id: "all-clear",
        severity: "INFO",
        title: "Pipeline Hygiene Optimal",
        description: "No unassigned leads or overdue follow-up SLAs detected in this workspace.",
        href: "/app/dashboard",
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        tenantName: tenantCtx.tenant.name,
        isBatteries,
        healthScore,
        metrics: {
          openLeads: openLeads.length,
          hotLeads: hotLeads.length,
          unassignedLeads: unassignedLeads.length,
          overdueLeads: overdueLeads.length,
          openDeals: openDeals.length,
          totalPipelineVal,
          weightedForecast,
          overdueTasks: overdueTasks.length,
          overdueReceivables,
        },
        topHotLeads: hotLeads.slice(0, 5).map((l) => ({
          id: l.id,
          name: `${l.firstName} ${l.lastName}`,
          company: l.companyName,
          phone: l.phone,
          score: l.score,
          value: Number(l.dealValue || 0),
          status: l.status,
        })),
        topDeals: openDeals.slice(0, 5).map((d) => ({
          id: d.id,
          title: d.title,
          company: d.company?.name || null,
          value: Number(d.value || 0),
          stage: d.stage?.name || "Open",
          probability: d.probability ?? d.stage?.winProbability ?? 0,
        })),
        risks,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || "AI Co-Pilot analysis failed" }, { status: 500 });
  }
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

    const tenantId = tenantCtx.tenant.id;
    const isBatteries = tenantCtx.tenant.code === "goodwin-batteries";
    const body = await req.json();
    const { action, prompt, context } = body;

    // 1. Autonomous Agent Action: Round-Robin Distribute All Unassigned Open Leads
    if (action === "EXECUTE_AUTO_ASSIGN") {
      if (!tenantCtx.hasPermission("leads:write")) {
        return NextResponse.json({ success: false, error: "Missing leads:write permission" }, { status: 403 });
      }
      const [unassigned, activeMembers] = await Promise.all([
        prisma.lead.findMany({
          where: { tenantId, assignedOwnerId: null, status: { notIn: ["CONVERTED", "LOST"] } },
          select: { id: true },
        }),
        prisma.tenantMembership.findMany({
          where: { tenantId, status: "ACTIVE" },
          select: { userId: true },
          orderBy: { createdAt: "asc" },
        }),
      ]);

      if (unassigned.length === 0) {
        return NextResponse.json({ success: true, message: "All open leads already have assigned owners.", count: 0 });
      }
      if (activeMembers.length === 0) {
        return NextResponse.json({ success: false, error: "No active team members available" }, { status: 400 });
      }

      const loads = await Promise.all(
        activeMembers.map(async (m) => ({
          userId: m.userId,
          count: await prisma.lead.count({
            where: { tenantId, assignedOwnerId: m.userId, status: { notIn: ["CONVERTED", "LOST"] } },
          }),
        }))
      );
      loads.sort((a, b) => a.count - b.count);

      for (const lead of unassigned) {
        const target = loads[0];
        await prisma.lead.update({
          where: { id: lead.id },
          data: { assignedOwnerId: target.userId },
        });
        target.count += 1;
        loads.sort((a, b) => a.count - b.count);
      }

      return NextResponse.json({
        success: true,
        message: `AI Agent assigned ${unassigned.length} unassigned lead(s) evenly across ${activeMembers.length} team member(s).`,
        count: unassigned.length,
      });
    }

    // 2. Autonomous Agent Action: Auto-Schedule SLA Recovery Tasks for Overdue Leads
    if (action === "EXECUTE_CREATE_OVERDUE_TASKS") {
      const now = new Date();
      const overdueLeads = await prisma.lead.findMany({
        where: {
          tenantId,
          status: { notIn: ["CONVERTED", "LOST"] },
          nextFollowUp: { lt: now },
        },
        include: { tasks: { where: { status: { not: "COMPLETED" } } } },
      });

      let created = 0;
      for (const lead of overdueLeads) {
        if (lead.tasks.length === 0) {
          await prisma.task.create({
            data: {
              tenantId,
              title: `SLA Recovery Follow-Up: ${lead.firstName} ${lead.lastName} (${lead.companyName || "Prospect"})`,
              description: `Auto-generated by Comp AI CRM Co-Pilot due to overdue follow-up on ${lead.serviceRequired || "enquiry"}.`,
              priority: "URGENT",
              status: "PENDING",
              dueDate: new Date(Date.now() + 4 * 3600 * 1000),
              leadId: lead.id,
              assignedToId: lead.assignedOwnerId || tenantCtx.user.id,
            },
          });
          created++;
        }
      }

      return NextResponse.json({
        success: true,
        message:
          created > 0
            ? `AI Agent created ${created} urgent SLA recovery task(s) for overdue leads.`
            : "All overdue leads already have open follow-up tasks scheduled.",
        count: created,
      });
    }

    // 3. AI Message Draft Generator (WhatsApp / Email / Call Script)
    if (action === "DRAFT_MESSAGE") {
      const name = context?.name || "Valued Partner";
      const company = context?.company || "your organization";
      const valueStr = context?.value ? `₹${Number(context.value).toLocaleString("en-IN")}` : "";
      const topic = context?.topic || (isBatteries ? "Goodwin Batteries dealership & bulk supply" : "digital growth partnership");
      const channel = context?.channel || "WHATSAPP";

      let draft = "";
      if (channel === "EMAIL") {
        draft = isBatteries
          ? `Subject: Next Steps — ${topic} for ${company}\n\nDear ${name},\n\nThank you for connecting with Goodwin Batteries. Based on your requirement for ${topic}${valueStr ? ` (Est. ${valueStr})` : ""}, we have prepared our dealer margin slab, warranty replacement SLA (48-60 months), and dispatch timeline.\n\nWould tomorrow at 11:30 AM work for a quick 10-minute call to finalize credit terms and initial stock allocation?\n\nWarm regards,\n${tenantCtx.user.fullName}\nGoodwin Batteries Distribution Team`
          : `Subject: Growth Roadmap & Proposal — ${company}\n\nHi ${name},\n\nGreat speaking with you regarding ${topic}${valueStr ? ` (${valueStr})` : ""}. Our pod has put together a 90-day performance & creative execution plan tailored for ${company}.\n\nCan we lock in a 15-minute walkthrough tomorrow to review ROI projections and launch timelines?\n\nBest regards,\n${tenantCtx.user.fullName}\nGoodwin Grow AI`;
      } else {
        draft = isBatteries
          ? `Hi ${name} 👋, this is ${tenantCtx.user.fullName} from Goodwin Batteries. Following up on ${topic} for ${company}. Our latest dealer price list & warranty coverage sheet is ready—let me know a good time for a quick 5-min call today! 🔋`
          : `Hi ${name} 👋, ${tenantCtx.user.fullName} here from Goodwin Grow AI. Checking in on our ${topic} plan for ${company}. Let me know if you'd like to hop on a quick call today to walk through the deliverables & timeline! 🚀`;
      }

      return NextResponse.json({ success: true, data: { draft } });
    }

    // 4. Conversational AI Co-Pilot Query Engine (Live Tenant Database Grounded)
    const q = String(prompt || "").trim().toLowerCase();
    const now = new Date();

    const [leads, deals, tasks, team] = await Promise.all([
      prisma.lead.findMany({
        where: { tenantId },
        include: { assignedOwner: { select: { fullName: true } } },
        orderBy: { score: "desc" },
      }),
      prisma.deal.findMany({
        where: { tenantId },
        include: { stage: true, company: { select: { name: true } }, assignedOwner: { select: { fullName: true } } },
        orderBy: { value: "desc" },
      }),
      prisma.task.findMany({
        where: { tenantId, status: { not: "COMPLETED" } },
        include: { assignedTo: { select: { fullName: true } } },
      }),
      prisma.tenantMembership.findMany({
        where: { tenantId, status: "ACTIVE" },
        include: { user: { select: { id: true, fullName: true } } },
      }),
    ]);

    const openLeads = leads.filter((l) => !["CONVERTED", "LOST"].includes(l.status));
    const hotLeads = openLeads.filter((l) => (Number(l.score) || 0) >= 75);
    const openDeals = deals.filter((d) => d.status === "OPEN");
    const wonDeals = deals.filter((d) => d.status === "WON");
    const totalPipe = openDeals.reduce((s, d) => s + Number(d.value || 0), 0);
    const weighted = openDeals.reduce(
      (s, d) => s + Number(d.value || 0) * ((Number(d.probability) || Number(d.stage?.winProbability) || 0) / 100),
      0
    );

    let reply = "";
    if (q.includes("hot") || q.includes("top lead") || q.includes("best lead")) {
      if (hotLeads.length === 0) {
        reply = `You currently have ${openLeads.length} open lead(s), and none are scored 75+ yet. Tip: Open Leads and prioritize high-value enquiries or run an outreach campaign.`;
      } else {
        const lines = hotLeads
          .slice(0, 5)
          .map(
            (l, i) =>
              `${i + 1}. **${l.firstName} ${l.lastName}** (${l.companyName || "Direct"}) — Score ${l.score}/100 • ₹${Number(l.dealValue || 0).toLocaleString("en-IN")} • Owner: ${l.assignedOwner?.fullName || "Unassigned"}`
          )
          .join("\n");
        reply = `🔥 **Top ${Math.min(5, hotLeads.length)} Hot Leads in ${tenantCtx.tenant.name}:**\n${lines}`;
      }
    } else if (q.includes("forecast") || q.includes("revenue") || q.includes("pipeline") || q.includes("deal")) {
      const topDealLines = openDeals
        .slice(0, 4)
        .map(
          (d, i) =>
            `${i + 1}. **${d.title}** — ₹${Number(d.value).toLocaleString("en-IN")} (${d.stage?.name || "Open"}, ${d.probability ?? d.stage?.winProbability ?? 0}% prob)`
        )
        .join("\n");
      reply = `📊 **Pipeline Forecast (${tenantCtx.tenant.name}):**\n• Open Pipeline: **₹${totalPipe.toLocaleString("en-IN")}** across ${openDeals.length} deal(s)\n• Probability-Weighted Forecast: **₹${Math.round(weighted).toLocaleString("en-IN")}**\n• Closed Won: **₹${wonDeals.reduce((s, d) => s + Number(d.value || 0), 0).toLocaleString("en-IN")}** (${wonDeals.length} deals)\n\n**Largest Active Deals:**\n${topDealLines || "No active deals yet."}`;
    } else if (q.includes("overdue") || q.includes("sla") || q.includes("risk") || q.includes("task")) {
      const overdueLeads = openLeads.filter((l) => l.nextFollowUp && new Date(l.nextFollowUp) < now);
      const overdueTasks = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < now);
      reply = `⚠️ **SLA & Risk Radar:**\n• Overdue Lead Follow-Ups: **${overdueLeads.length}**\n• Overdue Tasks: **${overdueTasks.length}** (out of ${tasks.length} open tasks)\n• Unassigned Open Leads: **${openLeads.filter((l) => !l.assignedOwnerId).length}**\n\nUse the **Auto-Schedule SLA Tasks** or **Round-Robin Auto-Assign** buttons above to resolve these autonomously in 1 click.`;
    } else if (q.includes("team") || q.includes("workload") || q.includes("rep")) {
      const breakdown = team
        .map((m) => {
          const lCount = openLeads.filter((l) => l.assignedOwnerId === m.user.id).length;
          const dCount = openDeals.filter((d) => d.assignedOwnerId === m.user.id).length;
          const tCount = tasks.filter((t) => t.assignedToId === m.user.id).length;
          return `• **${m.user.fullName}**: ${lCount} open leads • ${dCount} open deals • ${tCount} open tasks`;
        })
        .join("\n");
      reply = `👥 **Live Team Workload (${team.length} active members):**\n${breakdown || "No active team members found."}`;
    } else {
      reply = `🤖 **${tenantCtx.tenant.name} AI Briefing:**\n• **${openLeads.length}** open leads (**${hotLeads.length}** hot 75+)\n• **${openDeals.length}** open deals worth **₹${totalPipe.toLocaleString("en-IN")}** (Weighted forecast: **₹${Math.round(weighted).toLocaleString("en-IN")}**)\n• **${tasks.length}** open tasks across **${team.length}** team members.\n\nTry asking: *"Show my hottest leads"*, *"Pipeline revenue forecast"*, *"Check overdue SLA risks"*, or *"Team workload breakdown"*.`;
    }

    return NextResponse.json({ success: true, data: { reply } });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || "AI Co-Pilot request failed" }, { status: 500 });
  }
}
