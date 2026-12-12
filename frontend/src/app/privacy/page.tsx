import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy draft",
  description: "Draft privacy note for legal review. Not a public policy URL.",
  robots: { index: false, follow: false },
};

export default function PrivacyPage() {
  return (
    <main id="studio-main" className="max-w-2xl mx-auto px-6 py-12 space-y-4 text-sm leading-relaxed">
      <p className="text-danger font-semibold">DRAFT for Jamil&apos;s legal review. This is not a published privacy policy and it is not a URL for App Store Connect or the Play Console.</p>
      <h1 className="text-2xl font-bold">Privacy</h1>
      <p>The Canvas is a local creative studio from Momentum Labs. This draft describes the build in this repository.</p>

      <h2 className="text-lg font-semibold pt-2">Stored on this machine</h2>
      <p>
        Prompts, gallery images and video, image-editor adjustments, and a local demo account stay on this machine. Desktop provider API keys are encrypted with the operating system and are not stored in localStorage or compiled in from environment variables. Passwords are hashed with PBKDF2 (SHA-256, 600,000 iterations, and a per-account salt) and never leave the device as a password. There is no Canvas account server in this build.
      </p>
      <p>
        When a provider returns a file the app can read, a copy is kept in this browser&apos;s IndexedDB so the gallery can open after the provider link expires.
      </p>

      <h2 className="text-lg font-semibold pt-2">Sent off the machine</h2>
      <p>
        A generation is sent to the provider you chose, with the API key you saved, only when that provider is wired. Models marked not wired do not send a request. The Next server holds CANVAS_API_TOKEN and does not give that secret to the browser. The fallback page on the engine receives a short-lived ticket instead.
      </p>
      <p>
        The local engine also writes a credit log (time, model, cost, and the prompt) on disk for the person running the install. The credits API does not return the prompt text.
      </p>

      <h2 className="text-lg font-semibold pt-2">Voice, likeness, and uploads</h2>
      <p>
        This build narrates with a preset Kokoro voice. It does not clone a voice and it does not turn a photo into a talking head. If a later build accepts a voice sample, a face, or any other recording of a person, generation must stop until the user confirms they are that person or have their permission to use their voice and likeness. Do not upload someone else&apos;s voice or face to make them appear to say or do something they did not.
      </p>

      <h2 className="text-lg font-semibold pt-2">Billing</h2>
      <p>
        Paid plans are not turned on unless checkout is configured and a payment provider confirms it. This build does not store card numbers. Checkout is not configured.
      </p>

      <h2 className="text-lg font-semibold pt-2">Deletion</h2>
      <p>
        Delete the local account from Settings. That removes it from this device only. Clear the app storage to remove gallery items, saved previews, and API keys.
      </p>

      <p className="text-muted">Questions and corrections for this draft go to Jamil before any public URL is chosen.</p>
      <p className="flex gap-4">
        <Link href="/terms" className="underline">Terms draft</Link>
        <Link href="/" className="underline">Back</Link>
      </p>
    </main>
  );
}
