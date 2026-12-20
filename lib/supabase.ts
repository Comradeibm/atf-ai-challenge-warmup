import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";

type TaskListRow = {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
};

type TaskRow = {
  id: string;
  user_id: string;
  list_id: string | null;
  title: string;
  note: string;
  due_date: string | null;
  priority: "Low" | "Medium" | "High";
  completed: boolean;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      task_lists: {
        Row: TaskListRow;
        Insert: { id?: string; user_id: string; name: string; created_at?: string };
        Update: { id?: string; user_id?: string; name?: string; created_at?: string };
        Relationships: [];
      };
      tasks: {
        Row: TaskRow;
        Insert: {
          id?: string;
          user_id: string;
          list_id?: string | null;
          title: string;
          note?: string;
          due_date?: string | null;
          priority?: "Low" | "Medium" | "High";
          completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          list_id?: string | null;
          title?: string;
          note?: string;
          due_date?: string | null;
          priority?: "Low" | "Medium" | "High";
          completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

let client: SupabaseClient<Database> | undefined;

export function createClient(): SupabaseClient<Database> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to the environment."
    );
  }

  if (!client) {
    client = createSupabaseClient<Database>(url, key, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true
      }
    });
  }

  return client;
}
