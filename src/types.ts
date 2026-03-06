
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

export interface MasterCatalogItem {
  id: string;
  name: string;
  category: string; // Renamed from 'type' for clarity, but keeping 'type' for backward compat if needed
  type?: string; 
  defaultUnit: 'kg' | 'unit' | 'pack';
  description?: string;
  imageUrl?: string;
  tags?: string[];
  isVerified?: boolean; // For "Official" vs "User Created" items
}

export interface InventoryItem {
  id: string;
  butcheryId: string;
  masterItemId?: string; // Link to Master Catalog
  name: string;
  category: string; // Renamed from 'type'
  type: string; // Backward compat - Required
  currentStock: number; // Renamed from currentStockLevel for brevity
  currentStockLevel: number; // Backward compat - Required
  unit: 'kg' | 'unit' | 'pack'; // Renamed from unitOfMeasure
  unitOfMeasure: 'kg' | 'unit'; // Backward compat - Required
  costPrice: number;
  sellingPrice: number; // Renamed from pricePerUnit
  pricePerUnit: number; // Backward compat - Required
  minStock: number; // Renamed from minStockLevel
  minStockLevel: number; // Backward compat - Required
  maxStockLevel?: number; // Added for compatibility
  supplier?: string; // Renamed from supplierInfo
  supplierInfo?: string; // Backward compat
  batches?: InventoryBatch[];
  lastUpdated?: string;
  lastUpdatedAt?: string; // Added for compatibility
  updatedBy?: string;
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
      type: string; // Added for compatibility - Required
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
  type: 'admin' | 'sale' | 'system';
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