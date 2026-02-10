
export interface CustomerRecord {
  id: string;
  companyName: string;
  contactPerson: string;
  contactDetails: string; // Phone or Email
  partName: string;
  serviceType: string;
  rate: number;
  date: string; // ISO format: YYYY-MM-DD (Entry date)
  targetDate: string; // ISO format: YYYY-MM-DD (Completion target)
  invoiceDate?: string; // ISO format: YYYY-MM-DD (Date of invoice)
  assignedTo: string[]; // Changed to array of strings for multiple members
  isInvoiced: boolean;
}

export interface MonthlySummary {
  month: string; // e.g., "Jan 2024"
  totalRate: number;
  totalAmountWithTax: number;
  recordCount: number;
}

export const TAX_RATE = 0.18;

export enum ViewMode {
  SHEET = 'SHEET',
  CUSTOMERS = 'CUSTOMERS',
  ANALYTICS = 'ANALYTICS',
  ASSISTANT = 'ASSISTANT'
}
