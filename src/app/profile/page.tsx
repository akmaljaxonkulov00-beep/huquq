import { ProtectedLayoutShell } from "@/components/auth/auth-guard-view";
import { ProfileClient } from "@/components/profile/profile-client";

export default function ProfilePage() {
  return (
    <ProtectedLayoutShell>
      {() => <ProfileClient />}
    </ProtectedLayoutShell>
  );
}
