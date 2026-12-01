import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { attendance, type AttendanceStatus } from "@/lib/attendance";
import { fmtClock, fmtDuration } from "@/lib/time";
import { WorkdayForm } from "@/components/forms";
import { H2 } from "@/components/ui";

export const metadata: Metadata = { title: "Attendance" };

const CHIP: Record<AttendanceStatus, { label: string; cls: string }> = {
  present: { label: "Present", cls: "bg-[#d7f2dd] text-[#1d6b31]" },
  partial: { label: "Partial", cls: "bg-[#fff1bf] text-[#7a5b00]" },
  absent: { label: "Absent", cls: "bg-[#fde0ea] text-[#a3245a]" },
  off: { label: "Off", cls: "bg-sheet text-ink-3" },
};

export default async function AttendancePage() {
  const user = await requireUser();
  if (user.admin_only) redirect("/dashboard/admin");
  const a = await attendance(user.id, 14);
  const week = a.days.slice(-7);
  const today = a.days[a.days.length - 1];

  return (
    <div className="space-y-12">
      <div className="max-w-3xl space-y-3">
        <h1 className="font-display text-[56px] font-black leading-none">Attendance</h1>
        <p className="text-[17px] text-ink-2">
          Built from verified activity on each person&apos;s computer. A day counts as present from {fmtDuration(a.presentMin * 60, { compact: true, seconds: false })} of focused work, and partial from{" "}
          {fmtDuration(a.partialMin * 60, { compact: true, seconds: false })}. Breaks and idle time are not counted.
        </p>
      </div>

      {a.rows.length === 0 ? (
        <p className="text-[16px] text-ink-2">Add employees on the Employees page, then install Studdy on their computers.</p>
      ) : (
        <>
          <section>
            <H2 aside={<a href="/api/attendance?days=30" className="text-[14px] font-bold text-ink underline underline-offset-4">Download last 30 days (CSV)</a>}>Today</H2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[15px]">
                <thead className="text-[13px] text-ink-3">
                  <tr>
                    <th className="py-2 font-bold">Name</th>
                    <th className="font-bold">Status</th>
                    <th className="font-bold">First activity</th>
                    <th className="font-bold">Last activity</th>
                    <th className="font-bold">Focused work</th>
                    <th className="font-bold">In role tools</th>
                  </tr>
                </thead>
                <tbody className="ruled">
                  {a.rows.map((r) => {
                    const c = r.cells.get(today.key)!;
                    return (
                      <tr key={r.id} className="border-t border-rule">
                        <td className="py-2.5 font-bold">
                          {r.name}
                          {r.team && <span className="ml-2 font-normal text-ink-3">{r.team}</span>}
                        </td>
                        <td>
                          <span className={`rounded px-2 py-0.5 text-[13px] font-bold ${CHIP[c.status].cls}`}>{CHIP[c.status].label}</span>
                        </td>
                        <td className="num">{c.firstAt ? fmtClock(c.firstAt, a.tz) : "–"}</td>
                        <td className="num">{c.lastAt ? fmtClock(c.lastAt, a.tz) : "–"}</td>
                        <td className="num">{fmtDuration(c.workSec, { compact: true, seconds: false })}</td>
                        <td className="num">{c.activeSec ? `${Math.round((c.roleSec / c.activeSec) * 100)}%` : "–"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <H2>Last 7 days</H2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[14px]">
                <thead className="text-[13px] text-ink-3">
                  <tr>
                    <th className="py-2 font-bold">Name</th>
                    {week.map((d) => (
                      <th key={d.key} className="font-bold">
                        {d.label} <span className="font-normal">{d.key.slice(8)}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {a.rows.map((r) => (
                    <tr key={r.id} className="border-t border-rule">
                      <td className="py-2 font-bold">{r.name}</td>
                      {week.map((d) => {
                        const c = r.cells.get(d.key)!;
                        return (
                          <td key={d.key} className="py-2" title={`${fmtDuration(c.workSec, { compact: true, seconds: false })} focused work`}>
                            <span className={`rounded px-1.5 py-0.5 text-[12px] font-bold ${CHIP[c.status].cls}`}>{CHIP[c.status].label}</span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <section className="max-w-3xl">
        <H2>Workday rules</H2>
        <WorkdayForm presentMin={a.presentMin} partialMin={a.partialMin} />
      </section>
    </div>
  );
}
