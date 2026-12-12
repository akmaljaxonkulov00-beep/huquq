import { ProtectedLayoutShell } from "@/components/auth/auth-guard-view";
import { AdminClient } from "@/components/admin/admin-client";

export default function AdminPage() {
  return (
    <ProtectedLayoutShell requireAdmin>
      {() => <AdminClient />}
    </ProtectedLayoutShell>
  );
}
