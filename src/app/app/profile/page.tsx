import { getCurrentUser } from "@/lib/auth";
import { ProfileClient } from "@/components/ProfileClient";

export default async function Profile() {
  const u = (await getCurrentUser())!;
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-2xl font-bold text-white">O meu perfil</h1>
      <ProfileClient name={u.name ?? ""} phone={u.phone ?? ""} email={u.email} marketing={u.marketingConsent} />
    </div>
  );
}
