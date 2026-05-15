import type { NeonApi } from '../../electron/preload';

declare global {
  interface Window {
    neon: NeonApi;
  }
}

export {};
