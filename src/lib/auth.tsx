import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session, User } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";
import type { AppRole } from "@/lib/domain";

export type RoleContext = {
  role: AppRole | null;
  instituteId: string | null;
  classroomId: string | null;
  fullName: string;
  email: string;
};

type AuthValue = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  roleContext: RoleContext | null;
  roleLoading: boolean;
  signOut: () => Promise<void>;
};

const AuthCtx = createContext<AuthValue>({
  user: null,
  session: null,
  loading: true,
  roleContext: null,
  roleLoading: true,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setLoading(false);
      if (event === "SIGNED_OUT") queryClient.clear();
      if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        queryClient.invalidateQueries();
      }
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, [queryClient]);

  const userId = session?.user.id ?? null;

  const { data: roleContext, isLoading: roleLoading } = useQuery({
    queryKey: ["role-context", userId],
    enabled: !!userId,
    queryFn: async (): Promise<RoleContext> => {
      const [{ data: roleRow }, { data: profile }] = await Promise.all([
        supabase
          .from("user_roles")
          .select("role, institute_id, classroom_id")
          .eq("user_id", userId!)
          .maybeSingle(),
        supabase.from("profiles").select("full_name, email").eq("id", userId!).maybeSingle(),
      ]);
      return {
        role: (roleRow?.role as AppRole | undefined) ?? null,
        instituteId: roleRow?.institute_id ?? null,
        classroomId: roleRow?.classroom_id ?? null,
        fullName: profile?.full_name ?? session?.user.email ?? "",
        email: profile?.email ?? session?.user.email ?? "",
      };
    },
  });

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
  };

  return (
    <AuthCtx.Provider
      value={{
        user: session?.user ?? null,
        session,
        loading,
        roleContext: roleContext ?? null,
        roleLoading: !!userId && roleLoading,
        signOut,
      }}
    >
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  return useContext(AuthCtx);
}
