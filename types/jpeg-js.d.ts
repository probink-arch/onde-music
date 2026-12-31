declare module 'jpeg-js' {
  export function decode(
    data: Uint8Array | ArrayBuffer,
    opts?: { useTArray?: boolean; formatAsRGBA?: boolean; maxMemoryUsageInMB?: number },
  ): {
    width: number;
    height: number;
    data: Uint8Array;
  };
}
