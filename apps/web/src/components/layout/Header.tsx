import { useUser, useClerk } from "@clerk/react";
import { ChartColumn, ChevronDown, LogOut, Search, Settings, User } from "lucide-react";
import { Link } from "wouter";
import { Brand } from "@/components/Brand";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MobileSidebar } from "./Sidebar";

export function Header({ onSearch }: { onSearch: () => void }) {
  const { user } = useUser();
  const { signOut } = useClerk();
  const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ K" : "Ctrl K";

  return (
    <header className="flex h-16 shrink-0 items-center gap-1 border-b bg-card px-2 sm:gap-3 sm:px-6 lg:px-8">
      <div className="mr-auto flex min-w-0 items-center gap-1 sm:gap-3 lg:hidden">
        <MobileSidebar />
        <Link href="/dashboard">
          <Brand />
        </Link>
      </div>
      <button
        aria-label="Search pages"
        aria-haspopup="dialog"
        onClick={onSearch}
        className="flex h-10 w-10 shrink-0 items-center justify-center gap-2.5 rounded-lg text-sm text-muted-foreground transition-colors hover:bg-muted sm:w-56 sm:border sm:bg-background sm:px-3 lg:mr-auto lg:w-72"
      >
        <Search size={17} aria-hidden="true" />
        <span className="hidden flex-1 text-left sm:block">Search pages</span>
        <kbd className="hidden rounded border bg-card px-1.5 py-0.5 font-sans text-xs sm:block">
          {shortcut}
        </kbd>
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button aria-label="Account menu" variant="ghost" className="shrink-0 gap-2 p-1">
            <Avatar className="h-8 w-8">
              <AvatarImage src={user?.imageUrl} alt="" />
              <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
                {user?.firstName?.charAt(0) || <User className="h-4 w-4" />}
              </AvatarFallback>
            </Avatar>
            <span className="hidden max-w-40 truncate md:block">
              {user?.firstName || "Account"}
            </span>
            <ChevronDown className="hidden text-muted-foreground md:block" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-60" align="end">
          <DropdownMenuLabel>
            <p className="truncate">{user?.fullName || user?.firstName || "Account"}</p>
            <p className="truncate text-xs font-normal text-muted-foreground">
              {user?.primaryEmailAddress?.emailAddress}
            </p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/settings" className="cursor-pointer">
              <Settings /> Settings
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/billing" className="cursor-pointer">
              <ChartColumn /> Workspace usage
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer text-destructive focus:text-destructive"
            onClick={() =>
              signOut({ redirectUrl: import.meta.env.BASE_URL.replace(/\/$/, "") || "/" })
            }
          >
            <LogOut /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
