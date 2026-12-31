// Hand-written mirror of the schema in supabase/migrations. Regenerate with
// `supabase gen types typescript` once a live project is connected.

export type EquipmentCondition = "new" | "used" | "refurbished";
export type EquipmentAvailability = "in_stock" | "incoming" | "sold";
export type EquipmentPriceMode = "fixed" | "on_request";
export type EquipmentStatus = "draft" | "published" | "sold" | "archived";
export type LeadStatus =
  | "new"
  | "contacted"
  | "qualified"
  | "quoted"
  | "negotiating"
  | "won"
  | "lost";
export type AppRole =
  | "admin"
  | "super_admin"
  | "inventory_manager"
  | "sales_manager"
  | "sales_rep";
export type EmployeeStatus = "active" | "suspended";
export type EquipmentApprovalStatus = "pending" | "approved" | "rejected";

export interface EquipmentTypeRow {
  id: string;
  slug: string;
  name_en: string;
  name_ar: string;
  enabled: boolean;
  created_at: string;
}

export interface EquipmentRow {
  id: string;
  slug: string;
  category: string;
  brand: string;
  model: string;
  model_is_reference: boolean;
  year: number | null;
  condition: EquipmentCondition;
  location: string | null;
  availability: EquipmentAvailability;
  price_mode: EquipmentPriceMode;
  price: number | null;
  main_image: string | null;
  additional_images: string[];
  description_en: string | null;
  description_ar: string | null;
  best_suited_for_en: string | null;
  best_suited_for_ar: string | null;
  specifications: Record<string, string | number | boolean>;
  featured: boolean;
  published: boolean;
  status: EquipmentStatus;
  approval_status: EquipmentApprovalStatus;
  created_at: string;
  updated_at: string;
}

export interface LeadRow {
  id: string;
  full_name: string;
  phone: string;
  equipment_need: string;
  location: string;
  company: string | null;
  email: string | null;
  brand_model_preference: string | null;
  additional_requirements: string | null;
  equipment_id: string | null;
  status: LeadStatus;
  source: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
  honeypot: string | null;
  idempotency_key: string | null;
  is_suspicious: boolean;
  is_spam: boolean;
  archived: boolean;
  is_inspection_request: boolean;
  preferred_visit_date: string | null;
  assigned_to: string | null;
  created_at: string;
}

export interface EmployeeRow {
  user_id: string;
  email: string;
  full_name: string | null;
  role: AppRole;
  status: EmployeeStatus;
  invited_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityLogRow {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  changes: Record<string, unknown> | null;
  created_at: string;
}

export interface UserRoleRow {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

// Singleton row (id always 1) holding admin-editable contact/social links.
export interface SiteSettingsRow {
  id: number;
  whatsapp_number: string | null;
  phone: string | null;
  secondary_phone: string | null;
  email: string | null;
  address_en: string | null;
  address_ar: string | null;
  facebook_url: string | null;
  instagram_url: string | null;
  linkedin_url: string | null;
  tiktok_url: string | null;
  youtube_url: string | null;
  hours_en: string | null;
  hours_ar: string | null;
  require_equipment_approval: boolean;
  updated_at: string;
}

export interface Database {
  public: {
    Tables: {
      equipment_types: {
        Row: EquipmentTypeRow;
        Insert: Omit<EquipmentTypeRow, "id" | "created_at"> & { id?: string };
        Update: Partial<EquipmentTypeRow>;
        Relationships: [];
      };
      equipment: {
        Row: EquipmentRow;
        Insert: Omit<EquipmentRow, "id" | "created_at" | "updated_at" | "approval_status"> & {
          id?: string;
          approval_status?: EquipmentApprovalStatus;
        };
        Update: Partial<EquipmentRow>;
        Relationships: [];
      };
      leads: {
        Row: LeadRow;
        Insert: Omit<
          LeadRow,
          | "id"
          | "created_at"
          | "status"
          | "honeypot"
          | "idempotency_key"
          | "is_suspicious"
          | "is_spam"
          | "archived"
          | "is_inspection_request"
          | "preferred_visit_date"
        > & {
          id?: string;
          status?: LeadStatus;
          honeypot?: string | null;
          idempotency_key?: string | null;
          is_suspicious?: boolean;
          is_spam?: boolean;
          archived?: boolean;
          is_inspection_request?: boolean;
          preferred_visit_date?: string | null;
          assigned_to?: string | null;
        };
        Update: Partial<LeadRow>;
        Relationships: [];
      };
      user_roles: {
        Row: UserRoleRow;
        Insert: Omit<UserRoleRow, "id" | "created_at"> & { id?: string };
        Update: Partial<UserRoleRow>;
        Relationships: [];
      };
      site_settings: {
        Row: SiteSettingsRow;
        Insert: Omit<SiteSettingsRow, "updated_at"> & { updated_at?: string };
        Update: Partial<SiteSettingsRow>;
        Relationships: [];
      };
      employees: {
        Row: EmployeeRow;
        Insert: Omit<EmployeeRow, "created_at" | "updated_at" | "status"> & {
          status?: EmployeeStatus;
        };
        Update: Partial<EmployeeRow>;
        Relationships: [];
      };
      activity_log: {
        Row: ActivityLogRow;
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      has_role: {
        Args: { _user_id: string; _role: AppRole };
        Returns: boolean;
      };
      employee_role: {
        Args: { _user_id: string };
        Returns: AppRole | null;
      };
      assign_lead: {
        Args: { _lead_id: string; _assignee: string | null };
        Returns: void;
      };
      mark_equipment_sold: {
        Args: { _equipment_id: string };
        Returns: void;
      };
      approve_equipment: {
        Args: { _equipment_id: string; _approve: boolean };
        Returns: void;
      };
      set_employee_status: {
        Args: { _user_id: string; _status: EmployeeStatus };
        Returns: void;
      };
      remove_employee_access: {
        Args: { _user_id: string };
        Returns: void;
      };
      update_employee_role: {
        Args: { _user_id: string; _role: AppRole };
        Returns: void;
      };
    };
  };
}
