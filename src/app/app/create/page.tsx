import { getCurrentUser } from "@/lib/auth";
import { PLANS, MODE_IDS, type ModeId, type PlanId } from "@/lib/plans";
import { Studio } from "@/components/Studio";
import { VerifyBanner } from "@/components/VerifyBanner";

export default async function Create({ searchParams }: { searchParams: { mode?: string } }) {
  const user = (await getCurrentUser())!;
  const mode = (MODE_IDS as string[]).includes(searchParams.mode ?? "") ? (searchParams.mode as ModeId) : "PRODUCT_TO_VIDEO";
  return (
    <div className="mx-auto max-w-6xl">
      {!user.emailVerified && <VerifyBanner />}
      <h1 className="mb-6 text-2xl font-bold text-white">Studio de création</h1>
      <Studio credits={user.credits} maxDuration={PLANS[user.plan as PlanId].maxDuration} maxVariants={Math.min(3, PLANS[user.plan as PlanId].concurrent)} verified={!!user.emailVerified && user.status === "ACTIVE"} initialMode={mode} />
    </div>
  );
}
