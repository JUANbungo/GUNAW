// Asset loader — loads images and provides them to scenes.
// Sprite paths are defined in utils/constants.ts. Replace with your assets.

export interface LoadableAsset {
  key: string;
  path: string;
}

export class AssetLoader {
  private images: Map<string, HTMLImageElement> = new Map();
  private onProgress?: (loaded: number, total: number) => void;

  setOnProgress(cb: (loaded: number, total: number) => void) {
    this.onProgress = cb;
  }

  async load(assets: LoadableAsset[]): Promise<void> {
    let loaded = 0;
    const total = assets.length;

    const promises = assets.map((asset) => {
      return new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          this.images.set(asset.key, img);
          loaded++;
          this.onProgress?.(loaded, total);
          resolve();
        };
        img.onerror = () => {
          // Use a placeholder colored rectangle if asset is missing
          console.warn(`Asset not found: ${asset.path}, using placeholder`);
          const placeholder = this.createPlaceholder(asset.key);
          this.images.set(asset.key, placeholder);
          loaded++;
          this.onProgress?.(loaded, total);
          resolve();
        };
        img.src = asset.path;
      });
    });

    await Promise.all(promises);
  }

  private createPlaceholder(key: string): HTMLImageElement {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 144;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#3a2a4a';
    ctx.fillRect(0, 0, 160, 144);
    ctx.strokeStyle = '#c0a060';
    ctx.strokeRect(2, 2, 156, 140);
    ctx.fillStyle = '#c0a060';
    ctx.font = '14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(key, 80, 72);
    const img = new Image();
    img.src = canvas.toDataURL();
    return img;
  }

  get(key: string): HTMLImageElement | undefined {
    return this.images.get(key);
  }
}
