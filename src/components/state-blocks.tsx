"use client";

import { AlertCircleIcon, InboxIcon, RefreshCcwIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center rounded-[1.5rem] border border-dashed border-border bg-background/90 px-6 py-16 text-center">
      <div className="mb-4 flex size-20 items-center justify-center rounded-full bg-secondary/60 text-secondary-foreground">
        <InboxIcon aria-hidden="true" className="size-9" />
      </div>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">{description}</p>
      <Button className="mt-5 active:scale-[0.98]" onClick={onAction}>
        {actionLabel}
      </Button>
    </div>
  );
}

export function ErrorState({
  title = "読み込みに失敗しました",
  description,
  onRetry,
}: {
  title?: string;
  description: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-1 items-start">
      <Alert variant="destructive" className="rounded-2xl">
        <AlertCircleIcon aria-hidden="true" className="size-4" />
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription className="mt-2 flex flex-col gap-4">
          <span>{description}</span>
          <div>
            <Button variant="outline" className="active:scale-[0.98]" onClick={onRetry}>
              <RefreshCcwIcon aria-hidden="true" className="size-4" />
              再読み込み
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    </div>
  );
}

export function LoadingSummaryCards() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <Card key={index} className="card-hover rounded-[1.25rem]">
          <CardContent className="space-y-4 p-5">
            <Skeleton className="h-4 w-24 rounded-full" />
            <Skeleton className="h-10 w-32 rounded-full" />
            <Skeleton className="h-3 w-full rounded-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function LoadingTable({
  columns,
  rows = 5,
}: {
  columns: string[];
  rows?: number;
}) {
  return (
    <div className="overflow-x-auto rounded-[1.5rem] border bg-background/95">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column}>{column}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: rows }).map((_, rowIndex) => (
            <TableRow key={rowIndex}>
              {columns.map((column, columnIndex) => (
                <TableCell key={`${column}-${columnIndex}`}>
                  <Skeleton className="h-4 w-full max-w-[10rem] rounded-full" />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
