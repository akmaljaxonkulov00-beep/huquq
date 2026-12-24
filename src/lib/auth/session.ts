import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export type AppRole = "student" | "admin";

const DEFAULT_BOOTSTRAP_ADMIN_EMAIL = "akmaljaxonkulov00@gmail.com";

function getConfiguredBootstrapAdminEmails(): Set<string> {
  const raw = process.env.INITIAL_ADMIN_EMAIL ?? DEFAULT_BOOTSTRAP_ADMIN_EMAIL;
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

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

  const adminEmails = getConfiguredBootstrapAdminEmails();
  const normalizedEmail = (user.email ?? "").trim().toLowerCase();
  const isBootstrapAdmin =
    Boolean(user.email_confirmed_at) &&
    Boolean(normalizedEmail) &&
    adminEmails.has(normalizedEmail);

  const dbAdmin = createSupabaseAdminClient();
  const readClient = dbAdmin ?? supabase;

  let [{ data: profile }, { data: roles }] = await Promise.all([
    readClient
      .from("profiles")
      .select("full_name, email, status")
      .eq("id", user.id)
      .maybeSingle(),
    readClient
      .from("user_roles")
      .select("role, status")
      .eq("user_id", user.id)
      .eq("status", "active"),
  ]);

  // Agar foydalanuvchi trigger yaratilishidan oldin ro'yxatdan o'tgan bo'lsa, profil qatorlarini yaratamiz
  if (dbAdmin && !profile) {
    const fallbackName =
      (typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : "") ||
      normalizedEmail.split("@")[0] ||
      "Foydalanuvchi";

    await Promise.all([
      dbAdmin.from("profiles").upsert(
        { id: user.id, email: user.email ?? "", full_name: fallbackName },
        { onConflict: "id", ignoreDuplicates: true }
      ),
      dbAdmin.from("user_roles").upsert(
        { user_id: user.id, role: "student", status: "active" },
        { onConflict: "user_id,role", ignoreDuplicates: true }
      ),
      dbAdmin.from("user_settings").upsert(
        { user_id: user.id },
        { onConflict: "user_id", ignoreDuplicates: true }
      ),
      dbAdmin.from("learning_profiles").upsert(
        { user_id: user.id },
        { onConflict: "user_id", ignoreDuplicates: true }
      ),
    ]);

    const res = await dbAdmin
      .from("profiles")
      .select("full_name, email, status")
      .eq("id", user.id)
      .maybeSingle();
    profile = res.data;
  }

  // Bootstrap admin email (Supabase Auth tomonidan tasdiqlangan email)
  if (isBootstrapAdmin && !(roles ?? []).some((r) => r.role === "admin")) {
    if (dbAdmin) {
      await dbAdmin.from("user_roles").upsert(
        { user_id: user.id, role: "admin", status: "active" },
        { onConflict: "user_id,role" }
      );
      const res = await dbAdmin
        .from("user_roles")
        .select("role, status")
        .eq("user_id", user.id)
        .eq("status", "active");
      roles = res.data;
    }
  }

  if (profile?.status === "suspended" || profile?.status === "deleted") {
    return { status: "suspended", userId: user.id };
  }

  const hasAdminRole =
    (roles ?? []).some((r) => r.role === "admin") || isBootstrapAdmin;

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
