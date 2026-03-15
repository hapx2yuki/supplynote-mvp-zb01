import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { addDays, format, subDays } from "date-fns";
import { z } from "zod";

export const APP_NAME = "Supplynote Japan";
export const DEMO_STORAGE_KEY = "supplynote-japan-demo-store";
export const DEBOUNCE_MS = 200;

export type SortOrder = "asc" | "desc";
export type PurchaseRequestStatus = "未処理" | "承認待ち" | "差戻し" | "要確認" | "承認済み";
export type InvoiceMatchStatus = "未照合" | "差異あり" | "照合済み";
export type VarianceActionStatus = "要確認" | "進行中" | "解消済み" | "保留";
export type ReadState = "未読" | "確認済み";
export type TaxCategory = "軽減税率 8%" | "標準税率 10%" | "非課税";
export type StorageStatus = "適格請求書保存済み" | "確認待ち" | "原本回収中";

export interface Outlet {
  id: string;
  name: string;
  region: string;
  managerName: string;
  closeTime: string;
  address: string;
  phone: string;
  policyId: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactName: string;
  deliveryPolicy: string;
  invoiceFormat: string;
  region: string;
  phone: string;
  leadTimeHours: number;
}

export interface ApprovalPolicy {
  id: string;
  name: string;
  notificationText: string;
  thresholdLabel: string;
  thresholdAmountYen: number;
}

export interface VarianceReason {
  id: string;
  name: string;
  ownerRole: string;
  guidance: string;
}

export interface PurchaseRequest {
  id: string;
  requestNumber: string;
  outletId: string;
  outletName: string;
  supplierId: string;
  supplierName: string;
  itemName: string;
  status: PurchaseRequestStatus;
  priority: "高" | "中" | "低";
  requestedBy: string;
  requestedAt: string;
  deliveryDate: string;
  deadlineAt: string;
  quantity: number;
  unit: string;
  totalAmountYen: number;
  exceptionReason: string;
  comment: string;
  readState: ReadState;
  approvalPolicyId: string;
  approvalPolicyName: string;
  varianceRate: number;
  approvalOwner: string;
}

export interface InvoiceLedger {
  id: string;
  invoiceNumber: string;
  purchaseRequestId: string;
  requestNumber: string;
  outletName: string;
  supplierName: string;
  invoiceAmountYen: number;
  expectedAmountYen: number;
  varianceAmountYen: number;
  matchStatus: InvoiceMatchStatus;
  taxCategory: TaxCategory;
  storageStatus: StorageStatus;
  invoiceDate: string;
  paymentDueDate: string;
  note: string;
}

export interface PriceVarianceEvent {
  id: string;
  purchaseRequestId: string;
  invoiceId: string;
  outletName: string;
  supplierName: string;
  itemName: string;
  varianceAmountYen: number;
  varianceRate: number;
  varianceReasonId: string;
  varianceReasonName: string;
  ownerRole: string;
  actionStatus: VarianceActionStatus;
  occurredAt: string;
  memo: string;
}

export interface ReorderSuggestion {
  id: string;
  outletId: string;
  outletName: string;
  itemName: string;
  supplierId: string;
  supplierName: string;
  suggestedQuantity: number;
  currentStock: number;
  safetyStock: number;
  unitPriceYen: number;
  lastOrderDate: string;
  note: string;
  exceptionReasons: string[];
}

export interface ActivityItem {
  id: string;
  actorName: string;
  action: string;
  referenceNumber: string;
  occurredAt: string;
}

export interface SettingsState {
  approvalThresholdYen: number;
  emergencyThresholdYen: number;
  digestEnabled: boolean;
  slackEnabled: boolean;
  invoiceReminderWindow: "3日以内" | "7日以内" | "14日以内";
  taxDisplayMode: "税込" | "税抜";
}

export interface AccountState {
  id: string;
  name: string;
  team: string;
  role: string;
  email: string;
  phone: string;
  preferredOutlet: string;
}

export interface DashboardMetric {
  label: string;
  value: number;
  suffix?: string;
  trendLabel: string;
  sparkline: number[];
}

export interface DashboardSummary {
  hero: {
    label: string;
    value: number;
    trendLabel: string;
  };
  metrics: DashboardMetric[];
  lineSeries: Array<{
    label: string;
    渋谷本店: number;
    梅田東店: number;
    名駅南店: number;
  }>;
  pieSeries: Array<{
    label: string;
    value: number;
  }>;
}

export interface ListMeta {
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
}

export interface ApiListResponse<T> {
  data: T[];
  meta: ListMeta;
}

export interface ApiSingleResponse<T> {
  data: T;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
  };
}

export type ClientDemoStore = {
  purchaseRequests?: PurchaseRequest[];
  invoiceLedgers?: InvoiceLedger[];
  settings?: SettingsState;
  account?: AccountState;
};

type ListParams = {
  page: number;
  perPage: number;
  q: string;
  sortBy: string;
  order: SortOrder;
  status?: string;
  filters: Record<string, string>;
};

const people = [
  "田中美咲",
  "佐藤悠斗",
  "鈴木花音",
  "高橋拓海",
  "伊藤真央",
  "渡辺海斗",
  "山本結菜",
  "中村蒼",
  "小林優奈",
  "加藤蓮",
  "吉田彩花",
  "山田健太",
] as const;

const outletSeeds = [
  ["渋谷本店", "関東", "東京都渋谷区神南1-10-5", "03-6400-1101", "14:30"],
  ["新宿南口店", "関東", "東京都新宿区新宿4-2-18", "03-6400-1102", "14:15"],
  ["池袋西口店", "関東", "東京都豊島区西池袋1-8-6", "03-6400-1103", "14:00"],
  ["横浜みなと店", "関東", "神奈川県横浜市西区南幸2-9-1", "045-330-2101", "14:20"],
  ["梅田東店", "関西", "大阪府大阪市北区梅田2-4-9", "06-6450-2201", "14:10"],
  ["難波中央店", "関西", "大阪府大阪市中央区難波3-6-8", "06-6450-2202", "14:05"],
  ["京都烏丸店", "関西", "京都府京都市下京区四条通高倉西入立売西町76", "075-320-2301", "13:50"],
  ["神戸三宮店", "関西", "兵庫県神戸市中央区三宮町1-6-11", "078-220-2401", "13:45"],
  ["名駅南店", "中部", "愛知県名古屋市中村区名駅南1-16-21", "052-330-2501", "14:25"],
  ["博多駅前店", "九州", "福岡県福岡市博多区博多駅前2-3-14", "092-410-2601", "14:35"],
] as const;

const supplierSeeds = [
  ["みなと青果", "青果", "朝便 6時納品", "PDF請求書", "関東"],
  ["京浜フーズ", "加工食品", "午前便 9時納品", "電子請求書", "関東"],
  ["浪速水産", "鮮魚", "夕方便 17時納品", "PDF請求書", "関西"],
  ["北浜ミート", "精肉", "午前便 10時納品", "電子請求書", "関西"],
  ["東海グロサリー", "調味料", "週3回納品", "電子請求書", "中部"],
  ["九州ベジリンク", "青果", "朝便 5時納品", "紙請求書", "九州"],
  ["東京デイリー", "乳製品", "午前便 8時納品", "電子請求書", "関東"],
  ["関西ドリンクサービス", "飲料", "週2回納品", "電子請求書", "関西"],
  ["名古屋冷凍センター", "冷凍品", "午後便 15時納品", "PDF請求書", "中部"],
  ["博多鮮魚パートナーズ", "鮮魚", "夕方便 18時納品", "PDF請求書", "九州"],
  ["首都圏ベーカリー供給", "ベーカリー", "朝便 7時納品", "電子請求書", "関東"],
  ["和光酒販", "酒類", "週1回納品", "電子請求書", "関東"],
] as const;

const approvalPolicySeeds = [
  ["夕方便高額例外ルール", 80000, "夕方の高額発注は本部承認へ自動送信します。"],
  ["週末緊急補充ルール", 50000, "週末の緊急補充は即時に通知します。"],
  ["酒類追加承認ルール", 90000, "酒類の追加発注は経理確認を含めます。"],
  ["鮮魚差異再確認ルール", 70000, "鮮魚の価格差異が大きい場合に差戻します。"],
  ["乳製品短納期ルール", 60000, "短納期の乳製品は店長と本部で同時確認します。"],
  ["イベント対応ルール", 120000, "イベント起因の高額発注は購買責任者へ通知します。"],
  ["天候変動ルール", 65000, "天候要因の欠品対応を即時記録します。"],
  ["新規仕入先ルール", 100000, "新規仕入先は請求送付形式まで確認します。"],
  ["冷凍品追加発注ルール", 75000, "冷凍品の追加発注は在庫棚卸を条件にします。"],
  ["特売追随ルール", 55000, "販促起因の発注増分は理由入力を必須にします。"],
] as const;

const varianceReasonSeeds = [
  ["仕入先値上げ", "本部購買責任者"],
  ["代替納品", "店長"],
  ["緊急補充", "店長"],
  ["欠品対応", "本部購買責任者"],
  ["規格変更", "経理責任者"],
  ["税区分相違", "経理責任者"],
  ["単価入力漏れ", "店長"],
  ["配送費按分", "経理責任者"],
  ["キャンペーン反映遅延", "本部購買責任者"],
  ["数量修正漏れ", "店長"],
] as const;

const itemSeeds = [
  "サーモン切り落とし 2kg",
  "鶏もも肉 2kg",
  "国産キャベツ 10玉",
  "牛乳 1L 24本",
  "冷凍ポテト 5kg",
  "醤油 1.8L 6本",
  "レモンサワー缶 24本",
  "バゲット生地 20本",
  "真鯛フィレ 1.5kg",
  "玉ねぎ 20kg",
  "ヨーグルト 500g 12個",
  "生ハムスライス 1kg",
] as const;

const exceptionReasons = ["欠品対応", "臨時需要", "イベント対応", "仕入先要請", "週末補充"] as const;
const requestStatuses: PurchaseRequestStatus[] = ["承認待ち", "未処理", "差戻し", "要確認", "承認済み"];
const matchStatuses: InvoiceMatchStatus[] = ["未照合", "差異あり", "照合済み"];
const varianceStatuses: VarianceActionStatus[] = ["要確認", "進行中", "解消済み", "保留"];
const taxCategories: TaxCategory[] = ["軽減税率 8%", "標準税率 10%", "非課税"];
const storageStatuses: StorageStatus[] = ["適格請求書保存済み", "確認待ち", "原本回収中"];

const baseDate = new Date("2026-03-15T09:00:00+09:00");

function jstTimestamp(daysAgo: number, hour: number, minute: number) {
  const date = subDays(baseDate, daysAgo);
  date.setHours(hour, minute, 0, 0);
  return format(date, "yyyy-MM-dd'T'HH:mm:ssxxx");
}

function ymd(daysAgo: number) {
  return format(subDays(baseDate, daysAgo), "yyyy-MM-dd");
}

export const outlets: Outlet[] = outletSeeds.map((seed, index) => ({
  id: `outlet-${String(index + 1).padStart(2, "0")}`,
  name: seed[0],
  region: seed[1],
  address: seed[2],
  phone: seed[3],
  closeTime: seed[4],
  managerName: people[index],
  policyId: `policy-${String((index % approvalPolicySeeds.length) + 1).padStart(2, "0")}`,
}));

export const suppliers: Supplier[] = supplierSeeds.map((seed, index) => ({
  id: `supplier-${String(index + 1).padStart(2, "0")}`,
  name: seed[0],
  contactName: people[(index + 2) % people.length],
  deliveryPolicy: seed[2],
  invoiceFormat: seed[3],
  region: seed[4],
  phone: `03-55${index + 10}-44${index + 20}`,
  leadTimeHours: 12 + (index % 5) * 6,
}));

export const approvalPolicies: ApprovalPolicy[] = approvalPolicySeeds.map((seed, index) => ({
  id: `policy-${String(index + 1).padStart(2, "0")}`,
  name: seed[0],
  thresholdAmountYen: seed[1],
  thresholdLabel: `${seed[1].toLocaleString("ja-JP")}円以上`,
  notificationText: seed[2],
}));

export const varianceReasons: VarianceReason[] = varianceReasonSeeds.map((seed, index) => ({
  id: `variance-reason-${String(index + 1).padStart(2, "0")}`,
  name: seed[0],
  ownerRole: seed[1],
  guidance: `${seed[0]}が発生した場合は、証憑と差異理由を同じ案件に紐づけて残します。原因確認後に次回単価の見直し有無を記録します。`,
}));

export const purchaseRequests: PurchaseRequest[] = Array.from({ length: 24 }, (_, index) => {
  const outlet = outlets[index % outlets.length];
  const supplier = suppliers[index % suppliers.length];
  const policy = approvalPolicies[index % approvalPolicies.length];
  const status = requestStatuses[index % requestStatuses.length];
  const requestedAt = jstTimestamp(58 - index * 2, 8 + (index % 6), 10 + (index % 5) * 5);
  const deliveryDate = ymd(57 - index * 2);
  const deadlineAt = jstTimestamp(56 - index * 2, 14, 30 - (index % 3) * 5);
  const quantity = 4 + (index % 6) * 2;
  const unitPrice = 2800 + (index % 7) * 950;
  const totalAmountYen = quantity * unitPrice;

  return {
    id: `purchase-request-${String(index + 1).padStart(2, "0")}`,
    requestNumber: `PR-20260315-${String(index + 1).padStart(3, "0")}`,
    outletId: outlet.id,
    outletName: outlet.name,
    supplierId: supplier.id,
    supplierName: supplier.name,
    itemName: itemSeeds[index % itemSeeds.length],
    status,
    priority: index % 5 === 0 ? "高" : index % 3 === 0 ? "中" : "低",
    requestedBy: people[(index + 1) % people.length],
    requestedAt,
    deliveryDate,
    deadlineAt,
    quantity,
    unit: index % 3 === 0 ? "kg" : index % 3 === 1 ? "ケース" : "本",
    totalAmountYen,
    exceptionReason: exceptionReasons[index % exceptionReasons.length],
    comment:
      `${outlet.name}で週末需要が見込まれるため、通常より多めの数量で申請しています。仕入先からは代替提案も受けており、納品条件の確認が必要です。`,
    readState: index % 4 === 0 ? "未読" : "確認済み",
    approvalPolicyId: policy.id,
    approvalPolicyName: policy.name,
    varianceRate: Number((0.6 + (index % 8) * 0.45).toFixed(1)),
    approvalOwner: index % 2 === 0 ? "本部購買責任者" : "経理責任者",
  };
});

export const invoiceLedgers: InvoiceLedger[] = Array.from({ length: 28 }, (_, index) => {
  const request = purchaseRequests[index % purchaseRequests.length];
  const varianceAmountYen = (index % 6) * 3200;
  const invoiceAmountYen = request.totalAmountYen + varianceAmountYen;

  return {
    id: `invoice-${String(index + 1).padStart(2, "0")}`,
    invoiceNumber: `INV-202603-${String(index + 118).padStart(3, "0")}`,
    purchaseRequestId: request.id,
    requestNumber: request.requestNumber,
    outletName: request.outletName,
    supplierName: request.supplierName,
    invoiceAmountYen,
    expectedAmountYen: request.totalAmountYen,
    varianceAmountYen,
    matchStatus: matchStatuses[index % matchStatuses.length],
    taxCategory: taxCategories[index % taxCategories.length],
    storageStatus: storageStatuses[index % storageStatuses.length],
    invoiceDate: ymd(45 - index),
    paymentDueDate: format(addDays(subDays(baseDate, 45 - index), 14 + (index % 5)), "yyyy-MM-dd"),
    note:
      `${request.supplierName}からの請求内容です。単価差異がある場合は証憑を確認し、差異理由を更新してから照合を確定してください。`,
  };
});

export const priceVarianceEvents: PriceVarianceEvent[] = Array.from({ length: 28 }, (_, index) => {
  const request = purchaseRequests[index % purchaseRequests.length];
  const invoice = invoiceLedgers[index % invoiceLedgers.length];
  const reason = varianceReasons[index % varianceReasons.length];

  return {
    id: `variance-event-${String(index + 1).padStart(2, "0")}`,
    purchaseRequestId: request.id,
    invoiceId: invoice.id,
    outletName: request.outletName,
    supplierName: request.supplierName,
    itemName: request.itemName,
    varianceAmountYen: 3500 + (index % 7) * 4100,
    varianceRate: Number((1.1 + (index % 6) * 0.7).toFixed(1)),
    varianceReasonId: reason.id,
    varianceReasonName: reason.name,
    ownerRole: reason.ownerRole,
    actionStatus: varianceStatuses[index % varianceStatuses.length],
    occurredAt: jstTimestamp(60 - index * 2, 11 + (index % 5), 5 + (index % 4) * 10),
    memo:
      `${reason.name}が発生したため、${reason.ownerRole}が確認中です。次回発注に反映する条件も同じ案件で追跡できるように追記しています。`,
  };
});

export const reorderSuggestions: ReorderSuggestion[] = purchaseRequests.slice(0, 12).map((request, index) => ({
  id: `reorder-${String(index + 1).padStart(2, "0")}`,
  outletId: request.outletId,
  outletName: request.outletName,
  itemName: request.itemName,
  supplierId: request.supplierId,
  supplierName: request.supplierName,
  suggestedQuantity: 4 + (index % 5) * 2,
  currentStock: 1 + (index % 4),
  safetyStock: 3 + (index % 4),
  unitPriceYen: Math.round(request.totalAmountYen / request.quantity),
  lastOrderDate: ymd(8 + index),
  note:
    `${request.outletName}では直近3日で販売量が伸びています。欠品リスクを避けるため、提案数量と例外理由を確認して送信してください。`,
  exceptionReasons: [...exceptionReasons],
}));

export const activities: ActivityItem[] = [
  ["伊藤真央", "請求差異を更新しました", invoiceLedgers[2]?.invoiceNumber ?? ""],
  ["田中美咲", "発注を承認しました", purchaseRequests[0]?.requestNumber ?? ""],
  ["高橋拓海", "差戻し理由を送信しました", purchaseRequests[4]?.requestNumber ?? ""],
  ["山本結菜", "照合を完了しました", invoiceLedgers[6]?.invoiceNumber ?? ""],
  ["中村蒼", "例外理由を変更しました", purchaseRequests[9]?.requestNumber ?? ""],
  ["加藤蓮", "価格差異の担当者を更新しました", invoiceLedgers[9]?.invoiceNumber ?? ""],
].map((activity, index) => ({
  id: `activity-${String(index + 1).padStart(2, "0")}`,
  actorName: activity[0],
  action: activity[1],
  referenceNumber: activity[2],
  occurredAt: jstTimestamp(index, 10 + index, 15),
}));

export const settingsState: SettingsState = {
  approvalThresholdYen: 80000,
  emergencyThresholdYen: 50000,
  digestEnabled: true,
  slackEnabled: false,
  invoiceReminderWindow: "7日以内",
  taxDisplayMode: "税込",
};

export const accountState: AccountState = {
  id: "account-01",
  name: "田中 美咲",
  team: "本部購買",
  role: "本部購買責任者",
  email: "procurement@supplynote.example",
  phone: "090-1234-5678",
  preferredOutlet: "渋谷本店",
};

export function parseListParams(searchParams: URLSearchParams): ListParams {
  const page = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const perPage = Math.min(Number.parseInt(searchParams.get("per_page") ?? "10", 10), 100);

  const filters: Record<string, string> = {};
  for (const [key, value] of searchParams.entries()) {
    if (!["page", "per_page", "q", "sort_by", "order", "status"].includes(key)) {
      filters[key] = value;
    }
  }

  return {
    page: Number.isNaN(page) || page < 1 ? 1 : page,
    perPage: Number.isNaN(perPage) || perPage < 1 ? 10 : perPage,
    q: searchParams.get("q")?.trim() ?? "",
    sortBy: searchParams.get("sort_by") ?? "requestedAt",
    order: searchParams.get("order") === "asc" ? "asc" : "desc",
    status: searchParams.get("status") ?? undefined,
    filters,
  };
}

function matchesQuery(values: Array<string | number | undefined>, query: string) {
  if (!query) {
    return true;
  }

  const normalized = query.toLowerCase();
  return values.some((value) => String(value ?? "").toLowerCase().includes(normalized));
}

function sortCollection<T extends object>(rows: T[], sortBy: string, order: SortOrder) {
  const direction = order === "asc" ? 1 : -1;

  return [...rows].sort((leftRow, rightRow) => {
    const left = (leftRow as Record<string, unknown>)[sortBy];
    const right = (rightRow as Record<string, unknown>)[sortBy];

    if (typeof left === "number" && typeof right === "number") {
      return (left - right) * direction;
    }

    const leftValue = String(left ?? "");
    const rightValue = String(right ?? "");
    return leftValue.localeCompare(rightValue, "ja") * direction;
  });
}

function paginateCollection<T>(rows: T[], params: ListParams): ApiListResponse<T> {
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / params.perPage));
  const offset = (params.page - 1) * params.perPage;

  return {
    data: rows.slice(offset, offset + params.perPage),
    meta: {
      total,
      page: params.page,
      per_page: params.perPage,
      total_pages: totalPages,
    },
  };
}

export function getPurchaseRequestCollection(searchParams: URLSearchParams) {
  const params = parseListParams(searchParams);
  const filtered = purchaseRequests.filter((request) => {
    if (params.status && request.status !== params.status) {
      return false;
    }

    if (params.filters.delivery_window) {
      const deliveryDiff = Math.max(
        0,
        Math.ceil(
          (new Date(request.deliveryDate).getTime() - new Date(baseDate.toISOString()).getTime()) /
            (1000 * 60 * 60 * 24),
        ),
      );
      if (params.filters.delivery_window === "本日" && deliveryDiff !== 0) {
        return false;
      }
      if (params.filters.delivery_window === "明日" && deliveryDiff !== 1) {
        return false;
      }
      if (params.filters.delivery_window === "3日以内" && deliveryDiff > 3) {
        return false;
      }
    }

    if (params.filters.exception_reason && request.exceptionReason !== params.filters.exception_reason) {
      return false;
    }

    return matchesQuery(
      [request.outletName, request.supplierName, request.itemName, request.requestNumber],
      params.q,
    );
  });

  return paginateCollection(sortCollection(filtered, params.sortBy, params.order), params);
}

export function getInvoiceCollection(searchParams: URLSearchParams) {
  const params = parseListParams(searchParams);
  const filtered = invoiceLedgers.filter((invoice) => {
    if (params.status && invoice.matchStatus !== params.status) {
      return false;
    }

    if (params.filters.tax_category && invoice.taxCategory !== params.filters.tax_category) {
      return false;
    }

    if (params.filters.payment_window) {
      const diff = Math.max(
        0,
        Math.ceil(
          (new Date(invoice.paymentDueDate).getTime() - new Date(baseDate.toISOString()).getTime()) /
            (1000 * 60 * 60 * 24),
        ),
      );
      if (params.filters.payment_window === "3日以内" && diff > 3) {
        return false;
      }
      if (params.filters.payment_window === "7日以内" && diff > 7) {
        return false;
      }
      if (params.filters.payment_window === "期限超過" && diff > 0) {
        return false;
      }
    }

    return matchesQuery(
      [invoice.invoiceNumber, invoice.supplierName, invoice.outletName, invoice.requestNumber],
      params.q,
    );
  });

  return paginateCollection(sortCollection(filtered, params.sortBy, params.order), params);
}

export function getVarianceEventCollection(searchParams: URLSearchParams) {
  const params = parseListParams(searchParams);
  const filtered = priceVarianceEvents.filter((event) => {
    if (params.status && event.actionStatus !== params.status) {
      return false;
    }

    if (params.filters.outlet_name && event.outletName !== params.filters.outlet_name) {
      return false;
    }

    if (params.filters.reason_name && event.varianceReasonName !== params.filters.reason_name) {
      return false;
    }

    return matchesQuery([event.itemName, event.supplierName, event.outletName], params.q);
  });

  return paginateCollection(sortCollection(filtered, params.sortBy, params.order), params);
}

export function getPurchaseRequestStats() {
  return {
    total: purchaseRequests.length,
    pendingCount: purchaseRequests.filter((request) => request.status === "承認待ち").length,
    unreadCount: purchaseRequests.filter((request) => request.readState === "未読").length,
    amountTotal: purchaseRequests.reduce((sum, request) => sum + request.totalAmountYen, 0),
  };
}

export function getInvoiceStats() {
  return {
    total: invoiceLedgers.length,
    unmatchedCount: invoiceLedgers.filter((invoice) => invoice.matchStatus === "未照合").length,
    varianceCount: invoiceLedgers.filter((invoice) => invoice.matchStatus === "差異あり").length,
    invoiceTotal: invoiceLedgers.reduce((sum, invoice) => sum + invoice.invoiceAmountYen, 0),
  };
}

export function getPurchaseRequestFilters() {
  return {
    statuses: ["未処理", "承認待ち", "差戻し", "要確認", "承認済み"],
    deliveryWindows: ["本日", "明日", "3日以内"],
    exceptionReasons: [...exceptionReasons],
  };
}

export function getInvoiceFilters() {
  return {
    statuses: ["未照合", "差異あり", "照合済み"],
    paymentWindows: ["3日以内", "7日以内", "期限超過"],
    taxCategories: [...taxCategories],
  };
}

export function getVarianceReasons() {
  return varianceReasons.map((reason) => ({
    id: reason.id,
    name: reason.name,
    ownerRole: reason.ownerRole,
  }));
}

export function getDashboardSummary(): DashboardSummary {
  const resolvedEvents = priceVarianceEvents.filter((event) => event.actionStatus === "解消済み");
  const heroValue = resolvedEvents.reduce((sum, event) => sum + event.varianceAmountYen, 0);

  const lineSeries = ["6週前", "5週前", "4週前", "3週前", "2週前", "今週"].map((label, index) => ({
    label,
    渋谷本店: 85000 + index * 4000,
    梅田東店: 61000 + index * 3500,
    名駅南店: 47000 + index * 2500,
  }));

  const pieBuckets = getVarianceReasons()
    .slice(0, 4)
    .map((reason, index) => ({
      label: reason.name,
      value: 5 + index * 3,
    }));

  return {
    hero: {
      label: "今週の価格差異削減額",
      value: heroValue,
      trendLabel: "前週比 +12.4%",
    },
    metrics: [
      {
        label: "承認滞留件数",
        value: purchaseRequests.filter((request) => request.status === "承認待ち").length,
        trendLabel: "7日前比 -2件",
        sparkline: [11, 10, 10, 9, 8, 8, 7],
      },
      {
        label: "未照合請求件数",
        value: invoiceLedgers.filter((invoice) => invoice.matchStatus === "未照合").length,
        trendLabel: "前週同曜日比 -1件",
        sparkline: [9, 9, 8, 8, 7, 7, 6],
      },
      {
        label: "当日発注総額",
        value: purchaseRequests.slice(0, 8).reduce((sum, request) => sum + request.totalAmountYen, 0),
        suffix: "円",
        trendLabel: "前営業日比 +8.3%",
        sparkline: [320000, 340000, 360000, 378000, 392000, 401000, 426000],
      },
      {
        label: "平均差異率",
        value: Number(
          (
            priceVarianceEvents.reduce((sum, event) => sum + event.varianceRate, 0) /
            priceVarianceEvents.length
          ).toFixed(1),
        ),
        suffix: "%",
        trendLabel: "前期比 -0.6pt",
        sparkline: [4.8, 4.4, 4.2, 4.0, 3.8, 3.6, 3.4],
      },
    ],
    lineSeries,
    pieSeries: pieBuckets,
  };
}

export function getVarianceTrend() {
  return getDashboardSummary().lineSeries;
}

export function getVarianceSummary() {
  return {
    totals: {
      eventCount: priceVarianceEvents.length,
      resolvedCount: priceVarianceEvents.filter((event) => event.actionStatus === "解消済み").length,
      totalVarianceYen: priceVarianceEvents.reduce((sum, event) => sum + event.varianceAmountYen, 0),
    },
    topReasons: getVarianceReasons().slice(0, 5),
  };
}

export function getActivityFeed() {
  return [...activities].sort((left, right) => right.occurredAt.localeCompare(left.occurredAt)).slice(0, 5);
}

export function findPurchaseRequest(id: string) {
  return purchaseRequests.find((request) => request.id === id);
}

export function findInvoice(id: string) {
  return invoiceLedgers.find((invoice) => invoice.id === id);
}

export function getRelatedVarianceEvents(purchaseRequestId: string) {
  return priceVarianceEvents.filter((event) => event.purchaseRequestId === purchaseRequestId);
}

export function getRelatedInvoice(purchaseRequestId: string) {
  return invoiceLedgers.find((invoice) => invoice.purchaseRequestId === purchaseRequestId);
}

export function getRelatedPurchaseRequest(invoiceId: string) {
  const invoice = findInvoice(invoiceId);
  return invoice ? findPurchaseRequest(invoice.purchaseRequestId) : undefined;
}

export const purchaseRequestCreateSchema = z.object({
  outletId: z.string().min(1, "店舗を選択してください"),
  supplierId: z.string().min(1, "仕入先を選択してください"),
  itemName: z.string().min(2, "品目名を入力してください"),
  quantity: z.number().min(1, "数量は1以上で入力してください"),
  unit: z.string().min(1, "単位を入力してください"),
  totalAmountYen: z.number().int().min(1000, "金額は1,000円以上で入力してください"),
  exceptionReason: z.string().min(1, "例外理由を選択してください"),
  comment: z.string().min(10, "コメントは10文字以上で入力してください").max(140, "コメントは140文字以内です"),
});

export const purchaseRequestUpdateSchema = purchaseRequestCreateSchema.partial().extend({
  status: z.enum(["未処理", "承認待ち", "差戻し", "要確認", "承認済み"]).optional(),
});

export const approvePurchaseRequestSchema = z.object({
  comment: z.string().min(2, "コメントを入力してください"),
});

export const rejectPurchaseRequestSchema = z.object({
  reason: z.string().min(10, "差戻し理由は10文字以上で入力してください"),
});

export const readStateSchema = z.object({
  readState: z.enum(["未読", "確認済み"]),
});

export const invoiceUpdateSchema = z.object({
  note: z.string().min(2, "メモを入力してください").max(140, "メモは140文字以内です"),
  storageStatus: z.enum(["適格請求書保存済み", "確認待ち", "原本回収中"]),
});

export const matchInvoiceSchema = z.object({
  matchStatus: z.enum(["差異あり", "照合済み"]),
  note: z.string().min(2, "照合メモを入力してください"),
});

export const varianceReasonUpdateSchema = z.object({
  varianceReasonId: z.string().min(1, "差異理由を選択してください"),
  memo: z.string().min(5, "補足メモを入力してください"),
});

export const settingsSchema = z.object({
  approvalThresholdYen: z.number().int().min(30000),
  emergencyThresholdYen: z.number().int().min(30000),
  digestEnabled: z.boolean(),
  slackEnabled: z.boolean(),
  invoiceReminderWindow: z.enum(["3日以内", "7日以内", "14日以内"]),
  taxDisplayMode: z.enum(["税込", "税抜"]),
});

export const accountSchema = z.object({
  name: z.string().min(2, "氏名を入力してください"),
  team: z.string().min(2, "所属を入力してください"),
  role: z.string().min(2, "ロールを入力してください"),
  email: z.string().email("メールアドレスの形式を確認してください"),
  phone: z
    .string()
    .regex(/^(0\d{1,4}-\d{1,4}-\d{3,4}|0\d{9,10})$/, "電話番号の形式を確認してください"),
  preferredOutlet: z.string().min(2, "拠点名を入力してください"),
});

export function formatCurrency(value: number) {
  return value.toLocaleString("ja-JP");
}

export function formatDateLabel(value: string) {
  return format(new Date(value), "yyyy/MM/dd HH:mm");
}

export function jsonList<T>(data: T[], meta: ListMeta) {
  return { data, meta } satisfies ApiListResponse<T>;
}

export function jsonData<T>(data: T) {
  return { data } satisfies ApiSingleResponse<T>;
}

export function jsonError(code: string, message: string) {
  return { error: { code, message } } satisfies ApiErrorResponse;
}

export function readClientDemoStore(): ClientDemoStore {
  if (typeof window === "undefined") {
    return {};
  }

  const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
  if (!raw) {
    return {};
  }

  try {
    return JSON.parse(raw) as ClientDemoStore;
  } catch {
    return {};
  }
}

export function writeClientDemoStore(store: ClientDemoStore) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(store));
}

export function mergeStoredPurchaseRequests(baseRows: PurchaseRequest[]) {
  const store = readClientDemoStore();
  return store.purchaseRequests ?? baseRows;
}

export function mergeStoredInvoices(baseRows: InvoiceLedger[]) {
  const store = readClientDemoStore();
  return store.invoiceLedgers ?? baseRows;
}

export function mergeStoredSettings(baseValue: SettingsState) {
  const store = readClientDemoStore();
  return store.settings ?? baseValue;
}

export function mergeStoredAccount(baseValue: AccountState) {
  const store = readClientDemoStore();
  return store.account ?? baseValue;
}

export function savePurchaseRequests(rows: PurchaseRequest[]) {
  const store = readClientDemoStore();
  writeClientDemoStore({ ...store, purchaseRequests: rows });
}

export function saveInvoices(rows: InvoiceLedger[]) {
  const store = readClientDemoStore();
  writeClientDemoStore({ ...store, invoiceLedgers: rows });
}

export function saveSettings(value: SettingsState) {
  const store = readClientDemoStore();
  writeClientDemoStore({ ...store, settings: value });
}

export function saveAccount(value: AccountState) {
  const store = readClientDemoStore();
  writeClientDemoStore({ ...store, account: value });
}

export function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return null;
  }

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function getSupabaseStatus() {
  return {
    configured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    usesFallbackData: !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}
