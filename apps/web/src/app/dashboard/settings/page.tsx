import type { Metadata } from "next";
import { can, requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { cloudinaryEnvConfigured } from "@/lib/storage";
import { AiForm, CaptureForm, FunForm, PinForm, StorageForm, TrackingForm } from "@/components/forms";
import { aiUsable, effectiveAi } from "@/lib/data";
import { H2, LockedNote } from "@/components/ui";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const { settings } = await getSettings(user.id);
  const c = settings.storage.cloudinary;
  return (
    <div className="space-y-14">
      <h1 className="font-display text-[56px] font-black leading-none">Settings</h1>

      <section id="pin" className="max-w-3xl">
        <H2>Parent PIN</H2>
        <PinForm hasPin={!!settings.pin} />
      </section>

      <section id="tracking" className="max-w-3xl">
        <H2>What counts</H2>
        {can(user, "sources") ? <TrackingForm s={settings} /> : <LockedNote />}
      </section>

      <section id="ai" className="max-w-3xl">
        <H2>AI</H2>
        <p className="mb-5 text-[15px] text-ink-2">
          With a free Gemini key (or a local model), Studdy can decide about windows none of your study sources cover, answer the student&apos;s questions,
          and write you a short note about each day. You review every AI decision on the Study sources page.
        </p>
        {can(user, "ai") ? <AiForm
          ai={{ provider: settings.ai.provider, model: settings.ai.model, baseUrl: settings.ai.baseUrl, classify: settings.ai.classify, chat: settings.ai.chat }}
          keyHint={settings.ai.apiKey ? `…${settings.ai.apiKey.slice(-4)}` : ""}
          shared={!aiUsable(settings.ai) && (await effectiveAi(user.id)) ? "AI is on through the admin's shared setup. Add your own key only if you want to." : null}
        /> : <LockedNote />}
      </section>

      <section id="fun" className="max-w-3xl">
        <H2>Studdy&apos;s personality</H2>
        {can(user, "fun") ? <FunForm fun={settings.fun} /> : <LockedNote />}
      </section>

      <section id="capture" className="max-w-3xl">
        <H2>Screenshots and recordings</H2>
        <p className="mb-5 text-[15px] text-ink-2">
          Studdy always keeps the app-by-app log for free. Captures are optional proof on top. The student sees a REC mark on Studdy whenever the screen is being recorded.
        </p>
        {can(user, "capture") ? <CaptureForm s={settings} /> : <LockedNote />}
      </section>

      <section id="storage" className="max-w-3xl">
        <H2>Where captures are stored</H2>
        {can(user, "capture") ? <StorageForm
          provider={settings.storage.provider}
          cloudName={c?.cloudName ?? ""}
          apiKeyHint={c?.apiKey ? `…${c.apiKey.slice(-4)}` : ""}
          hasSecret={!!c?.apiSecret}
          folder={c?.folder ?? "clocked"}
          envConfigured={cloudinaryEnvConfigured()}
        /> : <LockedNote />}
      </section>

      <section id="modes" className="max-w-3xl">
        <H2>Modes</H2>
        <p className="mb-4 text-[15px] text-ink-2">Studdy is built to time any kind of practice. Study mode is live; the others are on the way.</p>
        <ul className="ruled border-y border-rule">
          <li className="flex items-baseline justify-between gap-4 py-3">
            <span>
              <strong>Study</strong>
              <span className="block text-[14px] text-ink-3">Apps, websites and PDFs on the student&apos;s computer.</span>
            </span>
            <span className="font-bold text-[#1d6b31]">On</span>
          </li>
          <li className="flex items-baseline justify-between gap-4 py-3">
            <span>
              <strong>Workout</strong>
              <span className="block text-[14px] text-ink-3">A webcam or room camera counts reps and active minutes with pose detection.</span>
            </span>
            <span className="text-ink-3">Coming soon</span>
          </li>
          <li className="flex items-baseline justify-between gap-4 py-3">
            <span>
              <strong>Training and practice</strong>
              <span className="block text-[14px] text-ink-3">Music, sport or skill drills timed from a camera feed, including CCTV.</span>
            </span>
            <span className="text-ink-3">Coming soon</span>
          </li>
        </ul>
      </section>

      <section className="max-w-3xl text-[15px] text-ink-2">
        <H2>Account</H2>
        <p>
          Signed in as <strong className="text-ink">{user.email}</strong>.
        </p>
      </section>
    </div>
  );
}
