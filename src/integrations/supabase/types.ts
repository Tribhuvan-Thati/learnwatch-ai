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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      classrooms: {
        Row: {
          capacity: number
          created_at: string
          department_id: string
          id: string
          institute_id: string
          name: string
        }
        Insert: {
          capacity?: number
          created_at?: string
          department_id: string
          id?: string
          institute_id: string
          name: string
        }
        Update: {
          capacity?: number
          created_at?: string
          department_id?: string
          id?: string
          institute_id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "classrooms_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classrooms_institute_id_fkey"
            columns: ["institute_id"]
            isOneToOne: false
            referencedRelation: "institutes"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          code: string
          created_at: string
          id: string
          institute_id: string
          name: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          institute_id: string
          name: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          institute_id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "departments_institute_id_fkey"
            columns: ["institute_id"]
            isOneToOne: false
            referencedRelation: "institutes"
            referencedColumns: ["id"]
          },
        ]
      }
      image_analysis: {
        Row: {
          activity_note: string
          captured_at: string
          created_at: string
          id: string
          image_id: string | null
          objects: Json
          sequence: number
          session_id: string
          student_count: number
          trainer_present: boolean
        }
        Insert: {
          activity_note?: string
          captured_at?: string
          created_at?: string
          id?: string
          image_id?: string | null
          objects?: Json
          sequence: number
          session_id: string
          student_count?: number
          trainer_present?: boolean
        }
        Update: {
          activity_note?: string
          captured_at?: string
          created_at?: string
          id?: string
          image_id?: string | null
          objects?: Json
          sequence?: number
          session_id?: string
          student_count?: number
          trainer_present?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "image_analysis_image_id_fkey"
            columns: ["image_id"]
            isOneToOne: false
            referencedRelation: "session_images"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "image_analysis_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      institutes: {
        Row: {
          city: string
          code: string
          created_at: string
          id: string
          name: string
        }
        Insert: {
          city: string
          code: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          city?: string
          code?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          audience: Database["public"]["Enums"]["app_role"] | null
          created_at: string
          flag: Database["public"]["Enums"]["flag_color"] | null
          id: string
          institute_id: string | null
          message: string
          read: boolean
          session_id: string | null
          title: string
          type: string
        }
        Insert: {
          audience?: Database["public"]["Enums"]["app_role"] | null
          created_at?: string
          flag?: Database["public"]["Enums"]["flag_color"] | null
          id?: string
          institute_id?: string | null
          message?: string
          read?: boolean
          session_id?: string | null
          title: string
          type: string
        }
        Update: {
          audience?: Database["public"]["Enums"]["app_role"] | null
          created_at?: string
          flag?: Database["public"]["Enums"]["flag_color"] | null
          id?: string
          institute_id?: string | null
          message?: string
          read?: boolean
          session_id?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_institute_id_fkey"
            columns: ["institute_id"]
            isOneToOne: false
            referencedRelation: "institutes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
        }
        Insert: {
          created_at?: string
          email: string
          full_name?: string
          id: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          activity_summary: string
          ai_remarks: string
          avg_attendance: number
          classroom_id: string
          created_at: string
          deleted_at: string | null
          department_id: string
          flag: Database["public"]["Enums"]["flag_color"]
          id: string
          institute_id: string
          max_attendance: number
          min_attendance: number
          objects_detected: string[]
          performance_score: number
          reasons: string[]
          report_date: string
          session_id: string
          trainer_presence_pct: number
        }
        Insert: {
          activity_summary?: string
          ai_remarks?: string
          avg_attendance?: number
          classroom_id: string
          created_at?: string
          deleted_at?: string | null
          department_id: string
          flag?: Database["public"]["Enums"]["flag_color"]
          id?: string
          institute_id: string
          max_attendance?: number
          min_attendance?: number
          objects_detected?: string[]
          performance_score?: number
          reasons?: string[]
          report_date?: string
          session_id: string
          trainer_presence_pct?: number
        }
        Update: {
          activity_summary?: string
          ai_remarks?: string
          avg_attendance?: number
          classroom_id?: string
          created_at?: string
          deleted_at?: string | null
          department_id?: string
          flag?: Database["public"]["Enums"]["flag_color"]
          id?: string
          institute_id?: string
          max_attendance?: number
          min_attendance?: number
          objects_detected?: string[]
          performance_score?: number
          reasons?: string[]
          report_date?: string
          session_id?: string
          trainer_presence_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "reports_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_institute_id_fkey"
            columns: ["institute_id"]
            isOneToOne: false
            referencedRelation: "institutes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_images: {
        Row: {
          captured_at: string
          id: string
          image_url: string
          sequence: number
          session_id: string
        }
        Insert: {
          captured_at?: string
          id?: string
          image_url: string
          sequence: number
          session_id: string
        }
        Update: {
          captured_at?: string
          id?: string
          image_url?: string
          sequence?: number
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_images_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          classroom_id: string
          created_at: string
          department_id: string
          ended_at: string | null
          id: string
          images_captured: number
          images_expected: number
          institute_id: string
          remarks: string | null
          session_date: string
          started_at: string | null
          status: Database["public"]["Enums"]["session_status"]
          topic: string | null
          trainer_id: string | null
          trainer_name: string
        }
        Insert: {
          classroom_id: string
          created_at?: string
          department_id: string
          ended_at?: string | null
          id?: string
          images_captured?: number
          images_expected?: number
          institute_id: string
          remarks?: string | null
          session_date?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["session_status"]
          topic?: string | null
          trainer_id?: string | null
          trainer_name?: string
        }
        Update: {
          classroom_id?: string
          created_at?: string
          department_id?: string
          ended_at?: string | null
          id?: string
          images_captured?: number
          images_expected?: number
          institute_id?: string
          remarks?: string | null
          session_date?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["session_status"]
          topic?: string | null
          trainer_id?: string | null
          trainer_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_institute_id_fkey"
            columns: ["institute_id"]
            isOneToOne: false
            referencedRelation: "institutes"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          classroom_id: string | null
          created_at: string
          id: string
          institute_id: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          classroom_id?: string | null
          created_at?: string
          id?: string
          institute_id?: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          classroom_id?: string | null
          created_at?: string
          id?: string
          institute_id?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_institute_id_fkey"
            columns: ["institute_id"]
            isOneToOne: false
            referencedRelation: "institutes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_officer: { Args: { _user_id: string }; Returns: boolean }
      user_classroom_id: { Args: { _user_id: string }; Returns: string }
      user_institute_id: { Args: { _user_id: string }; Returns: string }
    }
    Enums: {
      app_role: "inspecting_officer" | "institute_head" | "trainer"
      flag_color: "green" | "yellow" | "red"
      session_status: "scheduled" | "active" | "ended" | "completed"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["inspecting_officer", "institute_head", "trainer"],
      flag_color: ["green", "yellow", "red"],
      session_status: ["scheduled", "active", "ended", "completed"],
    },
  },
} as const
