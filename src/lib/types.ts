export type Asset = {
  id: string; rego: string; type: string;
  make: string | null; model: string | null; year: number | string | null;
  vin: string | null; unit: string | null; depot: string | null; inService: string | null;
  odometer: number | null; engineHours: number | null;
  intervalKm: number | null; intervalMonths: number | null;
  tyreSize: string | null; notes: string | null;
};

export type ServiceJob = {
  id: string; date: string | null; assetId: string; odometer: number | null;
  jobType: string; description: string | null; workshop: string | null;
  labour: number | null; parts: number | null; other: number | null; total: number | null;
  ref: string | null; notes: string | null; sample?: boolean;
};

export type TyreEvent = {
  id: string; date: string | null; assetId: string; position: string | null;
  action: string | null; cost: number | null; reason: string | null; notes: string | null;
};

export type Severity = "Low" | "Medium" | "High" | "Critical";
export type DefectStatus = "Open" | "In Progress" | "Awaiting Parts" | "Awaiting Workshop" | "Closed";

export type Defect = {
  id: string; reported: string; assetId: string; reportedBy: string | null; location: string | null;
  description: string; severity: Severity; offRoad: boolean; action: string | null;
  status: DefectStatus; assignedTo: string | null; target: string | null; closed: string | null;
  cost: number | null; notes: string | null; sample?: boolean;
};

export type PayStatus = "Unpaid" | "Not Received" | "Awaiting Approval" | "Approved" | "Part Paid" | "Paid" | "Disputed";

export type Invoice = {
  id: string; invoiceDate: string; supplier: string; number: string; assetId: string | null;
  category: string; description: string; exGst: number; gst: number;
  status: PayStatus; due: string; paid: string | null; approvedBy: string | null;
  notes: string | null; sample?: boolean;
};

export type FleetData = {
  source: string; exportedAt: string;
  settings: { defaultIntervalMonths: number };
  assets: Asset[]; services: ServiceJob[]; tyres: TyreEvent[];
  defects: Defect[]; invoices: Invoice[];
};

export type Quadrant = "Q1" | "Q2" | "Q3" | "Q4";

export type ActionKind =
  | "service_overdue" | "service_due_7" | "service_due_30"
  | "vehicle_off_road" | "defect_critical" | "defect_safety" | "defect_medium" | "defect_minor"
  | "invoice_overdue" | "repeat_repair" | "data_gap";

export type Action = {
  id: string; quadrant: Quadrant; kind: ActionKind;
  title: string; short: string; detail: string;
  assetId?: string; href: string;
  /** days until the deadline, negative means overdue. Lower sorts first. */
  sortKey: number;
  badge: string; sample?: boolean;
};

export type ServiceState = "overdue" | "due7" | "due30" | "ok" | "unknown";

export type AssetStatus = {
  asset: Asset;
  lastService: string | null;
  nextDue: string | null;
  daysToDue: number | null;
  serviceState: ServiceState;
  openDefects: Defect[];
  offRoad: boolean;
  repairs90: number;
  jobs: ServiceJob[];
  flaggedNotInUse: boolean;
  gaps: string[];
};
