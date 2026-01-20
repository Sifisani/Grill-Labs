
export type UserRole = 'owner' | 'manager' | 'cashier' | 'developer';

export type Permission = 
  | 'inventory_view' 
  | 'inventory_manage' 
  | 'pos_access' 
  | 'sales_view' 
  | 'analytics_view' 
  | 'users_manage';

export interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  role: UserRole;
  permissions: Permission[];
  createdAt: string;
  passwordHash?: string; // Mock only
  ownerId?: string; // Links employees (Manager/Cashier) to the Business Owner
  fcmToken?: string; // For Push Notifications
}

export interface TradingHourConfig {
  day: string; // 'Monday', 'Tuesday', etc.
  isOpen: boolean;
  openTime: string; // '08:00'
  closeTime: string; // '17:00'
}

export type CostingMethod = 'AVCO' | 'FIFO';

export interface Business {
  id: string;
  name: string;
  address: string; // Physical
  postalAddress?: string; // New
  contactNumber: string;
  billingEmail?: string; // New
  ownerId: string;
  tradingHours?: TradingHourConfig[];
  costingMethod?: CostingMethod; // Defaults to AVCO
  subscriptionStatus?: 'trial' | 'active' | 'past_due'; // New
  subscriptionPlan?: 'basic' | 'pro'; // New
  isSetupComplete?: boolean; // New: triggers dashboard onboarding
}

export interface Butchery {
  id: string;
  businessId: string;
  name: string;
  location: string;
  posLayout?: string[]; // Array of InventoryItem IDs in specific order
  posSettings?: {
      gridColumns: number; // 0 = Auto/Responsive
      itemsPerPage: number; // 0 = Show All
  };
}

export interface InventoryBatch {
  id: string;
  dateAdded: string;
  quantity: number; // Remaining quantity in this batch
  costPrice: number; // Cost per unit for this specific batch
  supplier?: string; // Supplier for this specific batch
}

// Master Catalog Item (The "Curated" Source)
export interface MasterCatalogItem {
  id: string;
  name: string;
  type: string;
  tags: string[];
  imageUrl: string;
  uom: 'kg' | 'unit';
  isVerified: boolean;
}

export interface InventoryItem {
  id: string;
  butcheryId: string;
  name: string;
  type: string;
  currentStockLevel: number;
  pricePerUnit: number;
  costPrice: number; // AVCO: Weighted Avg Cost | FIFO: Current/Oldest Batch Cost
  minStockLevel: number;
  maxStockLevel?: number; // Capacity for percentage calculation
  supplierInfo: string;
  unitOfMeasure?: 'kg' | 'unit';
  batches?: InventoryBatch[]; // For FIFO tracking
  imageUrl?: string; // NEW: Product Image URL
  catalogId?: string; // Link to the Master Catalog entry
  // Change Tracking
  lastUpdatedAt?: string;
  lastUpdatedBy?: string; // Email or Name
  lastUpdatedRole?: string; // Role
}

export interface InventoryLog {
  id: string;
  itemId: string;
  itemName?: string; // Snapshot of name at time of log
  action: 'create' | 'edit' | 'receive_stock' | 'delete';
  changes?: Partial<InventoryItem>; // The updates applied
  details?: any; // Full item details or batch details
  userId: string;
  userEmail: string;
  userRole: string;
  timestamp: string;
}

export type ActivityType = 'sale' | 'stock' | 'price' | 'admin' | 'user';

export interface SystemActivity {
  id: string;
  butcheryId: string;
  type: ActivityType;
  message: string;
  userName: string;
  userRole: UserRole;
  timestamp: string;
  metadata?: any;
}

export interface SaleItem {
  id: string;
  inventoryItemId: string;
  quantity: number;
  priceAtSale: number;
  costPrice: number;
  name: string;
  type: string;
}

export interface Sale {
  id: string;
  butcheryId: string;
  cashierId: string;
  cashierName?: string; // NEW: Name of person who made sale
  cashierRole?: string; // NEW: Role of person at time of sale
  totalAmount: number;
  amountTendered: number;
  changeGiven: number;
  paymentMethod: 'cash' | 'card';
  items: SaleItem[];
  timestamp: string;
  // NEW: Digital Receipt Info
  customerEmail?: string; 
  customerPhone?: string;
}

export type MessageType = 'system_update' | 'promotion' | 'alert' | 'support_ticket' | 'broadcast';

export interface Message {
  id: string;
  sender: 'system' | 'user' | 'admin';
  userId?: string; // If sender is user, or recipient ID for system/admin messages
  userEmail?: string;
  subject: string;
  content: string;
  type: MessageType;
  timestamp: string;
  isRead: boolean;
  // New fields for advanced features
  scheduledFor?: string; // ISO String
  status?: 'sent' | 'scheduled' | 'draft' | 'failed';
  readBy?: string[]; // For broadcasts to track open rates
  recipientGroup?: 'all' | 'owners' | 'managers' | 'cashiers'; // For analytics
}

export interface AuthState {
  user: User | null;
  token: string | null;
}

export interface LoginResponse {
  success: boolean;
  token?: string;
  user?: User;
  error?: string;
}
