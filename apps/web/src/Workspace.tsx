import { lazy, useState, type ComponentType } from "react";
import { ClerkFailed, ClerkLoaded, ClerkLoading, ClerkProvider, Show, useUser } from "@clerk/react";
import { WorkspaceLoading, WorkspaceNotice } from "./components/WorkspaceStatus";
import { AuthPage } from "./components/AuthPage";
import { Brand } from "./components/Brand";
import { Link, Switch, Route, Redirect, useLocation } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useGetOnboardingStatus, getGetOnboardingStatusQueryKey } from "@business-shield/api-client-react";

const OnboardingPage = lazy(() => import("./pages/OnboardingPage").then(m => ({ default: m.OnboardingPage })));
const DashboardPage = lazy(() => import("./pages/DashboardPage").then(m => ({ default: m.DashboardPage })));
const WebsitesPage = lazy(() => import("./pages/WebsitesPage").then(m => ({ default: m.WebsitesPage })));
const WebsiteDetailPage = lazy(() => import("./pages/WebsiteDetailPage").then(m => ({ default: m.WebsiteDetailPage })));
const ScanDetailPage = lazy(() => import("./pages/ScanDetailPage").then(m => ({ default: m.ScanDetailPage })));
const MonitoringPage = lazy(() => import("./pages/MonitoringPage").then(m => ({ default: m.MonitoringPage })));
const ReportsPage = lazy(() => import("./pages/ReportsPage").then(m => ({ default: m.ReportsPage })));
const PoliciesPage = lazy(() => import("./pages/PoliciesPage").then(m => ({ default: m.PoliciesPage })));
const AlertsPage = lazy(() => import("./pages/AlertsPage").then(m => ({ default: m.AlertsPage })));
const TeamPage = lazy(() => import("./pages/TeamPage").then(m => ({ default: m.TeamPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then(m => ({ default: m.SettingsPage })));
const DeveloperPage = lazy(() => import("./pages/DeveloperPage").then(m => ({ default: m.DeveloperPage })));
const AuditLogsPage = lazy(() => import("./pages/AuditLogsPage").then(m => ({ default: m.AuditLogsPage })));
const BillingPage = lazy(() => import("./pages/BillingPage").then(m => ({ default: m.BillingPage })));

const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

const clerkAppearance = {
  cssLayerName: "clerk",
  options: { logoPlacement: "none" as const },
  variables: {
    colorPrimary: "#194734",
    colorPrimaryForeground: "#ffffff",
    colorForeground: "#1a2821",
    colorMutedForeground: "#56615b",
    colorDanger: "#a23929",
    colorBackground: "#ffffff",
    colorInput: "#ffffff",
    colorInputForeground: "#18271e",
    colorNeutral: "#283b30",
    fontFamily: '"DM Sans", system-ui, sans-serif',
    borderRadius: "0.55rem",
  },
};

const startSignIn = { title: "Welcome back", subtitle: "Sign in to your Foliowren workspace." };
const startSignUp = { title: "Create an account", subtitle: "Start checking your website with Foliowren." };
const localization = {
  signIn: { start: { ...startSignIn, titleCombined: startSignIn.title, subtitleCombined: startSignIn.subtitle } },
  signUp: { start: { ...startSignUp, titleCombined: startSignUp.title, subtitleCombined: startSignUp.subtitle } },
};

function OnboardingGate({ component: Component }: { component: ComponentType }) {
  const { data: status, isLoading, isError, refetch } = useGetOnboardingStatus({
    query: {
      queryKey: getGetOnboardingStatusQueryKey(),
      staleTime: 5 * 60 * 1000,
      retry: (failureCount, error) => failureCount < 3 && error?.status === 401,
      retryDelay: (attempt: number) => 800 * (attempt + 1),
      throwOnError: false,
    },
  });
  const queryClient = useQueryClient();

  if (isLoading) return <WorkspaceLoading />;

  if (isError) {
    return (
      <WorkspaceNotice title="Workspace unavailable" retry={() => void refetch()}>
        We could not load your profile. Check the API connection and try again.
      </WorkspaceNotice>
    );
  }

  if (!status?.completed) {
    return (
      <OnboardingPage
        onComplete={(organization) => {
          queryClient.setQueryData(getGetOnboardingStatusQueryKey(), { completed: true, organization });
        }}
      />
    );
  }

  return <Component />;
}

function ProtectedRoute({ component: Component }: { component: ComponentType }) {
  return (
    <>
      <Show when="signed-in">
        <OnboardingGate component={Component} />
      </Show>
      <Show when="signed-out">
        <Redirect to="/sign-in" />
      </Show>
    </>
  );
}

function AccountRoutes() {
  const [client] = useState(() => new QueryClient({
    defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
  }));

  return (
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <Toaster>
          <Switch>
            <Route path="/sign-in/*?"><AuthPage /></Route>
            <Route path="/sign-up/*?"><AuthPage register /></Route>
            <Route path="/dashboard" component={() => <ProtectedRoute component={DashboardPage} />} />
            <Route path="/websites" component={() => <ProtectedRoute component={WebsitesPage} />} />
            <Route path="/websites/:id" component={() => <ProtectedRoute component={WebsiteDetailPage} />} />
            <Route path="/websites/:id/scans/:scanId" component={() => <ProtectedRoute component={ScanDetailPage} />} />
            <Route path="/monitoring" component={() => <ProtectedRoute component={MonitoringPage} />} />
            <Route path="/reports" component={() => <ProtectedRoute component={ReportsPage} />} />
            <Route path="/policies" component={() => <ProtectedRoute component={PoliciesPage} />} />
            <Route path="/alerts" component={() => <ProtectedRoute component={AlertsPage} />} />
            <Route path="/team" component={() => <ProtectedRoute component={TeamPage} />} />
            <Route path="/settings" component={() => <ProtectedRoute component={SettingsPage} />} />
            <Route path="/developer" component={() => <ProtectedRoute component={DeveloperPage} />} />
            <Route path="/audit-logs" component={() => <ProtectedRoute component={AuditLogsPage} />} />
            <Route path="/billing" component={() => <ProtectedRoute component={BillingPage} />} />
            <Route>
              <main className="grid min-h-dvh place-content-center gap-6 px-6 text-center">
                <Link href="/"><Brand /></Link>
                <h1 className="font-serif text-4xl">We couldn’t find this page.</h1>
                <Link className="font-semibold text-primary underline" href="/">Return home</Link>
              </main>
            </Route>
          </Switch>
        </Toaster>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

function WorkspaceRoutes() {
  const { user } = useUser();
  // Switching accounts must discard the previous account's cache and notifications.
  return <AccountRoutes key={user?.id} />;
}

export default function Workspace({ home }: { home: boolean }) {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      appearance={clerkAppearance}
      localization={localization}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      {home ? (
        <Show when="signed-in"><Redirect to="/dashboard" /></Show>
      ) : (
        <>
          <ClerkLoading><WorkspaceLoading /></ClerkLoading>
          <ClerkFailed>
            <WorkspaceNotice title="Sign-in unavailable" retry={() => window.location.reload()}>
              We couldn’t connect to the sign-in service. Try again or explore the demo without an account.
            </WorkspaceNotice>
          </ClerkFailed>
          <ClerkLoaded><WorkspaceRoutes /></ClerkLoaded>
        </>
      )}
    </ClerkProvider>
  );
}
