import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ProfileClient } from "@/components/ProfileClient";
import { ReferralCard } from "@/components/ReferralCard";
import { ensureReferralCode, REFERRAL_BONUS } from "@/lib/growth";

export default async function Profile() {
  const u = (await getCurrentUser())!;
  const code = await ensureReferralCode(u.id);
  const [invited, rewarded] = await Promise.all([
    prisma.user.count({ where: { referredById: u.id } }),
    prisma.user.count({ where: { referredById: u.id, referralRewardedAt: { not: null } } }),
  ]);
  const link = `${process.env.APP_URL ?? "http://localhost:3000"}/register?ref=${code}`;
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-2xl font-bold text-white">Mon profil</h1>
      <ProfileClient name={u.name ?? ""} phone={u.phone ?? ""} email={u.email} marketing={u.marketingConsent} />
      <ReferralCard link={link} invited={invited} rewarded={rewarded} bonus={REFERRAL_BONUS} />
    </div>
  );
}
