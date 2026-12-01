import type { LucideIcon } from "lucide-react";

import {
  Activity,
  Network,
  BarChart3,
  Database,
  LayoutDashboard,
  RefreshCcw,
  Server,
  Settings,
  Workflow,
  FlaskConical,
  Clock3,
  Shield,
  Sparkles,
  DollarSign,
  Rocket,
  Cpu,
  Flame,
} from "lucide-react";


export interface NavigationItem {
  title: string;
  href?: string;
  icon: LucideIcon;

  children?: NavigationItem[];
}


export const navigation: NavigationItem[] = [

  {
    title: "Topology",
    href: "/dashboard/topology",
    icon: Network,
  },

  {
    title: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },


  {
    title: "Workers",
    href: "/workers",
    icon: Server,
  },


  {
    title: "Workflows",
    href: "/workflows",
    icon: Workflow,
  },


  {
    title: "Checkpoints",
    href: "/checkpoints",
    icon: Database,
  },

  {
    title: "Memory Matrix",
    href: "/dashboard/memory",
    icon: Cpu,
  },

  {
    title: "Recovery",
    href: "/recovery",
    icon: RefreshCcw,
  },

  {
    title: "Failure Lab",
    href: "/failure-lab",
    icon: Flame,
  },


  {
    title: "Telemetry",
    href: "/telemetry",
    icon: Activity,
  },


  {
    title: "Metrics",
    href: "/metrics",
    icon: BarChart3,
  },


  {
    title: "Experimental",
    icon: FlaskConical,

    children: [

      {
        title: "Time Travel",
        href: "/experimental/time-travel",
        icon: Clock3,
      },


      {
        title: "WASM Sandbox",
        href: "/experimental/wasm",
        icon: Shield,
      },


      {
        title: "Speculative Paths",
        href: "/experimental/speculative",
        icon: Sparkles,
      },


      {
        title: "FinOps",
        href: "/experimental/finops",
        icon: DollarSign,
      },

    ],
  },


  {
    title: "Installer",
    href: "/installer",
    icon: Rocket,
  },


  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
  },

];