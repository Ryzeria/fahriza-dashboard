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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      api_cache: {
        Row: {
          cache_key: string
          expires_at: string
          fetched_at: string
          payload: NonNullable<Json>
          service: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          expires_at: string
          fetched_at?: string
          payload: NonNullable<Json>
          service: string
          user_id?: string
        }
        Update: {
          cache_key?: string
          expires_at?: string
          fetched_at?: string
          payload?: NonNullable<Json>
          service?: string
          user_id?: string
        }
        Relationships: []
      }
      api_quota_status: {
        Row: {
          blocked_until: string | null
          last_call_at: string | null
          last_error: string | null
          reported_limit: number | null
          reported_remaining: number | null
          reset_at: string | null
          service: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_until?: string | null
          last_call_at?: string | null
          last_error?: string | null
          reported_limit?: number | null
          reported_remaining?: number | null
          reset_at?: string | null
          service: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          blocked_until?: string | null
          last_call_at?: string | null
          last_error?: string | null
          reported_limit?: number | null
          reported_remaining?: number | null
          reset_at?: string | null
          service?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      api_usage: {
        Row: {
          service: string
          used: number
          user_id: string
          window_kind: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          service: string
          used?: number
          user_id?: string
          window_kind: string
          window_start: string
        }
        Update: {
          service?: string
          used?: number
          user_id?: string
          window_kind?: string
          window_start?: string
        }
        Relationships: []
      }
      body_weights: {
        Row: {
          body_fat_pct: number | null
          created_at: string
          id: string
          log_date: string
          note: string | null
          updated_at: string
          user_id: string
          weight_kg: number
        }
        ComputedFields: never
        Insert: {
          body_fat_pct?: number | null
          created_at?: string
          id?: string
          log_date: string
          note?: string | null
          updated_at?: string
          user_id?: string
          weight_kg: number
        }
        Update: {
          body_fat_pct?: number | null
          created_at?: string
          id?: string
          log_date?: string
          note?: string | null
          updated_at?: string
          user_id?: string
          weight_kg?: number
        }
        Relationships: []
      }
      budgets: {
        Row: {
          amount: number
          category_id: string
          created_at: string
          id: string
          month: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category_id: string
          created_at?: string
          id?: string
          month: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          amount?: number
          category_id?: string
          created_at?: string
          id?: string
          month?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budgets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "fin_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      course_assignments: {
        Row: {
          course_id: string
          created_at: string
          description: string | null
          due_at: string | null
          id: string
          kind: string
          max_score: number | null
          score: number | null
          status: string
          title: string
          updated_at: string
          user_id: string
          weight: number | null
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          description?: string | null
          due_at?: string | null
          id?: string
          kind?: string
          max_score?: number | null
          score?: number | null
          status?: string
          title: string
          updated_at?: string
          user_id?: string
          weight?: number | null
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string | null
          due_at?: string | null
          id?: string
          kind?: string
          max_score?: number | null
          score?: number | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "course_assignments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          code: string | null
          color: string
          created_at: string
          credits: number | null
          day_of_week: number | null
          end_date: string | null
          end_time: string | null
          final_grade: string | null
          final_score: number | null
          id: string
          lecturer: string | null
          name: string
          room: string | null
          semester: string | null
          start_date: string | null
          start_time: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          color?: string
          created_at?: string
          credits?: number | null
          day_of_week?: number | null
          end_date?: string | null
          end_time?: string | null
          final_grade?: string | null
          final_score?: number | null
          id?: string
          lecturer?: string | null
          name: string
          room?: string | null
          semester?: string | null
          start_date?: string | null
          start_time?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          code?: string | null
          color?: string
          created_at?: string
          credits?: number | null
          day_of_week?: number | null
          end_date?: string | null
          end_time?: string | null
          final_grade?: string | null
          final_score?: number | null
          id?: string
          lecturer?: string | null
          name?: string
          room?: string | null
          semester?: string | null
          start_date?: string | null
          start_time?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          all_day: boolean
          color: string
          course_id: string | null
          created_at: string
          description: string | null
          end_at: string
          id: string
          location: string | null
          recurrence: string | null
          recurrence_until: string | null
          start_at: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          color?: string
          course_id?: string | null
          created_at?: string
          description?: string | null
          end_at: string
          id?: string
          location?: string | null
          recurrence?: string | null
          recurrence_until?: string | null
          start_at: string
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          all_day?: boolean
          color?: string
          course_id?: string | null
          created_at?: string
          description?: string | null
          end_at?: string
          id?: string
          location?: string | null
          recurrence?: string | null
          recurrence_until?: string | null
          start_at?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_logs: {
        Row: {
          activity: string
          created_at: string
          duration_min: number
          id: string
          kcal_burned: number
          log_date: string
          met: number
          notes: string | null
          updated_at: string
          user_id: string
          weight_kg: number
        }
        ComputedFields: never
        Insert: {
          activity: string
          created_at?: string
          duration_min: number
          id?: string
          kcal_burned: number
          log_date: string
          met: number
          notes?: string | null
          updated_at?: string
          user_id?: string
          weight_kg: number
        }
        Update: {
          activity?: string
          created_at?: string
          duration_min?: number
          id?: string
          kcal_burned?: number
          log_date?: string
          met?: number
          notes?: string | null
          updated_at?: string
          user_id?: string
          weight_kg?: number
        }
        Relationships: []
      }
      fin_accounts: {
        Row: {
          archived: boolean
          created_at: string
          currency: string
          id: string
          kind: string
          name: string
          opening_balance: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          created_at?: string
          currency?: string
          id?: string
          kind?: string
          name: string
          opening_balance?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          currency?: string
          id?: string
          kind?: string
          name?: string
          opening_balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      fin_categories: {
        Row: {
          color: string
          created_at: string
          icon: string | null
          id: string
          kind: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          icon?: string | null
          id?: string
          kind: string
          name: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          color?: string
          created_at?: string
          icon?: string | null
          id?: string
          kind?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      foods: {
        Row: {
          brand: string | null
          carbs_per_100g: number
          created_at: string
          external_id: string | null
          fat_per_100g: number
          favorite: boolean
          fiber_per_100g: number | null
          id: string
          kcal_per_100g: number
          name: string
          protein_per_100g: number
          serving_label: string | null
          serving_size_g: number
          sodium_mg_per_100g: number | null
          source: string
          sugar_per_100g: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          carbs_per_100g?: number
          created_at?: string
          external_id?: string | null
          fat_per_100g?: number
          favorite?: boolean
          fiber_per_100g?: number | null
          id?: string
          kcal_per_100g?: number
          name: string
          protein_per_100g?: number
          serving_label?: string | null
          serving_size_g?: number
          sodium_mg_per_100g?: number | null
          source?: string
          sugar_per_100g?: number | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          brand?: string | null
          carbs_per_100g?: number
          created_at?: string
          external_id?: string | null
          fat_per_100g?: number
          favorite?: boolean
          fiber_per_100g?: number | null
          id?: string
          kcal_per_100g?: number
          name?: string
          protein_per_100g?: number
          serving_label?: string | null
          serving_size_g?: number
          sodium_mg_per_100g?: number | null
          source?: string
          sugar_per_100g?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      goals: {
        Row: {
          area: string | null
          created_at: string
          description: string | null
          id: string
          progress: number
          start_date: string | null
          status: string
          target_date: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          area?: string | null
          created_at?: string
          description?: string | null
          id?: string
          progress?: number
          start_date?: string | null
          status?: string
          target_date?: string | null
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          area?: string | null
          created_at?: string
          description?: string | null
          id?: string
          progress?: number
          start_date?: string | null
          status?: string
          target_date?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      habit_logs: {
        Row: {
          count: number
          created_at: string
          habit_id: string
          id: string
          log_date: string
          note: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          created_at?: string
          habit_id: string
          id?: string
          log_date: string
          note?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          count?: number
          created_at?: string
          habit_id?: string
          id?: string
          log_date?: string
          note?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_logs_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      habits: {
        Row: {
          archived: boolean
          color: string
          created_at: string
          days_of_week: number[]
          description: string | null
          frequency: string
          goal_id: string | null
          icon: string | null
          id: string
          name: string
          sort_order: number
          target_count: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          color?: string
          created_at?: string
          days_of_week?: number[]
          description?: string | null
          frequency?: string
          goal_id?: string | null
          icon?: string | null
          id?: string
          name: string
          sort_order?: number
          target_count?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived?: boolean
          color?: string
          created_at?: string
          days_of_week?: number[]
          description?: string | null
          frequency?: string
          goal_id?: string | null
          icon?: string | null
          id?: string
          name?: string
          sort_order?: number
          target_count?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habits_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      health_checks: {
        Row: {
          created_at: string
          glucose_context: string | null
          id: string
          kind: string
          measured_at: string
          notes: string | null
          updated_at: string
          user_id: string
          value_mg_dl: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          glucose_context?: string | null
          id?: string
          kind: string
          measured_at: string
          notes?: string | null
          updated_at?: string
          user_id?: string
          value_mg_dl: number
        }
        Update: {
          created_at?: string
          glucose_context?: string | null
          id?: string
          kind?: string
          measured_at?: string
          notes?: string | null
          updated_at?: string
          user_id?: string
          value_mg_dl?: number
        }
        Relationships: []
      }
      integration_keys: {
        Row: {
          api_key: string
          created_at: string
          id: string
          provider: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          api_key: string
          created_at?: string
          id?: string
          provider: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          api_key?: string
          created_at?: string
          id?: string
          provider?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      journals: {
        Row: {
          apc_amount: number | null
          apc_currency: string | null
          apc_required: boolean | null
          areas: string | null
          categories: string | null
          citescore: number | null
          country: string | null
          created_at: string
          data_source: string
          eissn: string | null
          h_index: number | null
          homepage: string | null
          id: string
          in_doaj: boolean | null
          issn: string | null
          last_checked_at: string | null
          oa_diamond: boolean | null
          open_access: boolean | null
          publisher: string | null
          region: string | null
          scopus_coverage: string | null
          scopus_indexed: boolean | null
          scopus_source_id: string | null
          scopus_status: string | null
          sjr_coverage: string | null
          sjr_quartile: string | null
          sjr_rank: number | null
          sjr_score: number | null
          sjr_source_id: string | null
          sjr_year: number | null
          source_type: string | null
          subject_areas: string[] | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          apc_amount?: number | null
          apc_currency?: string | null
          apc_required?: boolean | null
          areas?: string | null
          categories?: string | null
          citescore?: number | null
          country?: string | null
          created_at?: string
          data_source?: string
          eissn?: string | null
          h_index?: number | null
          homepage?: string | null
          id?: string
          in_doaj?: boolean | null
          issn?: string | null
          last_checked_at?: string | null
          oa_diamond?: boolean | null
          open_access?: boolean | null
          publisher?: string | null
          region?: string | null
          scopus_coverage?: string | null
          scopus_indexed?: boolean | null
          scopus_source_id?: string | null
          scopus_status?: string | null
          sjr_coverage?: string | null
          sjr_quartile?: string | null
          sjr_rank?: number | null
          sjr_score?: number | null
          sjr_source_id?: string | null
          sjr_year?: number | null
          source_type?: string | null
          subject_areas?: string[] | null
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          apc_amount?: number | null
          apc_currency?: string | null
          apc_required?: boolean | null
          areas?: string | null
          categories?: string | null
          citescore?: number | null
          country?: string | null
          created_at?: string
          data_source?: string
          eissn?: string | null
          h_index?: number | null
          homepage?: string | null
          id?: string
          in_doaj?: boolean | null
          issn?: string | null
          last_checked_at?: string | null
          oa_diamond?: boolean | null
          open_access?: boolean | null
          publisher?: string | null
          region?: string | null
          scopus_coverage?: string | null
          scopus_indexed?: boolean | null
          scopus_source_id?: string | null
          scopus_status?: string | null
          sjr_coverage?: string | null
          sjr_quartile?: string | null
          sjr_rank?: number | null
          sjr_score?: number | null
          sjr_source_id?: string | null
          sjr_year?: number | null
          source_type?: string | null
          subject_areas?: string[] | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      labels: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      market_cache: {
        Row: {
          cache_key: string
          fetched_at: string
          payload: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          fetched_at?: string
          payload: NonNullable<Json>
          user_id?: string
        }
        Update: {
          cache_key?: string
          fetched_at?: string
          payload?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      meal_logs: {
        Row: {
          carbs_g: number
          created_at: string
          fat_g: number
          food_id: string | null
          food_name: string
          id: string
          kcal: number
          log_date: string
          meal_type: string
          protein_g: number
          quantity_g: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          carbs_g?: number
          created_at?: string
          fat_g?: number
          food_id?: string | null
          food_name: string
          id?: string
          kcal?: number
          log_date: string
          meal_type: string
          protein_g?: number
          quantity_g: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          carbs_g?: number
          created_at?: string
          fat_g?: number
          food_id?: string | null
          food_name?: string
          id?: string
          kcal?: number
          log_date?: string
          meal_type?: string
          protein_g?: number
          quantity_g?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_logs_food_id_fkey"
            columns: ["food_id"]
            isOneToOne: false
            referencedRelation: "foods"
            referencedColumns: ["id"]
          },
        ]
      }
      notes: {
        Row: {
          content: string
          created_at: string
          entry_date: string | null
          id: string
          kind: string
          mood: number | null
          pinned: boolean
          tags: string[]
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          entry_date?: string | null
          id?: string
          kind?: string
          mood?: number | null
          pinned?: boolean
          tags?: string[]
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          content?: string
          created_at?: string
          entry_date?: string | null
          id?: string
          kind?: string
          mood?: number | null
          pinned?: boolean
          tags?: string[]
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          due_at: string | null
          emailed_at: string | null
          id: string
          link: string | null
          read_at: string | null
          source_id: string | null
          source_type: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          due_at?: string | null
          emailed_at?: string | null
          id?: string
          link?: string | null
          read_at?: string | null
          source_id?: string | null
          source_type?: string | null
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          due_at?: string | null
          emailed_at?: string | null
          id?: string
          link?: string | null
          read_at?: string | null
          source_id?: string | null
          source_type?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      paper_accounts: {
        Row: {
          base_currency: string
          created_at: string
          id: string
          market: string
          name: string
          starting_cash: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base_currency?: string
          created_at?: string
          id?: string
          market?: string
          name: string
          starting_cash: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          base_currency?: string
          created_at?: string
          id?: string
          market?: string
          name?: string
          starting_cash?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      paper_revisions: {
        Row: {
          created_at: string
          decision: string | null
          due_at: string | null
          file_path: string | null
          id: string
          paper_id: string
          received_at: string | null
          response_notes: string | null
          reviewer_comments: string | null
          round: number
          submitted_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision?: string | null
          due_at?: string | null
          file_path?: string | null
          id?: string
          paper_id: string
          received_at?: string | null
          response_notes?: string | null
          reviewer_comments?: string | null
          round?: number
          submitted_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          decision?: string | null
          due_at?: string | null
          file_path?: string | null
          id?: string
          paper_id?: string
          received_at?: string | null
          response_notes?: string | null
          reviewer_comments?: string | null
          round?: number
          submitted_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paper_revisions_paper_id_fkey"
            columns: ["paper_id"]
            isOneToOne: false
            referencedRelation: "papers"
            referencedColumns: ["id"]
          },
        ]
      }
      paper_trades: {
        Row: {
          account_id: string
          created_at: string
          executed_at: string
          fee: number
          id: string
          note: string | null
          price: number
          quantity: number
          side: string
          symbol: string
          updated_at: string
          user_id: string
          watchlist_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          created_at?: string
          executed_at?: string
          fee?: number
          id?: string
          note?: string | null
          price: number
          quantity: number
          side: string
          symbol: string
          updated_at?: string
          user_id?: string
          watchlist_id?: string | null
        }
        Update: {
          account_id?: string
          created_at?: string
          executed_at?: string
          fee?: number
          id?: string
          note?: string | null
          price?: number
          quantity?: number
          side?: string
          symbol?: string
          updated_at?: string
          user_id?: string
          watchlist_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "paper_trades_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "paper_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "paper_trades_watchlist_id_fkey"
            columns: ["watchlist_id"]
            isOneToOne: false
            referencedRelation: "watchlist"
            referencedColumns: ["id"]
          },
        ]
      }
      papers: {
        Row: {
          apc_amount: number | null
          apc_currency: string | null
          apc_required: boolean | null
          authors: NonNullable<Json>
          citation_count: number | null
          citations_checked_at: string | null
          created_at: string
          decision_at: string | null
          doi: string | null
          field: string | null
          goal_id: string | null
          id: string
          issn: string | null
          journal_id: string | null
          journal_name: string | null
          manuscript_path: string | null
          notes: string | null
          open_access: boolean | null
          published_at: string | null
          publisher: string | null
          quartile: string | null
          scopus_indexed: boolean | null
          sort_order: number
          start_date: string | null
          status: string
          submitted_at: string | null
          target_date: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          apc_amount?: number | null
          apc_currency?: string | null
          apc_required?: boolean | null
          authors?: NonNullable<Json>
          citation_count?: number | null
          citations_checked_at?: string | null
          created_at?: string
          decision_at?: string | null
          doi?: string | null
          field?: string | null
          goal_id?: string | null
          id?: string
          issn?: string | null
          journal_id?: string | null
          journal_name?: string | null
          manuscript_path?: string | null
          notes?: string | null
          open_access?: boolean | null
          published_at?: string | null
          publisher?: string | null
          quartile?: string | null
          scopus_indexed?: boolean | null
          sort_order?: number
          start_date?: string | null
          status?: string
          submitted_at?: string | null
          target_date?: string | null
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          apc_amount?: number | null
          apc_currency?: string | null
          apc_required?: boolean | null
          authors?: NonNullable<Json>
          citation_count?: number | null
          citations_checked_at?: string | null
          created_at?: string
          decision_at?: string | null
          doi?: string | null
          field?: string | null
          goal_id?: string | null
          id?: string
          issn?: string | null
          journal_id?: string | null
          journal_name?: string | null
          manuscript_path?: string | null
          notes?: string | null
          open_access?: boolean | null
          published_at?: string | null
          publisher?: string | null
          quartile?: string | null
          scopus_indexed?: boolean | null
          sort_order?: number
          start_date?: string | null
          status?: string
          submitted_at?: string | null
          target_date?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "papers_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "papers_journal_id_fkey"
            columns: ["journal_id"]
            isOneToOne: false
            referencedRelation: "journals"
            referencedColumns: ["id"]
          },
        ]
      }
      price_bars: {
        Row: {
          bar_date: string
          close: number
          created_at: string
          high: number
          low: number
          open: number
          source: string
          user_id: string
          volume: number | null
          watchlist_id: string
        }
        ComputedFields: never
        Insert: {
          bar_date: string
          close: number
          created_at?: string
          high: number
          low: number
          open: number
          source?: string
          user_id?: string
          volume?: number | null
          watchlist_id: string
        }
        Update: {
          bar_date?: string
          close?: number
          created_at?: string
          high?: number
          low?: number
          open?: number
          source?: string
          user_id?: string
          volume?: number | null
          watchlist_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_bars_watchlist_id_fkey"
            columns: ["watchlist_id"]
            isOneToOne: false
            referencedRelation: "watchlist"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          activity_level: string
          avatar_path: string | null
          birth_date: string | null
          calorie_target_override: number | null
          created_at: string
          currency: string
          email_reminders: boolean
          energy_unit: string
          full_name: string | null
          goal_weight_kg: number | null
          height_cm: number | null
          id: string
          non_scopus_policy: string
          pomodoro_break_min: number
          pomodoro_work_min: number
          reminder_hours_before: number
          settings: NonNullable<Json>
          sex: string | null
          timezone: string
          updated_at: string
          water_target_ml: number
          week_starts_on: number
          weekly_weight_change_kg: number
          weight_unit: string
        }
        ComputedFields: never
        Insert: {
          activity_level?: string
          avatar_path?: string | null
          birth_date?: string | null
          calorie_target_override?: number | null
          created_at?: string
          currency?: string
          email_reminders?: boolean
          energy_unit?: string
          full_name?: string | null
          goal_weight_kg?: number | null
          height_cm?: number | null
          id: string
          non_scopus_policy?: string
          pomodoro_break_min?: number
          pomodoro_work_min?: number
          reminder_hours_before?: number
          settings?: NonNullable<Json>
          sex?: string | null
          timezone?: string
          updated_at?: string
          water_target_ml?: number
          week_starts_on?: number
          weekly_weight_change_kg?: number
          weight_unit?: string
        }
        Update: {
          activity_level?: string
          avatar_path?: string | null
          birth_date?: string | null
          calorie_target_override?: number | null
          created_at?: string
          currency?: string
          email_reminders?: boolean
          energy_unit?: string
          full_name?: string | null
          goal_weight_kg?: number | null
          height_cm?: number | null
          id?: string
          non_scopus_policy?: string
          pomodoro_break_min?: number
          pomodoro_work_min?: number
          reminder_hours_before?: number
          settings?: NonNullable<Json>
          sex?: string | null
          timezone?: string
          updated_at?: string
          water_target_ml?: number
          week_starts_on?: number
          weekly_weight_change_kg?: number
          weight_unit?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          color: string
          created_at: string
          description: string | null
          due_date: string | null
          goal_id: string | null
          id: string
          name: string
          sort_order: number
          start_date: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          goal_id?: string | null
          id?: string
          name: string
          sort_order?: number
          start_date?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          color?: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          goal_id?: string | null
          id?: string
          name?: string
          sort_order?: number
          start_date?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      reading_items: {
        Row: {
          author: string | null
          created_at: string
          doi: string | null
          finished_at: string | null
          id: string
          kind: string
          notes: string | null
          rating: number | null
          started_at: string | null
          status: string
          title: string
          updated_at: string
          url: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          created_at?: string
          doi?: string | null
          finished_at?: string | null
          id?: string
          kind?: string
          notes?: string | null
          rating?: number | null
          started_at?: string | null
          status?: string
          title: string
          updated_at?: string
          url?: string | null
          user_id?: string
        }
        Update: {
          author?: string | null
          created_at?: string
          doi?: string | null
          finished_at?: string | null
          id?: string
          kind?: string
          notes?: string | null
          rating?: number | null
          started_at?: string | null
          status?: string
          title?: string
          updated_at?: string
          url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      task_labels: {
        Row: {
          label_id: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          label_id: string
          task_id: string
          user_id?: string
        }
        Update: {
          label_id?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_labels_label_id_fkey"
            columns: ["label_id"]
            isOneToOne: false
            referencedRelation: "labels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_labels_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          completed_at: string | null
          created_at: string
          description: string | null
          due_at: string | null
          estimate_minutes: number | null
          id: string
          parent_id: string | null
          priority: string
          project_id: string | null
          sort_order: number
          start_date: string | null
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_at?: string | null
          estimate_minutes?: number | null
          id?: string
          parent_id?: string | null
          priority?: string
          project_id?: string | null
          sort_order?: number
          start_date?: string | null
          status?: string
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_at?: string | null
          estimate_minutes?: number | null
          id?: string
          parent_id?: string | null
          priority?: string
          project_id?: string | null
          sort_order?: number
          start_date?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entries: {
        Row: {
          created_at: string
          duration_seconds: number | null
          ended_at: string | null
          id: string
          kind: string
          note: string | null
          project_id: string | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          kind?: string
          note?: string | null
          project_id?: string | null
          started_at: string
          task_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          kind?: string
          note?: string | null
          project_id?: string | null
          started_at?: string
          task_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_journal: {
        Row: {
          created_at: string
          direction: string
          emotions: string | null
          entry_at: string | null
          entry_price: number | null
          exit_at: string | null
          exit_price: number | null
          fees: number
          id: string
          lessons: string | null
          pnl: number | null
          quantity: number | null
          screenshot_path: string | null
          setup: string | null
          stop_loss: number | null
          strategy: string | null
          symbol: string
          take_profit: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          direction: string
          emotions?: string | null
          entry_at?: string | null
          entry_price?: number | null
          exit_at?: string | null
          exit_price?: number | null
          fees?: number
          id?: string
          lessons?: string | null
          pnl?: number | null
          quantity?: number | null
          screenshot_path?: string | null
          setup?: string | null
          stop_loss?: number | null
          strategy?: string | null
          symbol: string
          take_profit?: number | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          direction?: string
          emotions?: string | null
          entry_at?: string | null
          entry_price?: number | null
          exit_at?: string | null
          exit_price?: number | null
          fees?: number
          id?: string
          lessons?: string | null
          pnl?: number | null
          quantity?: number | null
          screenshot_path?: string | null
          setup?: string | null
          stop_loss?: number | null
          strategy?: string | null
          symbol?: string
          take_profit?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          account_id: string | null
          amount: number
          category_id: string | null
          created_at: string
          description: string | null
          id: string
          kind: string
          occurred_on: string
          transfer_account_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount: number
          category_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          kind: string
          occurred_on: string
          transfer_account_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          account_id?: string | null
          amount?: number
          category_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          kind?: string
          occurred_on?: string
          transfer_account_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "fin_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "fin_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_transfer_account_id_fkey"
            columns: ["transfer_account_id"]
            isOneToOne: false
            referencedRelation: "fin_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      watchlist: {
        Row: {
          alt_symbol: string | null
          asset_type: string
          created_at: string
          currency: string
          exchange: string | null
          id: string
          market: string
          name: string | null
          notes: string | null
          provider: string
          provider_symbol: string
          sort_order: number
          symbol: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alt_symbol?: string | null
          asset_type: string
          created_at?: string
          currency?: string
          exchange?: string | null
          id?: string
          market?: string
          name?: string | null
          notes?: string | null
          provider: string
          provider_symbol: string
          sort_order?: number
          symbol: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          alt_symbol?: string | null
          asset_type?: string
          created_at?: string
          currency?: string
          exchange?: string | null
          id?: string
          market?: string
          name?: string | null
          notes?: string | null
          provider?: string
          provider_symbol?: string
          sort_order?: number
          symbol?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      water_logs: {
        Row: {
          amount_ml: number
          created_at: string
          id: string
          log_date: string
          logged_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_ml: number
          created_at?: string
          id?: string
          log_date: string
          logged_at?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          amount_ml?: number
          created_at?: string
          id?: string
          log_date?: string
          logged_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      api_try_consume: {
        Args: { p_cost: number; p_limits: Json; p_service: string }
        Returns: Json
      }
      api_window_start: {
        Args: { p_at: string; p_kind: string }
        Returns: string
      }
      ping: { Args: Record<PropertyKey, never>; Returns: string }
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
