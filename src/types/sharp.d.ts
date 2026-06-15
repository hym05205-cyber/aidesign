declare module 'sharp' {
  interface ResizeOptions {
    fit?: string;
    withoutEnlargement?: boolean;
  }

  interface JpegOptions {
    quality?: number;
  }

  interface SharpInstance {
    resize(width: number, height: number, options?: ResizeOptions): SharpInstance;
    jpeg(options?: JpegOptions): SharpInstance;
    toBuffer(): Promise<Buffer>;
  }

  function sharp(input?: Buffer | Uint8Array): SharpInstance;
  export = sharp;
}
