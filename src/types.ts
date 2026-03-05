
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
  passwordHash?: string;
  ownerId?: string;
  fcmToken?: string;
}

export interface TradingHourConfig {
  day: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

export type CostingMethod = 'AVCO' | 'FIFO';

export interface Business {
  id: string;
  name: string;
  address: string;
  postalAddress?: string;
  contactNumber: string;
  billingEmail?: string;
  ownerId: string;
  tradingHours?: TradingHourConfig[];
  costingMethod?: CostingMethod;
  subscriptionStatus?: 'trial' | 'active' | 'past_due';
  subscriptionPlan?: 'basic' | 'pro';
  isSetupComplete?: boolean;
}

export interface Butchery {
  id: string;
  businessId: string;
  name: string;
  location: string;
  ownerId: string; // Added ownerId to support multi-tenant isolation and matching in Firestore queries
  posLayout?: string[];
  posSettings?: {
      gridColumns: number;
      itemsPerPage: number;
  };
}

export interface InventoryBatch {
  id: string;
  dateAdded: string;
  quantity: number;
  costPrice: number;
  supplier?: string;
}

// Lexicon Item (Local Suggestion)
export interface LexiconItem {
  name: string;
  type: string;
  uom: 'kg' | 'unit';
  tags: string[];
}

export interface InventoryItem {
  id: string;
  butcheryId: string;
  name: string;
  type: string;
  currentStockLevel: number;
  pricePerUnit: number;
  costPrice: number;
  minStockLevel: number;
  maxStockLevel?: number;
  supplierInfo: string;
  unitOfMeasure?: 'kg' | 'unit';
  batches?: InventoryBatch[];
  lastUpdatedAt?: string;
  lastUpdatedBy?: string;
  lastUpdatedRole?: string;
}

export interface InventoryLog {
  id: string;
  itemId: string;
  itemName?: string;
  action: 'create' | 'edit' | 'receive_stock' | 'delete';
  changes?: Partial<InventoryItem>;
  details?: any;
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
  ownerId?: string; // CTO: Added for cloud sync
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
  cashierName?: string;
  cashierRole?: string;
  totalAmount: number;
  amountTendered: number;
  changeGiven: number;
  paymentMethod: 'cash' | 'card';
  items: SaleItem[];
  timestamp: string;
  customerEmail?: string; 
  customerPhone?: string;
  status?: 'completed' | 'voided';
  voidDetails?: {
    reason: string;
    voidedBy: string;
    voidedByName: string;
    timestamp: string;
  };
}

export type MessageType = 'system_update' | 'promotion' | 'alert' | 'support_ticket' | 'broadcast';

export interface Message {
  id: string;
  sender: 'system' | 'user' | 'admin';
  userId?: string;
  userEmail?: string;
  subject: string;
  content: string;
  type: MessageType;
  timestamp: string;
  isRead: boolean;
  scheduledFor?: string;
  status?: 'sent' | 'scheduled' | 'draft' | 'failed';
  readBy?: string[];
  recipientGroup?: 'all' | 'owners' | 'managers' | 'cashiers';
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

// Fix: Added MasterCatalogItem for Curator management
export interface MasterCatalogItem {
  id: string;
  name: string;
  type: string;
  tags: string[];
  imageUrl: string;
  uom: 'kg' | 'unit';
  isVerified: boolean;
}