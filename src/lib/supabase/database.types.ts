export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      approved_invoice_records: {
        Row: {
          approved_at: string;
          approved_by_user_id: string;
          currency_code: string;
          due_date: string | null;
          invoice_item_id: string;
          invoice_reference: string;
          reviewer_decision_id: string;
          supplier_name: string;
          total_payable_minor_units: number;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          approved_at?: string;
          approved_by_user_id: string;
          currency_code: string;
          due_date?: string | null;
          invoice_item_id: string;
          invoice_reference: string;
          reviewer_decision_id: string;
          supplier_name: string;
          total_payable_minor_units: number;
          workspace_id: string;
        };
        Update: {
          approved_at?: string;
          approved_by_user_id?: string;
          currency_code?: string;
          due_date?: string | null;
          invoice_item_id?: string;
          invoice_reference?: string;
          reviewer_decision_id?: string;
          supplier_name?: string;
          total_payable_minor_units?: number;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "approved_invoice_records_invoice_item_id_fkey";
            columns: ["invoice_item_id"];
            isOneToOne: true;
            referencedRelation: "invoice_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "approved_invoice_records_reviewer_decision_id_fkey";
            columns: ["reviewer_decision_id"];
            isOneToOne: true;
            referencedRelation: "reviewer_decisions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "approved_invoice_records_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_events: {
        Row: {
          actor_user_id: string | null;
          created_at: string;
          event_details: NonNullable<Json>;
          event_type: Database["public"]["Enums"]["audit_event_type"];
          id: string;
          invoice_item_id: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          actor_user_id?: string | null;
          created_at?: string;
          event_details?: NonNullable<Json>;
          event_type: Database["public"]["Enums"]["audit_event_type"];
          id?: string;
          invoice_item_id: string;
          workspace_id: string;
        };
        Update: {
          actor_user_id?: string | null;
          created_at?: string;
          event_details?: NonNullable<Json>;
          event_type?: Database["public"]["Enums"]["audit_event_type"];
          id?: string;
          invoice_item_id?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "audit_events_invoice_item_id_fkey";
            columns: ["invoice_item_id"];
            isOneToOne: false;
            referencedRelation: "invoice_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "audit_events_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      extraction_attempts: {
        Row: {
          attempt_outcome: Database["public"]["Enums"]["extraction_outcome"];
          completed_at: string;
          error_category: Database["public"]["Enums"]["extraction_error_category"] | null;
          error_summary: string | null;
          extraction_mode: Database["public"]["Enums"]["extraction_mode"];
          id: string;
          invoice_item_id: string;
          model_name: string | null;
          proposed_field_values: Json | null;
          provider_name: string;
          raw_provider_response_excerpt: string | null;
          requested_by_user_id: string | null;
          started_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempt_outcome: Database["public"]["Enums"]["extraction_outcome"];
          completed_at?: string;
          error_category?: Database["public"]["Enums"]["extraction_error_category"] | null;
          error_summary?: string | null;
          extraction_mode: Database["public"]["Enums"]["extraction_mode"];
          id?: string;
          invoice_item_id: string;
          model_name?: string | null;
          proposed_field_values?: Json | null;
          provider_name: string;
          raw_provider_response_excerpt?: string | null;
          requested_by_user_id?: string | null;
          started_at: string;
        };
        Update: {
          attempt_outcome?: Database["public"]["Enums"]["extraction_outcome"];
          completed_at?: string;
          error_category?: Database["public"]["Enums"]["extraction_error_category"] | null;
          error_summary?: string | null;
          extraction_mode?: Database["public"]["Enums"]["extraction_mode"];
          id?: string;
          invoice_item_id?: string;
          model_name?: string | null;
          proposed_field_values?: Json | null;
          provider_name?: string;
          raw_provider_response_excerpt?: string | null;
          requested_by_user_id?: string | null;
          started_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "extraction_attempts_invoice_item_id_fkey";
            columns: ["invoice_item_id"];
            isOneToOne: false;
            referencedRelation: "invoice_items";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_items: {
        Row: {
          created_at: string;
          id: string;
          item_status: Database["public"]["Enums"]["invoice_item_status"];
          item_version: number;
          latest_extraction_attempt_id: string | null;
          reviewer_draft_field_values: Json | null;
          submitted_by_user_id: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          item_status?: Database["public"]["Enums"]["invoice_item_status"];
          item_version?: number;
          latest_extraction_attempt_id?: string | null;
          reviewer_draft_field_values?: Json | null;
          submitted_by_user_id: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          item_status?: Database["public"]["Enums"]["invoice_item_status"];
          item_version?: number;
          latest_extraction_attempt_id?: string | null;
          reviewer_draft_field_values?: Json | null;
          submitted_by_user_id?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_items_latest_extraction_attempt_fk";
            columns: ["latest_extraction_attempt_id"];
            isOneToOne: false;
            referencedRelation: "extraction_attempts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_items_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_sources: {
        Row: {
          created_at: string;
          invoice_item_id: string;
          original_file_name: string | null;
          source_byte_count: number;
          source_character_count: number;
          source_sha256_hex: string;
          source_text: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          invoice_item_id: string;
          original_file_name?: string | null;
          source_byte_count: number;
          source_character_count: number;
          source_sha256_hex: string;
          source_text: string;
        };
        Update: {
          created_at?: string;
          invoice_item_id?: string;
          original_file_name?: string | null;
          source_byte_count?: number;
          source_character_count?: number;
          source_sha256_hex?: string;
          source_text?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_sources_invoice_item_id_fkey";
            columns: ["invoice_item_id"];
            isOneToOne: true;
            referencedRelation: "invoice_items";
            referencedColumns: ["id"];
          },
        ];
      };
      reviewer_decisions: {
        Row: {
          decided_at: string;
          decided_by_user_id: string;
          decision: Database["public"]["Enums"]["reviewer_decision_kind"];
          final_field_values: Json | null;
          id: string;
          invoice_item_id: string;
          proposal_snapshot: Json | null;
          rejection_reason: string | null;
          reviewed_extraction_attempt_id: string | null;
          reviewer_corrections: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          decided_at?: string;
          decided_by_user_id: string;
          decision: Database["public"]["Enums"]["reviewer_decision_kind"];
          final_field_values?: Json | null;
          id?: string;
          invoice_item_id: string;
          proposal_snapshot?: Json | null;
          rejection_reason?: string | null;
          reviewed_extraction_attempt_id?: string | null;
          reviewer_corrections?: NonNullable<Json>;
        };
        Update: {
          decided_at?: string;
          decided_by_user_id?: string;
          decision?: Database["public"]["Enums"]["reviewer_decision_kind"];
          final_field_values?: Json | null;
          id?: string;
          invoice_item_id?: string;
          proposal_snapshot?: Json | null;
          rejection_reason?: string | null;
          reviewed_extraction_attempt_id?: string | null;
          reviewer_corrections?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "reviewer_decisions_invoice_item_id_fkey";
            columns: ["invoice_item_id"];
            isOneToOne: true;
            referencedRelation: "invoice_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviewer_decisions_reviewed_extraction_attempt_id_fkey";
            columns: ["reviewed_extraction_attempt_id"];
            isOneToOne: false;
            referencedRelation: "extraction_attempts";
            referencedColumns: ["id"];
          },
        ];
      };
      user_profiles: {
        Row: {
          created_at: string;
          display_name: string;
          email_address: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name: string;
          email_address: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          email_address?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      workspace_memberships: {
        Row: {
          created_at: string;
          user_id: string;
          workspace_id: string;
          workspace_role: Database["public"]["Enums"]["workspace_role"];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          user_id: string;
          workspace_id: string;
          workspace_role: Database["public"]["Enums"]["workspace_role"];
        };
        Update: {
          created_at?: string;
          user_id?: string;
          workspace_id?: string;
          workspace_role?: Database["public"]["Enums"]["workspace_role"];
        };
        Relationships: [
          {
            foreignKeyName: "workspace_memberships_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      workspaces: {
        Row: {
          created_at: string;
          id: string;
          workspace_name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          workspace_name: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          workspace_name?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      record_extraction_attempt: {
        Args: {
          attempt_extraction_mode: Database["public"]["Enums"]["extraction_mode"];
          attempt_model_name?: string;
          attempt_provider_name: string;
          attempt_started_at: string;
          category_of_error?: Database["public"]["Enums"]["extraction_error_category"];
          outcome_of_attempt: Database["public"]["Enums"]["extraction_outcome"];
          provider_response_excerpt?: string;
          requesting_user_id?: string;
          summary_of_error?: string;
          target_invoice_item_id: string;
          validated_proposed_field_values?: Json;
        };
        Returns: string;
      };
      record_reviewer_decision: {
        Args: {
          expected_item_version: number;
          requested_decision: Database["public"]["Enums"]["reviewer_decision_kind"];
          submitted_final_field_values?: Json;
          submitted_rejection_reason?: string;
          target_invoice_item_id: string;
        };
        Returns: Json;
      };
      save_reviewer_corrections: {
        Args: {
          corrected_field_values: Json;
          expected_item_version: number;
          target_invoice_item_id: string;
        };
        Returns: number;
      };
      submit_invoice_for_review: {
        Args: { submitted_original_file_name?: string; submitted_source_text: string };
        Returns: string;
      };
    };
    Enums: {
      audit_event_type:
        | "invoice_submitted"
        | "extraction_succeeded"
        | "extraction_failed"
        | "corrections_saved"
        | "item_approved"
        | "item_rejected";
      extraction_error_category:
        | "timeout"
        | "provider_error"
        | "malformed_output"
        | "schema_invalid"
        | "no_fixture"
        | "configuration_error";
      extraction_mode: "live" | "fixture";
      extraction_outcome: "succeeded" | "failed";
      invoice_item_status: "submitted" | "needs_review" | "ai_failed" | "approved" | "rejected";
      reviewer_decision_kind: "approved" | "rejected";
      workspace_role: "member" | "reviewer";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      audit_event_type: [
        "invoice_submitted",
        "extraction_succeeded",
        "extraction_failed",
        "corrections_saved",
        "item_approved",
        "item_rejected",
      ],
      extraction_error_category: [
        "timeout",
        "provider_error",
        "malformed_output",
        "schema_invalid",
        "no_fixture",
        "configuration_error",
      ],
      extraction_mode: ["live", "fixture"],
      extraction_outcome: ["succeeded", "failed"],
      invoice_item_status: ["submitted", "needs_review", "ai_failed", "approved", "rejected"],
      reviewer_decision_kind: ["approved", "rejected"],
      workspace_role: ["member", "reviewer"],
    },
  },
} as const;
