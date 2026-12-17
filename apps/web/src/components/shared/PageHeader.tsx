import { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description?: string;
  children?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({ title, description, children, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 flex-[1_1_20rem] [overflow-wrap:anywhere]">
        <h1 className="font-serif text-4xl leading-tight font-medium tracking-tight text-foreground sm:text-[2.6rem]">{title}</h1>
        {description && (
          <p className="max-w-2xl text-[0.94rem] leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      {(actions || children) && (
        <div className="flex flex-wrap items-center gap-3">
          {actions || children}
        </div>
      )}
    </div>
  );
}
