"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BellRingIcon,
  CircleUserRoundIcon,
  FileChartColumnIncreasingIcon,
  FileSpreadsheetIcon,
  InboxIcon,
  LayoutDashboardIcon,
  PackageIcon,
  Settings2Icon,
  ShoppingCartIcon,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

const appName = "Supplynote Japan";

const navigationGroups = [
  {
    label: "本部モニタリング",
    items: [
      { href: "/", label: "ダッシュボード", icon: LayoutDashboardIcon },
      { href: "/variance", label: "価格差異分析", icon: FileChartColumnIncreasingIcon },
    ],
  },
  {
    label: "日次処理",
    items: [
      { href: "/purchase-requests", label: "発注受信一覧", icon: InboxIcon },
      { href: "/invoices", label: "請求台帳一覧", icon: FileSpreadsheetIcon },
      { href: "/reorder/new", label: "推奨発注作成", icon: ShoppingCartIcon },
    ],
  },
  {
    label: "個人設定",
    items: [
      { href: "/settings", label: "設定", icon: Settings2Icon },
      { href: "/account", label: "アカウント", icon: CircleUserRoundIcon },
    ],
  },
] as const;

function isCurrentPath(pathname: string, href: string) {
  if (href === "/") {
    return pathname === "/";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <SidebarProvider defaultOpen>
      <Sidebar collapsible="icon" variant="sidebar">
        <SidebarHeader className="border-b border-sidebar-border px-3 py-4">
          <div className="flex items-center gap-3 px-1">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <PackageIcon aria-hidden="true" className="size-5" />
            </div>
            <span className="truncate text-sm font-semibold text-sidebar-foreground">
              {appName}
            </span>
          </div>
        </SidebarHeader>
        <SidebarContent className="py-2">
          {navigationGroups.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel className="text-xs font-medium text-muted-foreground">
                {group.label}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => {
                    const Icon = item.icon;

                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          asChild
                          isActive={isCurrentPath(pathname, item.href)}
                          tooltip={item.label}
                          className="transition-colors"
                        >
                          <Link href={item.href}>
                            <Icon aria-hidden="true" />
                            <span>{item.label}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter className="border-t border-sidebar-border px-3 py-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="default"
                className="h-auto w-full justify-start gap-3 px-2 py-2 text-left transition-colors"
              >
                <Avatar className="size-8">
                  <AvatarFallback className="bg-primary/10 text-primary text-xs font-medium">
                    田中
                  </AvatarFallback>
                </Avatar>
                <span className="truncate text-sm font-medium">田中 美咲</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>ユーザーメニュー</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/account">アカウントを開く</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/settings">通知と承認ルール</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled>ログアウト</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-h-svh flex-1 min-w-0">
        <div className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur-sm supports-[backdrop-filter]:bg-background/80">
          <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-4 px-4 md:px-6">
            <SidebarTrigger variant="ghost" size="icon" />
            <div className="flex flex-1 items-center justify-between gap-4 text-sm">
              <p className="text-muted-foreground">
                デモ版です。表示している情報はサンプルデータです。
              </p>
              <div className="hidden items-center gap-2 text-muted-foreground md:flex">
                <BellRingIcon aria-hidden="true" className="size-4" />
                <span>通知先: procurement@supplynote.example</span>
              </div>
            </div>
          </div>
        </div>
        <main className="flex-1 px-4 py-6 md:px-6 md:py-8">
          <div className="mx-auto flex min-h-full max-w-[1400px] flex-col">
            {children}
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
