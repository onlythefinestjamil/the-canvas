/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_STRIPE_PUBLISHABLE_KEY?: string;
  readonly VITE_CHECKOUT_ENDPOINT?: string;
  readonly VITE_OPENAI_API_KEY?: string;
  readonly VITE_STABILITY_API_KEY?: string;
  readonly VITE_FAL_API_KEY?: string;
  readonly VITE_GOOGLE_API_KEY?: string;
  readonly VITE_RUNWAY_API_KEY?: string;
  readonly VITE_MINIMAX_API_KEY?: string;
  readonly VITE_CLOUDFLARE_API_KEY?: string;
}

declare module '*.png' {
  const src: string;
  export default src;
}
