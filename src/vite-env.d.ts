/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_STRIPE_PUBLISHABLE_KEY?: string;
  readonly VITE_CHECKOUT_ENDPOINT?: string;
}

declare module '*.png' {
  const src: string;
  export default src;
}
