import { lazy, Suspense, useEffect } from "react";
import { Router, useLocation } from "wouter";
import { WorkspaceLoading, WorkspaceNotice } from "./components/WorkspaceStatus";
import { LandingPage } from "./pages/LandingPage";

const Workspace = lazy(() => import("./Workspace"));
const DemoPage = lazy(() => import("./pages/DemoPage"));
const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const authEnabled = !!key && key !== "pk_test_xxx";

function Routes() {
  const [path] = useLocation();
  const home = path === "/";
  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
  }, [path]);

  if (path === "/demo" || path === "/demo/") {
    return (
      <Suspense fallback={<WorkspaceLoading />}>
        <DemoPage authEnabled={authEnabled} />
      </Suspense>
    );
  }

  if (!authEnabled && !home) {
    return (
      <WorkspaceNotice title="Workspace sign-in needs configuration">
        Configure Clerk and the API to use account features. You can try the demo without an account.
      </WorkspaceNotice>
    );
  }

  // Keep the landing page interactive while Clerk checks for an existing session.
  return (
    <>
      {home && <LandingPage authEnabled={authEnabled} />}
      {authEnabled && (
        <Suspense fallback={home ? null : <WorkspaceLoading />}>
          <Workspace home={home} />
        </Suspense>
      )}
    </>
  );
}

export default function App() {
  return (
    <Router base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <Routes />
    </Router>
  );
}
