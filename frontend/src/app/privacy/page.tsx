import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy — The Canvas",
  description: "What The Canvas stores on this machine and what it sends to providers.",
};

export default function PrivacyPage() {
  return (
    <main className="max-w-2xl mx-auto px-6 py-12 space-y-4 text-sm leading-relaxed">
      <h1 className="text-2xl font-bold">Privacy</h1>
      <p>The Canvas is a local creative studio. This page describes this build, not a hosted account system.</p>
      <h2 className="text-lg font-semibold pt-2">Stored on this machine</h2>
      <p>
        Prompts, gallery items, image adjustments, provider API keys, and a local demo account (email and a SHA-256 password hash) stay in this app&apos;s storage. There is no Canvas account server in this build.
      </p>
      <h2 className="text-lg font-semibold pt-2">Sent off the machine</h2>
      <p>
        A generation is sent to the provider you chose, with the API key you saved, only when that provider is wired. Unwired models do not send a request. The local engine accepts generation only with the CANVAS_API_TOKEN configured for this install.
      </p>
      <h2 className="text-lg font-semibold pt-2">Billing</h2>
      <p>
        Paid plans are not turned on unless checkout is configured and a payment provider confirms it. This build does not store card numbers.
      </p>
      <h2 className="text-lg font-semibold pt-2">Deletion</h2>
      <p>
        Delete the local account from Settings. That removes it from this device only. Clear the app storage to remove gallery items and API keys.
      </p>
      <p className="text-muted">
        A public HTTPS privacy URL for App Store Connect or Play Console is not hosted from this repository.
      </p>
      <Link href="/" className="underline">Back</Link>
    </main>
  );
}
