"use client";

import {
  Fragment,
  startTransition,
  useDeferredValue,
  useEffect,
  useEffectEvent,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  BarChart3Icon,
  BookOpenCheckIcon,
  CheckCheckIcon,
  ClipboardCheckIcon,
  FileDownIcon,
  InboxIcon,
  LightbulbIcon,
  PlusIcon,
  SaveIcon,
  SearchIcon,
  Trash2Icon,
  TrendingDownIcon,
  TrendingUpIcon,
  UserIcon,
} from "lucide-react";
import { useForm } from "react-hook-form";
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { z } from "zod";

import {
  accountSchema,
  accountState,
  type AccountState,
  type ActivityItem,
  type ApiErrorResponse,
  type ApiListResponse,
  type ApiSingleResponse,
  type DashboardSummary,
  formatCurrency,
  formatDateLabel,
  getInvoiceFilters,
  getPurchaseRequestFilters,
  invoiceLedgers,
  type InvoiceLedger,
  mergeStoredAccount,
  mergeStoredInvoices,
  mergeStoredPurchaseRequests,
  mergeStoredSettings,
  type PriceVarianceEvent,
  purchaseRequestCreateSchema,
  purchaseRequests,
  saveAccount,
  saveInvoices,
  savePurchaseRequests,
  saveSettings,
  settingsSchema,
  settingsState,
  type SettingsState,
  type PurchaseRequest,
  type ReorderSuggestion,
  varianceReasonUpdateSchema,
} from "@/lib/app-data";
import { PageHeader } from "@/components/page-header";
import {
  EmptyState,
  ErrorState,
  LoadingHeroCard,
  LoadingSummaryCards,
  LoadingChart,
  LoadingTable,
  LoadingActivityFeed,
} from "@/components/state-blocks";
import { StatusBadge } from "@/components/status-badge";
import { TablePagination } from "@/components/table-pagination";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

/* ─────────────────────── Types ─────────────────────── */

type PurchaseRequestDetail = PurchaseRequest & {
  invoice?: InvoiceLedger;
  varianceEvents: PriceVarianceEvent[];
};

type InvoiceDetail = InvoiceLedger & {
  purchaseRequest?: PurchaseRequest;
  varianceEvents: PriceVarianceEvent[];
};

export type RouteTarget =
  | { kind: "dashboard" }
  | { kind: "purchaseRequests" }
  | { kind: "purchaseRequestDetail"; id: string }
  | { kind: "invoices" }
  | { kind: "invoiceDetail"; id: string }
  | { kind: "reorder" }
  | { kind: "variance" }
  | { kind: "settings" }
  | { kind: "account" };

type AsyncState<T> = {
  data: T | null;
  status: "loading" | "ready" | "error";
  error: string;
  reload: () => void;
};

/* ─────────────────────── Utilities ─────────────────────── */

function buildQuery(params: Record<string, string | number | undefined>) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      searchParams.set(key, String(value));
    }
  });
  return searchParams.toString();
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "通信に失敗しました。時間をおいて再試行してください。";
}

async function requestSingle<T>(url: string, init?: RequestInit) {
  const response = await fetch(url, {
    ...init,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const payload = (await response.json()) as
    | ApiSingleResponse<T>
    | ApiErrorResponse;
  if (!response.ok || "error" in payload) {
    throw new Error(
      "error" in payload ? payload.error.message : "通信に失敗しました。"
    );
  }
  return payload.data;
}

async function requestList<T>(url: string) {
  const response = await fetch(url, { cache: "no-store" });
  const payload = (await response.json()) as
    | ApiListResponse<T>
    | ApiErrorResponse;
  if (!response.ok || "error" in payload) {
    throw new Error(
      "error" in payload ? payload.error.message : "通信に失敗しました。"
    );
  }
  return payload;
}

function useAsyncValue<T>(loader: () => Promise<T>, key: string): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const load = useEffectEvent(async () => {
    setStatus("loading");
    setError("");
    try {
      const nextData = await loader();
      setData(nextData);
      setStatus("ready");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setStatus("error");
    }
  });

  useEffect(() => {
    void load();
  }, [key, reloadKey]);

  return {
    data,
    status,
    error,
    reload: () => {
      setReloadKey((current) => current + 1);
    },
  };
}

/* ─────────────────────── Shared Components ─────────────────────── */

/** Section card wrapper — G4-38 spacing, G4-45 hover */
function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="p-6 pb-4">
        <CardTitle className="text-lg font-medium">{title}</CardTitle>
        {description ? (
          <CardDescription className="text-sm text-muted-foreground">
            {description}
          </CardDescription>
        ) : null}
      </CardHeader>
      <CardContent className="p-6 pt-0">{children}</CardContent>
    </Card>
  );
}

/** KPI metric card — G4-37 text-3xl font-bold for value, G4-38 p-6 */
function MetricCard({
  label,
  value,
  trend,
  trendPositive,
}: {
  label: string;
  value: string;
  trend: string;
  trendPositive?: boolean;
}) {
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-6 space-y-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-3xl font-bold">{value}</p>
        <div className="flex items-center gap-1">
          {trendPositive !== undefined ? (
            trendPositive ? (
              <TrendingUpIcon
                aria-hidden="true"
                className="h-3 w-3 text-emerald-600"
              />
            ) : (
              <TrendingDownIcon
                aria-hidden="true"
                className="h-3 w-3 text-muted-foreground"
              />
            )
          ) : null}
          <p className="text-xs text-muted-foreground">{trend}</p>
        </div>
      </CardContent>
    </Card>
  );
}

/** Activity feed for dashboard */
function ActivityFeed({ rows }: { rows: ActivityItem[] }) {
  return (
    <ScrollArea className="h-72 pr-4">
      <div className="space-y-4">
        {rows.map((activity) => (
          <div
            key={activity.id}
            className="flex items-start gap-4 rounded-lg border p-4 hover:bg-muted/30 transition-colors"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
              <UserIcon
                aria-hidden="true"
                className="h-4 w-4 text-primary"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{activity.actorName}</p>
              <p className="text-sm text-muted-foreground truncate">
                {activity.action}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xs text-muted-foreground">
                {activity.referenceNumber}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDateLabel(activity.occurredAt)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}

/* ═══════════════════════════════════════════════════════════
   1. DashboardScreen
   ═══════════════════════════════════════════════════════════ */

function DashboardScreen() {
  const [period, setPeriod] = useState("30");
  const [scope, setScope] = useState("全社");
  const router = useRouter();

  const summaryState = useAsyncValue(
    () => requestSingle<DashboardSummary>("/api/dashboard/summary"),
    "dashboard-summary"
  );
  const activityState = useAsyncValue(
    () => requestSingle<ActivityItem[]>("/api/dashboard/activities"),
    "dashboard-activities"
  );

  /* ---- Loading state (G4-41: multi-element skeleton) ---- */
  if (
    (summaryState.status === "loading" || activityState.status === "loading") &&
    !summaryState.data
  ) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="ダッシュボード"
          description="本日の発注、請求、価格差異をまとめて確認できます。"
          actions={
            <Button
              variant="default"
              size="default"
              onClick={() => router.push("/purchase-requests")}
              className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
            >
              承認待ちを開く
            </Button>
          }
        />
        <div className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
          <LoadingHeroCard />
          <LoadingActivityFeed />
        </div>
        <LoadingSummaryCards />
        <div className="grid gap-6 xl:grid-cols-2">
          <LoadingChart />
          <LoadingChart />
        </div>
      </div>
    );
  }

  /* ---- Error state (G4-42: Alert destructive + retry) ---- */
  if (summaryState.status === "error") {
    return (
      <ErrorState
        description={summaryState.error}
        onRetry={summaryState.reload}
      />
    );
  }

  /* ---- Empty state (G4-43: icon + heading + description + CTA) ---- */
  if (!summaryState.data || !activityState.data) {
    return (
      <EmptyState
        icon={BarChart3Icon}
        title="まだデータがありません"
        description="最初の発注または請求が登録されると、朝会用のダッシュボードが表示されます。"
        actionLabel="推奨発注を作成する"
        onAction={() => router.push("/reorder/new")}
      />
    );
  }

  const { hero, metrics, lineSeries: rawLineSeries, pieSeries } = summaryState.data;
  const lineSeries =
    scope === "全社"
      ? rawLineSeries
      : rawLineSeries.map((point) => ({
          label: point.label,
          渋谷本店: scope === "渋谷本店" ? point.渋谷本店 : 0,
          梅田東店: scope === "梅田東店" ? point.梅田東店 : 0,
          名駅南店: scope === "名駅南店" ? point.名駅南店 : 0,
        }));

  const pendingCount = metrics[0]?.value ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="ダッシュボード"
        description="本日の発注、請求、価格差異をまとめて確認できます。"
        actions={
          <Fragment>
            <Button
              variant="outline"
              size="default"
              onClick={() =>
                toast.success("朝会メモを保存しました", {
                  description: "メモはダウンロードから確認できます。",
                })
              }
              className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SaveIcon aria-hidden="true" className="h-4 w-4" />
              朝会メモを保存
            </Button>
            <Button
              variant="default"
              size="default"
              asChild
              className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Link href="/purchase-requests">承認待ちを開く</Link>
            </Button>
          </Fragment>
        }
      />

      {/* ---- Hero KPI + Activity ---- */}
      <div className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        {/* Hero card */}
        <Card className="bg-gradient-to-br from-primary/5 to-card">
          <CardContent className="p-6 space-y-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{hero.label}</p>
                <p className="mt-2 text-3xl font-bold">
                  {formatCurrency(hero.value)}円
                </p>
                <div className="mt-2 flex items-center gap-1">
                  <TrendingUpIcon
                    aria-hidden="true"
                    className="h-3 w-3 text-emerald-600"
                  />
                  <p className="text-sm text-muted-foreground">
                    {hero.trendLabel}
                  </p>
                </div>
              </div>
              <Tabs value={period} onValueChange={setPeriod} className="w-full max-w-xs">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="7">7日</TabsTrigger>
                  <TabsTrigger value="30">30日</TabsTrigger>
                  <TabsTrigger value="90">90日</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </CardContent>
        </Card>

        {/* Activity feed */}
        <SectionCard
          title="直近アクティビティ"
          description="直近5件の処理状況です。"
        >
          <ActivityFeed rows={activityState.data} />
        </SectionCard>
      </div>

      {/* ---- 4 metric cards ---- */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <MetricCard
            key={metric.label}
            label={metric.label}
            value={`${metric.value.toLocaleString("ja-JP")}${metric.suffix ?? ""}`}
            trend={metric.trendLabel}
            trendPositive={metric.trendLabel.includes("+")}
          />
        ))}
      </div>

      {/* ---- Charts + Guidance ---- */}
      <div className="grid gap-6 xl:grid-cols-2">
        {/* Line Chart */}
        <SectionCard
          title="店舗別差異推移"
          description="店舗単位で差異額の推移を確認できます。"
        >
          <div className="mb-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <Select value={scope} onValueChange={setScope}>
              <SelectTrigger className="w-full md:w-48 transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                <SelectValue placeholder="拠点を選択" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全社">全社</SelectItem>
                <SelectItem value="渋谷本店">渋谷本店</SelectItem>
                <SelectItem value="梅田東店">梅田東店</SelectItem>
                <SelectItem value="名駅南店">名駅南店</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              期間: {period}日 / 表示対象: {scope}
            </p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lineSeries}>
                <XAxis dataKey="label" className="text-xs" />
                <YAxis
                  tickFormatter={(value) =>
                    `${Math.round(value / 10000)}万`
                  }
                  className="text-xs"
                />
                <Tooltip
                  formatter={(value) => [
                    `${formatCurrency(Number(value ?? 0))}円`,
                    "差異額",
                  ]}
                />
                <Legend />
                <Line
                  dataKey="渋谷本店"
                  type="monotone"
                  stroke="var(--chart-1)"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  dataKey="梅田東店"
                  type="monotone"
                  stroke="var(--chart-2)"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  dataKey="名駅南店"
                  type="monotone"
                  stroke="var(--chart-3)"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        {/* Pie Chart + Guidance */}
        <div className="flex flex-col gap-6">
          <SectionCard
            title="差異原因の構成比"
            description="頻出する原因をすぐに確認できます。"
          >
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieSeries}
                    dataKey="value"
                    nameKey="label"
                    innerRadius={55}
                    outerRadius={85}
                  >
                    {pieSeries.map((entry, index) => (
                      <Cell
                        key={entry.label}
                        fill={
                          [
                            "var(--chart-1)",
                            "var(--chart-2)",
                            "var(--chart-3)",
                            "var(--chart-4)",
                          ][index % 4]
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [
                      `${Number(value ?? 0)}件`,
                      "発生件数",
                    ]}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </SectionCard>

          {/* Guidance card */}
          <Card className="hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <LightbulbIcon
                    aria-hidden="true"
                    className="h-5 w-5 text-primary"
                  />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-medium">
                    次に実行する作業
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    承認待ち{pendingCount}件を処理しましょう。差異の確認が完了すると、請求照合に進めます。
                  </p>
                  <Button
                    variant="default"
                    size="sm"
                    asChild
                    className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Link href="/purchase-requests">
                      <ClipboardCheckIcon
                        aria-hidden="true"
                        className="h-4 w-4"
                      />
                      承認センターを開く
                    </Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   2. PurchaseRequestsScreen
   ═══════════════════════════════════════════════════════════ */

function PurchaseRequestsScreen() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("すべて");
  const [reasonFilter, setReasonFilter] = useState("すべて");
  const [deliveryWindow, setDeliveryWindow] = useState("すべて");
  const [sortBy, setSortBy] = useState("requestedAt");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [commandOpen, setCommandOpen] = useState(false);
  const deferredSearch = useDeferredValue(search);

  const filtersState = useAsyncValue(
    () =>
      requestSingle<ReturnType<typeof getPurchaseRequestFilters>>(
        "/api/purchase-requests/filters"
      ),
    "purchase-request-filters"
  );

  const queryString = buildQuery({
    page: 1,
    per_page: 100,
    q: deferredSearch,
    status: statusFilter === "すべて" ? undefined : statusFilter,
    exception_reason: reasonFilter === "すべて" ? undefined : reasonFilter,
    delivery_window: deliveryWindow === "すべて" ? undefined : deliveryWindow,
    sort_by: sortBy,
    order,
  });

  const listState = useAsyncValue(
    () =>
      requestList<PurchaseRequest>(
        `/api/purchase-requests/search?${queryString}`
      ),
    queryString
  );

  /* ---- Loading ---- */
  if (listState.status === "loading" && !listState.data) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="発注受信一覧"
          description="未処理案件を検索し、優先順に処理へ送れます。"
          actions={
            <Button
              variant="default"
              size="default"
              asChild
              className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Link href="/reorder/new">推奨発注を作成</Link>
            </Button>
          }
        />
        <LoadingTable
          columns={["発注番号", "店舗", "仕入先", "品目", "金額", "状態"]}
        />
      </div>
    );
  }

  /* ---- Error ---- */
  if (listState.status === "error") {
    return (
      <ErrorState description={listState.error} onRetry={listState.reload} />
    );
  }

  const allRows = listState.data
    ? mergeStoredPurchaseRequests(listState.data.data)
    : [];
  const totalPages = Math.max(1, Math.ceil(allRows.length / 10));
  const currentPage = Math.min(page, totalPages);
  const pageRows = allRows.slice((currentPage - 1) * 10, currentPage * 10);

  async function markAsRead(requestId: string) {
    try {
      const updated = await requestSingle<PurchaseRequest>(
        `/api/purchase-requests/${requestId}/read-state`,
        {
          method: "PATCH",
          body: JSON.stringify({ readState: "確認済み" }),
        }
      );
      const nextRows = allRows.map((row) =>
        row.id === requestId ? updated : row
      );
      savePurchaseRequests(nextRows);
      toast.success("確認状態を更新しました", {
        description: "既読に変更されました。",
      });
      listState.reload();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  /* ---- Empty ---- */
  if (allRows.length === 0) {
    return (
      <EmptyState
        icon={InboxIcon}
        title="処理待ちの発注はありません"
        description="推奨発注を作成すると、ここで承認待ち案件を確認できます。"
        actionLabel="推奨発注を作成する"
        onAction={() => router.push("/reorder/new")}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="発注受信一覧"
        description="店舗と仕入先の状況を見ながら、未処理案件を優先順に処理できます。"
        actions={
          <Fragment>
            <Button
              variant="outline"
              size="default"
              onClick={() => setCommandOpen(true)}
              className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SearchIcon aria-hidden="true" className="h-4 w-4" />
              クイック検索
            </Button>
            <Button
              variant="default"
              size="default"
              asChild
              className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Link href="/reorder/new">
                <PlusIcon aria-hidden="true" className="h-4 w-4" />
                推奨発注を作成
              </Link>
            </Button>
          </Fragment>
        }
      />

      {/* Priority alert */}
      <Alert className="border-amber-200 bg-amber-50/80">
        <AlertTriangleIcon
          aria-hidden="true"
          className="h-4 w-4 text-amber-600"
        />
        <AlertTitle>優先確認</AlertTitle>
        <AlertDescription>
          承認待ち{" "}
          {allRows.filter((row) => row.status === "承認待ち").length}件 / 未読{" "}
          {allRows.filter((row) => row.readState === "未読").length}件
          があります。
        </AlertDescription>
      </Alert>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-4 md:grid-cols-6">
            <div className="md:col-span-2 space-y-2">
              <label className="text-sm font-medium">検索</label>
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="店舗名、仕入先名、品目名、発注番号で検索"
                className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">承認状態</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="すべて">すべて</SelectItem>
                  {filtersState.data?.statuses.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">例外理由</label>
              <Select value={reasonFilter} onValueChange={setReasonFilter}>
                <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="すべて">すべて</SelectItem>
                  {filtersState.data?.exceptionReasons.map((reason) => (
                    <SelectItem key={reason} value={reason}>
                      {reason}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">納品予定日</label>
              <Select
                value={deliveryWindow}
                onValueChange={setDeliveryWindow}
              >
                <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="すべて">すべて</SelectItem>
                  {filtersState.data?.deliveryWindows.map((window) => (
                    <SelectItem key={window} value={window}>
                      {window}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">並び替え</label>
              <Select
                value={`${sortBy}:${order}`}
                onValueChange={(value) => {
                  const [nextSortBy, nextOrder] = value.split(":");
                  setSortBy(nextSortBy);
                  setOrder(nextOrder === "asc" ? "asc" : "desc");
                }}
              >
                <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="requestedAt:desc">
                    受信時刻が新しい順
                  </SelectItem>
                  <SelectItem value="totalAmountYen:desc">
                    影響金額が大きい順
                  </SelectItem>
                  <SelectItem value="deliveryDate:asc">
                    納期が近い順
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="px-4 py-3">発注番号</TableHead>
              <TableHead className="px-4 py-3">店舗</TableHead>
              <TableHead className="px-4 py-3 hidden md:table-cell">
                仕入先
              </TableHead>
              <TableHead className="px-4 py-3 hidden lg:table-cell">
                品目
              </TableHead>
              <TableHead className="px-4 py-3 hidden md:table-cell">
                納品日
              </TableHead>
              <TableHead className="px-4 py-3 text-right">金額</TableHead>
              <TableHead className="px-4 py-3">状態</TableHead>
              <TableHead className="px-4 py-3 text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.map((row) => (
              <TableRow
                key={row.id}
                className="hover:bg-muted/50 transition-colors"
              >
                <TableCell className="px-4 py-3">
                  <Link
                    href={`/purchase-requests/${row.id}`}
                    className="font-medium text-primary hover:underline transition-colors focus-visible:ring-2 focus-visible:ring-ring rounded"
                  >
                    {row.requestNumber}
                  </Link>
                </TableCell>
                <TableCell className="px-4 py-3 text-sm">
                  {row.outletName}
                </TableCell>
                <TableCell className="px-4 py-3 text-sm hidden md:table-cell">
                  {row.supplierName}
                </TableCell>
                <TableCell className="px-4 py-3 text-sm hidden lg:table-cell">
                  {row.itemName}
                </TableCell>
                <TableCell className="px-4 py-3 text-sm hidden md:table-cell">
                  {row.deliveryDate}
                </TableCell>
                <TableCell className="px-4 py-3 text-sm text-right">
                  {formatCurrency(row.totalAmountYen)}円
                </TableCell>
                <TableCell className="px-4 py-3">
                  <div className="space-y-1">
                    <StatusBadge value={row.status} />
                    <p className="text-xs text-muted-foreground">
                      {row.exceptionReason}
                    </p>
                  </div>
                </TableCell>
                <TableCell className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      asChild
                      className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Link href={`/purchase-requests/${row.id}`}>
                        詳細
                      </Link>
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={row.readState === "確認済み"}
                      onClick={() => markAsRead(row.id)}
                      className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {row.readState === "確認済み"
                        ? "確認済み"
                        : "既読にする"}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <TablePagination
        page={currentPage}
        totalPages={totalPages}
        total={allRows.length}
        perPage={10}
        onPageChange={setPage}
      />

      {/* Command palette */}
      <CommandDialog
        open={commandOpen}
        onOpenChange={setCommandOpen}
        title="案件検索"
        description="発注番号または店舗名から案件を開きます。"
      >
        <Command>
          <CommandInput placeholder="発注番号または店舗名で検索" />
          <CommandList>
            <CommandEmpty>一致する案件がありません。</CommandEmpty>
            <CommandGroup heading="案件">
              {allRows.slice(0, 12).map((row) => (
                <CommandItem
                  key={row.id}
                  onSelect={() => {
                    setCommandOpen(false);
                    router.push(`/purchase-requests/${row.id}`);
                  }}
                >
                  <span>{row.requestNumber}</span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {row.outletName}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   3. PurchaseRequestDetailScreen
   ═══════════════════════════════════════════════════════════ */

function PurchaseRequestDetailScreen({ id }: { id: string }) {
  const router = useRouter();
  const [isApproving, setIsApproving] = useState(false);

  const form = useForm({
    resolver: zodResolver(
      z.object({ comment: z.string().min(2, "コメントを入力してください") })
    ),
    defaultValues: { comment: "" },
  });

  const detailState = useAsyncValue(async () => {
    const detail = await requestSingle<PurchaseRequestDetail>(
      `/api/purchase-requests/${id}`
    );
    const storedRows = mergeStoredPurchaseRequests(purchaseRequests);
    const storedRow = storedRows.find((row) => row.id === detail.id);
    return { ...detail, ...(storedRow ?? {}) };
  }, `purchase-request-${id}`);

  useEffect(() => {
    if (detailState.data) {
      form.reset({ comment: detailState.data.comment });
    }
  }, [detailState.data, form]);

  async function handleApprove() {
    setIsApproving(true);
    try {
      const values = form.getValues();
      const updated = await requestSingle<PurchaseRequest>(
        `/api/purchase-requests/${id}/approve`,
        {
          method: "POST",
          body: JSON.stringify({ comment: values.comment }),
        }
      );
      const nextRows = mergeStoredPurchaseRequests(purchaseRequests).filter(
        (row) => row.id !== id
      );
      savePurchaseRequests([updated, ...nextRows]);
      toast.success("処理を保存しました", {
        description: "承認が完了しました。",
      });
      detailState.reload();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsApproving(false);
    }
  }

  async function handleReject() {
    const values = form.getValues();
    if (values.comment.length < 10) {
      form.setError("comment", {
        message: "差戻し理由は10文字以上で入力してください",
      });
      return;
    }
    try {
      const updated = await requestSingle<PurchaseRequest>(
        `/api/purchase-requests/${id}/reject`,
        {
          method: "POST",
          body: JSON.stringify({ reason: values.comment }),
        }
      );
      const nextRows = mergeStoredPurchaseRequests(purchaseRequests).filter(
        (row) => row.id !== id
      );
      savePurchaseRequests([updated, ...nextRows]);
      toast.success("差戻しを保存しました", {
        description: "店舗担当者に通知されます。",
      });
      detailState.reload();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  /* ---- Loading (G4-41) ---- */
  if (detailState.status === "loading" && !detailState.data) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-8 w-48" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6 space-y-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-8 w-32" />
                <Skeleton className="h-3 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  /* ---- Error ---- */
  if (detailState.status === "error") {
    return (
      <ErrorState
        description={detailState.error}
        onRetry={detailState.reload}
      />
    );
  }

  /* ---- Empty ---- */
  if (!detailState.data) {
    return (
      <EmptyState
        title="案件が見つかりません"
        description="一覧へ戻って別の案件を選択してください。"
        actionLabel="一覧へ戻る"
        onAction={() => router.push("/purchase-requests")}
      />
    );
  }

  const detail = detailState.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="発注詳細"
        description="例外理由と差異を確認し、本部判断を記録できます。"
        breadcrumbs={[
          { href: "/", label: "ダッシュボード" },
          { href: "/purchase-requests", label: "発注受信一覧" },
          { label: detail.requestNumber },
        ]}
        actions={
          <Fragment>
            <StatusBadge value={detail.status} />
            <Button
              variant="outline"
              size="default"
              onClick={handleApprove}
              disabled={isApproving}
              className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
            >
              <CheckCheckIcon aria-hidden="true" className="h-4 w-4" />
              {isApproving ? "処理中..." : "承認する"}
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="destructive"
                  size="default"
                  className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                >
                  差戻す
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    本当に差戻しますか？
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    店舗へ確認を依頼します。理由は丁寧語で送信されます。
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>キャンセル</AlertDialogCancel>
                  <AlertDialogAction onClick={handleReject}>
                    差戻しを送信
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </Fragment>
        }
      />

      {/* Summary metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="店舗"
          value={detail.outletName}
          trend={detail.requestedBy}
        />
        <MetricCard
          label="仕入先"
          value={detail.supplierName}
          trend={detail.approvalPolicyName}
        />
        <MetricCard
          label="発注金額"
          value={`${formatCurrency(detail.totalAmountYen)}円`}
          trend={`差異率 ${detail.varianceRate}%`}
        />
        <MetricCard
          label="納品日"
          value={detail.deliveryDate}
          trend={`締切 ${formatDateLabel(detail.deadlineAt)}`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Comment form */}
        <SectionCard
          title="処理メモ"
          description="承認または差戻し時に同じコメントを残せます。"
        >
          <Form {...form}>
            <form className="space-y-4">
              <FormField
                control={form.control}
                name="comment"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-sm font-medium">
                      コメント
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="差異や例外理由について、確認結果を入力してください"
                        className="min-h-32 transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription className="text-xs text-muted-foreground">
                      承認時は2文字以上、差戻し時は10文字以上が必要です。
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>
        </SectionCard>

        {/* Related invoice */}
        <SectionCard
          title="関連請求"
          description="同じ案件に紐づく請求と差異イベントです。"
        >
          {detail.invoice ? (
            <div className="space-y-4">
              <div className="rounded-lg border p-4 bg-muted/30">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">
                      {detail.invoice.invoiceNumber}
                    </p>
                    <StatusBadge value={detail.invoice.matchStatus} />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Link href={`/invoices/${detail.invoice.id}`}>
                      請求照合詳細へ移動
                    </Link>
                  </Button>
                </div>
              </div>
              <ScrollArea className="h-48 pr-4">
                <div className="space-y-4">
                  {detail.varianceEvents.map((event) => (
                    <div
                      key={event.id}
                      className="rounded-lg border p-4 hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <p className="text-sm font-medium">
                          {event.varianceReasonName}
                        </p>
                        <StatusBadge value={event.actionStatus} />
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {event.memo}
                      </p>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="mb-4 rounded-full bg-muted p-4">
                <InboxIcon
                  aria-hidden="true"
                  className="h-8 w-8 text-muted-foreground"
                />
              </div>
              <h3 className="text-lg font-medium">関連する請求なし</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                請求が届き次第、ここに表示されます。
              </p>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   4. InvoicesScreen
   ═══════════════════════════════════════════════════════════ */

function InvoicesScreen() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("すべて");
  const [paymentWindow, setPaymentWindow] = useState("すべて");
  const [taxCategory, setTaxCategory] = useState("すべて");
  const [sortBy, setSortBy] = useState("invoiceDate");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const deferredSearch = useDeferredValue(search);

  const filtersState = useAsyncValue(
    () =>
      requestSingle<ReturnType<typeof getInvoiceFilters>>(
        "/api/invoices/filters"
      ),
    "invoice-filters"
  );

  const queryString = buildQuery({
    page: 1,
    per_page: 100,
    q: deferredSearch,
    status: statusFilter === "すべて" ? undefined : statusFilter,
    payment_window: paymentWindow === "すべて" ? undefined : paymentWindow,
    tax_category: taxCategory === "すべて" ? undefined : taxCategory,
    sort_by: sortBy,
    order,
  });

  const listState = useAsyncValue(
    () => requestList<InvoiceLedger>(`/api/invoices/search?${queryString}`),
    queryString
  );

  async function handleExport() {
    setIsExporting(true);
    try {
      const response = await requestSingle<{
        fileName: string;
        exportedCount: number;
      }>(`/api/invoices/export?${queryString}`);
      toast.success(`${response.exportedCount}件の請求データを準備しました`, {
        description: "ダウンロードの準備が完了しました。",
      });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsExporting(false);
    }
  }

  /* ---- Loading ---- */
  if (listState.status === "loading" && !listState.data) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="請求台帳一覧"
          description="未照合案件と支払期限を一覧で確認し、照合へ進めます。"
        />
        <LoadingTable
          columns={[
            "請求番号",
            "仕入先",
            "店舗",
            "請求日",
            "支払期日",
            "照合状態",
          ]}
        />
      </div>
    );
  }

  /* ---- Error ---- */
  if (listState.status === "error") {
    return (
      <ErrorState description={listState.error} onRetry={listState.reload} />
    );
  }

  const allRows = listState.data
    ? mergeStoredInvoices(listState.data.data)
    : [];
  const totalPages = Math.max(1, Math.ceil(allRows.length / 10));
  const currentPage = Math.min(page, totalPages);
  const pageRows = allRows.slice((currentPage - 1) * 10, currentPage * 10);

  /* ---- Empty ---- */
  if (allRows.length === 0) {
    return (
      <EmptyState
        icon={InboxIcon}
        title="請求はまだ届いていません"
        description="発注案件に請求が紐づくと、ここで照合待ち一覧を確認できます。"
        actionLabel="発注一覧へ移動する"
        onAction={() => router.push("/purchase-requests")}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="請求台帳一覧"
        description="未照合案件と支払期限を一覧で確認し、照合へ進めます。"
        actions={
          <Button
            variant="outline"
            size="default"
            onClick={handleExport}
            disabled={isExporting}
            className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
          >
            <FileDownIcon aria-hidden="true" className="h-4 w-4" />
            {isExporting ? "準備中..." : "エクスポート準備"}
          </Button>
        }
      />

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-4 md:grid-cols-6">
            <div className="md:col-span-2 space-y-2">
              <label className="text-sm font-medium">検索</label>
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="請求番号、仕入先名、店舗名、発注番号で検索"
                className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">照合状態</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="すべて">すべて</SelectItem>
                  {filtersState.data?.statuses.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">支払期限</label>
              <Select value={paymentWindow} onValueChange={setPaymentWindow}>
                <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="すべて">すべて</SelectItem>
                  {filtersState.data?.paymentWindows.map((window) => (
                    <SelectItem key={window} value={window}>
                      {window}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">税区分</label>
              <Select value={taxCategory} onValueChange={setTaxCategory}>
                <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="すべて">すべて</SelectItem>
                  {filtersState.data?.taxCategories.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">並び替え</label>
              <Select
                value={`${sortBy}:${order}`}
                onValueChange={(value) => {
                  const [nextSortBy, nextOrder] = value.split(":");
                  setSortBy(nextSortBy);
                  setOrder(nextOrder === "asc" ? "asc" : "desc");
                }}
              >
                <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="invoiceDate:desc">
                    請求日が新しい順
                  </SelectItem>
                  <SelectItem value="varianceAmountYen:desc">
                    差異額が大きい順
                  </SelectItem>
                  <SelectItem value="paymentDueDate:asc">
                    支払期日が近い順
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="px-4 py-3">請求番号</TableHead>
              <TableHead className="px-4 py-3">仕入先</TableHead>
              <TableHead className="px-4 py-3 hidden md:table-cell">
                店舗
              </TableHead>
              <TableHead className="px-4 py-3 hidden md:table-cell">
                請求日
              </TableHead>
              <TableHead className="px-4 py-3 hidden lg:table-cell">
                支払期日
              </TableHead>
              <TableHead className="px-4 py-3 text-right">差異額</TableHead>
              <TableHead className="px-4 py-3">照合状態</TableHead>
              <TableHead className="px-4 py-3 text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.map((row) => (
              <TableRow
                key={row.id}
                className="hover:bg-muted/50 transition-colors"
              >
                <TableCell className="px-4 py-3">
                  <Link
                    href={`/invoices/${row.id}`}
                    className="font-medium text-primary hover:underline transition-colors focus-visible:ring-2 focus-visible:ring-ring rounded"
                  >
                    {row.invoiceNumber}
                  </Link>
                </TableCell>
                <TableCell className="px-4 py-3 text-sm">
                  {row.supplierName}
                </TableCell>
                <TableCell className="px-4 py-3 text-sm hidden md:table-cell">
                  {row.outletName}
                </TableCell>
                <TableCell className="px-4 py-3 text-sm hidden md:table-cell">
                  {row.invoiceDate}
                </TableCell>
                <TableCell className="px-4 py-3 text-sm hidden lg:table-cell">
                  {row.paymentDueDate}
                </TableCell>
                <TableCell className="px-4 py-3 text-sm text-right">
                  {formatCurrency(row.varianceAmountYen)}円
                </TableCell>
                <TableCell className="px-4 py-3">
                  <div className="space-y-1">
                    <StatusBadge value={row.matchStatus} />
                    <p className="text-xs text-muted-foreground">
                      {row.taxCategory}
                    </p>
                  </div>
                </TableCell>
                <TableCell className="px-4 py-3 text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Link href={`/invoices/${row.id}`}>照合詳細</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <TablePagination
        page={currentPage}
        totalPages={totalPages}
        total={allRows.length}
        perPage={10}
        onPageChange={setPage}
      />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   5. InvoiceDetailScreen
   ═══════════════════════════════════════════════════════════ */

function InvoiceDetailScreen({ id }: { id: string }) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [isMatching, setIsMatching] = useState(false);

  const form = useForm({
    resolver: zodResolver(varianceReasonUpdateSchema),
    defaultValues: { varianceReasonId: "", memo: "" },
  });

  const detailState = useAsyncValue(async () => {
    const detail = await requestSingle<InvoiceDetail>(`/api/invoices/${id}`);
    const storedInvoice = mergeStoredInvoices(invoiceLedgers).find(
      (invoice) => invoice.id === detail.id
    );
    return { ...detail, ...(storedInvoice ?? {}) };
  }, `invoice-${id}`);

  useEffect(() => {
    if (detailState.data) {
      form.reset({
        varianceReasonId:
          detailState.data.varianceEvents[0]?.varianceReasonId ?? "",
        memo: detailState.data.note,
      });
    }
  }, [detailState.data, form]);

  async function handleSaveReason(
    values: z.infer<typeof varianceReasonUpdateSchema>
  ) {
    setIsSaving(true);
    try {
      const updated = await requestSingle<InvoiceLedger>(
        `/api/invoices/${id}/variance-reason`,
        {
          method: "PATCH",
          body: JSON.stringify(values),
        }
      );
      const nextRows = mergeStoredInvoices(invoiceLedgers).filter(
        (row) => row.id !== id
      );
      saveInvoices([updated, ...nextRows]);
      toast.success("差異理由を保存しました", {
        description: "照合の確定に進めます。",
      });
      detailState.reload();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleMatch() {
    setIsMatching(true);
    try {
      const updated = await requestSingle<InvoiceLedger>(
        `/api/invoices/${id}/match`,
        {
          method: "POST",
          body: JSON.stringify({
            matchStatus: "照合済み",
            note: form.getValues("memo"),
          }),
        }
      );
      const nextRows = mergeStoredInvoices(invoiceLedgers).filter(
        (row) => row.id !== id
      );
      saveInvoices([updated, ...nextRows]);
      toast.success("照合を完了しました", {
        description: "照合結果が記録されました。",
      });
      detailState.reload();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsMatching(false);
    }
  }

  /* ---- Loading ---- */
  if (detailState.status === "loading" && !detailState.data) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-8 w-48" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6 space-y-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-8 w-32" />
                <Skeleton className="h-3 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  /* ---- Error ---- */
  if (detailState.status === "error") {
    return (
      <ErrorState
        description={detailState.error}
        onRetry={detailState.reload}
      />
    );
  }

  /* ---- Empty ---- */
  if (!detailState.data) {
    return (
      <EmptyState
        title="請求が見つかりません"
        description="一覧へ戻って別の請求を選択してください。"
        actionLabel="一覧へ戻る"
        onAction={() => router.push("/invoices")}
      />
    );
  }

  const detail = detailState.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="請求照合詳細"
        description="請求内容と発注内容を確認し、差異理由を確定できます。"
        breadcrumbs={[
          { href: "/", label: "ダッシュボード" },
          { href: "/invoices", label: "請求台帳一覧" },
          { label: detail.invoiceNumber },
        ]}
        actions={
          <Fragment>
            <StatusBadge value={detail.matchStatus} />
            <Button
              variant="outline"
              size="default"
              onClick={handleMatch}
              disabled={isMatching}
              className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BookOpenCheckIcon aria-hidden="true" className="h-4 w-4" />
              {isMatching ? "処理中..." : "照合を確定"}
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="destructive"
                  size="default"
                  className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Trash2Icon aria-hidden="true" className="h-4 w-4" />
                  削除
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    本当に削除しますか？
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    この操作は取り消せません。照合履歴の確認後に実行してください。
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>キャンセル</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={async () => {
                      try {
                        await requestSingle<{ deleted: boolean }>(
                          `/api/invoices/${id}`,
                          { method: "DELETE" }
                        );
                        saveInvoices(
                          mergeStoredInvoices(invoiceLedgers).filter(
                            (row) => row.id !== id
                          )
                        );
                        toast.success("請求を削除しました", {
                          description: "一覧に戻ります。",
                        });
                        startTransition(() => router.push("/invoices"));
                      } catch (error) {
                        toast.error(getErrorMessage(error));
                      }
                    }}
                  >
                    削除する
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </Fragment>
        }
      />

      {/* Summary metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="請求金額"
          value={`${formatCurrency(detail.invoiceAmountYen)}円`}
          trend={`期待値 ${formatCurrency(detail.expectedAmountYen)}円`}
        />
        <MetricCard
          label="差異額"
          value={`${formatCurrency(detail.varianceAmountYen)}円`}
          trend={detail.taxCategory}
        />
        <MetricCard
          label="支払期日"
          value={detail.paymentDueDate}
          trend={detail.storageStatus}
        />
        <MetricCard
          label="関連発注"
          value={detail.requestNumber}
          trend={detail.supplierName}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Variance reason form */}
        <SectionCard
          title="差異理由の更新"
          description="照合前に原因分類と補足メモを更新できます。"
        >
          <Form {...form}>
            <form
              className="space-y-4"
              onSubmit={form.handleSubmit(handleSaveReason)}
            >
              <FormField
                control={form.control}
                name="varianceReasonId"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-sm font-medium">
                      差異理由
                    </FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                          <SelectValue placeholder="差異理由を選択" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {detail.varianceEvents.map((event) => (
                          <SelectItem
                            key={event.varianceReasonId}
                            value={event.varianceReasonId}
                          >
                            {event.varianceReasonName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="memo"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-sm font-medium">
                      補足メモ
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        className="min-h-32 transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                        placeholder="証憑確認の結果を入力してください"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription className="text-xs text-muted-foreground">
                      差異額が大きい場合は、再発防止策まで記入してください。
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                variant="default"
                size="default"
                disabled={isSaving}
                className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
              >
                <SaveIcon aria-hidden="true" className="h-4 w-4" />
                {isSaving ? "保存中..." : "差異理由を保存"}
              </Button>
            </form>
          </Form>
        </SectionCard>

        {/* Related items */}
        <SectionCard
          title="関連案件"
          description="発注と差異イベントを同じ画面で確認できます。"
        >
          <Tabs defaultValue="request" className="space-y-4">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="request">関連発注</TabsTrigger>
              <TabsTrigger value="events">差異イベント</TabsTrigger>
            </TabsList>
            <TabsContent value="request">
              {detail.purchaseRequest ? (
                <div className="space-y-4 rounded-lg border p-4">
                  <p className="text-sm font-medium">
                    {detail.purchaseRequest.requestNumber}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {detail.purchaseRequest.itemName}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Link
                      href={`/purchase-requests/${detail.purchaseRequest.id}`}
                    >
                      発注詳細を開く
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="mb-4 rounded-full bg-muted p-4">
                    <InboxIcon
                      aria-hidden="true"
                      className="h-8 w-8 text-muted-foreground"
                    />
                  </div>
                  <h3 className="text-lg font-medium">
                    関連発注が見つかりません
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    発注情報が紐づくと表示されます。
                  </p>
                </div>
              )}
            </TabsContent>
            <TabsContent value="events">
              <ScrollArea className="h-48 pr-4">
                <div className="space-y-4">
                  {detail.varianceEvents.map((event) => (
                    <div
                      key={event.id}
                      className="rounded-lg border p-4 hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <p className="text-sm font-medium">
                          {event.varianceReasonName}
                        </p>
                        <StatusBadge value={event.actionStatus} />
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {event.memo}
                      </p>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </SectionCard>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   6. ReorderScreen
   ═══════════════════════════════════════════════════════════ */

function ReorderScreen() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedSuggestionId, setSelectedSuggestionId] = useState("");

  const suggestionsState = useAsyncValue(
    () => requestList<ReorderSuggestion>("/api/reorder-suggestions"),
    "reorder-suggestions"
  );

  const form = useForm({
    resolver: zodResolver(purchaseRequestCreateSchema),
    defaultValues: {
      outletId: "",
      supplierId: "",
      itemName: "",
      quantity: 0,
      unit: "kg",
      totalAmountYen: 0,
      exceptionReason: "欠品対応",
      comment: "",
    },
  });

  useEffect(() => {
    if (suggestionsState.data?.data[0]) {
      const first = suggestionsState.data.data[0];
      form.reset({
        outletId: first.outletId,
        supplierId: first.supplierId,
        itemName: first.itemName,
        quantity: first.suggestedQuantity,
        unit: "kg",
        totalAmountYen: first.suggestedQuantity * first.unitPriceYen,
        exceptionReason: first.exceptionReasons[0],
        comment: first.note,
      });
    }
  }, [form, suggestionsState.data]);

  /* ---- Loading ---- */
  if (suggestionsState.status === "loading" && !suggestionsState.data) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="推奨発注作成"
          description="推奨数量を確認し、例外理由を添えて発注を送信できます。"
        />
        <LoadingTable
          columns={["品目", "店舗", "仕入先", "推奨数量", "安全在庫"]}
          rows={5}
        />
      </div>
    );
  }

  /* ---- Error ---- */
  if (suggestionsState.status === "error") {
    return (
      <ErrorState
        description={suggestionsState.error}
        onRetry={suggestionsState.reload}
      />
    );
  }

  const suggestions = suggestionsState.data?.data ?? [];

  /* ---- Empty ---- */
  if (suggestions.length === 0) {
    return (
      <EmptyState
        icon={InboxIcon}
        title="推奨発注はありません"
        description="販売実績が更新されると、ここで推奨数量を確認できます。"
        actionLabel="発注一覧へ戻る"
        onAction={() => router.push("/purchase-requests")}
      />
    );
  }

  const currentSuggestion =
    suggestions.find(
      (suggestion) => suggestion.id === selectedSuggestionId
    ) ?? suggestions[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="推奨発注作成"
        description="推奨数量を確認し、例外理由を添えて発注を送信できます。"
        breadcrumbs={[
          { href: "/", label: "ダッシュボード" },
          { href: "/purchase-requests", label: "発注受信一覧" },
          { label: "推奨発注作成" },
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Suggestions table */}
        <SectionCard
          title="推奨一覧"
          description="対象品目を切り替えて入力内容を更新できます。"
        >
          <div className="mb-4">
            <Select
              value={selectedSuggestionId || currentSuggestion.id}
              onValueChange={(value) => {
                setSelectedSuggestionId(value);
                const next = suggestions.find(
                  (suggestion) => suggestion.id === value
                );
                if (next) {
                  form.reset({
                    outletId: next.outletId,
                    supplierId: next.supplierId,
                    itemName: next.itemName,
                    quantity: next.suggestedQuantity,
                    unit: "kg",
                    totalAmountYen:
                      next.suggestedQuantity * next.unitPriceYen,
                    exceptionReason: next.exceptionReasons[0],
                    comment: next.note,
                  });
                }
              }}
            >
              <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                <SelectValue placeholder="推奨品目を選択" />
              </SelectTrigger>
              <SelectContent>
                {suggestions.map((suggestion) => (
                  <SelectItem key={suggestion.id} value={suggestion.id}>
                    {suggestion.itemName} / {suggestion.outletName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="px-4 py-3">品目</TableHead>
                  <TableHead className="px-4 py-3">店舗</TableHead>
                  <TableHead className="px-4 py-3 hidden md:table-cell">
                    仕入先
                  </TableHead>
                  <TableHead className="px-4 py-3 text-right">
                    推奨数量
                  </TableHead>
                  <TableHead className="px-4 py-3 text-right">
                    安全在庫
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {suggestions.map((suggestion) => (
                  <TableRow
                    key={suggestion.id}
                    className="hover:bg-muted/50 transition-colors"
                  >
                    <TableCell className="px-4 py-3 text-sm">
                      {suggestion.itemName}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm">
                      {suggestion.outletName}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm hidden md:table-cell">
                      {suggestion.supplierName}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm text-right">
                      {suggestion.suggestedQuantity}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm text-right">
                      {suggestion.safetyStock}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </SectionCard>

        {/* Order form */}
        <SectionCard
          title="発注フォーム"
          description="数量、例外理由、コメントを確認して送信します。"
        >
          <Form {...form}>
            <form
              className="space-y-4"
              onSubmit={form.handleSubmit(async (values) => {
                setIsSubmitting(true);
                try {
                  const created = await requestSingle<PurchaseRequest>(
                    "/api/purchase-requests",
                    {
                      method: "POST",
                      body: JSON.stringify(values),
                    }
                  );
                  savePurchaseRequests([
                    created,
                    ...mergeStoredPurchaseRequests(purchaseRequests),
                  ]);
                  toast.success(
                    "発注を送信しました。承認待ちに追加されました",
                    {
                      description: "発注一覧へ移動します。",
                    }
                  );
                  startTransition(() =>
                    router.push("/purchase-requests")
                  );
                } catch (error) {
                  toast.error(getErrorMessage(error));
                } finally {
                  setIsSubmitting(false);
                }
              })}
            >
              <FormField
                control={form.control}
                name="itemName"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-sm font-medium">
                      品目名
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="quantity"
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <FormLabel className="text-sm font-medium">
                        数量
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          value={field.value}
                          onChange={(event) =>
                            field.onChange(Number(event.target.value))
                          }
                          className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="totalAmountYen"
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <FormLabel className="text-sm font-medium">
                        見込金額
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          value={field.value}
                          onChange={(event) =>
                            field.onChange(Number(event.target.value))
                          }
                          className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="exceptionReason"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-sm font-medium">
                      例外理由
                    </FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                          <SelectValue placeholder="例外理由を選択" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {currentSuggestion.exceptionReasons.map((reason) => (
                          <SelectItem key={reason} value={reason}>
                            {reason}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="comment"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-sm font-medium">
                      コメント
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        className="min-h-32 transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription className="text-xs text-muted-foreground">
                      140文字以内で、数量調整の理由を記入してください。
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex flex-wrap gap-4">
                <Button
                  type="submit"
                  variant="default"
                  size="default"
                  disabled={isSubmitting}
                  className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ArrowRightIcon aria-hidden="true" className="h-4 w-4" />
                  {isSubmitting ? "送信中..." : "発注を送信"}
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="default"
                      className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      入力を破棄
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        入力内容を破棄しますか？
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        入力内容は削除されます。本当に閉じますか。
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>キャンセル</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => router.push("/purchase-requests")}
                      >
                        破棄して戻る
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </form>
          </Form>
        </SectionCard>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   7. VarianceScreen
   ═══════════════════════════════════════════════════════════ */

function VarianceScreen() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [outletFilter, setOutletFilter] = useState("すべて");
  const [reasonFilter, setReasonFilter] = useState("すべて");
  const [sortBy, setSortBy] = useState("varianceAmountYen");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const deferredSearch = useDeferredValue(search);

  const summaryState = useAsyncValue(
    () =>
      requestSingle<{
        totals: {
          eventCount: number;
          resolvedCount: number;
          totalVarianceYen: number;
        };
      }>("/api/variance/summary"),
    "variance-summary"
  );

  const queryString = buildQuery({
    page: 1,
    per_page: 100,
    q: deferredSearch,
    outlet_name: outletFilter === "すべて" ? undefined : outletFilter,
    reason_name: reasonFilter === "すべて" ? undefined : reasonFilter,
    sort_by: sortBy,
    order,
  });

  const listState = useAsyncValue(
    () =>
      requestList<PriceVarianceEvent>(`/api/variance/events?${queryString}`),
    queryString
  );

  /* ---- Loading ---- */
  if (
    (summaryState.status === "loading" || listState.status === "loading") &&
    !listState.data
  ) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="価格差異分析"
          description="差異を店舗、仕入先、原因別に分析できます。"
        />
        <LoadingSummaryCards />
        <LoadingTable
          columns={["発生日", "店舗", "仕入先", "品目", "差異額", "原因"]}
          rows={5}
        />
      </div>
    );
  }

  /* ---- Error ---- */
  if (summaryState.status === "error" || listState.status === "error") {
    return (
      <ErrorState
        description={summaryState.error || listState.error}
        onRetry={() => {
          summaryState.reload();
          listState.reload();
        }}
      />
    );
  }

  const allRows = listState.data?.data ?? [];
  const totalPages = Math.max(1, Math.ceil(allRows.length / 10));
  const currentPage = Math.min(page, totalPages);
  const pageRows = allRows.slice((currentPage - 1) * 10, currentPage * 10);
  const reasons = Array.from(
    new Set(allRows.map((row) => row.varianceReasonName))
  );
  const outlets = Array.from(new Set(allRows.map((row) => row.outletName)));
  const chartData = reasons.map((reason) => ({
    label: reason,
    value: allRows
      .filter((row) => row.varianceReasonName === reason)
      .reduce((sum, row) => sum + row.varianceAmountYen, 0),
  }));

  /* ---- Empty ---- */
  if (allRows.length === 0) {
    return (
      <EmptyState
        icon={BarChart3Icon}
        title="差異イベントはありません"
        description="請求照合が進むと、ここに差異分析データが表示されます。"
        actionLabel="請求台帳へ移動する"
        onAction={() => router.push("/invoices")}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="価格差異分析"
        description="店舗、仕入先、原因別に価格差異を分析し、改善行動へつなげます。"
        actions={
          <Button
            variant="outline"
            size="default"
            onClick={() =>
              toast.success("分析メモを保存しました", {
                description: "メモはダウンロードから確認できます。",
              })
            }
            className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
          >
            <SaveIcon aria-hidden="true" className="h-4 w-4" />
            分析メモを保存
          </Button>
        }
      />

      {/* Summary metrics */}
      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard
          label="差異イベント件数"
          value={`${summaryState.data?.totals.eventCount ?? 0}件`}
          trend="直近90日"
        />
        <MetricCard
          label="解消済み件数"
          value={`${summaryState.data?.totals.resolvedCount ?? 0}件`}
          trend="再発防止まで記録済み"
        />
        <MetricCard
          label="差異総額"
          value={`${formatCurrency(summaryState.data?.totals.totalVarianceYen ?? 0)}円`}
          trend="集計対象は一覧表示と同じ条件です"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Bar chart */}
        <SectionCard
          title="差異原因の内訳"
          description="原因別の差異総額です。"
        >
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="label" hide />
                <YAxis
                  tickFormatter={(value) =>
                    `${Math.round(value / 10000)}万`
                  }
                  className="text-xs"
                />
                <Tooltip
                  formatter={(value) => [
                    `${formatCurrency(Number(value ?? 0))}円`,
                    "差異額",
                  ]}
                />
                <Legend />
                <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell
                      key={entry.label}
                      fill={
                        [
                          "var(--chart-1)",
                          "var(--chart-2)",
                          "var(--chart-3)",
                          "var(--chart-4)",
                          "var(--chart-5)",
                        ][index % 5]
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        {/* Variance list */}
        <SectionCard
          title="差異一覧"
          description="検索、絞り込み、並び替えで原因を深掘りできます。"
        >
          <div className="mb-4 grid gap-4 md:grid-cols-4">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="品目名、仕入先名で検索"
              className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
            />
            <Select value={outletFilter} onValueChange={setOutletFilter}>
              <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="すべて">すべての店舗</SelectItem>
                {outlets.map((outlet) => (
                  <SelectItem key={outlet} value={outlet}>
                    {outlet}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={reasonFilter} onValueChange={setReasonFilter}>
              <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="すべて">すべての原因</SelectItem>
                {reasons.map((reason) => (
                  <SelectItem key={reason} value={reason}>
                    {reason}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={`${sortBy}:${order}`}
              onValueChange={(value) => {
                const [nextSortBy, nextOrder] = value.split(":");
                setSortBy(nextSortBy);
                setOrder(nextOrder === "asc" ? "asc" : "desc");
              }}
            >
              <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="varianceAmountYen:desc">
                  差異額が大きい順
                </SelectItem>
                <SelectItem value="varianceRate:desc">
                  差異率が高い順
                </SelectItem>
                <SelectItem value="occurredAt:desc">
                  発生日が新しい順
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="px-4 py-3">発生日</TableHead>
                  <TableHead className="px-4 py-3 hidden md:table-cell">
                    店舗
                  </TableHead>
                  <TableHead className="px-4 py-3 hidden lg:table-cell">
                    仕入先
                  </TableHead>
                  <TableHead className="px-4 py-3">品目</TableHead>
                  <TableHead className="px-4 py-3 text-right">
                    差異額
                  </TableHead>
                  <TableHead className="px-4 py-3">原因</TableHead>
                  <TableHead className="px-4 py-3 text-right">
                    操作
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="hover:bg-muted/50 transition-colors"
                  >
                    <TableCell className="px-4 py-3 text-sm">
                      {formatDateLabel(row.occurredAt)}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm hidden md:table-cell">
                      {row.outletName}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm hidden lg:table-cell">
                      {row.supplierName}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm">
                      {row.itemName}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm text-right">
                      {formatCurrency(row.varianceAmountYen)}円
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="space-y-1">
                        <StatusBadge value={row.actionStatus} />
                        <p className="text-xs text-muted-foreground">
                          {row.varianceReasonName}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        asChild
                        className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Link href={`/invoices/${row.invoiceId}`}>
                          請求を開く
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <TablePagination
            page={currentPage}
            totalPages={totalPages}
            total={allRows.length}
            perPage={10}
            onPageChange={setPage}
          />
        </SectionCard>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   8. SettingsScreen
   ═══════════════════════════════════════════════════════════ */

function SettingsScreen() {
  const [isSaving, setIsSaving] = useState(false);

  const settingsResource = useAsyncValue(
    () => requestSingle<SettingsState>("/api/settings"),
    "settings"
  );

  const form = useForm({
    resolver: zodResolver(settingsSchema),
    defaultValues: settingsState,
  });

  useEffect(() => {
    if (settingsResource.data) {
      form.reset(mergeStoredSettings(settingsResource.data));
    }
  }, [form, settingsResource.data]);

  /* ---- Loading ---- */
  if (settingsResource.status === "loading" && !settingsResource.data) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="設定"
          description="承認ルール、通知、税区分表示を更新できます。"
        />
        <Card>
          <CardContent className="p-6 space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-8 w-48" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  /* ---- Error ---- */
  if (settingsResource.status === "error") {
    return (
      <ErrorState
        description={settingsResource.error}
        onRetry={settingsResource.reload}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="設定"
        description="承認ルール、通知、税区分表示を更新できます。"
      />
      <SectionCard
        title="運用設定"
        description="承認閾値と通知条件をまとめて更新できます。"
      >
        <Form {...form}>
          <form
            className="space-y-6"
            onSubmit={form.handleSubmit(async (values) => {
              setIsSaving(true);
              try {
                const updated = await requestSingle<SettingsState>(
                  "/api/settings",
                  {
                    method: "PATCH",
                    body: JSON.stringify(values),
                  }
                );
                saveSettings(updated);
                toast.success("設定を保存しました", {
                  description: "変更内容が反映されました。",
                });
              } catch (error) {
                toast.error(getErrorMessage(error));
              } finally {
                setIsSaving(false);
              }
            })}
          >
            <Tabs defaultValue="approval" className="space-y-4">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="approval">承認ルール</TabsTrigger>
                <TabsTrigger value="notice">通知</TabsTrigger>
              </TabsList>
              <TabsContent value="approval" className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="approvalThresholdYen"
                    render={({ field }) => (
                      <FormItem className="space-y-2">
                        <FormLabel className="text-sm font-medium">
                          通常承認閾値
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            value={field.value}
                            onChange={(event) =>
                              field.onChange(Number(event.target.value))
                            }
                            className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="emergencyThresholdYen"
                    render={({ field }) => (
                      <FormItem className="space-y-2">
                        <FormLabel className="text-sm font-medium">
                          緊急承認閾値
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            value={field.value}
                            onChange={(event) =>
                              field.onChange(Number(event.target.value))
                            }
                            className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="taxDisplayMode"
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <FormLabel className="text-sm font-medium">
                        税区分表示
                      </FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="税込">税込</SelectItem>
                          <SelectItem value="税抜">税抜</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </TabsContent>
              <TabsContent value="notice" className="space-y-4">
                <FormField
                  control={form.control}
                  name="invoiceReminderWindow"
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <FormLabel className="text-sm font-medium">
                        請求リマインド
                      </FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger className="transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="3日以内">3日以内</SelectItem>
                          <SelectItem value="7日以内">7日以内</SelectItem>
                          <SelectItem value="14日以内">14日以内</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="digestEnabled"
                    render={({ field }) => (
                      <FormItem className="rounded-lg border p-4">
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <FormLabel className="text-sm font-medium">
                              日次ダイジェスト
                            </FormLabel>
                            <FormDescription className="text-xs text-muted-foreground">
                              毎朝の差異サマリーを配信します。
                            </FormDescription>
                          </div>
                          <FormControl>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                        </div>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="slackEnabled"
                    render={({ field }) => (
                      <FormItem className="rounded-lg border p-4">
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <FormLabel className="text-sm font-medium">
                              Slack 通知
                            </FormLabel>
                            <FormDescription className="text-xs text-muted-foreground">
                              承認待ち案件をSlackに送ります。
                            </FormDescription>
                          </div>
                          <FormControl>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                        </div>
                      </FormItem>
                    )}
                  />
                </div>
              </TabsContent>
            </Tabs>
            <Button
              type="submit"
              variant="default"
              size="default"
              disabled={isSaving}
              className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SaveIcon aria-hidden="true" className="h-4 w-4" />
              {isSaving ? "保存中..." : "設定を保存"}
            </Button>
          </form>
        </Form>
      </SectionCard>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   9. AccountScreen
   ═══════════════════════════════════════════════════════════ */

function AccountScreen() {
  const [isSaving, setIsSaving] = useState(false);

  const accountResource = useAsyncValue(
    () => requestSingle<AccountState>("/api/account"),
    "account"
  );

  const form = useForm({
    resolver: zodResolver(accountSchema),
    defaultValues: accountState,
  });

  useEffect(() => {
    if (accountResource.data) {
      form.reset(mergeStoredAccount(accountResource.data));
    }
  }, [accountResource.data, form]);

  /* ---- Loading ---- */
  if (accountResource.status === "loading" && !accountResource.data) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="アカウント"
          description="氏名、所属、通知先、ロールを更新できます。"
        />
        <Card>
          <CardContent className="p-6 space-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  /* ---- Error ---- */
  if (accountResource.status === "error") {
    return (
      <ErrorState
        description={accountResource.error}
        onRetry={accountResource.reload}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="アカウント"
        description="氏名、所属、通知先、ロールを更新できます。"
      />
      <SectionCard
        title="プロフィール"
        description="通知先と表示情報を管理できます。"
      >
        <Form {...form}>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit(async (values) => {
              setIsSaving(true);
              try {
                const updated = await requestSingle<AccountState>(
                  "/api/account",
                  {
                    method: "PATCH",
                    body: JSON.stringify(values),
                  }
                );
                saveAccount(updated);
                toast.success("アカウント情報を保存しました", {
                  description: "プロフィールが更新されました。",
                });
              } catch (error) {
                toast.error(getErrorMessage(error));
              } finally {
                setIsSaving(false);
              }
            })}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-sm font-medium">
                      氏名
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="team"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-sm font-medium">
                      所属
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-sm font-medium">
                      ロール
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="preferredOutlet"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-sm font-medium">
                      担当拠点
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-sm font-medium">
                      メールアドレス
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-sm font-medium">
                      電話番号
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <Button
              type="submit"
              variant="default"
              size="default"
              disabled={isSaving}
              className="transition-colors focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SaveIcon aria-hidden="true" className="h-4 w-4" />
              {isSaving ? "保存中..." : "アカウントを保存"}
            </Button>
          </form>
        </Form>
      </SectionCard>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   Route Router
   ═══════════════════════════════════════════════════════════ */

export function RouteScreen({ route }: { route: RouteTarget }) {
  switch (route.kind) {
    case "dashboard":
      return <DashboardScreen />;
    case "purchaseRequests":
      return <PurchaseRequestsScreen />;
    case "purchaseRequestDetail":
      return <PurchaseRequestDetailScreen id={route.id} />;
    case "invoices":
      return <InvoicesScreen />;
    case "invoiceDetail":
      return <InvoiceDetailScreen id={route.id} />;
    case "reorder":
      return <ReorderScreen />;
    case "variance":
      return <VarianceScreen />;
    case "settings":
      return <SettingsScreen />;
    case "account":
      return <AccountScreen />;
  }
}
