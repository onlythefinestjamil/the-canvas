import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms draft",
  description: "Draft terms for legal review. Not a public terms URL.",
  robots: { index: false, follow: false },
};

export default function TermsPage() {
  return (
    <main id="studio-main" className="max-w-2xl mx-auto px-6 py-12 space-y-4 text-sm leading-relaxed">
      <p className="text-danger font-semibold">DRAFT for Jamil&apos;s legal review. This is not a published terms of service and it is not wired to a public URL.</p>
      <h1 className="text-2xl font-bold">Terms of use</h1>
      <p>These draft terms are for The Canvas, a local creative studio from Momentum Labs. They are a starting point for counsel, not a contract.</p>

      <h2 className="text-lg font-semibold pt-2">The product</h2>
      <p>
        The Canvas can call third-party image models with a key you supply, and it can run a local video pipeline on a machine you control. Accounts, plans, and credits in the desktop app are stored on that device. They are not a Momentum Labs login.
      </p>

      <h2 className="text-lg font-semibold pt-2">Your content</h2>
      <p>
        You are responsible for the prompts you submit and the files you keep. Do not use The Canvas to infringe someone else&apos;s copyright, trademark, or privacy, or to create deceptive material about a real person.
      </p>

      <h2 className="text-lg font-semibold pt-2">Voice and likeness</h2>
      <p>
        Preset narration voices in this build are model voices, not a recording of a customer. You may not upload a person&apos;s voice, face, or performance unless you are that person or you have their permission. If voice cloning or talking-head video is added later, the product must ask for that confirmation before it generates, and it must refuse the job when the confirmation is missing. You may not use a generated voice or likeness to impersonate someone, to fake an endorsement, or to make sexual content of a real person.
      </p>

      <h2 className="text-lg font-semibold pt-2">Paid plans</h2>
      <p>
        Prices shown in the app are not a charge. A paid plan is not applied unless a configured checkout confirms payment. This build does not confirm payment. Do not treat a local plan change as a purchase.
      </p>

      <h2 className="text-lg font-semibold pt-2">Provider keys and cost</h2>
      <p>
        Keys you paste into Settings are sent to that provider when you generate with a wired model. You are responsible for the provider&apos;s fees and for keeping the key private. The local engine&apos;s install token stays on the server that runs Next or on the machine that runs the engine.
      </p>

      <h2 className="text-lg font-semibold pt-2">No warranty</h2>
      <p>
        The software is provided as a work in progress. Generated images, video, and audio can be wrong, incomplete, or unavailable. Momentum Labs does not promise a particular model, uptime, or result.
      </p>

      <p className="text-muted">Counsel should replace this draft, name the legal entity, and choose a public URL before any store listing or signup.</p>
      <p className="flex gap-4">
        <Link href="/privacy" className="underline">Privacy draft</Link>
        <Link href="/" className="underline">Back</Link>
      </p>
    </main>
  );
}
