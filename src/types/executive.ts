import type { DailyReportRecord } from "@/types/phase2";
import type { LeaveRequestRecord, TeamProfileRecord } from "@/types/phase4";
import type {
  ClientApprovalRecord,
  ProjectMarginRecord,
  SalesDealRecord,
} from "@/types/phase5";

export type InvoiceStatus = "paid" | "pending" | "overdue" | "draft";

export interface FlowAccountInvoice {
  id: string;
  documentNo: string;
  clientName: string;
  projectTitle: string;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  subtotal: number;
  vat: number;
  total: number;
  status: InvoiceStatus;
  paymentMethod?: string;
}

export interface FlowAccountClient {
  id: string;
  name: string;
  category: "Retainer" | "Project" | "Enterprise";
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  activeProjects: number;
  totalRevenue: number;
  outstandingAmount: number;
  lastInvoiceDate: string;
}

export interface MonthlyFinancePoint {
  month: string; // e.g. "ก.ค."
  revenue: number;
  expense: number;
  profit: number;
}

export interface FlowAccountSummary {
  totalRevenue: number;
  paidAmount: number;
  outstandingAmount: number;
  overdueAmount: number;
  estimatedExpense: number;
  netProfit: number;
  invoiceCount: number;
  clientCount: number;
}

export interface FlowAccountDataset {
  source: "demo" | "csv_import";
  syncedAt: string;
  summary: FlowAccountSummary;
  monthlySeries: MonthlyFinancePoint[];
  invoices: FlowAccountInvoice[];
  clients: FlowAccountClient[];
}

export interface ExecutiveOverviewResponse {
  flowAccount: FlowAccountDataset;
  dailyReports: DailyReportRecord[];
  salesDeals: SalesDealRecord[];
  projectMargins: ProjectMarginRecord[];
  clientApprovals: ClientApprovalRecord[];
  leaveRequests: LeaveRequestRecord[];
  teamProfiles: TeamProfileRecord[];
}
