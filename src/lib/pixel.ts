// Browser side of the Meta pixel. Every call is a no-op until the visitor accepts ad cookies
// (the pixel script is only loaded then, see components/meta-pixel.tsx).

type Fbq = (...args: unknown[]) => void;
declare global {
  interface Window {
    fbq?: Fbq;
  }
}

export const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

/** Standard Meta event (Lead, InitiateCheckout…); eventId lets Meta merge it with a server copy */
export function track(event: string, params?: Record<string, unknown>, eventId?: string) {
  window.fbq?.("track", event, params ?? {}, eventId ? { eventID: eventId } : undefined);
}
