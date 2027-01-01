import { notFound } from "next/navigation";
import { PopupTestHarness } from "@/components/omnvid/popup-test-harness";

export const dynamic = "force-dynamic";

export default function PopupTestPage() {
  if (process.env.OMNVID_E2E_TEST !== "1") notFound();
  return <PopupTestHarness />;
}
