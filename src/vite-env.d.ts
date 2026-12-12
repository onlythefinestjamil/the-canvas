/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_STRIPE_PUBLISHABLE_KEY?: string;
  readonly VITE_CHECKOUT_ENDPOINT?: string;
  /** Feature flag. Not a secret. Off leaves the voice and likeness gate hidden. */
  readonly VITE_CANVAS_VOICE_CONSENT?: string;
}

declare module '*.png' {
  const src: string;
  export default src;
}
