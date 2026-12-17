import {
  Activity,
  Bell,
  ChartColumn,
  ClipboardList,
  FileSignature,
  FileText,
  Globe,
  Key,
  LayoutDashboard,
  Settings,
  Users,
} from "lucide-react";

export const navigation = [
  {
    label: "Workspace",
    items: [
      {
        label: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        keywords: ["home", "overview"],
      },
      {
        label: "Websites",
        href: "/websites",
        icon: Globe,
        keywords: ["sites", "domain", "url", "add website", "new site", "create"],
      },
      {
        label: "Monitoring",
        href: "/monitoring",
        icon: Activity,
        keywords: ["uptime", "schedule", "alerts"],
      },
      {
        label: "Reports",
        href: "/reports",
        icon: FileText,
        keywords: ["executive", "summary", "pdf"],
      },
      {
        label: "Policies",
        href: "/policies",
        icon: FileSignature,
        keywords: ["privacy", "gdpr", "terms", "legal"],
      },
      {
        label: "Alerts",
        href: "/alerts",
        icon: Bell,
        keywords: ["notifications", "warnings", "view alerts"],
      },
    ],
  },
  {
    label: "Tools",
    items: [
      {
        label: "Team roster",
        href: "/team",
        icon: Users,
        keywords: ["members", "contacts", "roles"],
      },
      {
        label: "Developer",
        href: "/developer",
        icon: Key,
        keywords: ["api keys", "developer portal", "integration", "sdk"],
      },
      {
        label: "Audit log",
        href: "/audit-logs",
        icon: ClipboardList,
        keywords: ["history", "events", "security"],
      },
    ],
  },
  {
    label: "Account",
    items: [
      {
        label: "Usage",
        href: "/billing",
        icon: ChartColumn,
        keywords: ["billing", "workspace usage", "platform", "counts"],
      },
      {
        label: "Settings",
        href: "/settings",
        icon: Settings,
        keywords: ["account", "profile", "preferences"],
      },
    ],
  },
];
