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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      cash_book_entries: {
        Row: {
          amount: number
          category: string
          created_at: string
          id: string
          kind: string
          note: string
          occurred_at: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category?: string
          created_at?: string
          id?: string
          kind: string
          note?: string
          occurred_at?: string
          venue_id: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          id?: string
          kind?: string
          note?: string
          occurred_at?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_book_entries_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_delivery_products: {
        Row: {
          active: boolean
          category: string
          choice_groups: NonNullable<Json>
          description: string
          id: string
          name: string
          platform: string
          position: number
          price: number | null
          stock_use: NonNullable<Json>
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          choice_groups?: NonNullable<Json>
          description?: string
          id?: string
          name: string
          platform?: string
          position?: number
          price?: number | null
          stock_use?: NonNullable<Json>
          venue_id: string
        }
        Update: {
          active?: boolean
          category?: string
          choice_groups?: NonNullable<Json>
          description?: string
          id?: string
          name?: string
          platform?: string
          position?: number
          price?: number | null
          stock_use?: NonNullable<Json>
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_delivery_products_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_payments: {
        Row: {
          amount: number
          created_at: string
          discount: number
          fee: number
          fiscal_at: string | null
          fiscal_document: string | null
          fiscal_status: string | null
          id: string
          lines: NonNullable<Json>
          method: string
          note: string
          split_mode: string
          subtotal: number
          tab_id: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          discount?: number
          fee?: number
          fiscal_at?: string | null
          fiscal_document?: string | null
          fiscal_status?: string | null
          id?: string
          lines?: NonNullable<Json>
          method: string
          note?: string
          split_mode?: string
          subtotal?: number
          tab_id: string
          venue_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          discount?: number
          fee?: number
          fiscal_at?: string | null
          fiscal_document?: string | null
          fiscal_status?: string | null
          id?: string
          lines?: NonNullable<Json>
          method?: string
          note?: string
          split_mode?: string
          subtotal?: number
          tab_id?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_payments_tab_id_fkey"
            columns: ["tab_id"]
            isOneToOne: false
            referencedRelation: "cash_tabs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_payments_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_receipt_voids: {
        Row: {
          amount: number
          confirmed_at: string | null
          created_at: string
          evidence: string
          id: string
          method: string
          mode: string
          order_id: string | null
          original_verified: boolean
          payment_id: string | null
          reason: string
          reference: Json | null
          refund_verified: boolean
          status: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          confirmed_at?: string | null
          created_at?: string
          evidence?: string
          id?: string
          method: string
          mode: string
          order_id?: string | null
          original_verified?: boolean
          payment_id?: string | null
          reason: string
          reference?: Json | null
          refund_verified?: boolean
          status?: string
          venue_id: string
        }
        Update: {
          amount?: number
          confirmed_at?: string | null
          created_at?: string
          evidence?: string
          id?: string
          method?: string
          mode?: string
          order_id?: string | null
          original_verified?: boolean
          payment_id?: string | null
          reason?: string
          reference?: Json | null
          refund_verified?: boolean
          status?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_receipt_voids_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_receipt_voids_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "cash_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_receipt_voids_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_tabs: {
        Row: {
          closed_at: string | null
          created_at: string
          customer_number: number | null
          dine_option: string
          discount_type: string
          discount_value: number
          fee: number
          id: string
          invoice_client_id: string | null
          items: NonNullable<Json>
          kitchen_order_number: number | null
          kitchen_sent_at: string | null
          label: string
          order_id: string | null
          paid_partial: number
          people: number | null
          revision: number
          source: string
          total: number
          updated_at: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          customer_number?: number | null
          dine_option?: string
          discount_type?: string
          discount_value?: number
          fee?: number
          id?: string
          invoice_client_id?: string | null
          items?: NonNullable<Json>
          kitchen_order_number?: number | null
          kitchen_sent_at?: string | null
          label?: string
          order_id?: string | null
          paid_partial?: number
          people?: number | null
          revision?: number
          source?: string
          total?: number
          updated_at?: string
          venue_id: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          customer_number?: number | null
          dine_option?: string
          discount_type?: string
          discount_value?: number
          fee?: number
          id?: string
          invoice_client_id?: string | null
          items?: NonNullable<Json>
          kitchen_order_number?: number | null
          kitchen_sent_at?: string | null
          label?: string
          order_id?: string | null
          paid_partial?: number
          people?: number | null
          revision?: number
          source?: string
          total?: number
          updated_at?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_tabs_invoice_client_id_fkey"
            columns: ["invoice_client_id"]
            isOneToOne: false
            referencedRelation: "invoice_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_tabs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_tabs_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_clients: {
        Row: {
          id: string
          profile: NonNullable<Json>
          tax_key: string
          updated_at: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          profile: NonNullable<Json>
          tax_key: string
          updated_at?: string
          venue_id: string
        }
        Update: {
          id?: string
          profile?: NonNullable<Json>
          tax_key?: string
          updated_at?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_clients_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_documents: {
        Row: {
          created_at: string
          id: string
          number: number | null
          payload: NonNullable<Json>
          revision: number
          sdi_receipt: string
          status: string
          updated_at: string
          venue_id: string
          xml: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          number?: number | null
          payload: NonNullable<Json>
          revision?: number
          sdi_receipt?: string
          status?: string
          updated_at?: string
          venue_id: string
          xml?: string
          year?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          number?: number | null
          payload?: NonNullable<Json>
          revision?: number
          sdi_receipt?: string
          status?: string
          updated_at?: string
          venue_id?: string
          xml?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_documents_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      kiosk_banner: {
        Row: {
          company_description: string
          company_logo_path: string
          company_style: NonNullable<Json>
          divider: Json | null
          id: number
          kitchen: NonNullable<Json>
          languages: NonNullable<Json>
          loyalty: NonNullable<Json>
          news: NonNullable<Json>
          offers_title: string
          offers_title_tr: NonNullable<Json>
          reservation_lead_days: number
          restaurant: NonNullable<Json>
          settings: NonNullable<Json>
          updated_at: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          company_description?: string
          company_logo_path?: string
          company_style?: NonNullable<Json>
          divider?: Json | null
          id?: number
          kitchen?: NonNullable<Json>
          languages?: NonNullable<Json>
          loyalty?: NonNullable<Json>
          news?: NonNullable<Json>
          offers_title?: string
          offers_title_tr?: NonNullable<Json>
          reservation_lead_days?: number
          restaurant?: NonNullable<Json>
          settings?: NonNullable<Json>
          updated_at?: string
          venue_id?: string
        }
        Update: {
          company_description?: string
          company_logo_path?: string
          company_style?: NonNullable<Json>
          divider?: Json | null
          id?: number
          kitchen?: NonNullable<Json>
          languages?: NonNullable<Json>
          loyalty?: NonNullable<Json>
          news?: NonNullable<Json>
          offers_title?: string
          offers_title_tr?: NonNullable<Json>
          reservation_lead_days?: number
          restaurant?: NonNullable<Json>
          settings?: NonNullable<Json>
          updated_at?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kiosk_banner_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: true
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      kiosk_themes: {
        Row: {
          accent: string
          anim: string
          bg: string
          created_at: string
          decor: string
          end_md: string
          greeting: string
          greeting_en: string
          greeting_es: string
          greeting_fr: string
          id: string
          mode: string
          name: string
          position: number
          primary_color: string
          start_md: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          accent?: string
          anim?: string
          bg?: string
          created_at?: string
          decor?: string
          end_md?: string
          greeting?: string
          greeting_en?: string
          greeting_es?: string
          greeting_fr?: string
          id?: string
          mode?: string
          name: string
          position?: number
          primary_color?: string
          start_md?: string
          venue_id?: string
        }
        Update: {
          accent?: string
          anim?: string
          bg?: string
          created_at?: string
          decor?: string
          end_md?: string
          greeting?: string
          greeting_en?: string
          greeting_es?: string
          greeting_fr?: string
          id?: string
          mode?: string
          name?: string
          position?: number
          primary_color?: string
          start_md?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kiosk_themes_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      license: {
        Row: {
          address: string
          business_name: string
          cash_deliveroo_enabled: boolean
          cash_is_open: boolean
          cash_justeat_enabled: boolean
          cash_justeat_fee: number
          cash_mode: string
          cash_slide_unlock: boolean
          cash_totem_sync: boolean
          city: string
          company_name: string
          demo: NonNullable<Json>
          expires_at: string | null
          id: number
          invoice_mode: string
          invoice_profile: NonNullable<Json>
          invoice_start_year: number | null
          master_hash: string | null
          max_tablets: number | null
          mode: string
          notes: string
          owner_email: string
          pec: string
          phone: string
          plan: string
          recovery_email: string | null
          reset_expires: string | null
          reset_hash: string | null
          sdi: string
          status: string
          updated_at: string
          vat: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          business_name?: string
          cash_deliveroo_enabled?: boolean
          cash_is_open?: boolean
          cash_justeat_enabled?: boolean
          cash_justeat_fee?: number
          cash_mode?: string
          cash_slide_unlock?: boolean
          cash_totem_sync?: boolean
          city?: string
          company_name?: string
          demo?: NonNullable<Json>
          expires_at?: string | null
          id?: number
          invoice_mode?: string
          invoice_profile?: NonNullable<Json>
          invoice_start_year?: number | null
          master_hash?: string | null
          max_tablets?: number | null
          mode?: string
          notes?: string
          owner_email?: string
          pec?: string
          phone?: string
          plan?: string
          recovery_email?: string | null
          reset_expires?: string | null
          reset_hash?: string | null
          sdi?: string
          status?: string
          updated_at?: string
          vat?: string
          venue_id?: string
        }
        Update: {
          address?: string
          business_name?: string
          cash_deliveroo_enabled?: boolean
          cash_is_open?: boolean
          cash_justeat_enabled?: boolean
          cash_justeat_fee?: number
          cash_mode?: string
          cash_slide_unlock?: boolean
          cash_totem_sync?: boolean
          city?: string
          company_name?: string
          demo?: NonNullable<Json>
          expires_at?: string | null
          id?: number
          invoice_mode?: string
          invoice_profile?: NonNullable<Json>
          invoice_start_year?: number | null
          master_hash?: string | null
          max_tablets?: number | null
          mode?: string
          notes?: string
          owner_email?: string
          pec?: string
          phone?: string
          plan?: string
          recovery_email?: string | null
          reset_expires?: string | null
          reset_hash?: string | null
          sdi?: string
          status?: string
          updated_at?: string
          vat?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "license_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: true
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      master_passkeys: {
        Row: {
          counter: number
          created_at: string
          id: string
          label: string
          public_key: string
          transports: string[]
        }
        ComputedFields: never
        Insert: {
          counter?: number
          created_at?: string
          id: string
          label?: string
          public_key: string
          transports?: string[]
        }
        Update: {
          counter?: number
          created_at?: string
          id?: string
          label?: string
          public_key?: string
          transports?: string[]
        }
        Relationships: []
      }
      menu_categories: {
        Row: {
          active: boolean
          cash_color: string
          choice_groups: NonNullable<Json>
          custom_excluded: NonNullable<Json>
          custom_kind: string
          custom_price: number
          custom_title: string
          custom_title_ar: string
          custom_title_de: string
          custom_title_en: string
          custom_title_es: string
          custom_title_fr: string
          id: string
          image_path: string
          name: string
          name_tr: NonNullable<Json>
          position: number
          slug: string
          strip: number
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cash_color?: string
          choice_groups?: NonNullable<Json>
          custom_excluded?: NonNullable<Json>
          custom_kind?: string
          custom_price?: number
          custom_title?: string
          custom_title_ar?: string
          custom_title_de?: string
          custom_title_en?: string
          custom_title_es?: string
          custom_title_fr?: string
          id?: string
          image_path?: string
          name: string
          name_tr?: NonNullable<Json>
          position?: number
          slug: string
          strip?: number
          venue_id?: string
        }
        Update: {
          active?: boolean
          cash_color?: string
          choice_groups?: NonNullable<Json>
          custom_excluded?: NonNullable<Json>
          custom_kind?: string
          custom_price?: number
          custom_title?: string
          custom_title_ar?: string
          custom_title_de?: string
          custom_title_en?: string
          custom_title_es?: string
          custom_title_fr?: string
          id?: string
          image_path?: string
          name?: string
          name_tr?: NonNullable<Json>
          position?: number
          slug?: string
          strip?: number
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_categories_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_ingredients: {
        Row: {
          allergens: NonNullable<Json>
          available: boolean
          created_at: string
          expiry_date: string | null
          frozen: boolean
          grp: string
          id: string
          kind: string
          name: string
          name_ar: string
          name_de: string
          name_en: string
          name_es: string
          name_fr: string
          position: number
          price: number
          stock_extra_qty: number
          stock_min: number
          stock_mode: string
          stock_only: boolean
          stock_pack_grams: number
          stock_qty: number
          stock_state: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          allergens?: NonNullable<Json>
          available?: boolean
          created_at?: string
          expiry_date?: string | null
          frozen?: boolean
          grp?: string
          id?: string
          kind?: string
          name: string
          name_ar?: string
          name_de?: string
          name_en?: string
          name_es?: string
          name_fr?: string
          position?: number
          price?: number
          stock_extra_qty?: number
          stock_min?: number
          stock_mode?: string
          stock_only?: boolean
          stock_pack_grams?: number
          stock_qty?: number
          stock_state?: string
          venue_id?: string
        }
        Update: {
          allergens?: NonNullable<Json>
          available?: boolean
          created_at?: string
          expiry_date?: string | null
          frozen?: boolean
          grp?: string
          id?: string
          kind?: string
          name?: string
          name_ar?: string
          name_de?: string
          name_en?: string
          name_es?: string
          name_fr?: string
          position?: number
          price?: number
          stock_extra_qty?: number
          stock_min?: number
          stock_mode?: string
          stock_only?: boolean
          stock_pack_grams?: number
          stock_qty?: number
          stock_state?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_ingredients_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_products: {
        Row: {
          active: boolean
          badge_blink: boolean
          badge_on: boolean
          badge_text: string
          cash_color: string
          cash_only: boolean
          category_id: string
          choice_groups: NonNullable<Json>
          combo_alts: NonNullable<Json>
          combo_extras: NonNullable<Json>
          combo_groups: NonNullable<Json>
          combo_items: NonNullable<Json>
          combo_name: string
          combo_offer: boolean
          combo_price: number | null
          description: string
          description_ar: string
          description_de: string
          description_en: string
          description_es: string
          description_fr: string
          extras: NonNullable<Json>
          featured_at: string | null
          food_tags: NonNullable<Json>
          id: string
          image_path: string
          ingredients: NonNullable<Json>
          is_featured: boolean
          max_extras: number
          name: string
          position: number
          price: number
          recipe: string
          recipe_on: boolean
          sold_out: boolean
          stock_use: NonNullable<Json>
          suggest: NonNullable<Json>
          vat_rate: number | null
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          badge_blink?: boolean
          badge_on?: boolean
          badge_text?: string
          cash_color?: string
          cash_only?: boolean
          category_id: string
          choice_groups?: NonNullable<Json>
          combo_alts?: NonNullable<Json>
          combo_extras?: NonNullable<Json>
          combo_groups?: NonNullable<Json>
          combo_items?: NonNullable<Json>
          combo_name?: string
          combo_offer?: boolean
          combo_price?: number | null
          description?: string
          description_ar?: string
          description_de?: string
          description_en?: string
          description_es?: string
          description_fr?: string
          extras?: NonNullable<Json>
          featured_at?: string | null
          food_tags?: NonNullable<Json>
          id?: string
          image_path?: string
          ingredients?: NonNullable<Json>
          is_featured?: boolean
          max_extras?: number
          name: string
          position?: number
          price?: number
          recipe?: string
          recipe_on?: boolean
          sold_out?: boolean
          stock_use?: NonNullable<Json>
          suggest?: NonNullable<Json>
          vat_rate?: number | null
          venue_id?: string
        }
        Update: {
          active?: boolean
          badge_blink?: boolean
          badge_on?: boolean
          badge_text?: string
          cash_color?: string
          cash_only?: boolean
          category_id?: string
          choice_groups?: NonNullable<Json>
          combo_alts?: NonNullable<Json>
          combo_extras?: NonNullable<Json>
          combo_groups?: NonNullable<Json>
          combo_items?: NonNullable<Json>
          combo_name?: string
          combo_offer?: boolean
          combo_price?: number | null
          description?: string
          description_ar?: string
          description_de?: string
          description_en?: string
          description_es?: string
          description_fr?: string
          extras?: NonNullable<Json>
          featured_at?: string | null
          food_tags?: NonNullable<Json>
          id?: string
          image_path?: string
          ingredients?: NonNullable<Json>
          is_featured?: boolean
          max_extras?: number
          name?: string
          position?: number
          price?: number
          recipe?: string
          recipe_on?: boolean
          sold_out?: boolean
          stock_use?: NonNullable<Json>
          suggest?: NonNullable<Json>
          vat_rate?: number | null
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "menu_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_products_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          cash_tab_id: string | null
          checked_items: NonNullable<Json>
          created_at: string
          customer_id: string | null
          delivered_items: NonNullable<Json>
          dine_option: string
          discount: number
          id: string
          items: NonNullable<Json>
          order_number: number
          paid_at: string | null
          partial_notes: NonNullable<Json>
          payment_method: string | null
          status: string
          stock_used: NonNullable<Json>
          tab_id: string | null
          total: number
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          cash_tab_id?: string | null
          checked_items?: NonNullable<Json>
          created_at?: string
          customer_id?: string | null
          delivered_items?: NonNullable<Json>
          dine_option: string
          discount?: number
          id?: string
          items?: NonNullable<Json>
          order_number?: number
          paid_at?: string | null
          partial_notes?: NonNullable<Json>
          payment_method?: string | null
          status?: string
          stock_used?: NonNullable<Json>
          tab_id?: string | null
          total?: number
          venue_id?: string
        }
        Update: {
          cash_tab_id?: string | null
          checked_items?: NonNullable<Json>
          created_at?: string
          customer_id?: string | null
          delivered_items?: NonNullable<Json>
          dine_option?: string
          discount?: number
          id?: string
          items?: NonNullable<Json>
          order_number?: number
          paid_at?: string | null
          partial_notes?: NonNullable<Json>
          payment_method?: string | null
          status?: string
          stock_used?: NonNullable<Json>
          tab_id?: string | null
          total?: number
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_cash_tab_id_fkey"
            columns: ["cash_tab_id"]
            isOneToOne: false
            referencedRelation: "cash_tabs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "venue_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_tab_id_fkey"
            columns: ["tab_id"]
            isOneToOne: false
            referencedRelation: "restaurant_tabs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_tablets: {
        Row: {
          created_at: string
          fullscreen: boolean
          id: string
          label: string
          pin_hash: string
          position: number
          venue_id: string
          waiter: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fullscreen?: boolean
          id?: string
          label: string
          pin_hash: string
          position?: number
          venue_id: string
          waiter?: string
        }
        Update: {
          created_at?: string
          fullscreen?: boolean
          id?: string
          label?: string
          pin_hash?: string
          position?: number
          venue_id?: string
          waiter?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_tablets_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_tabs: {
        Row: {
          closed_at: string | null
          cover_price: number
          covers: number
          fiscal_at: string | null
          fiscal_document: string | null
          fiscal_status: string | null
          id: string
          label: string
          opened_at: string
          payment_method: string | null
          total: number | null
          venue_id: string
          waiter: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          cover_price?: number
          covers?: number
          fiscal_at?: string | null
          fiscal_document?: string | null
          fiscal_status?: string | null
          id?: string
          label: string
          opened_at?: string
          payment_method?: string | null
          total?: number | null
          venue_id: string
          waiter?: string
        }
        Update: {
          closed_at?: string | null
          cover_price?: number
          covers?: number
          fiscal_at?: string | null
          fiscal_document?: string | null
          fiscal_status?: string | null
          id?: string
          label?: string
          opened_at?: string
          payment_method?: string | null
          total?: number | null
          venue_id?: string
          waiter?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_tabs_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_credentials: {
        Row: {
          id: number
          manager_pin_hash: string | null
          manager_version: string
          pin_hash: string
          updated_at: string
          venue_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          manager_pin_hash?: string | null
          manager_version?: string
          pin_hash: string
          updated_at?: string
          venue_id?: string
          version?: string
        }
        Update: {
          id?: number
          manager_pin_hash?: string | null
          manager_version?: string
          pin_hash?: string
          updated_at?: string
          venue_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_credentials_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: true
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_customers: {
        Row: {
          birth_day: number | null
          birth_month: number | null
          birthday_gift: Json | null
          birthday_verified: boolean
          consent_at: string
          created_at: string
          email: string
          id: string
          name: string
          phone: string
          pin_hash: string | null
          surname: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          birth_day?: number | null
          birth_month?: number | null
          birthday_gift?: Json | null
          birthday_verified?: boolean
          consent_at?: string
          created_at?: string
          email?: string
          id?: string
          name: string
          phone: string
          pin_hash?: string | null
          surname?: string
          venue_id: string
        }
        Update: {
          birth_day?: number | null
          birth_month?: number | null
          birthday_gift?: Json | null
          birthday_verified?: boolean
          consent_at?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          phone?: string
          pin_hash?: string | null
          surname?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "venue_customers_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_ddt_documents: {
        Row: {
          created_at: string
          custom_number: number | null
          document_date: string
          id: string
          number: number | null
          payload: NonNullable<Json>
          revision: number
          status: string
          updated_at: string
          venue_id: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custom_number?: number | null
          document_date: string
          id?: string
          number?: number | null
          payload?: NonNullable<Json>
          revision?: number
          status?: string
          updated_at?: string
          venue_id: string
          year?: number | null
        }
        Update: {
          created_at?: string
          custom_number?: number | null
          document_date?: string
          id?: string
          number?: number | null
          payload?: NonNullable<Json>
          revision?: number
          status?: string
          updated_at?: string
          venue_id?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "venue_ddt_documents_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_menu_templates: {
        Row: {
          categories: NonNullable<Json>
          code: string
          ingredients: NonNullable<Json>
          products: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          categories: NonNullable<Json>
          code: string
          ingredients?: NonNullable<Json>
          products: NonNullable<Json>
        }
        Update: {
          categories?: NonNullable<Json>
          code?: string
          ingredients?: NonNullable<Json>
          products?: NonNullable<Json>
        }
        Relationships: []
      }
      venue_nutrition_recipes: {
        Row: {
          created_at: string
          id: string
          name: string
          payload: NonNullable<Json>
          updated_at: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          payload?: NonNullable<Json>
          updated_at?: string
          venue_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          payload?: NonNullable<Json>
          updated_at?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "venue_nutrition_recipes_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_product_expiries: {
        Row: {
          alert_lead_days: number
          batch: string
          created_at: string
          expiry_date: string
          id: string
          notes: string
          product_name: string
          quantity: string
          status: string
          updated_at: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          alert_lead_days?: number
          batch?: string
          created_at?: string
          expiry_date: string
          id?: string
          notes?: string
          product_name: string
          quantity?: string
          status?: string
          updated_at?: string
          venue_id: string
        }
        Update: {
          alert_lead_days?: number
          batch?: string
          created_at?: string
          expiry_date?: string
          id?: string
          notes?: string
          product_name?: string
          quantity?: string
          status?: string
          updated_at?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "venue_product_expiries_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_reservations: {
        Row: {
          created_at: string
          customer_name: string
          customer_phone: string
          deposit: number
          guests: number
          id: string
          items: NonNullable<Json>
          kind: string
          notes: string
          remind_mode: string
          reservation_date: string
          reservation_time: string
          status: string
          total_estimate: number
          updated_at: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_name: string
          customer_phone?: string
          deposit?: number
          guests?: number
          id?: string
          items?: NonNullable<Json>
          kind?: string
          notes?: string
          remind_mode?: string
          reservation_date: string
          reservation_time: string
          status?: string
          total_estimate?: number
          updated_at?: string
          venue_id: string
        }
        Update: {
          created_at?: string
          customer_name?: string
          customer_phone?: string
          deposit?: number
          guests?: number
          id?: string
          items?: NonNullable<Json>
          kind?: string
          notes?: string
          remind_mode?: string
          reservation_date?: string
          reservation_time?: string
          status?: string
          total_estimate?: number
          updated_at?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "venue_reservations_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_sumup: {
        Row: {
          api_key: string
          currency: string | null
          merchant_code: string | null
          merchant_name: string | null
          owner_password_hash: string | null
          owner_password_version: string | null
          selected_reader_id: string | null
          updated_at: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          api_key?: string
          currency?: string | null
          merchant_code?: string | null
          merchant_name?: string | null
          owner_password_hash?: string | null
          owner_password_version?: string | null
          selected_reader_id?: string | null
          updated_at?: string
          venue_id: string
        }
        Update: {
          api_key?: string
          currency?: string | null
          merchant_code?: string | null
          merchant_name?: string | null
          owner_password_hash?: string | null
          owner_password_version?: string | null
          selected_reader_id?: string | null
          updated_at?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "venue_sumup_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: true
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_usage_hourly: {
        Row: {
          app_closes: number
          app_opens: number
          hour_bucket: string
          last_seen_at: string
          surface: string
          tab_closes: number
          tab_opens: number
          touches: number
          venue_id: string
          z_closes: number
        }
        ComputedFields: never
        Insert: {
          app_closes?: number
          app_opens?: number
          hour_bucket: string
          last_seen_at?: string
          surface: string
          tab_closes?: number
          tab_opens?: number
          touches?: number
          venue_id: string
          z_closes?: number
        }
        Update: {
          app_closes?: number
          app_opens?: number
          hour_bucket?: string
          last_seen_at?: string
          surface?: string
          tab_closes?: number
          tab_opens?: number
          touches?: number
          venue_id?: string
          z_closes?: number
        }
        Relationships: [
          {
            foreignKeyName: "venue_usage_hourly_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venues: {
        Row: {
          cash_customer_day: string | null
          cash_customer_next: number
          created_at: string
          id: string
          name: string
          next_order: number
          slug: string
        }
        ComputedFields: never
        Insert: {
          cash_customer_day?: string | null
          cash_customer_next?: number
          created_at?: string
          id?: string
          name?: string
          next_order?: number
          slug: string
        }
        Update: {
          cash_customer_day?: string | null
          cash_customer_next?: number
          created_at?: string
          id?: string
          name?: string
          next_order?: number
          slug?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cash_business_day: { Args: Record<PropertyKey, never>; Returns: string }
      cash_drawer_balance_v: {
        Args: { from_at: string; to_at: string; v: string }
        Returns: {
          cash_sales: number
          expected_in_drawer: number
          expenses: number
          float_in: number
          opening_balance: number
          withdrawals: number
        }[]
      }
      cash_next_customer_number_v: { Args: { v: string }; Returns: number }
      cash_reset_customer_number_v: { Args: { v: string }; Returns: number }
      category_individual_choices: {
        Args: { individual: Json; shared: Json }
        Returns: Json
      }
      confirm_cash_receipt_void: {
        Args: { confirmation_evidence: string; v: string; void_id: string }
        Returns: Json
      }
      create_venue_with_starter_menu: {
        Args: {
          p_email: string
          p_expires_at?: string
          p_name: string
          p_pin_hash: string
          p_plan: string
          p_slug: string
          p_starter_menu?: boolean
          p_status: string
        }
        Returns: string
      }
      delete_nonfiscal_voided_cash_payment: {
        Args: { p_payment_id: string; p_venue_id: string }
        Returns: Json
      }
      delete_venue_safely: {
        Args: { p_confirmation_name: string; p_venue_id: string }
        Returns: boolean
      }
      increment_venue_usage: {
        Args: {
          p_app_closes?: number
          p_app_opens?: number
          p_surface: string
          p_tab_closes?: number
          p_tab_opens?: number
          p_touches?: number
          p_venue_id: string
          p_z_closes?: number
        }
        Returns: undefined
      }
      invoice_next_number: {
        Args: {
          initial_number: number
          initial_year: number
          last_number: number
          target_year: number
        }
        Returns: number
      }
      license_allows_orders: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      license_allows_orders_v: { Args: { v: string }; Returns: boolean }
      license_state: { Args: Record<PropertyKey, never>; Returns: Json }
      license_state_v: { Args: { v: string }; Returns: Json }
      merge_cash_tabs: {
        Args: {
          p_source: string
          p_source_revision: number
          p_target: string
          p_target_revision: number
          p_venue: string
        }
        Returns: Json
      }
      order_stock_usage: {
        Args: { p_items: Json; p_venue: string }
        Returns: Json
      }
      public_venue_id: { Args: { p_slug: string }; Returns: string }
      record_cash_payment: {
        Args: {
          p_line_ids: string[]
          p_method: string
          p_revision: number
          p_tab: string
          p_venue: string
        }
        Returns: Json
      }
      record_cash_payment_v2: {
        Args: {
          p_discount_type: string
          p_discount_value: number
          p_fee: number
          p_method: string
          p_note: string
          p_revision: number
          p_romana_people: number
          p_romana_shares: number
          p_selections: Json
          p_split_mode: string
          p_tab: string
          p_venue: string
        }
        Returns: Json
      }
      reserve_cash_receipt_void: {
        Args: {
          fiscal_reference: Json
          original_verified: boolean
          refund_verified: boolean
          target_id: string
          target_kind: string
          v: string
          void_mode: string
          void_reason: string
        }
        Returns: Json
      }
      save_invoice_document: {
        Args: {
          doc_id: string
          doc_payload: Json
          expected_revision: number
          v: string
          xml_template?: string
        }
        Returns: Json
      }
      staff_next_order_number: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      staff_next_order_number_v: { Args: { v: string }; Returns: number }
      staff_set_order_number: { Args: { next_number: number }; Returns: number }
      staff_set_order_number_v: {
        Args: { next_number: number; v: string }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
