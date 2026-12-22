import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSessionUser, isAdminEmail } from "@/lib/auth/server";
import { financePeriod, getControlCenter } from "@/lib/admin/control-center";
import { getLatestRewards } from "@/lib/admin/latest-rewards";
import { ControlCenterView } from "@/components/admin/control-center-view";
export const metadata: Metadata = { title: "Control Center | Freearn", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function ControlCenterPage({ searchParams }: {
    searchParams?: Promise<{
        period?: string | string[];
    }>;
}) {
    const user = await getSessionUser();
    if (!user || !isAdminEmail(user.email))
        notFound();
    const period = financePeriod((await searchParams)?.period);
    const [result, latestRewards] = await Promise.all([getControlCenter(period), getLatestRewards()]);
    return <ControlCenterView result={result} period={period} latestRewards={latestRewards}/>;
}
