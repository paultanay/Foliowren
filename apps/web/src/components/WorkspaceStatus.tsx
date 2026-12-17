import type { ReactNode } from "react";
import { Link } from "wouter";
import { Brand } from "./Brand";
import { DemoLink } from "./PublicHeader";
import { Button } from "./ui/button";

export function WorkspaceLoading() {
  return (
    <div role="status" className="grid min-h-dvh place-content-center justify-items-center gap-4">
      <Brand />
      <span className="text-sm text-muted-foreground">Loading workspace…</span>
    </div>
  );
}

export function WorkspaceNotice({ title, children, retry }: {
  title: string;
  children: ReactNode;
  retry?: () => void;
}) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-lg content-center justify-items-start p-6">
      <Link href="/"><Brand /></Link>
      <div role="alert" className="my-8">
        <h1 className="font-serif text-4xl font-medium tracking-tight">{title}</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">{children}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        {retry && <Button variant="outline" size="lg" onClick={retry}>Try again</Button>}
        <DemoLink />
      </div>
    </main>
  );
}
