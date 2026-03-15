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
  Settings2Icon,
  ShoppingCartIcon,
  SparklesIcon,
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
      <Sidebar collapsible="icon" variant="inset">
        <SidebarHeader className="border-b border-sidebar-border px-2 py-3">
          <div className="flex items-center gap-3 px-2">
            <div className="flex size-10 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
              <SparklesIcon aria-hidden="true" className="size-5" />
            </div>
            <span className="truncate text-sm font-semibold">{appName}</span>
          </div>
        </SidebarHeader>
        <SidebarContent className="py-3">
          {navigationGroups.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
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
        <SidebarFooter className="border-t border-sidebar-border px-2 py-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="h-auto justify-start gap-3 rounded-xl px-2 py-2 text-left"
              >
                <Avatar className="size-9">
                  <AvatarFallback>田中</AvatarFallback>
                </Avatar>
                <span className="truncate text-sm font-medium">田中 美咲</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="z-dropdown w-56">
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
      <SidebarInset className="main-transition min-h-svh">
        <div className="glass-panel sticky top-0 z-banner border-b border-border">
          <div className="mx-auto flex h-12 max-w-[1600px] items-center gap-3 px-4 md:px-6">
            <SidebarTrigger variant="outline" size="icon-sm" />
            <div className="flex flex-1 items-center justify-between gap-3 text-sm">
              <p className="text-muted-foreground">デモ版です。表示している情報はサンプルデータです。</p>
              <div className="hidden items-center gap-2 text-muted-foreground md:flex">
                <BellRingIcon aria-hidden="true" className="size-4" />
                <span>通知先: procurement@supplynote.example</span>
              </div>
            </div>
          </div>
        </div>
        <main className="pattern-grid flex-1 px-4 py-5 md:px-6 md:py-6">
          <div className="mx-auto flex min-h-full max-w-[1600px] flex-col">{children}</div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
