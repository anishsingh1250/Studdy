"use client";

import { useState } from "react";
import { deleteRule, toggleRule } from "@/app/actions";
import { TAG_LABELS, type State } from "@/lib/catalog";
import { RuleForm, type RuleInput } from "./forms";
import { Swatch } from "./ui";

const MATCH_LABEL: Record<string, string> = { domain: "Website", app: "App", title: "Title has", url: "Address has", pdf: "Any PDF" };

export function RuleRow({ rule }: { rule: RuleInput & { id: string; enabled: boolean } }) {
  const [editing, setEditing] = useState(false);
  if (editing)
    return (
      <li className="py-4">
        <RuleForm rule={rule} onDone={() => setEditing(false)} />
      </li>
    );
  return (
    <li className={`flex flex-wrap items-center gap-x-4 gap-y-1 py-3 ${rule.enabled ? "" : "opacity-55"}`}>
      <Swatch state={rule.category as State} />
      <div className="min-w-0 flex-1">
        <p className="font-bold">
          {rule.name}
          {rule.tag && <span className="ml-2 text-[12px] font-normal text-ink-3">{TAG_LABELS[rule.tag] ?? rule.tag}</span>}
        </p>
        <p className="truncate text-[13px] text-ink-3">
          {MATCH_LABEL[rule.match_type]}
          {rule.pattern ? `: ${rule.pattern}` : ""}
          {rule.title_includes ? `, only if the title mentions ${rule.title_includes.split(",").slice(0, 4).join(",")}…` : ""}
          {rule.idle_timeout_sec ? `, idle after ${rule.idle_timeout_sec / 60} min` : ""}
        </p>
      </div>
      <div className="flex items-center gap-1 text-[14px]">
        <form action={toggleRule}>
          <input type="hidden" name="id" value={rule.id} />
          <button className="rounded-md px-2 py-1 font-bold text-ink-2 hover:bg-sheet hover:text-ink">{rule.enabled ? "Turn off" : "Turn on"}</button>
        </form>
        <button onClick={() => setEditing(true)} className="rounded-md px-2 py-1 font-bold text-ink-2 hover:bg-sheet hover:text-ink">
          Edit
        </button>
        <form action={deleteRule}>
          <input type="hidden" name="id" value={rule.id} />
          <button className="rounded-md px-2 py-1 font-bold text-ink-3 hover:bg-sheet hover:text-redpen">Delete</button>
        </form>
      </div>
    </li>
  );
}
