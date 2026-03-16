import { Badge } from "@/components/ui/badge";

const successStatuses = new Set(["承認済み", "完了", "照合済み", "解消済み"]);
const destructiveStatuses = new Set(["差戻し", "差異あり", "期限超過", "却下"]);
const outlineStatuses = new Set(["保留", "未着手", "未読", "下書き"]);
const secondaryStatuses = new Set(["要確認", "未照合", "承認待ち", "進行中"]);

export function StatusBadge({ value }: { value: string }) {
  if (successStatuses.has(value)) {
    return (
      <Badge variant="default" className="bg-emerald-100 text-emerald-800 border-emerald-200">
        {value}
      </Badge>
    );
  }

  if (destructiveStatuses.has(value)) {
    return <Badge variant="destructive">{value}</Badge>;
  }

  if (outlineStatuses.has(value)) {
    return <Badge variant="outline">{value}</Badge>;
  }

  if (secondaryStatuses.has(value)) {
    return <Badge variant="secondary">{value}</Badge>;
  }

  return <Badge variant="default">{value}</Badge>;
}
