// Wires normal / hover / pressed image states onto a button <img>.

export type ButtonState = 'normal' | 'hover' | 'pressed';

export function initButton(img: HTMLImageElement, basePath: string): void {
  const setState = (state: ButtonState) => {
    img.src = `${basePath}_${state}.png`;
  };

  setState('normal');
  img.addEventListener('mouseenter', () => setState('hover'));
  img.addEventListener('mouseleave', () => setState('normal'));
  img.addEventListener('mousedown', () => setState('pressed'));
  img.addEventListener('mouseup', () => setState('hover'));
}
