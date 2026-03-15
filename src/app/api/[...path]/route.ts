import { NextRequest, NextResponse } from "next/server";

import {
  accountSchema,
  accountState,
  approvePurchaseRequestSchema,
  findInvoice,
  findPurchaseRequest,
  getActivityFeed,
  getDashboardSummary,
  getInvoiceCollection,
  getInvoiceFilters,
  getInvoiceStats,
  getPurchaseRequestCollection,
  getPurchaseRequestFilters,
  getPurchaseRequestStats,
  getRelatedInvoice,
  getRelatedPurchaseRequest,
  getRelatedVarianceEvents,
  getVarianceEventCollection,
  getVarianceReasons,
  getVarianceSummary,
  getVarianceTrend,
  invoiceUpdateSchema,
  jsonData,
  jsonError,
  jsonList,
  matchInvoiceSchema,
  parseListParams,
  priceVarianceEvents,
  purchaseRequestCreateSchema,
  purchaseRequestUpdateSchema,
  readStateSchema,
  rejectPurchaseRequestSchema,
  reorderSuggestions,
  settingsSchema,
  settingsState,
  varianceReasonUpdateSchema,
  varianceReasons,
} from "@/lib/app-data";

type RouteContext = {
  params: Promise<{
    path?: string[];
  }>;
};

async function parseBody(request: NextRequest) {
  try {
    return (await request.json()) as unknown;
  } catch {
    return null;
  }
}

function notFound(message = "対象データが見つかりません") {
  return NextResponse.json(jsonError("not_found", message), { status: 404 });
}

export async function GET(request: NextRequest, context: RouteContext) {
  const { path = [] } = await context.params;

  if (path[0] === "dashboard" && path[1] === "summary") {
    return NextResponse.json(jsonData(getDashboardSummary()));
  }

  if (path[0] === "dashboard" && path[1] === "activities") {
    return NextResponse.json(jsonData(getActivityFeed()));
  }

  if (path[0] === "variance" && path[1] === "trend") {
    return NextResponse.json(jsonData(getVarianceTrend()));
  }

  if (path[0] === "variance" && path[1] === "summary") {
    return NextResponse.json(jsonData(getVarianceSummary()));
  }

  if (path[0] === "variance" && path[1] === "events") {
    const response = getVarianceEventCollection(request.nextUrl.searchParams);
    return NextResponse.json(jsonList(response.data, response.meta));
  }

  if (path[0] === "variance" && path[1] === "reasons") {
    return NextResponse.json(jsonData(getVarianceReasons()));
  }

  if (path[0] === "purchase-requests" && path.length === 1) {
    const response = getPurchaseRequestCollection(request.nextUrl.searchParams);
    return NextResponse.json(jsonList(response.data, response.meta));
  }

  if (path[0] === "purchase-requests" && path[1] === "filters") {
    return NextResponse.json(jsonData(getPurchaseRequestFilters()));
  }

  if (path[0] === "purchase-requests" && path[1] === "stats") {
    return NextResponse.json(jsonData(getPurchaseRequestStats()));
  }

  if (path[0] === "purchase-requests" && path[1] === "search") {
    const response = getPurchaseRequestCollection(request.nextUrl.searchParams);
    return NextResponse.json(jsonList(response.data, response.meta));
  }

  if (path[0] === "purchase-requests" && path.length === 2) {
    const requestItem = findPurchaseRequest(path[1]);
    if (!requestItem) {
      return notFound("発注が見つかりません");
    }

    return NextResponse.json(
      jsonData({
        ...requestItem,
        invoice: getRelatedInvoice(requestItem.id),
        varianceEvents: getRelatedVarianceEvents(requestItem.id),
      }),
    );
  }

  if (path[0] === "invoices" && path.length === 1) {
    const response = getInvoiceCollection(request.nextUrl.searchParams);
    return NextResponse.json(jsonList(response.data, response.meta));
  }

  if (path[0] === "invoices" && path[1] === "filters") {
    return NextResponse.json(jsonData(getInvoiceFilters()));
  }

  if (path[0] === "invoices" && path[1] === "stats") {
    return NextResponse.json(jsonData(getInvoiceStats()));
  }

  if (path[0] === "invoices" && path[1] === "search") {
    const response = getInvoiceCollection(request.nextUrl.searchParams);
    return NextResponse.json(jsonList(response.data, response.meta));
  }

  if (path[0] === "invoices" && path[1] === "export") {
    const response = getInvoiceCollection(request.nextUrl.searchParams);
    return NextResponse.json(
      jsonData({
        fileName: `invoice-ledger-${Date.now()}.json`,
        exportedCount: response.data.length,
        rows: response.data,
      }),
    );
  }

  if (path[0] === "invoices" && path.length === 2) {
    const invoice = findInvoice(path[1]);
    if (!invoice) {
      return notFound("請求が見つかりません");
    }

    return NextResponse.json(
      jsonData({
        ...invoice,
        purchaseRequest: getRelatedPurchaseRequest(invoice.id),
        varianceEvents: priceVarianceEvents.filter((event) => event.invoiceId === invoice.id),
      }),
    );
  }

  if (path[0] === "reorder-suggestions" && path.length === 1) {
    const params = parseListParams(request.nextUrl.searchParams);
    const rows = reorderSuggestions.filter((suggestion) =>
      suggestion.itemName.toLowerCase().includes(params.q.toLowerCase()),
    );

    return NextResponse.json(
      jsonList(rows, {
        total: rows.length,
        page: 1,
        per_page: rows.length,
        total_pages: 1,
      }),
    );
  }

  if (path[0] === "settings" && path.length === 1) {
    return NextResponse.json(jsonData(settingsState));
  }

  if (path[0] === "account" && path.length === 1) {
    return NextResponse.json(jsonData(accountState));
  }

  return notFound();
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { path = [] } = await context.params;
  const body = await parseBody(request);

  if (path[0] === "purchase-requests" && path.length === 1) {
    const parsed = purchaseRequestCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(jsonError("validation_error", parsed.error.issues[0]?.message ?? "入力内容を確認してください"), { status: 400 });
    }

    const outlet = parsed.data.outletId;
    const supplier = parsed.data.supplierId;

    return NextResponse.json(
      jsonData({
        id: `purchase-request-new-${Date.now()}`,
        requestNumber: `PR-NEW-${Date.now()}`,
        ...parsed.data,
        outletId: outlet,
        supplierId: supplier,
        status: "承認待ち",
        readState: "未読",
        requestedBy: "田中 美咲",
        requestedAt: new Date().toISOString(),
        deliveryDate: new Date().toISOString().slice(0, 10),
        deadlineAt: new Date().toISOString(),
        approvalPolicyId: "policy-01",
        approvalPolicyName: "夕方便高額例外ルール",
        varianceRate: 0,
        approvalOwner: "本部購買責任者",
      }),
      { status: 201 },
    );
  }

  if (path[0] === "purchase-requests" && path[2] === "approve") {
    const parsed = approvePurchaseRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(jsonError("validation_error", parsed.error.issues[0]?.message ?? "入力内容を確認してください"), { status: 400 });
    }

    const requestItem = findPurchaseRequest(path[1]);
    if (!requestItem) {
      return notFound("発注が見つかりません");
    }

    return NextResponse.json(
      jsonData({
        ...requestItem,
        status: "承認済み",
        comment: `${requestItem.comment} 承認コメント: ${parsed.data.comment}`,
      }),
    );
  }

  if (path[0] === "purchase-requests" && path[2] === "reject") {
    const parsed = rejectPurchaseRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(jsonError("validation_error", parsed.error.issues[0]?.message ?? "入力内容を確認してください"), { status: 400 });
    }

    const requestItem = findPurchaseRequest(path[1]);
    if (!requestItem) {
      return notFound("発注が見つかりません");
    }

    return NextResponse.json(
      jsonData({
        ...requestItem,
        status: "差戻し",
        comment: `${requestItem.comment} 差戻し理由: ${parsed.data.reason}`,
      }),
    );
  }

  if (path[0] === "invoices" && path[2] === "match") {
    const parsed = matchInvoiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(jsonError("validation_error", parsed.error.issues[0]?.message ?? "入力内容を確認してください"), { status: 400 });
    }

    const invoice = findInvoice(path[1]);
    if (!invoice) {
      return notFound("請求が見つかりません");
    }

    return NextResponse.json(jsonData({ ...invoice, matchStatus: parsed.data.matchStatus, note: parsed.data.note }));
  }

  return notFound();
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { path = [] } = await context.params;
  const body = await parseBody(request);

  if (path[0] === "purchase-requests" && path.length === 2) {
    const parsed = purchaseRequestUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(jsonError("validation_error", parsed.error.issues[0]?.message ?? "入力内容を確認してください"), { status: 400 });
    }

    const requestItem = findPurchaseRequest(path[1]);
    if (!requestItem) {
      return notFound("発注が見つかりません");
    }

    return NextResponse.json(jsonData({ ...requestItem, ...parsed.data }));
  }

  if (path[0] === "purchase-requests" && path[2] === "read-state") {
    const parsed = readStateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(jsonError("validation_error", parsed.error.issues[0]?.message ?? "入力内容を確認してください"), { status: 400 });
    }

    const requestItem = findPurchaseRequest(path[1]);
    if (!requestItem) {
      return notFound("発注が見つかりません");
    }

    return NextResponse.json(jsonData({ ...requestItem, readState: parsed.data.readState }));
  }

  if (path[0] === "invoices" && path.length === 2) {
    const parsed = invoiceUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(jsonError("validation_error", parsed.error.issues[0]?.message ?? "入力内容を確認してください"), { status: 400 });
    }

    const invoice = findInvoice(path[1]);
    if (!invoice) {
      return notFound("請求が見つかりません");
    }

    return NextResponse.json(jsonData({ ...invoice, ...parsed.data }));
  }

  if (path[0] === "invoices" && path[2] === "variance-reason") {
    const parsed = varianceReasonUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(jsonError("validation_error", parsed.error.issues[0]?.message ?? "入力内容を確認してください"), { status: 400 });
    }

    const invoice = findInvoice(path[1]);
    const reason = varianceReasons.find((item) => item.id === parsed.data.varianceReasonId);
    if (!invoice || !reason) {
      return notFound("請求または差異理由が見つかりません");
    }

    return NextResponse.json(
      jsonData({
        ...invoice,
        note: `${invoice.note} ${reason.name}: ${parsed.data.memo}`,
      }),
    );
  }

  if (path[0] === "settings" && path.length === 1) {
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(jsonError("validation_error", parsed.error.issues[0]?.message ?? "設定内容を確認してください"), { status: 400 });
    }

    return NextResponse.json(jsonData(parsed.data));
  }

  if (path[0] === "account" && path.length === 1) {
    const parsed = accountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(jsonError("validation_error", parsed.error.issues[0]?.message ?? "入力内容を確認してください"), { status: 400 });
    }

    return NextResponse.json(jsonData(parsed.data));
  }

  return notFound();
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { path = [] } = await context.params;

  if (path[0] === "purchase-requests" && path.length === 2) {
    const requestItem = findPurchaseRequest(path[1]);
    if (!requestItem) {
      return notFound("発注が見つかりません");
    }

    return NextResponse.json(jsonData({ deleted: true, id: requestItem.id }));
  }

  if (path[0] === "invoices" && path.length === 2) {
    const invoice = findInvoice(path[1]);
    if (!invoice) {
      return notFound("請求が見つかりません");
    }

    return NextResponse.json(jsonData({ deleted: true, id: invoice.id }));
  }

  return notFound();
}
