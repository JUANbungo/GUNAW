// Preloads all UI PNGs, backgrounds and hero sprite strips.
// Missing files resolve to null (with a warning) so the UI flow never blocks.

export class Preloader {
  private images = new Map<string, HTMLImageElement | null>();

  get(path: string): HTMLImageElement | null {
    return this.images.get(path) ?? null;
  }

  async load(paths: string[], onProgress: (loaded: number, total: number) => void): Promise<void> {
    let loaded = 0;
    const total = paths.length;

    await Promise.all(
      paths.map(
        (path) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => {
              this.images.set(path, img);
              loaded++;
              onProgress(loaded, total);
              resolve();
            };
            img.onerror = () => {
              console.warn(`UI asset missing: ${path}`);
              this.images.set(path, null);
              loaded++;
              onProgress(loaded, total);
              resolve();
            };
            img.src = path;
          })
      )
    );
  }
}
