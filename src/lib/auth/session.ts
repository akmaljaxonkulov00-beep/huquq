import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export type AppRole = "student" | "admin";

export interface AuthenticatedContext {
  userId: string;
  email: string;
  fullName: string;
  role: AppRole;
  isSuspended: boolean;
}

export type AuthCheckResult =
  | { status: "unconfigured" }
  | { status: "unauthenticated" }
  | { status: "suspended"; userId: string }
  | { status: "ok"; user: AuthenticatedContext };

export async function getAuthenticatedContext(): Promise<AuthCheckResult> {
  if (!isSupabaseConfigured()) {
    return { status: "unconfigured" };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { status: "unconfigured" };

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { status: "unauthenticated" };
  }

  const [{ data: profile }, { data: roles }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, email, status")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("user_roles")
      .select("role, status")
      .eq("user_id", user.id)
      .eq("status", "active"),
  ]);

  if (profile?.status === "suspended" || profile?.status === "deleted") {
    return { status: "suspended", userId: user.id };
  }

  const hasAdminRole = (roles ?? []).some((r) => r.role === "admin");

  return {
    status: "ok",
    user: {
      userId: user.id,
      email: profile?.email || user.email || "",
      fullName:
        profile?.full_name ||
        (typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name
          : "") ||
        "Foydalanuvchi",
      role: hasAdminRole ? "admin" : "student",
      isSuspended: false,
    },
  };
}

export function assertResourceOwnership(
  resourceUserId: string | null | undefined,
  currentUser: AuthenticatedContext
): boolean {
  if (currentUser.role === "admin") return true;
  if (!resourceUserId) return false;
  return resourceUserId === currentUser.userId;
}
