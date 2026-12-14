import { describe, expect, it } from "vitest";
import {
  mapCsvToLeadRows,
  normalizeLeadPriority,
  normalizeLeadStatus,
  parseCsv,
} from "../src/lib/csv";

describe("CSV parser & lead import mapper", () => {
  it("parses quoted fields with commas, escaped quotes, and CRLF line endings", () => {
    const csv =
      '\uFEFF"Lead / Business Name",Contact Person,Phone,City / Location,Partner Type,Product Requirement,Lead Source,Stage,Priority,Assigned Owner,Notes\r\n' +
      'MAA AMBE TRADING,MAA AMBE TRADING,9829168959,GUJRAT,Dealer,battery and electric,Google Ads,Qualified,High,Aayush Meena,"Biz: battery and electric | Status: datail send | FOLLOWUP CALL"\r\n' +
      '"TVS - Shri Shakthi Agencies Pvt Ltd","TVS - Shri Shakthi Agencies Pvt Ltd",9548560480,"b/1, Vasu Complex, No 4/118",Dealer,Electric motor scooter dealer,Google Ads,Lost,Low,Aayush Meena,"Said ""call next week"", interested"\r\n';

    const matrix = parseCsv(csv);
    expect(matrix).toHaveLength(3);
    expect(matrix[2][3]).toBe("b/1, Vasu Complex, No 4/118");
    expect(matrix[2][10]).toBe('Said "call next week", interested');

    const leads = mapCsvToLeadRows(csv);
    expect(leads).toHaveLength(2);

    expect(leads[0]).toMatchObject({
      firstName: "MAA",
      lastName: "AMBE TRADING",
      companyName: "MAA AMBE TRADING",
      phone: "9829168959",
      email: null,
      city: "GUJRAT",
      partnerType: "Dealer",
      serviceRequired: "battery and electric",
      source: "Google Ads",
      status: "QUALIFIED",
      priority: "HIGH",
      assignedOwnerName: "Aayush Meena",
      tags: ["Dealer"],
    });

    expect(leads[1]).toMatchObject({
      companyName: "TVS - Shri Shakthi Agencies Pvt Ltd",
      phone: "9548560480",
      email: null,
      city: "b/1, Vasu Complex, No 4/118",
      partnerType: "Dealer",
      serviceRequired: "Electric motor scooter dealer",
      source: "Google Ads",
      status: "LOST",
      priority: "LOW",
    });
  });

  it("maps standard CRM sample and exported CSV headers", () => {
    const csv = [
      "First Name,Last Name,Company,Email,Phone,Source,Requirement,Deal Value,Priority,Score",
      "Rajesh,Patel,Patel Auto Electricals,rajesh@patelauto.in,+91 98260 11223,Dealer Referral,Dealer Network Stocking & Distribution,450000,HIGH,85",
    ].join("\n");

    const leads = mapCsvToLeadRows(csv);
    expect(leads).toHaveLength(1);
    expect(leads[0]).toMatchObject({
      firstName: "Rajesh",
      lastName: "Patel",
      companyName: "Patel Auto Electricals",
      email: "rajesh@patelauto.in",
      phone: "+91 98260 11223",
      source: "Dealer Referral",
      serviceRequired: "Dealer Network Stocking & Distribution",
      dealValue: 450000,
      priority: "HIGH",
      score: 85,
      status: "NEW",
    });
  });

  it("normalizes arbitrary priority and status strings safely to valid Prisma enums", () => {
    expect(normalizeLeadPriority("High")).toBe("HIGH");
    expect(normalizeLeadPriority("urgent")).toBe("URGENT");
    expect(normalizeLeadPriority("hot")).toBe("URGENT");
    expect(normalizeLeadPriority("Dealer")).toBe("MEDIUM");
    expect(normalizeLeadPriority("")).toBe("MEDIUM");
    expect(normalizeLeadPriority(null)).toBe("MEDIUM");

    expect(normalizeLeadStatus("Qualified")).toBe("QUALIFIED");
    expect(normalizeLeadStatus("Closed Won")).toBe("CONVERTED");
    expect(normalizeLeadStatus("Follow Up")).toBe("CONTACTED");
    expect(normalizeLeadStatus("Lost")).toBe("LOST");
    expect(normalizeLeadStatus("Random Text")).toBe("NEW");
  });
});
