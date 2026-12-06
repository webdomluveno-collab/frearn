import { receiveBitcoTasksTest } from "@/lib/providers/bitcotasks/qa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Test only. Explicit wrapper keeps Next's route context out of the config parameter.
export async function POST(request: Request) {
  return receiveBitcoTasksTest(request, {
    BITCOTASKS_QA_ORIGIN: process.env.BITCOTASKS_QA_ORIGIN,
    BITCOTASKS_QA_SECRET: process.env.BITCOTASKS_QA_SECRET,
    BITCOTASKS_QA_SUBID: process.env.BITCOTASKS_QA_SUBID,
  });
}
