import Workspace from "./workspace";
import { publicAccessConfigured, publicAccessEnabled } from "@/lib/access-mode";
import { publicQuotaLimits } from "@/lib/usage-limits";

export default function Home() {
  return <Workspace publicAccess={publicAccessEnabled()} publicConfigured={publicAccessConfigured()} quotaLimits={publicAccessEnabled() ? publicQuotaLimits() : { perAccount: 10, global: 30 }} />;
}
