/**
 * SAMPLE DATA, NOT FROM VELOCITY.
 * The real Defects and Expenses registers are empty, and no asset is close to its
 * next service yet. These records exist only so the demo shows every action type.
 * Every record carries sample: true and is labelled SAMPLE in the UI.
 * Remove this file (or switch sample data off in the app) once real data flows in.
 */
import type { Defect, Invoice, ServiceJob } from "@/lib/types";

export const sampleServices: ServiceJob[] = [
  ["S-01", "2026-08-18", "REG-XO26OQ", "A service"],
  ["S-02", "2026-08-30", "REG-YN56WD", "A service"],
  ["S-03", "2026-09-04", "REG-YO68DM", "B service"],
  ["S-04", "2026-09-12", "REG-YN85ZA", "A service"],
  ["S-05", "2026-09-14", "REG-YO25DA", "A service"],
].map(([id, date, assetId, description]) => ({
  id, date, assetId, description, odometer: null, jobType: "Scheduled Service", workshop: "Acme Diesel Services",
  labour: null, parts: null, other: null, total: null, ref: null, notes: "Sample record for the demo.", sample: true,
}));

const d = (x: Partial<Defect> & Pick<Defect, "id" | "reported" | "assetId" | "description" | "severity" | "status">): Defect => ({
  reportedBy: null, location: null, offRoad: false, action: null, assignedTo: null, target: null,
  closed: null, cost: null, notes: null, sample: true, ...x,
});

export const sampleDefects: Defect[] = [
  d({ id: "D-101", reported: "2026-11-27", assetId: "REG-XO11VJ", reportedBy: "Workshop inspection", location: "Depot",
      description: "Front airbag suspension losing pressure", severity: "High", offRoad: true, status: "Awaiting Parts",
      action: "Replace front airbag and check air lines", assignedTo: "Acme Diesel Services", target: "2026-12-05",
      notes: "Follows the 27 Nov inspection note: FRONT AIRBAG CHECKS FIND SOME PROBLEM." }),
  d({ id: "D-102", reported: "2026-12-03", assetId: "REG-YN52ZO", reportedBy: "Driver", location: "Eastern Creek",
      description: "ABS warning light on again after 19 Nov repair", severity: "Critical", offRoad: true, status: "Open",
      action: "Diagnose ABS module and wiring", target: "2026-12-06" }),
  d({ id: "D-103", reported: "2026-11-29", assetId: "REG-YO60LJ", reportedBy: "Workshop inspection", location: "Depot",
      description: "Brake lights intermittent on trailer", severity: "High", status: "Open",
      action: "Trace trailer lighting fault", assignedTo: "Acme Truck Electrics", target: "2026-12-10",
      notes: "Follows the 29 Nov inspection note: BREAK LIGHTS CHECKS FOUND SOME ISSUE." }),
  d({ id: "D-104", reported: "2026-12-04", assetId: "REG-XO26OQ", reportedBy: "Driver",
      description: "Brake pads worn on last drive axle", severity: "High", status: "Awaiting Workshop",
      action: "Book brake job", target: "2026-12-11" }),
  d({ id: "D-105", reported: "2026-12-01", assetId: "REG-XN94YN", reportedBy: "Driver",
      description: "Coolant level dropping again", severity: "Medium", status: "In Progress",
      action: "Pressure test cooling system", assignedTo: "Acme Diesel Services", target: "2026-12-15" }),
  d({ id: "D-106", reported: "2026-12-02", assetId: "REG-YN20YZ", reportedBy: "Driver",
      description: "Diesel smell in cab", severity: "Medium", status: "Open", action: "Check fuel lines near cab", target: "2026-12-16" }),
  d({ id: "D-107", reported: "2026-11-20", assetId: "REG-YO33BJ", reportedBy: "Yard check",
      description: "Rear reflector missing", severity: "Low", status: "Open", action: "Fit new reflector", target: "2026-12-20" }),
  d({ id: "D-108", reported: "2026-11-24", assetId: "REG-YO16BV", reportedBy: "Driver",
      description: "Small tear in LHS curtain", severity: "Low", status: "Open", action: "Patch curtain", target: "2026-12-31" }),
  d({ id: "D-109", reported: "2026-10-04", assetId: "REG-YN21YZ", reportedBy: "Driver",
      description: "Back door not latching", severity: "Medium", status: "Closed", closed: "2026-10-04",
      action: "Door latch repaired", cost: 240 }),
];

const inv = (id: string, invoiceDate: string, supplier: string, number: string, assetId: string | null, category: string,
  description: string, exGst: number, status: Invoice["status"], due: string, paid: string | null = null, notes: string | null = null): Invoice => ({
  id, invoiceDate, supplier, number, assetId, category, description, exGst, gst: Math.round(exGst * 10) / 100,
  status, due, paid, approvedBy: status === "Paid" || status === "Approved" ? "Fleet Manager" : null, notes, sample: true,
});

export const sampleInvoices: Invoice[] = [
  inv("I-201", "2026-10-15", "Acme Diesel Services", "ADS-4471", "REG-XN94YN", "Mechanical Repair", "ABS wire fitting and alarm repair", 1860, "Approved", "2026-11-14"),
  inv("I-202", "2026-10-22", "Acme Truck Electrics", "ATE-1093", "REG-YN21YZ", "Mechanical Repair", "ABS wire change and back door fix", 940, "Awaiting Approval", "2026-11-21"),
  inv("I-203", "2026-10-31", "Acme Tyres", "AT-22810", "REG-XP23PX", "Tyres", "Drive axle tyre replacement", 2380, "Disputed", "2026-11-30", null, "Disputed: quoted price was lower."),
  inv("I-204", "2026-11-05", "Acme Diesel Services", "ADS-4519", "REG-XO13YK", "Mechanical Repair", "Pressure pipe change", 610, "Not Received", "2026-12-05", null, "Workshop has not sent the invoice yet."),
  inv("I-205", "2026-11-18", "Acme Diesel Services", "ADS-4602", "REG-XO13YK", "Scheduled Service", "C major service and clutch plate", 10000, "Approved", "2026-12-18"),
  inv("I-206", "2026-11-14", "Acme Diesel Services", "ADS-4588", "REG-XP85OO", "Scheduled Service", "B service at 145,787 km", 1290, "Approved", "2026-12-14"),
  inv("I-207", "2026-11-29", "Acme Tyres", "AT-23011", "REG-YO15BV", "Tyres", "Axle 2 tyre fitted, callout", 1150, "Awaiting Approval", "2026-12-29"),
  inv("I-208", "2026-10-10", "Acme Diesel Services", "ADS-4430", "REG-XP23PX", "Scheduled Service", "A service", 780, "Paid", "2026-11-09", "2026-11-03"),
  inv("I-209", "2026-10-20", "Acme Truck Electrics", "ATE-1101", "REG-XO11VJ", "Mechanical Repair", "Indicator bulb and oil top up", 220, "Paid", "2026-11-19", "2026-11-12"),
  inv("I-210", "2026-11-26", "Acme Diesel Services", "ADS-4650", "REG-XO11VJ", "Mechanical Repair", "Engine oil leak fixed", 1340, "Part Paid", "2026-12-26"),
  inv("I-211", "2026-11-01", "Acme Workshop Supplies", "AWS-778", null, "Parts", "Workshop consumables November", 465, "Approved", "2026-12-01"),
];
