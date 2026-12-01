"use client";

import { useActionState, useEffect, useState } from "react";
import {
  createAdminAccount,
  createPairingCode,
  requestDemo,
  createStudent,
  saveWorkday,
  login,
  saveCapture,
  savePin,
  saveRule,
  saveStorage,
  saveAi,
  saveFun,
  saveTracking,
  signup,
  updateStudent,
  writeSummary,
  type FormState,
} from "@/app/actions";
import { AI_PROVIDERS, AVATARS, COURSES, TAG_LABELS, type Settings } from "@/lib/catalog";
import { Button, Field, Notice, Toggle } from "./ui";

function Status({ state }: { state: FormState }) {
  if (!state) return null;
  if (state.error) return <Notice tone="error">{state.error}</Notice>;
  if (state.ok) return <Notice tone="ok">{state.ok}</Notice>;
  return null;
}

export function AuthForm({ mode, business = false }: { mode: "signup" | "login"; business?: boolean }) {
  const [state, action, pending] = useActionState(mode === "signup" ? signup : login, undefined);
  return (
    <form action={action} className="space-y-4">
      {mode === "signup" && business && <input type="hidden" name="accountType" value="business" />}
      {mode === "signup" && business && (
        <Field label="Company name">
          <input name="company" className="field" autoComplete="organization" required />
        </Field>
      )}
      {mode === "signup" && (
        <Field label="Your name">
          <input name="name" className="field" autoComplete="name" required />
        </Field>
      )}
      <Field label="Email">
        <input name="email" type="email" className="field" autoComplete="email" required />
      </Field>
      <Field label="Password" hint={mode === "signup" ? "At least 8 characters." : undefined}>
        <input name="password" type="password" className="field" autoComplete={mode === "signup" ? "new-password" : "current-password"} required />
      </Field>
      <Status state={state} />
      <Button disabled={pending} className="w-full py-3">
        {mode === "signup" ? (pending ? "Creating account…" : business ? "Create company account" : "Create parent account") : pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

function AvatarPicker({ defaultValue }: { defaultValue?: string }) {
  return (
    <fieldset>
      <legend className="mb-1 text-[14px] font-bold">Avatar</legend>
      <div className="flex flex-wrap gap-1.5">
        {AVATARS.map((a, i) => (
          <label key={a} className="cursor-pointer">
            <input type="radio" name="avatar" value={a} defaultChecked={defaultValue ? defaultValue === a : i === 0} className="peer sr-only" />
            <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-rule bg-sheet text-[22px] peer-checked:border-ink peer-checked:bg-[var(--hl-idle)] peer-focus-visible:outline-2 peer-focus-visible:outline-stamp">
              {a}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function NewStudentForm({ business = false }: { business?: boolean }) {
  // The parent's own timezone is the best first guess; the agent corrects it when it pairs.
  const [state, action, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    fd.set("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (business) fd.set("course", "other");
    return createStudent(prev, fd);
  }, undefined);
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={business ? "Employee's name" : "Student's name"}>
          <input name="name" className="field" placeholder={business ? "Riya Sharma" : "Aarav"} required />
        </Field>
        {!business && (
          <Field label="Studies" hint="Studdy's quizzes and AI follow this.">
            <select name="course" className="field" defaultValue="school">
              {COURSES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
      <Field
        label={business ? "Job role and main work" : "What are they working towards?"}
        hint={business ? "Studdy uses this to keep tips relevant to the role." : "Their goal in their own words. Studdy uses it to pick quizzes and talk about what matters to them."}
      >
        <textarea
          name="studyGoal"
          required
          maxLength={200}
          rows={2}
          className="field"
          placeholder={business ? "e.g. Performance marketer: Meta and Google ads, weekly reports" : "e.g. Finish MCA, then get into performance marketing"}
        />
      </Field>
      <Field label={business ? "Team (optional)" : "Class, year or branch"} hint={business ? "Shows next to their name." : "Optional, e.g. Class 11, 2nd year CSE. Shows on the leaderboard."}>
        <input name="grade" className="field" placeholder={business ? "Marketing" : "2nd year, CSE"} />
      </Field>
      {!business && <AvatarPicker />}
      <Field label={business ? "Daily focused-work target (hours)" : "Daily study goal (hours)"}>
        <input name="goalHours" type="number" step="0.5" min="0.5" max="14" defaultValue={business ? 7 : 4} className="field max-w-[140px]" />
      </Field>
      <Status state={state} />
      <Button disabled={pending}>{pending ? "Adding…" : business ? "Add employee" : "Add student"}</Button>
    </form>
  );
}

export function EditStudentForm({
  student,
}: {
  student: { id: string; name: string; avatar: string; grade: string | null; daily_goal_min: number; leaderboard: boolean; course: string; study_goal: string | null };
}) {
  const [state, action, pending] = useActionState(updateStudent, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={student.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name">
          <input name="name" className="field" defaultValue={student.name} />
        </Field>
        <Field label="Goal" hint="Their own words, up to 200 characters.">
          <textarea name="studyGoal" maxLength={200} rows={2} className="field" defaultValue={student.study_goal ?? ""} />
        </Field>
        <Field label="Studies">
          <select name="course" className="field" defaultValue={student.course}>
            {COURSES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Class, year or branch">
          <input name="grade" className="field" defaultValue={student.grade ?? ""} />
        </Field>
        <Field label="Daily goal (hours)">
          <input name="goalHours" type="number" step="0.5" min="0.5" max="14" defaultValue={student.daily_goal_min / 60} className="field" />
        </Field>
      </div>
      <AvatarPicker defaultValue={student.avatar} />
      <Toggle name="leaderboard" defaultChecked={student.leaderboard} label="Show on the leaderboard" hint="Only the name, avatar, class and totals are shown." />
      <Status state={state} />
      <Button disabled={pending} variant="ghost">
        {pending ? "Saving…" : "Save student"}
      </Button>
    </form>
  );
}

export function PairDevice({ students, defaultStudentId, serverUrl }: { students: { id: string; name: string }[]; defaultStudentId?: string; serverUrl: string }) {
  const [state, action, pending] = useActionState(createPairingCode, {});
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!state?.expiresAt) return;
    const t = setInterval(() => setLeft(Math.max(0, (new Date(state.expiresAt!).getTime() - Date.now()) / 1000)), 1000);
    return () => clearInterval(t);
  }, [state?.expiresAt]);
  if (students.length === 0) return <Notice>Add a student first, then pair their computer.</Notice>;
  return (
    <div className="space-y-5">
      <form action={action} className="flex flex-wrap items-end gap-3">
        <Field label="Whose computer is it?">
          <select name="studentId" defaultValue={defaultStudentId ?? students[0].id} className="field min-w-[220px]">
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Button disabled={pending}>{pending ? "Making code…" : state?.code ? "Make a new code" : "Make a pairing code"}</Button>
      </form>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.code && (
        <div className="sheet relative max-w-xl rounded-sm px-6 py-5" style={{ transform: "rotate(-0.6deg)" }}>
          <p className="text-[14px] text-ink-2">On the student&apos;s computer, open Studdy and enter:</p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-2">
            <dt className="text-[14px] text-ink-3">Server</dt>
            <dd className="font-bold">{serverUrl}</dd>
            <dt className="text-[14px] text-ink-3">Code</dt>
            <dd className="num text-[56px] font-black leading-none tracking-[0.18em]">{state.code}</dd>
          </dl>
          <p className="mt-3 text-[13px] text-ink-3">
            {left > 0 ? `Works once, expires in ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")}.` : "Works once, valid for 30 minutes."}
          </p>
        </div>
      )}
    </div>
  );
}

export type RuleInput = {
  id?: string;
  name: string;
  category: string;
  tag: string | null;
  match_type: string;
  pattern: string;
  title_includes: string | null;
  idle_timeout_sec: number | null;
  priority: number;
};

const MATCH_HELP: Record<string, string> = {
  domain: "Websites, comma separated: pw.live, physicswallah.live",
  app: "App names exactly as macOS shows them: Physics Wallah, Preview",
  title: "Words in the window title, comma separated. Wrap in /slashes/ for a regex.",
  url: "Part of the address, e.g. youtube.com/playlist?list=",
  pdf: "Any window showing a .pdf file (Preview, Acrobat, browsers). No pattern needed.",
};

export function RuleForm({ rule, onDone }: { rule?: RuleInput; onDone?: () => void }) {
  const [state, action, pending] = useActionState(saveRule, undefined);
  const [match, setMatch] = useState(rule?.match_type ?? "domain");
  useEffect(() => {
    if (state?.ok) onDone?.();
  }, [state, onDone]);
  return (
    <form action={action} className="space-y-4">
      {rule?.id && <input type="hidden" name="id" value={rule.id} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Name">
          <input name="name" className="field" defaultValue={rule?.name} placeholder="Physics Wallah" required />
        </Field>
        <Field label="Counts as">
          <select name="category" className="field" defaultValue={rule?.category ?? "study"}>
            <option value="study">Study</option>
            <option value="productive">Productive</option>
            <option value="distraction">Wasted (distraction)</option>
            <option value="neutral">Other</option>
          </select>
        </Field>
        <Field label="Kind">
          <select name="tag" className="field" defaultValue={rule?.tag ?? ""}>
            <option value="">None</option>
            {Object.entries(TAG_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
        <Field label="Match by">
          <select name="match_type" className="field" value={match} onChange={(e) => setMatch(e.target.value)}>
            <option value="domain">Website</option>
            <option value="app">App</option>
            <option value="title">Window title</option>
            <option value="url">Web address contains</option>
            <option value="pdf">Any PDF</option>
          </select>
        </Field>
        <Field label="Pattern" hint={MATCH_HELP[match]}>
          <input name="pattern" className="field" defaultValue={rule?.pattern} disabled={match === "pdf"} />
        </Field>
      </div>
      <details className="rounded-lg border border-rule bg-sheet px-4 py-3" open={!!rule?.title_includes || !!rule?.idle_timeout_sec}>
        <summary className="cursor-pointer text-[14px] font-bold">More options</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_180px_120px]">
          <Field label="Only when the title includes" hint="Comma separated. Lets YouTube lectures count as study while other videos don't.">
            <input name="title_includes" className="field" defaultValue={rule?.title_includes ?? ""} placeholder="lecture, physics, jee" />
          </Field>
          <Field label="Idle after (minutes)" hint="Blank uses the default: 3 min reading, 15 min video.">
            <input name="idle_timeout_min" type="number" min="1" max="120" className="field" defaultValue={rule?.idle_timeout_sec ? rule.idle_timeout_sec / 60 : ""} />
          </Field>
          <Field label="Priority" hint="Higher wins.">
            <input name="priority" type="number" className="field" defaultValue={rule?.priority ?? 0} />
          </Field>
        </div>
      </details>
      <Status state={state} />
      <div className="flex gap-2">
        <Button disabled={pending}>{pending ? "Saving…" : rule?.id ? "Save source" : "Add source"}</Button>
        {onDone && (
          <Button type="button" variant="quiet" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

export function TrackingForm({ s }: { s: Settings }) {
  const [state, action, pending] = useActionState(saveTracking, undefined);
  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Break allowed inside a session (seconds)" hint="Shorter breaks keep the streak alive. Default 90.">
          <input name="graceSec" type="number" min="15" max="900" defaultValue={s.graceSec} className="field" />
        </Field>
        <Field label="Distraction allowed before the streak breaks (seconds)" hint="Default 30.">
          <input name="distractionGraceSec" type="number" min="0" max="600" defaultValue={s.distractionGraceSec} className="field" />
        </Field>
        <Field label="Reading: idle after (minutes)" hint="No scrolling or typing on PDFs and notes for this long → idle.">
          <input name="studyIdleMin" type="number" min="1" max="60" step="0.5" defaultValue={s.studyIdleTimeoutSec / 60} className="field" />
        </Field>
        <Field label="Video lectures: idle after (minutes)" hint="Watching needs no input, so this is longer. Studdy asks “still there?” first.">
          <input name="videoIdleMin" type="number" min="3" max="120" defaultValue={s.videoIdleTimeoutSec / 60} className="field" />
        </Field>
        <Field label="Everything else: idle after (minutes)">
          <input name="idleMin" type="number" min="1" max="60" defaultValue={s.idleTimeoutSec / 60} className="field" />
        </Field>
      </div>
      <Toggle name="presenceCheck" defaultChecked={s.presenceCheck} label="Ask “still there?” during long videos" hint="If nobody moves the mouse within a minute, that time stops counting." />
      <Toggle name="countProductiveAsFocus" defaultChecked={s.countProductiveAsFocus} label="Count productive apps as study" hint="Off by default: only your chosen study sources earn time, XP and badges." />
      <Status state={state} />
      <Button disabled={pending}>{pending ? "Saving…" : "Save tracking rules"}</Button>
    </form>
  );
}

export function CaptureForm({ s }: { s: Settings }) {
  const [state, action, pending] = useActionState(saveCapture, undefined);
  const [mode, setMode] = useState(s.recording.mode);
  return (
    <form action={action} className="space-y-6">
      <div className="space-y-3">
        <Toggle name="screenshots" defaultChecked={s.screenshots.enabled} label="Take screenshots while studying" hint="A still image every few minutes, so you can check what was on screen." />
        <div className="grid gap-4 pl-[52px] sm:grid-cols-2">
          <Field label="Every (minutes)">
            <input name="intervalMin" type="number" min="1" max="120" defaultValue={s.screenshots.intervalMin} className="field max-w-[140px]" />
          </Field>
          <div className="pt-6">
            <Toggle name="onDistraction" defaultChecked={s.screenshots.onDistraction} label="Also when a distraction opens" />
          </div>
        </div>
      </div>
      <div className="space-y-3">
        <Toggle name="timelapse" defaultChecked={s.timelapse.enabled} label="Make a timelapse of each session" hint="A frame every few seconds, stitched into a short video when the session ends. A 1-hour session plays in about 40 seconds and takes a few MB." />
        <div className="pl-[52px]">
          <Field label="One frame every (seconds)">
            <input name="everySec" type="number" min="3" max="120" defaultValue={s.timelapse.everySec} className="field max-w-[140px]" />
          </Field>
        </div>
      </div>
      <fieldset className="space-y-3">
        <legend className="text-[15px] font-bold">Full screen recording</legend>
        <p className="text-[13px] text-ink-3">Records the screen during study sessions in short clips. Uses far more storage than a timelapse, so turn it on only if you need it.</p>
        <div className="flex gap-2">
          {(["off", "full"] as const).map((m) => (
            <label key={m} className="cursor-pointer">
              <input type="radio" name="recordingMode" value={m} checked={mode === m} onChange={() => setMode(m)} className="peer sr-only" />
              <span className="inline-block rounded-lg border border-rule bg-sheet px-4 py-2 text-[14px] font-bold peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:outline-2 peer-focus-visible:outline-stamp">
                {m === "off" ? "Off" : "Record study sessions"}
              </span>
            </label>
          ))}
        </div>
        {mode === "full" && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Clip length (minutes)">
              <input name="chunkMin" type="number" min="1" max="30" defaultValue={s.recording.chunkMin} className="field" />
            </Field>
            <Field label="Frames per second">
              <input name="fps" type="number" min="1" max="15" defaultValue={s.recording.fps} className="field" />
            </Field>
            <Field label="Quality">
              <select name="quality" defaultValue={s.recording.quality} className="field">
                <option value="low">Low (about 60 MB/hour)</option>
                <option value="medium">Medium (about 120 MB/hour)</option>
                <option value="high">High (about 250 MB/hour)</option>
              </select>
            </Field>
          </div>
        )}
        {mode === "off" && (
          <>
            <input type="hidden" name="chunkMin" value={s.recording.chunkMin} />
            <input type="hidden" name="fps" value={s.recording.fps} />
            <input type="hidden" name="quality" value={s.recording.quality} />
          </>
        )}
      </fieldset>
      <Status state={state} />
      <Button disabled={pending}>{pending ? "Saving…" : "Save capture settings"}</Button>
    </form>
  );
}

export function StorageForm({
  provider,
  cloudName,
  apiKeyHint,
  hasSecret,
  folder,
  envConfigured,
}: {
  provider: string;
  cloudName: string;
  apiKeyHint: string;
  hasSecret: boolean;
  folder: string;
  envConfigured: boolean;
}) {
  const [state, action, pending] = useActionState(saveStorage, undefined);
  const [p, setP] = useState(provider);
  const options = [
    { v: "local", t: "This computer", d: "Saved next to the dashboard. Nothing to set up." },
    { v: "cloudinary", t: "Cloudinary", d: "Free tier covers about 25 GB. The agent uploads straight there." },
    { v: "gdrive", t: "Google Drive", d: "Coming in the next build." },
    { v: "youtube", t: "YouTube, unlisted", d: "Coming in the next build. Recordings only." },
  ];
  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.v} className="cursor-pointer">
            <input type="radio" name="provider" value={o.v} checked={p === o.v} onChange={() => setP(o.v)} className="peer sr-only" />
            <span className="block rounded-lg border border-rule bg-sheet px-4 py-3 peer-checked:border-ink peer-checked:shadow-[inset_0_0_0_1px_var(--color-ink)] peer-focus-visible:outline-2 peer-focus-visible:outline-stamp">
              <span className="block font-bold">{o.t}</span>
              <span className="block text-[13px] text-ink-3">{o.d}</span>
            </span>
          </label>
        ))}
      </div>
      {p === "cloudinary" &&
        (envConfigured ? (
          <Notice tone="ok">Cloudinary credentials come from the server environment (CLOUDINARY_URL).</Notice>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Cloud name">
              <input name="cloudName" className="field" defaultValue={cloudName} placeholder="my-cloud" />
            </Field>
            <Field label="Folder">
              <input name="folder" className="field" defaultValue={folder || "clocked"} />
            </Field>
            <Field label="API key" hint={apiKeyHint ? `Saved: ${apiKeyHint}. Leave blank to keep it.` : undefined}>
              <input name="apiKey" className="field" autoComplete="off" />
            </Field>
            <Field label="API secret" hint={hasSecret ? "Saved. Leave blank to keep it." : "Stays on this server; the agent only gets short-lived upload signatures."}>
              <input name="apiSecret" type="password" className="field" autoComplete="off" />
            </Field>
          </div>
        ))}
      <Status state={state} />
      <Button disabled={pending}>{pending ? "Saving…" : "Save storage"}</Button>
    </form>
  );
}

export function PinForm({ hasPin }: { hasPin: boolean }) {
  const [state, action, pending] = useActionState(savePin, undefined);
  return (
    <form action={action} className="space-y-4">
      <p className="text-[14px] text-ink-2">
        {hasPin
          ? "A PIN is set. Studdy asks for it before pausing tracking, changing settings or quitting."
          : "No PIN yet. Until you set one, anyone at the computer can quit Studdy."}
      </p>
      <div className="grid max-w-md gap-4 sm:grid-cols-2">
        <Field label={hasPin ? "New PIN" : "PIN"} hint="4 to 8 digits">
          <input name="pin" inputMode="numeric" pattern="\d{4,8}" type="password" className="field" required />
        </Field>
        <Field label="Repeat PIN">
          <input name="confirm" inputMode="numeric" pattern="\d{4,8}" type="password" className="field" required />
        </Field>
      </div>
      <Status state={state} />
      <Button disabled={pending}>{pending ? "Saving…" : hasPin ? "Change PIN" : "Set PIN"}</Button>
    </form>
  );
}

export function AiForm({ ai, keyHint, shared }: { ai: Omit<Settings["ai"], "apiKey">; keyHint: string; shared: string | null }) {
  const [state, action, pending] = useActionState(saveAi, undefined);
  const [provider, setProvider] = useState(ai.provider);
  const info = AI_PROVIDERS.find((p) => p.id === provider)!;
  const same = provider === ai.provider;
  return (
    <form action={action} className="space-y-5">
      {shared && <Notice tone="ok">{shared}</Notice>}
      <fieldset>
        <legend className="mb-2 text-[15px] font-bold">AI service</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {AI_PROVIDERS.map((p) => (
            <label key={p.id} className="cursor-pointer">
              <input type="radio" name="provider" value={p.id} checked={provider === p.id} onChange={() => setProvider(p.id)} className="peer sr-only" />
              <span className="block h-full rounded-lg border border-rule bg-sheet px-3 py-2.5 peer-checked:border-ink peer-checked:shadow-[inset_0_0_0_1px_var(--color-ink)] peer-focus-visible:outline-2 peer-focus-visible:outline-stamp">
                <span className="block font-bold">{p.label}</span>
                <span className="block text-[13px] text-ink-3">{p.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {info.needsKey && (
        <Field
          label={provider === "gemini" ? "Gemini API key" : provider === "claude" ? "Anthropic API key" : "API key"}
          hint={same && keyHint ? `Saved: ${keyHint}. Leave blank to keep it.` : provider === "gemini" ? "Free: open aistudio.google.com, choose Get API key. It stays on this server." : "Stays on this server; computers never see it."}
        >
          <input name="apiKey" type="password" className="field" autoComplete="off" />
        </Field>
      )}
      {(provider === "openai" || provider === "ollama") && (
        <Field label="Base URL" hint={provider === "ollama" ? "Ollama's address on this computer." : "Groq: https://api.groq.com/openai/v1 · OpenRouter: https://openrouter.ai/api/v1"}>
          <input key={provider} name="baseUrl" className="field" defaultValue={same ? ai.baseUrl ?? info.baseUrl : info.baseUrl} />
        </Field>
      )}
      <Field label="Model" hint="Saving checks your key and tells you if this model isn't available.">
        <input key={provider} name="model" className="field" defaultValue={same ? ai.model : info.model} />
      </Field>
      {same && keyHint && info.needsKey && (
        <label className="flex items-center gap-2 text-[14px] text-ink-2">
          <input type="checkbox" name="clearKey" /> Remove the saved key
        </label>
      )}
      <Toggle
        name="classify"
        defaultChecked={ai.classify}
        label="Let AI judge windows no study source matches"
        hint="Only the app name, website and window title are sent, once per window. No screenshots or keystrokes."
      />
      <Toggle name="chat" defaultChecked={ai.chat} label="Let Studdy answer questions with AI" hint="Without this, Studdy uses its built-in answers." />
      <Status state={state} />
      <Button disabled={pending}>{pending ? "Checking…" : "Save AI settings"}</Button>
    </form>
  );
}

export function FunForm({ fun }: { fun: Settings["fun"] }) {
  const [state, action, pending] = useActionState(saveFun, undefined);
  return (
    <form action={action} className="space-y-5">
      <Toggle name="sounds" defaultChecked={fun.sounds} label="Sounds" hint="Little chirps for badges and check-ins, and an alert when a distraction opens." />
      <Toggle
        name="chatty"
        defaultChecked={fun.chatty}
        label="Check in every 5 to 10 minutes"
        hint="Fun facts, quick quiz questions, water and stretch reminders, and progress updates. All built in, no AI needed."
      />
      <Field label="Nudge after this many minutes without study" hint="Studdy plays a sound and suggests opening a study source.">
        <input name="nudgeMin" type="number" min="10" max="180" defaultValue={fun.nudgeMin} className="field max-w-[140px]" />
      </Field>
      <Status state={state} />
      <Button disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
    </form>
  );
}

export function SummaryForm({ studentId, day, hasNote, aiReady }: { studentId: string; day: number; hasNote: boolean; aiReady: boolean }) {
  const [state, action, pending] = useActionState(writeSummary, undefined);
  if (!aiReady)
    return (
      <p className="text-[14px] text-ink-3">
        Add an Anthropic API key in{" "}
        <a href="/dashboard/settings#ai" className="font-bold text-ink underline underline-offset-4">
          Settings
        </a>{" "}
        and Studdy can write you a short note about each day.
      </p>
    );
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="studentId" value={studentId} />
      <input type="hidden" name="day" value={day} />
      <Button variant={hasNote ? "quiet" : "ghost"} disabled={pending}>
        {pending ? "Studdy is writing…" : hasNote ? "Write it again" : "Write a note about this day"}
      </Button>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
    </form>
  );
}

export function AdminAccountForm() {
  const [state, action, pending] = useActionState(createAdminAccount, undefined);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-3">
      <Field label="Name">
        <input name="name" className="field" required />
      </Field>
      <Field label="Email">
        <input name="email" type="email" className="field" required />
      </Field>
      <Field label="Password" hint="At least 10 characters.">
        <input name="password" type="password" minLength={10} className="field" required autoComplete="new-password" />
      </Field>
      <div className="sm:col-span-3 space-y-3">
        <Status state={state} />
        <Button disabled={pending}>{pending ? "Creating…" : "Create admin account"}</Button>
      </div>
    </form>
  );
}

export function BusinessForm() {
  const [state, action, pending] = useActionState(requestDemo, undefined);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label="Your name">
        <input name="name" className="field" required autoComplete="name" />
      </Field>
      <Field label="Company">
        <input name="company" className="field" required autoComplete="organization" />
      </Field>
      <Field label="Work email">
        <input name="email" type="email" className="field" required autoComplete="email" />
      </Field>
      <Field label="Team size">
        <select name="teamSize" className="field" defaultValue="">
          <option value="">Choose</option>
          <option>1 to 10</option>
          <option>11 to 50</option>
          <option>51 to 200</option>
          <option>200+</option>
        </select>
      </Field>
      <div className="sm:col-span-2">
        <Field label="What would you like to check?" hint="Optional. Attendance, focus on job-relevant tools, or both.">
          <textarea name="message" rows={3} maxLength={1000} className="field" />
        </Field>
      </div>
      <div className="sm:col-span-2 space-y-3">
        <Status state={state} />
        <Button disabled={pending}>{pending ? "Sending…" : "Request a demo"}</Button>
      </div>
    </form>
  );
}

export function WorkdayForm({ presentMin, partialMin }: { presentMin: number; partialMin: number }) {
  const [state, action, pending] = useActionState(saveWorkday, undefined);
  return (
    <form action={action} className="flex flex-wrap items-end gap-4">
      <Field label="Present from (hours of focused work)">
        <input name="presentHours" type="number" step="0.5" min="0.5" max="14" defaultValue={presentMin / 60} className="field max-w-[120px]" />
      </Field>
      <Field label="Partial from (hours)">
        <input name="partialHours" type="number" step="0.25" min="0.25" max="14" defaultValue={partialMin / 60} className="field max-w-[120px]" />
      </Field>
      <Button disabled={pending} variant="ghost">{pending ? "Saving…" : "Save"}</Button>
      <Status state={state} />
    </form>
  );
}
