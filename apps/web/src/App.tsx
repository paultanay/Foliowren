import { lazy, Suspense, useEffect } from "react";
import { Link, Route, Router, Switch } from "wouter";
import { LandingPage } from "./pages/LandingPage";

const Workspace = lazy(() => import("./Workspace"));
const DemoPage = lazy(() => import("./pages/DemoPage"));
const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const authEnabled = !!key && key !== "pk_test_xxx";

function PublicRoutes() {
  return (
    <Switch>
      <Route path="/"><LandingPage authEnabled={false} /></Route>
      <Route>
        <main className="min-h-screen bg-white p-10 text-slate-900">
          <h1 className="text-2xl font-bold">Workspace sign-in needs configuration</h1>
          <p className="my-4">Configure Clerk and the API to use account features. The sample is available without an account.</p>
          <Link className="underline" href="/demo">Explore the demo</Link>
        </main>
      </Route>
    </Switch>
  );
}

export default function App() {
  useEffect(() => { document.documentElement.classList.add("dark"); }, []);
  return (
    <Router base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <Suspense fallback={<p role="status" className="p-8">Loading BusinessShield…</p>}>
        <Switch>
          <Route path="/demo"><DemoPage authEnabled={authEnabled} /></Route>
          <Route>{authEnabled ? <Workspace /> : <PublicRoutes />}</Route>
        </Switch>
      </Suspense>
    </Router>
  );
}
