
export type UserRole = 'owner' | 'manager' | 'cashier' | 'developer';

export type Permission = 
  | 'inventory_view' 
  | 'inventory_manage' 
  | 'pos_access' 
  | 'sales_view' 
  | 'analytics_view' 
  | 'users_manage';

export const ALL_PERMISSIONS: Permission[] = [
  'inventory_view',
  'inventory_manage',
  'pos_access',
  'sales_view',
  'analytics_view',
  'users_manage'
];

export interface User {
  id: string;
  email: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  role: UserRole;
  permissions: Permission[];
  lastSeenAt?: string; // last time their app checked in (about once a minute while open)
  lastLoginAt?: string;
  createdAt: string;
  passwordHash?: string;
  password?: string;
  ownerId?: string;
  businessId?: string;
  butcheryId?: string;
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
  category: string;
  unit: 'kg' | 'unit' | 'pack';
  tags: string[];
  /** The business catalog item this suggestion came from (if any) */
  catalogItemId?: string;
}

/** One product in a business's OWN catalog (copied from the starter list or added by the owner). */
export interface CatalogItem {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  subcategory?: string;
  defaultUnit: 'kg' | 'unit' | 'pack';
  aliases?: string[];
  variants?: string[];
  /** Set when the item came from the starter list; used so "add missing items" never duplicates or revives it */
  starterKey?: string;
  starterVersion?: number;
  /** false = hidden (archived). Starter items are hidden rather than erased, so they are not offered again. */
  isActive?: boolean;
  createdAt?: string;
}

export interface MasterCatalogItem {
  id: string;
  name: string;
  category: string;
  defaultUnit: 'kg' | 'unit' | 'pack';
  description?: string;
  imageUrl?: string;
  tags?: string[];
  isVerified?: boolean;
}

export interface InventoryItem {
  id: string;
  butcheryId: string;
  masterItemId?: string;
  name: string;
  category: string;
  currentStock: number;
  unit: 'kg' | 'unit' | 'pack';
  costPrice: number;
  sellingPrice: number;
  minStock: number;
  maxStock?: number;
  supplier?: string;
  batches?: InventoryBatch[];
  lastUpdated?: string;
  updatedBy?: string;
  ownerId?: string;
}

export interface Sale {
  id: string;
  butcheryId: string;
  items: {
      inventoryItemId: string;
      name: string;
      quantity: number;
      price: number;
      priceAtSale: number; // Backward compat - Required
      cost: number;
      costPrice?: number; // Added for compatibility
      category: string; // Added for compatibility - Required
  }[];
  totalAmount: number;
  paymentMethod: 'cash' | 'card' | 'account';
  timestamp: string;
  status: 'completed' | 'voided';
  voidDetails?: {
      reason: string;
      voidedBy: string;
      voidedByName: string;
      timestamp: string;
  };
  ownerId?: string;
  cashierName?: string; // Added for compatibility
  amountTendered: number; // Added for compatibility - Required
  changeGiven: number; // Added for compatibility - Required
}

export interface SystemActivity {
  id: string;
  butcheryId: string;
  type: string; // e.g. INVENTORY_ADD, WASTAGE_LOGGED, LOGIN, USER_CREATE (sales and voids are read from the sales records)
  message: string;
  userName?: string;
  userRole?: string;
  timestamp: string;
  ownerId?: string;
  metadata?: any;
}

export interface Message {
  id: string;
  userId?: string; // Made optional
  userEmail?: string; // Added for compatibility
  sender?: string; // Added for compatibility
  subject?: string; // Added for compatibility
  content: string;
  timestamp: string;
  recipientGroup?: 'all' | 'owner' | 'manager';
  readBy?: string[];
  isRead?: boolean; // Added for compatibility
  type?: string; // Added for compatibility
}

export interface RegisterData {
  name: string; 
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  userPhone: string;
  
  businessName: string;
  businessAddress: string;
  businessPostal: string;
  businessPhone: string;
  primaryBranchName?: string;
}

export interface LoginResponse {
  success?: boolean; // Added for compatibility
  error?: string; // Added for compatibility
  token?: string; // Added for compatibility
  user?: User; // Made optional
  business?: Business;
  butcheries?: Butchery[];
}

export interface InventoryLog {
  id: string;
  timestamp: string;
  userRole?: string;
  userEmail?: string;
  action: string;
  itemName: string;
  inventoryItemId?: string;
  changes?: any;
  details?: any;
}

export interface WastageLog {
  id: string;
  inventoryItemId: string;
  itemName: string;
  quantity: number;
  reason: 'expired' | 'damaged' | 'theft' | 'other';
  notes?: string;
  costLoss: number;
  reportedBy: string;
  timestamp: string;
  butcheryId: string;
}