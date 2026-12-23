export type MemberName = 'Luna' | 'Atlas' | 'Orion' | 'Vega';

export type TransactionType =
  | 'sale'
  | 'purchase'
  | 'organic_stock'
  | 'stock_adjustment'
  | 'settlement'
  | 'reversal';

export type TransactionStatus = 'completed' | 'cancelled';

export interface Member {
  id: string;
  member_name: MemberName;
  active: boolean;
  sort_order: number;
  created_at: string;
}

export interface Profile {
  id: string;
  member_name: MemberName;
  created_at: string;
  active: boolean;
}

export interface Product {
  id: string;
  name: string;
  sku: string | null;
  description: string | null;
  default_sale_price: string;
  last_purchase_price: string;
  average_cost: string;
  stock_quantity: number;
  minimum_stock: number;
  active: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  total_amount: string;
  seller_id: string | null;
  responsible_user_id: string;
  payment_method: string | null;
  supplier: string | null;
  notes: string | null;
  status: TransactionStatus;
  occurred_at: string;
  created_at: string;
  cancelled_at: string | null;
  cancelled_by: string | null;
}

export interface TransactionItem {
  id: string;
  transaction_id: string;
  product_id: string | null;
  quantity: number;
  unit_price: string;
  unit_cost_snapshot: string;
  subtotal: string;
}

export interface StockMovement {
  id: string;
  product_id: string;
  transaction_id: string;
  movement_type: 'purchase' | 'sale' | 'organic_stock' | 'stock_adjustment' | 'reversal';
  quantity_change: number;
  quantity_before: number;
  quantity_after: number;
  reason: string | null;
  created_by: string;
  created_at: string;
}

export interface LedgerEntry {
  id: string;
  member_id: string;
  transaction_id: string;
  entry_type: 'sale_share' | 'purchase_share' | 'settlement' | 'reversal' | 'rounding_adjustment';
  amount: string;
  balance_before: string;
  balance_after: string;
  created_at: string;
}

export interface Settlement {
  id: string;
  member_id: string;
  previous_balance: string;
  settlement_amount: string;
  notes: string | null;
  created_by: string;
  created_at: string;
}

export interface MemberPaymentSetting {
  member_id: string;
  pix_key: string | null;
  updated_by: string | null;
  updated_at: string;
}

export interface MemberBalance {
  member_id: string;
  member_name: MemberName;
  balance: string;
}

export interface AppData {
  members: Member[];
  profiles: Profile[];
  products: Product[];
  balances: MemberBalance[];
  transactions: Transaction[];
  transactionItems: TransactionItem[];
  stockMovements: StockMovement[];
  ledgerEntries: LedgerEntry[];
  settlements: Settlement[];
  paymentSettings: MemberPaymentSetting[];
}
