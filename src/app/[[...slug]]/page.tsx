import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RouteScreen, type RouteTarget } from "@/components/screens";

function resolveRoute(slug?: string[]): RouteTarget | null {
  if (!slug || slug.length === 0) {
    return { kind: "dashboard" };
  }

  if (slug.length === 1 && slug[0] === "purchase-requests") {
    return { kind: "purchaseRequests" };
  }

  if (slug.length === 2 && slug[0] === "purchase-requests") {
    return { kind: "purchaseRequestDetail", id: slug[1] };
  }

  if (slug.length === 1 && slug[0] === "invoices") {
    return { kind: "invoices" };
  }

  if (slug.length === 2 && slug[0] === "invoices") {
    return { kind: "invoiceDetail", id: slug[1] };
  }

  if (slug.length === 2 && slug[0] === "reorder" && slug[1] === "new") {
    return { kind: "reorder" };
  }

  if (slug.length === 1 && slug[0] === "variance") {
    return { kind: "variance" };
  }

  if (slug.length === 1 && slug[0] === "settings") {
    return { kind: "settings" };
  }

  if (slug.length === 1 && slug[0] === "account") {
    return { kind: "account" };
  }

  return null;
}

function routeMetadata(route: RouteTarget): Metadata {
  switch (route.kind) {
    case "dashboard":
      return {
        title: "ダッシュボード",
        description: "発注、請求、価格差異を一つの画面で確認します。",
      };
    case "purchaseRequests":
      return {
        title: "発注受信一覧",
        description: "未処理発注を検索、絞り込み、優先順で処理します。",
      };
    case "purchaseRequestDetail":
      return {
        title: "発注詳細",
        description: "例外理由と差異を確認し、承認または差戻しを実行します。",
      };
    case "invoices":
      return {
        title: "請求台帳一覧",
        description: "未照合請求と支払期限を一覧で追跡します。",
      };
    case "invoiceDetail":
      return {
        title: "請求照合詳細",
        description: "発注、請求、差異理由を一つの記録で確定します。",
      };
    case "reorder":
      return {
        title: "推奨発注作成",
        description: "推奨数量を基点に発注を作成し、例外理由を残します。",
      };
    case "variance":
      return {
        title: "価格差異分析",
        description: "店舗、仕入先、原因別に価格差異を分析します。",
      };
    case "settings":
      return {
        title: "設定",
        description: "承認ルールと通知条件を更新します。",
      };
    case "account":
      return {
        title: "アカウント",
        description: "通知先と表示名を更新します。",
      };
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}): Promise<Metadata> {
  const route = resolveRoute((await params).slug);
  return route ? routeMetadata(route) : {};
}

export default async function Page({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const route = resolveRoute((await params).slug);

  if (!route) {
    notFound();
  }

  return <RouteScreen route={route} />;
}
