import Link from "next/link";
import type { Procedure } from "@/lib/api";
import { procedureTitle } from "@/lib/format";

export function procedureHref(p: Pick<Procedure, "code" | "code_type">) {
  return `/procedures/${encodeURIComponent(p.code_type)}/${encodeURIComponent(p.code)}`;
}

export default function ProcedureList({ procedures }: { procedures: Procedure[] }) {
  return (
    <ul className="proc-list">
      {procedures.map((p) => (
        <li key={`${p.code_type}-${p.code}`}>
          <Link href={procedureHref(p)} className="proc card">
            <span className="proc-name">{procedureTitle(p)}</span>
            <span className="proc-meta">
              {p.code_type} {p.code}
              {p.name && p.description ? ` · ${p.description}` : ""}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
