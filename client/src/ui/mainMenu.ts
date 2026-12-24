// Main menu buttons: START / OPTIONS / EXIT / CREDITS (Warcraft left panel layout).

import { initButton } from './buttons';

interface MainMenuHandlers {
  onStart: () => void;
  onOptions: () => void;
  onExit: () => void;
  onCredits: () => void;
}

export function initMainMenu(handlers: MainMenuHandlers): void {
  const wire = (imgId: string, base: string, onClick: () => void) => {
    const img = document.getElementById(imgId) as HTMLImageElement | null;
    if (!img) return;
    initButton(img, `${import.meta.env.BASE_URL}assets/ui/buttons/${base}`);
    img.addEventListener('click', onClick);
  };

  wire('btn-start', 'btn_start', handlers.onStart);
  wire('btn-options', 'btn_options', handlers.onOptions);
  wire('btn-exit', 'btn_exit', handlers.onExit);
  wire('btn-credits', 'btn_credits', handlers.onCredits);
}
