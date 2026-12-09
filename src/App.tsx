import { useEffect } from "react";
import { useSettings } from "./services/settings";
import { ExplainHost } from "./ui/components/Explain";
import { useRoute } from "./ui/router";
import { CandidateScreen } from "./ui/screens/CandidateScreen";
import { InCallScreen } from "./ui/screens/InCallScreen";
import { JobScreen } from "./ui/screens/JobScreen";
import { JobsScreen } from "./ui/screens/JobsScreen";
import { SettingsScreen } from "./ui/screens/SettingsScreen";
import { SetupScreen } from "./ui/screens/SetupScreen";
import { isNative } from "./native";

function Screen() {
  const [page, id] = useRoute();
  const { setupDone } = useSettings();
  if ((isNative && !setupDone) || page === "setup") return <SetupScreen />;
  if (page === "job" && id) return <JobScreen key={id} jobId={id} />;
  if (page === "candidate" && id) return <CandidateScreen key={id} candidateId={id} />;
  if (page === "call" && id) return <InCallScreen key={id} callId={id} />;
  if (page === "settings") return <SettingsScreen />;
  return <JobsScreen />;
}

export function App() {
  const { dark } = useSettings();
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0b1714" : "#f4f6f3");
  }, [dark]);
  return (
    <>
      <Screen />
      <ExplainHost />
    </>
  );
}
