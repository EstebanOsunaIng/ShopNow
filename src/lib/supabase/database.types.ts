/* Generado desde el esquema de Supabase (no editar a mano). */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          data: NonNullable<Json>
          entity: string
          entity_id: string | null
          id: number
          reason: string
          store_id: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          data?: NonNullable<Json>
          entity: string
          entity_id?: string | null
          id?: never
          reason?: string
          store_id: string
          summary?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          data?: NonNullable<Json>
          entity?: string
          entity_id?: string | null
          id?: never
          reason?: string
          store_id?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_movements: {
        Row: {
          amount: number
          concept: string
          created_at: string
          id: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          return_id: string | null
          sale_id: string | null
          session_id: string
          store_id: string
          type: Database["public"]["Enums"]["cash_movement_type"]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          concept: string
          created_at?: string
          id?: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          return_id?: string | null
          sale_id?: string | null
          session_id: string
          store_id: string
          type: Database["public"]["Enums"]["cash_movement_type"]
          user_id?: string | null
        }
        Update: {
          amount?: number
          concept?: string
          created_at?: string
          id?: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          return_id?: string | null
          sale_id?: string | null
          session_id?: string
          store_id?: string
          type?: Database["public"]["Enums"]["cash_movement_type"]
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cash_movements_store_id_session_id_fkey"
            columns: ["store_id", "session_id"]
            isOneToOne: false
            referencedRelation: "cash_sessions"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      cash_registers: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          store_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_registers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_sessions: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          counted_cash: number | null
          difference: number | null
          expected_cash: number | null
          id: string
          opened_at: string
          opened_by: string | null
          opening_amount: number
          register_id: string
          status: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          counted_cash?: number | null
          difference?: number | null
          expected_cash?: number | null
          id?: string
          opened_at?: string
          opened_by?: string | null
          opening_amount: number
          register_id: string
          status?: string
          store_id: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          counted_cash?: number | null
          difference?: number | null
          expected_cash?: number | null
          id?: string
          opened_at?: string
          opened_by?: string | null
          opening_amount?: number
          register_id?: string
          status?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_sessions_store_id_register_id_fkey"
            columns: ["store_id", "register_id"]
            isOneToOne: false
            referencedRelation: "cash_registers"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          description: string
          id: string
          name: string
          slug: string
          sort_order: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          name: string
          slug: string
          sort_order?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          name?: string
          slug?: string
          sort_order?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_addresses: {
        Row: {
          address: string
          city: string
          created_at: string
          customer_id: string
          id: string
          is_default: boolean
          label: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          city?: string
          created_at?: string
          customer_id: string
          id?: string
          is_default?: boolean
          label?: string
          store_id: string
        }
        Update: {
          address?: string
          city?: string
          created_at?: string
          customer_id?: string
          id?: string
          is_default?: boolean
          label?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_addresses_store_id_customer_id_fkey"
            columns: ["store_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      customers: {
        Row: {
          city: string
          created_at: string
          document: string
          email: string
          id: string
          name: string
          notes: string
          phone: string
          preferred_size: string | null
          store_id: string
          tags: string[]
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string
          created_at?: string
          document?: string
          email?: string
          id?: string
          name: string
          notes?: string
          phone?: string
          preferred_size?: string | null
          store_id: string
          tags?: string[]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          city?: string
          created_at?: string
          document?: string
          email?: string
          id?: string
          name?: string
          notes?: string
          phone?: string
          preferred_size?: string | null
          store_id?: string
          tags?: string[]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          balance_after: number
          created_at: string
          id: string
          note: string
          quantity: number
          reason: string
          reference_id: string | null
          reference_kind: string
          reference_label: string
          store_id: string
          type: Database["public"]["Enums"]["movement_type"]
          user_id: string | null
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          balance_after?: number
          created_at?: string
          id?: string
          note?: string
          quantity: number
          reason: string
          reference_id?: string | null
          reference_kind?: string
          reference_label?: string
          store_id: string
          type: Database["public"]["Enums"]["movement_type"]
          user_id?: string | null
          variant_id: string
        }
        Update: {
          balance_after?: number
          created_at?: string
          id?: string
          note?: string
          quantity?: number
          reason?: string
          reference_id?: string | null
          reference_kind?: string
          reference_label?: string
          store_id?: string
          type?: Database["public"]["Enums"]["movement_type"]
          user_id?: string | null
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_store_id_variant_id_fkey"
            columns: ["store_id", "variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          product_id: string
          product_name: string
          quantity: number
          store_id: string
          unit_price: number
          variant_id: string
          variant_label: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          order_id: string
          product_id: string
          product_name: string
          quantity: number
          store_id: string
          unit_price: number
          variant_id: string
          variant_label: string
        }
        Update: {
          id?: string
          order_id?: string
          product_id?: string
          product_name?: string
          quantity?: number
          store_id?: string
          unit_price?: number
          variant_id?: string
          variant_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_store_id_order_id_fkey"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "order_items_store_id_variant_id_fkey"
            columns: ["store_id", "variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          created_at: string
          id: number
          note: string
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
          store_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          note?: string
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
          store_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: never
          note?: string
          order_id?: string
          status?: Database["public"]["Enums"]["order_status"]
          store_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_store_id_order_id_fkey"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      orders: {
        Row: {
          address: string
          created_at: string
          customer_id: string
          delivery_method: Database["public"]["Enums"]["delivery_method"]
          id: string
          notes: string
          number: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          sale_id: string | null
          shipping: number
          status: Database["public"]["Enums"]["order_status"]
          store_id: string
          subtotal: number
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          created_at?: string
          customer_id: string
          delivery_method: Database["public"]["Enums"]["delivery_method"]
          id?: string
          notes?: string
          number: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          sale_id?: string | null
          shipping?: number
          status?: Database["public"]["Enums"]["order_status"]
          store_id: string
          subtotal: number
          total: number
          updated_at?: string
        }
        Update: {
          address?: string
          created_at?: string
          customer_id?: string
          delivery_method?: Database["public"]["Enums"]["delivery_method"]
          id?: string
          notes?: string
          number?: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          sale_id?: string | null
          shipping?: number
          status?: Database["public"]["Enums"]["order_status"]
          store_id?: string
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_store_id_customer_id_fkey"
            columns: ["store_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_store_id_sale_id_fkey"
            columns: ["store_id", "sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          received_amount: number | null
          sale_id: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          received_amount?: number | null
          sale_id: string
          store_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          received_amount?: number | null
          sale_id?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_store_id_sale_id_fkey"
            columns: ["store_id", "sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string
          note: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          note?: string
          user_id: string
        }
        Update: {
          created_at?: string
          note?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_audit_events: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: number
          reason: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: never
          reason: string
          store_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: never
          reason?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_audit_events_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          alt: string
          created_at: string
          id: string
          product_id: string
          sort_order: number
          storage_path: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          alt?: string
          created_at?: string
          id?: string
          product_id: string
          sort_order?: number
          storage_path: string
          store_id: string
        }
        Update: {
          alt?: string
          created_at?: string
          id?: string
          product_id?: string
          sort_order?: number
          storage_path?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_images_store_id_product_id_fkey"
            columns: ["store_id", "product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      product_variants: {
        Row: {
          barcode: string | null
          color: string
          color_hex: string
          created_at: string
          id: string
          is_active: boolean
          min_stock: number
          product_id: string
          size: string
          sku: string
          stock: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          color: string
          color_hex?: string
          created_at?: string
          id?: string
          is_active?: boolean
          min_stock?: number
          product_id: string
          size: string
          sku: string
          stock?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          barcode?: string | null
          color?: string
          color_hex?: string
          created_at?: string
          id?: string
          is_active?: boolean
          min_stock?: number
          product_id?: string
          size?: string
          sku?: string
          stock?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_store_id_product_id_fkey"
            columns: ["store_id", "product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      products: {
        Row: {
          category_id: string
          cost: number
          created_at: string
          description: string
          featured: boolean
          glyph: string
          id: string
          name: string
          price: number
          sku: string
          status: Database["public"]["Enums"]["product_status"]
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          cost?: number
          created_at?: string
          description?: string
          featured?: boolean
          glyph?: string
          id?: string
          name: string
          price: number
          sku: string
          status?: Database["public"]["Enums"]["product_status"]
          store_id: string
          updated_at?: string
        }
        Update: {
          category_id?: string
          cost?: number
          created_at?: string
          description?: string
          featured?: boolean
          glyph?: string
          id?: string
          name?: string
          price?: number
          sku?: string
          status?: Database["public"]["Enums"]["product_status"]
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_store_id_category_id_fkey"
            columns: ["store_id", "category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "products_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_items: {
        Row: {
          id: string
          product_name: string
          purchase_id: string
          quantity: number
          received: number
          store_id: string
          unit_cost: number
          variant_id: string
          variant_label: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          product_name: string
          purchase_id: string
          quantity: number
          received?: number
          store_id: string
          unit_cost: number
          variant_id: string
          variant_label: string
        }
        Update: {
          id?: string
          product_name?: string
          purchase_id?: string
          quantity?: number
          received?: number
          store_id?: string
          unit_cost?: number
          variant_id?: string
          variant_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_items_store_id_purchase_id_fkey"
            columns: ["store_id", "purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "purchase_items_store_id_variant_id_fkey"
            columns: ["store_id", "variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      purchase_receipt_items: {
        Row: {
          purchase_item_id: string
          quantity: number
          receipt_id: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          purchase_item_id: string
          quantity: number
          receipt_id: string
          store_id: string
        }
        Update: {
          purchase_item_id?: string
          quantity?: number
          receipt_id?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_receipt_items_store_id_purchase_item_id_fkey"
            columns: ["store_id", "purchase_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_items"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "purchase_receipt_items_store_id_receipt_id_fkey"
            columns: ["store_id", "receipt_id"]
            isOneToOne: false
            referencedRelation: "purchase_receipts"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      purchase_receipts: {
        Row: {
          created_at: string
          id: string
          note: string
          purchase_id: string
          received_by: string | null
          store_id: string
          units: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note?: string
          purchase_id: string
          received_by?: string | null
          store_id: string
          units: number
        }
        Update: {
          created_at?: string
          id?: string
          note?: string
          purchase_id?: string
          received_by?: string | null
          store_id?: string
          units?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_receipts_store_id_purchase_id_fkey"
            columns: ["store_id", "purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      purchases: {
        Row: {
          created_at: string
          created_by: string | null
          expected_at: string | null
          id: string
          notes: string
          number: string
          status: Database["public"]["Enums"]["purchase_status"]
          store_id: string
          supplier_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expected_at?: string | null
          id?: string
          notes?: string
          number: string
          status?: Database["public"]["Enums"]["purchase_status"]
          store_id: string
          supplier_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expected_at?: string | null
          id?: string
          notes?: string
          number?: string
          status?: Database["public"]["Enums"]["purchase_status"]
          store_id?: string
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchases_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_store_id_supplier_id_fkey"
            columns: ["store_id", "supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      return_items: {
        Row: {
          condition: Database["public"]["Enums"]["return_condition"]
          id: string
          product_name: string
          quantity: number
          return_id: string
          sale_item_id: string
          store_id: string
          unit_price: number
          variant_id: string
          variant_label: string
        }
        ComputedFields: never
        Insert: {
          condition: Database["public"]["Enums"]["return_condition"]
          id?: string
          product_name: string
          quantity: number
          return_id: string
          sale_item_id: string
          store_id: string
          unit_price: number
          variant_id: string
          variant_label: string
        }
        Update: {
          condition?: Database["public"]["Enums"]["return_condition"]
          id?: string
          product_name?: string
          quantity?: number
          return_id?: string
          sale_item_id?: string
          store_id?: string
          unit_price?: number
          variant_id?: string
          variant_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "return_items_store_id_return_id_fkey"
            columns: ["store_id", "return_id"]
            isOneToOne: false
            referencedRelation: "returns"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "return_items_store_id_sale_item_id_fkey"
            columns: ["store_id", "sale_item_id"]
            isOneToOne: false
            referencedRelation: "sale_items"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      returns: {
        Row: {
          amount: number
          created_at: string
          id: string
          number: string
          reason: string
          refund_method: Database["public"]["Enums"]["payment_method"]
          sale_id: string
          store_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          number: string
          reason: string
          refund_method: Database["public"]["Enums"]["payment_method"]
          sale_id: string
          store_id: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          number?: string
          reason?: string
          refund_method?: Database["public"]["Enums"]["payment_method"]
          sale_id?: string
          store_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "returns_store_id_sale_id_fkey"
            columns: ["store_id", "sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          permission: string
          role: Database["public"]["Enums"]["store_role"]
        }
        ComputedFields: never
        Insert: {
          permission: string
          role: Database["public"]["Enums"]["store_role"]
        }
        Update: {
          permission?: string
          role?: Database["public"]["Enums"]["store_role"]
        }
        Relationships: []
      }
      sale_items: {
        Row: {
          discount: number
          id: string
          product_id: string
          product_name: string
          quantity: number
          sale_id: string
          sku: string
          store_id: string
          unit_cost: number
          unit_price: number
          variant_id: string
          variant_label: string
        }
        ComputedFields: never
        Insert: {
          discount?: number
          id?: string
          product_id: string
          product_name: string
          quantity: number
          sale_id: string
          sku: string
          store_id: string
          unit_cost: number
          unit_price: number
          variant_id: string
          variant_label: string
        }
        Update: {
          discount?: number
          id?: string
          product_id?: string
          product_name?: string
          quantity?: number
          sale_id?: string
          sku?: string
          store_id?: string
          unit_cost?: number
          unit_price?: number
          variant_id?: string
          variant_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "sale_items_store_id_sale_id_fkey"
            columns: ["store_id", "sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "sale_items_store_id_variant_id_fkey"
            columns: ["store_id", "variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      sales: {
        Row: {
          cash_session_id: string | null
          channel: Database["public"]["Enums"]["sale_channel"]
          created_at: string
          customer_id: string | null
          discount: number
          discount_authorized_by: string | null
          discount_percent: number
          id: string
          number: string
          order_id: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          seller_id: string | null
          status: Database["public"]["Enums"]["sale_status"]
          store_id: string
          subtotal: number
          total: number
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          cash_session_id?: string | null
          channel?: Database["public"]["Enums"]["sale_channel"]
          created_at?: string
          customer_id?: string | null
          discount?: number
          discount_authorized_by?: string | null
          discount_percent?: number
          id?: string
          number: string
          order_id?: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          seller_id?: string | null
          status?: Database["public"]["Enums"]["sale_status"]
          store_id: string
          subtotal: number
          total: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          cash_session_id?: string | null
          channel?: Database["public"]["Enums"]["sale_channel"]
          created_at?: string
          customer_id?: string | null
          discount?: number
          discount_authorized_by?: string | null
          discount_percent?: number
          id?: string
          number?: string
          order_id?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          seller_id?: string | null
          status?: Database["public"]["Enums"]["sale_status"]
          store_id?: string
          subtotal?: number
          total?: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "sales_store_id_cash_session_id_fkey"
            columns: ["store_id", "cash_session_id"]
            isOneToOne: false
            referencedRelation: "cash_sessions"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "sales_store_id_customer_id_fkey"
            columns: ["store_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "sales_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_reservations: {
        Row: {
          closed_at: string | null
          created_at: string
          expires_at: string | null
          id: string
          order_id: string
          quantity: number
          status: Database["public"]["Enums"]["reservation_status"]
          store_id: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          order_id: string
          quantity: number
          status?: Database["public"]["Enums"]["reservation_status"]
          store_id: string
          variant_id: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          order_id?: string
          quantity?: number
          status?: Database["public"]["Enums"]["reservation_status"]
          store_id?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_reservations_order_fk"
            columns: ["store_id", "order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["store_id", "id"]
          },
          {
            foreignKeyName: "stock_reservations_store_id_variant_id_fkey"
            columns: ["store_id", "variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      store_counters: {
        Row: {
          kind: string
          last_value: number
          store_id: string
        }
        ComputedFields: never
        Insert: {
          kind: string
          last_value?: number
          store_id: string
        }
        Update: {
          kind?: string
          last_value?: number
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_counters_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_members: {
        Row: {
          created_at: string
          id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["store_role"]
          status: Database["public"]["Enums"]["member_status"]
          store_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invited_by?: string | null
          role: Database["public"]["Enums"]["store_role"]
          status?: Database["public"]["Enums"]["member_status"]
          store_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["store_role"]
          status?: Database["public"]["Enums"]["member_status"]
          store_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_members_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_settings: {
        Row: {
          address: string
          brand_color: string
          city: string
          description: string
          email: string
          logo_path: string | null
          max_discount: number
          phone: string
          reservation_minutes: number
          seller_discount_limit: number
          shipping_fee: number
          store_id: string
          tagline: string
          tax_id: string
          updated_at: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          brand_color?: string
          city?: string
          description?: string
          email?: string
          logo_path?: string | null
          max_discount?: number
          phone?: string
          reservation_minutes?: number
          seller_discount_limit?: number
          shipping_fee?: number
          store_id: string
          tagline?: string
          tax_id?: string
          updated_at?: string
          whatsapp?: string
        }
        Update: {
          address?: string
          brand_color?: string
          city?: string
          description?: string
          email?: string
          logo_path?: string | null
          max_discount?: number
          phone?: string
          reservation_minutes?: number
          seller_discount_limit?: number
          shipping_fee?: number
          store_id?: string
          tagline?: string
          tax_id?: string
          updated_at?: string
          whatsapp?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_settings_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          created_at: string
          currency: string
          id: string
          name: string
          plan_id: string
          slug: string
          status: Database["public"]["Enums"]["store_status"]
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          name: string
          plan_id: string
          slug: string
          status?: Database["public"]["Enums"]["store_status"]
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          name?: string
          plan_id?: string
          slug?: string
          status?: Database["public"]["Enums"]["store_status"]
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stores_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_events: {
        Row: {
          created_at: string
          description: string
          id: string
          store_id: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          store_id: string
          subscription_id: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          store_id?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_events_store_id_subscription_id_fkey"
            columns: ["store_id", "subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["store_id", "id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          created_at: string
          features: string[]
          id: string
          is_active: boolean
          max_products: number
          max_users: number
          name: string
          price_monthly: number
          storage_gb: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          features?: string[]
          id: string
          is_active?: boolean
          max_products: number
          max_users: number
          name: string
          price_monthly: number
          storage_gb: number
        }
        Update: {
          created_at?: string
          features?: string[]
          id?: string
          is_active?: boolean
          max_products?: number
          max_users?: number
          name?: string
          price_monthly?: number
          storage_gb?: number
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          amount: number
          created_at: string
          current_period_end: string
          id: string
          plan_id: string
          started_at: string
          status: Database["public"]["Enums"]["subscription_status"]
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          current_period_end: string
          id?: string
          plan_id: string
          started_at?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          store_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          current_period_end?: string
          id?: string
          plan_id?: string
          started_at?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          categories: string[]
          city: string
          contact_name: string
          created_at: string
          email: string
          id: string
          lead_time_days: number
          name: string
          phone: string
          status: string
          store_id: string
          tax_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          categories?: string[]
          city?: string
          contact_name?: string
          created_at?: string
          email?: string
          id?: string
          lead_time_days?: number
          name: string
          phone?: string
          status?: string
          store_id: string
          tax_id?: string
          updated_at?: string
        }
        Update: {
          categories?: string[]
          city?: string
          contact_name?: string
          created_at?: string
          email?: string
          id?: string
          lead_time_days?: number
          name?: string
          phone?: string
          status?: string
          store_id?: string
          tax_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      user_profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string
          id: string
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          phone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_cash_movement: {
        Args: {
          p_amount: number
          p_concept: string
          p_store: string
          p_type: Database["public"]["Enums"]["cash_movement_type"]
        }
        Returns: undefined
      }
      close_cash_session: {
        Args: { p_counted: number; p_store: string }
        Returns: number
      }
      create_purchase: {
        Args: {
          p_expected_at?: string
          p_items: Json
          p_notes?: string
          p_send?: boolean
          p_store: string
          p_supplier: string
        }
        Returns: string
      }
      create_return: {
        Args: {
          p_items: Json
          p_reason: string
          p_refund_method: Database["public"]["Enums"]["payment_method"]
          p_sale: string
        }
        Returns: string
      }
      create_sale: {
        Args: {
          p_cash_received?: number
          p_customer?: string
          p_discount_percent?: number
          p_lines: Json
          p_payment_method: Database["public"]["Enums"]["payment_method"]
          p_store: string
        }
        Returns: string
      }
      create_store: {
        Args: { p_name: string; p_plan_id?: string; p_slug: string }
        Returns: string
      }
      open_cash_session: {
        Args: { p_amount: number; p_register?: string; p_store: string }
        Returns: string
      }
      place_order: {
        Args: {
          p_address: string
          p_customer: Json
          p_delivery_method: Database["public"]["Enums"]["delivery_method"]
          p_lines: Json
          p_notes?: string
          p_payment_method: Database["public"]["Enums"]["payment_method"]
          p_store_slug: string
        }
        Returns: Json
      }
      platform_set_store_status: {
        Args: {
          p_reason: string
          p_status: Database["public"]["Enums"]["store_status"]
          p_store: string
        }
        Returns: undefined
      }
      platform_store_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_products: number
          created_at: string
          gmv_30d: number
          name: string
          orders_30d: number
          plan_id: string
          slug: string
          status: Database["public"]["Enums"]["store_status"]
          store_id: string
          users: number
        }[]
      }
      receive_purchase: {
        Args: { p_note?: string; p_purchase: string; p_quantities: Json }
        Returns: undefined
      }
      register_inventory_movement: {
        Args: {
          p_lines: Json
          p_note?: string
          p_reason: string
          p_store: string
          p_type: Database["public"]["Enums"]["movement_type"]
        }
        Returns: number
      }
      report_inventory_value: { Args: { p_store: string }; Returns: Json }
      report_sales_summary: {
        Args: { p_from: string; p_store: string; p_to: string }
        Returns: Json
      }
      save_product: {
        Args: {
          p_product: Json
          p_product_id?: string
          p_store: string
          p_variants: Json
        }
        Returns: string
      }
      set_purchase_status: {
        Args: {
          p_purchase: string
          p_status: Database["public"]["Enums"]["purchase_status"]
        }
        Returns: undefined
      }
      storefront_availability: {
        Args: { p_store_slug: string; p_variant_ids?: string[] }
        Returns: {
          available: number
          variant_id: string
        }[]
      }
      track_order: {
        Args: { p_email: string; p_number: string; p_store_slug: string }
        Returns: Json
      }
      transition_order: {
        Args: {
          p_note?: string
          p_order: string
          p_to: Database["public"]["Enums"]["order_status"]
        }
        Returns: undefined
      }
      update_store_member: {
        Args: {
          p_member: string
          p_role?: Database["public"]["Enums"]["store_role"]
          p_status?: Database["public"]["Enums"]["member_status"]
        }
        Returns: undefined
      }
      void_sale: {
        Args: { p_reason: string; p_sale: string }
        Returns: undefined
      }
    }
    Enums: {
      cash_movement_type: "opening" | "sale" | "income" | "expense" | "refund"
      delivery_method: "pickup" | "delivery"
      member_status: "invited" | "active" | "disabled"
      movement_type:
        | "entry"
        | "exit"
        | "adjustment"
        | "sale"
        | "return"
        | "purchase"
        | "damage"
      order_status:
        | "pending"
        | "confirmed"
        | "preparing"
        | "ready"
        | "shipped"
        | "delivered"
        | "cancelled"
      payment_method: "cash" | "card" | "transfer" | "nequi"
      product_status: "active" | "inactive"
      purchase_status:
        | "draft"
        | "ordered"
        | "partial"
        | "received"
        | "cancelled"
      reservation_status: "active" | "converted" | "released" | "expired"
      return_condition: "resellable" | "damaged"
      sale_channel: "pos" | "online"
      sale_status: "completed" | "voided" | "partially_returned" | "returned"
      store_role: "OWNER" | "ADMIN" | "SELLER"
      store_status: "trial" | "active" | "suspended"
      subscription_status: "trialing" | "active" | "past_due" | "canceled"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      cash_movement_type: ["opening", "sale", "income", "expense", "refund"],
      delivery_method: ["pickup", "delivery"],
      member_status: ["invited", "active", "disabled"],
      movement_type: [
        "entry",
        "exit",
        "adjustment",
        "sale",
        "return",
        "purchase",
        "damage",
      ],
      order_status: [
        "pending",
        "confirmed",
        "preparing",
        "ready",
        "shipped",
        "delivered",
        "cancelled",
      ],
      payment_method: ["cash", "card", "transfer", "nequi"],
      product_status: ["active", "inactive"],
      purchase_status: ["draft", "ordered", "partial", "received", "cancelled"],
      reservation_status: ["active", "converted", "released", "expired"],
      return_condition: ["resellable", "damaged"],
      sale_channel: ["pos", "online"],
      sale_status: ["completed", "voided", "partially_returned", "returned"],
      store_role: ["OWNER", "ADMIN", "SELLER"],
      store_status: ["trial", "active", "suspended"],
      subscription_status: ["trialing", "active", "past_due", "canceled"],
    },
  },
} as const
