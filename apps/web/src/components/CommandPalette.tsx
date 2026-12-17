import { useEffect, useRef, useState } from "react";
import { Search, ArrowRight } from "lucide-react";
import { useLocation } from "wouter";
import { navigation } from "./layout/navigation";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

const pages = navigation.flatMap((group) => group.items);

function PageSearch({ onClose }: Pick<CommandPaletteProps, "onClose">) {
  const [, setLocation] = useLocation();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(0);
  const activeOption = useRef<HTMLLIElement>(null);
  const query = search.trim().toLowerCase();
  const matchesLabel = (label: string) => label.toLowerCase().includes(query);
  const results = [
    ...pages.filter(({ label }) => matchesLabel(label)),
    ...pages.filter(({ label, keywords }) => !matchesLabel(label) && keywords.some(matchesLabel)),
  ];

  useEffect(() => {
    activeOption.current?.scrollIntoView({ block: "nearest" });
  }, [selected, search]);

  function navigate(href: string) {
    setLocation(href);
    onClose();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!results.length || event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const offset = event.key === "ArrowDown" ? 1 : -1;
      setSelected((index) => (index + offset + results.length) % results.length);
    } else if (event.key === "Enter") {
      navigate(results[selected].href);
    }
  }

  return (
    <>
      <div className="flex items-center gap-3 border-b py-3.5 pl-4 pr-12">
        <Search size={17} className="text-muted-foreground" aria-hidden="true" />
        <input
          aria-label="Search pages"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls="page-results"
          aria-activedescendant={results.length ? `page-${selected}` : undefined}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setSelected(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search pages"
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
        />
      </div>
      {!results.length && (
        <p role="status" className="py-6 text-center text-sm text-muted-foreground">
          No matching pages.
        </p>
      )}
      <ul
        role="listbox"
        id="page-results"
        aria-label="Pages"
        className="max-h-[min(60dvh,26rem)] overflow-y-auto p-2 empty:p-0"
      >
        {results.map(({ label, href, icon: Icon }, index) => (
          <li
            key={href}
            ref={index === selected ? activeOption : undefined}
            id={`page-${index}`}
            role="option"
            aria-selected={index === selected}
            onMouseMove={() => setSelected(index)}
            onClick={() => navigate(href)}
            className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm aria-selected:bg-accent aria-selected:text-accent-foreground"
          >
            <Icon size={16} aria-hidden="true" /> {label}
            {index === selected && <ArrowRight size={15} aria-hidden="true" className="ml-auto" />}
          </li>
        ))}
      </ul>
      <div className="hidden gap-4 border-t px-4 py-3 text-xs text-muted-foreground sm:flex">
        <span>↑↓ Navigate</span>
        <span>↵ Select</span>
        <span>Esc Close</span>
      </div>
    </>
  );
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const previousFocus = useRef<HTMLElement | null>(null);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent
        className="gap-0 overflow-hidden p-0"
        aria-describedby={undefined}
        onOpenAutoFocus={() => {
          previousFocus.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          previousFocus.current?.focus();
        }}
      >
        <DialogTitle className="sr-only">Search pages</DialogTitle>
        <PageSearch onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}
