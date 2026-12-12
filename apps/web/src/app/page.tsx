import { SessionBar } from "@/components/session-bar";
import { getHealth } from "@/lib/health";

export const dynamic = "force-dynamic";

export default async function Home() {
  const health = await getHealth().catch(() => null);

  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-2xl font-semibold">DocChat</h1>
      <p className="mt-2 text-sm text-neutral-600">
        API: {health ? `${health.status}, db ${health.db}` : "unreachable"}
      </p>
      <SessionBar />
    </main>
  );
}
