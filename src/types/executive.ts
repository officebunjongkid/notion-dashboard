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

export interface FlowAccountExpense {
  id: string;
  documentNo: string;
  vendorName: string;
  category: string;
  description: string;
  issueDate: string; // YYYY-MM-DD
  total: number;
  status: "paid" | "pending" | "draft";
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
  expenseCount?: number;
}

export interface FlowAccountDataset {
  source: "demo" | "csv_import" | "flowaccount_api";
  syncedAt: string;
  expenseSource?: "actual" | "estimated";
  apiError?: string | null;
  summary: FlowAccountSummary;
  monthlySeries: MonthlyFinancePoint[];
  invoices: FlowAccountInvoice[];
  clients: FlowAccountClient[];
  expenses?: FlowAccountExpense[];
}

export interface ExecutiveOverviewResponse {
  flowAccount: FlowAccountDataset;
  flowAccountApiConfigured?: boolean;
  dailyReports: DailyReportRecord[];
  salesDeals: SalesDealRecord[];
  projectMargins: ProjectMarginRecord[];
  clientApprovals: ClientApprovalRecord[];
  leaveRequests: LeaveRequestRecord[];
  teamProfiles: TeamProfileRecord[];
}
