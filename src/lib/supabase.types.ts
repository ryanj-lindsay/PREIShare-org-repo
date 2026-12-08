/**
 * TypeScript shape of the PREIshare Supabase database, written to match the migrations in
 * supabase/migrations/ (property_listings from Topic 1; sponsors and properties from Topic 2)
 * and their design docs (docs/data-model/property-listings-schema.md,
 * docs/data-model-and-rls-matrix.md). Both Supabase clients take this as a generic, so queries
 * are type-checked column by column.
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

/** Where a sponsor's property stands, same spellings as the properties table's CHECK. */
export type PropertyStatusValue = 'acquiring' | 'owned' | 'renovating' | 'stabilized' | 'sold'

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
      sponsors: {
        /** One profile per auth user; id is the auth user's id. Created by a sign-up trigger. */
        Row: {
          id: string
          display_name: string | null
          company_name: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          display_name?: string | null
          company_name?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          display_name?: string | null
          company_name?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      properties: {
        /**
         * A property a sponsor owns or manages (sponsor_id = auth.uid()), or a public PREIshare sample
         * catalog row (sponsor_id null). embedding is pgvector vector(384); PostgREST returns it as text.
         */
        Row: {
          id: string
          sponsor_id: string | null
          title: string
          description: string | null
          embedding: string | null
          address_line1: string
          city: string
          state: string
          postal_code: string | null
          property_type: ListingPropertyType
          unit_count: number | null
          status: PropertyStatusValue
          created_at: string
          updated_at: string
        }
        /** The database fills id, sponsor_id (auth.uid()), status ('owned'), and timestamps. */
        Insert: {
          id?: string
          sponsor_id?: string | null
          title: string
          description?: string | null
          embedding?: string | null
          address_line1: string
          city: string
          state: string
          postal_code?: string | null
          property_type: ListingPropertyType
          unit_count?: number | null
          status?: PropertyStatusValue
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          sponsor_id?: string | null
          title?: string
          description?: string | null
          embedding?: string | null
          address_line1?: string
          city?: string
          state?: string
          postal_code?: string | null
          property_type?: ListingPropertyType
          unit_count?: number | null
          status?: PropertyStatusValue
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'properties_sponsor_id_fkey'
            columns: ['sponsor_id']
            isOneToOne: false
            referencedRelation: 'sponsors'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      /** supabase/migrations/20250315000001_match_properties_function.sql */
      match_properties: {
        Args: {
          /** pgvector text form "[0.1,0.2,...]" of a 384-number gte-small embedding */
          query_embedding: string
          match_count?: number
          min_similarity?: number
        }
        Returns: {
          id: string
          title: string
          description: string | null
          city: string
          state: string
          property_type: string
          unit_count: number | null
          status: string
          /** 1 - cosine distance; higher = more similar */
          similarity: number
        }[]
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}

/** One property listing as stored in Postgres. */
export type ListingRow = Database['public']['Tables']['property_listings']['Row']
export type ListingInsert = Database['public']['Tables']['property_listings']['Insert']
export type ListingUpdate = Database['public']['Tables']['property_listings']['Update']

/** One sponsor property as stored in Postgres. */
export type PropertyRow = Database['public']['Tables']['properties']['Row']
export type PropertyInsert = Database['public']['Tables']['properties']['Insert']
/** One sponsor profile. */
export type SponsorRow = Database['public']['Tables']['sponsors']['Row']
