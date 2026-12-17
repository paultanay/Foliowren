import { useState } from "react";
import { useUser, useClerk } from "@clerk/react";
import { Link } from "wouter";
import { ArrowRight, Bell, ChartColumn, Key, LogOut, ScrollText } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toaster";

const links = [
  {
    href: "/alerts",
    icon: Bell,
    label: "Alerts",
    detail: "Read scan results and workspace notifications.",
  },
  {
    href: "/developer",
    icon: Key,
    label: "API keys",
    detail: "Create or revoke credentials for integrations.",
  },
  {
    href: "/audit-logs",
    icon: ScrollText,
    label: "Audit log",
    detail: "Review recorded account activity.",
  },
  {
    href: "/billing",
    icon: ChartColumn,
    label: "Usage",
    detail: "See website, scan and report counts.",
  },
];

export function SettingsPage() {
  const { user, isLoaded } = useUser();
  const { openUserProfile, signOut } = useClerk();
  const { toast } = useToast();
  const [signingOut, setSigningOut] = useState(false);
  const email = user?.primaryEmailAddress;

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      toast({
        title: "Could not sign out",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Settings" description="Manage your account and workspace." />
        <div className="grid items-start gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="font-serif text-2xl font-medium">
                <h2>Account</h2>
              </CardTitle>
              <CardDescription>
                Your identity provider manages your profile and sign-in options.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {!isLoaded ? (
                <p role="status">Loading account…</p>
              ) : user ? (
                <>
                  <div className="border-y py-5 [overflow-wrap:anywhere]">
                    <p className="font-medium">
                      {user.fullName || user.username || "Your account"}
                    </p>
                    {email && <p className="text-sm text-muted-foreground">{email.emailAddress}</p>}
                    {email?.verification.status === "verified" && (
                      <p className="mt-2 text-xs font-medium text-primary">Email verified</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Button onClick={() => openUserProfile()}>Manage account</Button>
                    <Button variant="outline" disabled={signingOut} onClick={handleSignOut}>
                      <LogOut className="h-4 w-4" /> {signingOut ? "Signing out…" : "Sign out"}
                    </Button>
                  </div>
                </>
              ) : (
                <p role="alert">Account details are unavailable.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="font-serif text-2xl font-medium">
                <h2>Workspace</h2>
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {links.map(({ href, icon: Icon, label, detail }) => (
                <Link
                  key={href}
                  href={href}
                  className="group flex items-center gap-4 py-4 first:pt-0 last:pb-0 hover:text-primary"
                >
                  <Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
                  <span className="flex-1">
                    <span className="block text-sm font-semibold group-hover:underline">
                      {label}
                    </span>
                    <span className="block text-sm text-muted-foreground">{detail}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
