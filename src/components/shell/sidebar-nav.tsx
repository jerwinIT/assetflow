"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { AssetsIcon, AssistantIcon, DashboardIcon, ImportIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

import { isActive, type NavIconName, type NavItem } from "./nav";

const icons: Record<NavIconName, typeof DashboardIcon> = {
  dashboard: DashboardIcon,
  assets: AssetsIcon,
  import: ImportIcon,
  assistant: AssistantIcon,
};

// The "Main" navigation, used in the desktop sidebar and inside the mobile drawer. The items come
// from the server as plain data; this component only marks the current page.
export function SidebarNav({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main">
      <ul className="flex flex-col gap-0.5">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = icons[item.icon];
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors duration-200 ease-brand",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint",
                  active
                    ? "bg-raised text-mint shadow-[inset_2px_0_0_var(--teal)]"
                    : "text-muted-foreground hover:bg-raised hover:text-foreground",
                )}
              >
                <Icon className={cn("size-4", active ? "text-mint" : "text-muted-foreground")} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
