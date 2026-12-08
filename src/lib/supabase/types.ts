/**
 * TypeScript shape of the PREIshare Supabase database, written to match
 * supabase/migrations/20250321000000_property_listings.sql and
 * docs/data-model/property-listings-schema.md. Both Supabase clients take this as a generic,
 * so queries on property_listings are type-checked column by column.
 *
 * Follows the layout `supabase gen types typescript` produces; if the CLI is set up later,
 * regenerate this file instead of editing it by hand.
 */

/** Kinds of property, same spellings as the Sprint 2 PropertyType and the table's CHECK. */
export type ListingPropertyType =
  | 'single_family'
  | 'multi_family'
  | 'condo'
  | 'townhouse'
  | 'commercial'
  | 'mixed_use'
  | 'land'

/** Listing lifecycle, same spellings as the Sprint 2 ListingStatus and the table's CHECK. */
export type ListingStatusValue =
  | 'draft'
  | 'in_review'
  | 'active'
  | 'under_contract'
  | 'closed'
  | 'withdrawn'

export type Database = {
  public: {
    Tables: {
      property_listings: {
        /** A row as read from the table. */
        Row: {
          id: string
          owner_id: string
          title: string
          address_line1: string
          city: string
          state: string
          postal_code: string | null
          property_type: ListingPropertyType
          asking_price: number
          status: ListingStatusValue
          description: string | null
          created_at: string
          updated_at: string
        }
        /** Columns accepted on insert; the database fills id, owner_id (auth.uid()), and timestamps. */
        Insert: {
          id?: string
          owner_id?: string
          title: string
          address_line1: string
          city: string
          state: string
          postal_code?: string | null
          property_type: ListingPropertyType
          asking_price: number
          status?: ListingStatusValue
          description?: string | null
          created_at?: string
          updated_at?: string
        }
        /** Columns accepted on update. RLS still blocks changing owner_id to another user. */
        Update: {
          id?: string
          owner_id?: string
          title?: string
          address_line1?: string
          city?: string
          state?: string
          postal_code?: string | null
          property_type?: ListingPropertyType
          asking_price?: number
          status?: ListingStatusValue
          description?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: { [_ in never]: never }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}

/** One property listing as stored in Postgres. */
export type ListingRow = Database['public']['Tables']['property_listings']['Row']
export type ListingInsert = Database['public']['Tables']['property_listings']['Insert']
export type ListingUpdate = Database['public']['Tables']['property_listings']['Update']
