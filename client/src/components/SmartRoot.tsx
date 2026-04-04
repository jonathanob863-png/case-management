/**
 * SmartRoot — always renders the Landing page at "/".
 * Authenticated users see a "Go to Dashboard" button in the nav;
 * unauthenticated users see "Access Platform" / "Sign In".
 */
import Landing from "@/pages/Landing";

export default function SmartRoot() {
  return <Landing />;
}
