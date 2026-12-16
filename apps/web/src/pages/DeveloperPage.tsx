import { useState, type FormEvent } from "react";
import { Link } from "wouter";
import { Copy, Plus, Terminal } from "lucide-react";
import {
  createApiKey,
  revokeApiKey,
  getListApiKeysQueryKey,
  useListApiKeys,
  useRevokeApiKey,
  type ApiKey,
} from "@business-shield/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";

const CODE_SAMPLES = [
  {
    lang: "cURL",
    code: `curl --fail-with-body https://YOUR_DOMAIN/api/websites/123/scans \\
  -H "Authorization: Bearer $BUSINESS_SHIELD_API_KEY" \\
  -H "Content-Type: application/json" \\
  --data '{}'`,
  },
  {
    lang: "Node.js",
    code: `const response = await fetch("https://YOUR_DOMAIN/api/websites/123/scans", {
  method: "POST",
  headers: {
    "Authorization": "Bearer " + process.env.BUSINESS_SHIELD_API_KEY,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({}),
});
if (!response.ok) throw new Error("Request failed: " + response.status);
const scan = await response.json();`,
  },
  {
    lang: "Python",
    code: `import os
import requests

response = requests.post(
    "https://YOUR_DOMAIN/api/websites/123/scans",
    headers={"Authorization": "Bearer " + os.environ["BUSINESS_SHIELD_API_KEY"]},
    json={},
    timeout=30,
)
response.raise_for_status()
scan = response.json()`,
  },
];

function KeySecret({ secret, close }: { secret: string; close: () => void }) {
  const [copyStatus, setCopyStatus] = useState("");
  async function copySecret() {
    setCopyStatus("");
    try {
      await navigator.clipboard.writeText(secret);
      setCopyStatus("Copied to clipboard.");
    } catch {
      setCopyStatus("Clipboard unavailable. Select and copy the key manually.");
    }
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>Save your API key</DialogTitle>
        <DialogDescription>
          Store this key in a secrets manager. You can only view the full key
          here, until you close this window.
        </DialogDescription>
      </DialogHeader>
      <textarea
        autoFocus
        aria-label="New API key"
        className="w-full resize-none rounded-md border bg-muted p-3 font-mono text-sm break-all"
        rows={4}
        readOnly
        value={secret}
        spellCheck={false}
        autoComplete="off"
        onFocus={(event) => event.target.select()}
      />
      <p role="status" className="text-sm">
        {copyStatus}
      </p>
      <DialogFooter>
        <Button variant="outline" onClick={close}>
          Done
        </Button>
        <Button onClick={copySecret}>
          <Copy /> Copy key
        </Button>
      </DialogFooter>
    </>
  );
}

function CreateKey() {
  const [open, setOpen] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const client = useQueryClient();

  function changeOpen(next: boolean) {
    if (pending) return;
    setOpen(next);
    setSecret(null);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const expiry = String(form.get("expiry") ?? "");
    if (!name) return setError("Enter a key name.");
    if (expiry && !(Date.parse(expiry) > Date.now()))
      return setError("Choose a future expiration time.");
    setError("");
    setPending(true);
    try {
      // Avoid retaining the one-time secret in the React Query mutation cache.
      const result = await createApiKey(
        {
          name,
          expiresAt: expiry ? new Date(expiry).toISOString() : undefined,
        },
        { cache: "no-store", signal: AbortSignal.timeout(30000) },
      );
      if (!result?.key) throw new Error("Missing key");
      setSecret(result.key);
    } catch {
      setError(
        "Couldn’t confirm creation. Check the key list before retrying. Revoke any key whose secret you didn’t receive.",
      );
    } finally {
      setPending(false);
      void client.invalidateQueries({ queryKey: getListApiKeysQueryKey() });
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus />
          Create API key
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        {secret ? (
          <KeySecret secret={secret} close={() => changeOpen(false)} />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Create API key</DialogTitle>
              <DialogDescription>
                Anyone with this key can read and change account data through
                the API. You can’t restrict it to one website or make it
                read-only.
              </DialogDescription>
            </DialogHeader>
            <form className="space-y-4" onSubmit={submit}>
              <div className="space-y-2">
                <Label htmlFor="key-name">Key name</Label>
                <Input
                  id="key-name"
                  maxLength={120}
                  name="name"
                  required
                  disabled={pending}
                  autoComplete="off"
                  placeholder="Production integration"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="key-expiry">
                  Expires at (optional, local time)
                </Label>
                <Input
                  id="key-expiry"
                  type="datetime-local"
                  name="expiry"
                  disabled={pending}
                  aria-describedby="key-expiry-description"
                  className="min-w-0 [color-scheme:dark]"
                />
                <p
                  id="key-expiry-description"
                  className="text-sm text-muted-foreground"
                >
                  Leave blank to keep the key valid until revoked.
                </p>
              </div>
              {error && (
                <p role="alert" className="text-sm">
                  {error}
                </p>
              )}
              <DialogFooter>
                <Button
                  type="button"
                  disabled={pending}
                  variant="ghost"
                  onClick={() => changeOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={pending}>
                  {pending ? "Creating…" : "Create key"}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function RevokeKey({ apiKey }: { apiKey: ApiKey }) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const { toast } = useToast();
  const revoke = useRevokeApiKey({
    mutation: {
      networkMode: "always",
      mutationFn: ({ id }) =>
        revokeApiKey(id, { signal: AbortSignal.timeout(30000) }),
      onSuccess: () => {
        setOpen(false);
        toast({ title: "API key revoked" });
      },
      onSettled: () => {
        void client.invalidateQueries({ queryKey: getListApiKeysQueryKey() });
      },
    },
  });

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!revoke.isPending) {
          revoke.reset();
          setOpen(next);
        }
      }}
    >
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label={`Revoke ${apiKey.name} (${apiKey.keyPrefix})`}
        >
          Revoke
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>Revoke this API key?</AlertDialogTitle>
          <AlertDialogDescription className="[overflow-wrap:anywhere]">
            Integrations using <strong>{apiKey.name}</strong> (
            {apiKey.keyPrefix}…) will lose access. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {revoke.isError && (
          <p role="alert" className="text-sm">
            Couldn’t confirm revocation. Refresh the list or try again.
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={revoke.isPending}>
            Cancel
          </AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={revoke.isPending}
            onClick={() => revoke.mutate({ id: apiKey.id })}
          >
            {revoke.isPending ? "Revoking…" : "Revoke key"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function KeyList() {
  const { data, isError, refetch } = useListApiKeys();
  if (isError)
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-3 text-sm"
      >
        Couldn’t load your API keys.
        <Button variant="outline" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  if (!data) return <p role="status">Loading keys…</p>;
  if (!data.length)
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        No API keys to manage.
      </p>
    );
  return (
    <ul className="divide-y">
      {data.map((key) => {
        const expired =
          key.expiresAt && new Date(key.expiresAt).getTime() <= Date.now();
        return (
          <li
            key={key.id}
            className="flex flex-wrap items-center justify-between gap-3 py-4"
          >
            <div className="min-w-0 space-y-1.5 text-sm [overflow-wrap:anywhere]">
              <p className="font-semibold">{key.name}</p>
              <div className="flex flex-wrap items-center gap-2">
                <code>{key.keyPrefix}…</code>
                <Badge variant="secondary">
                  {!key.isActive ? "Revoked" : expired ? "Expired" : "Active"}
                </Badge>
              </div>
              <p className="text-muted-foreground">
                Created {new Date(key.createdAt).toLocaleDateString()} ·{" "}
                {key.lastUsedAt
                  ? "Last used " + new Date(key.lastUsedAt).toLocaleString()
                  : "Never used"}
              </p>
              <p className="text-muted-foreground">
                {key.expiresAt
                  ? (expired ? "Expired " : "Expires ") +
                    new Date(key.expiresAt).toLocaleString()
                  : "No expiration"}
              </p>
            </div>
            {key.isActive && <RevokeKey apiKey={key} />}
          </li>
        );
      })}
    </ul>
  );
}

export function DeveloperPage() {
  const [sample, setSample] = useState(0);
  return (
    <AppLayout>
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 md:px-8">
        <PageHeader
          title="Developer portal"
          description="Manage credentials for server-side integrations."
          actions={<CreateKey />}
        />
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>API keys</h2>
            </CardTitle>
            <CardDescription>
              Keys act as your account on supported routes. Only a signed-in
              browser session can list, create or revoke keys. Keep secrets out
              of client code and version control.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <KeyList />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 className="flex items-center gap-2">
                <Terminal size={18} />
                Start a website scan
              </h2>
            </CardTitle>
            <CardDescription>
              Set <code className="break-all">BUSINESS_SHIELD_API_KEY</code> in
              your server environment. Replace YOUR_DOMAIN and 123 with your API
              host and website ID. A successful request starts a scan. Check its
              status with{" "}
              <code className="break-all">GET /api/scans/&#123;id&#125;</code>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              className="flex flex-wrap gap-1"
              role="group"
              aria-label="Code samples"
            >
              {CODE_SAMPLES.map(({ lang }, index) => (
                <Button
                  key={lang}
                  size="sm"
                  variant={sample === index ? "secondary" : "ghost"}
                  aria-pressed={sample === index}
                  onClick={() => setSample(index)}
                >
                  {lang}
                </Button>
              ))}
            </div>
            <pre
              tabIndex={0}
              aria-label={CODE_SAMPLES[sample].lang + " example"}
              className="overflow-x-auto rounded-md bg-muted p-4 text-xs leading-relaxed"
            >
              <code>{CODE_SAMPLES[sample].code}</code>
            </pre>
            <p className="text-sm text-muted-foreground">
              See{" "}
              <code className="break-all">packages/api-spec/openapi.yaml</code>{" "}
              in the repository for the API specification.
            </p>
            <div className="flex flex-wrap gap-4 text-sm underline underline-offset-4">
              <a href="/api/healthz" target="_blank" rel="noreferrer">
                API health check (new tab)
              </a>
              <Link href="/audit-logs">View audit log</Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
