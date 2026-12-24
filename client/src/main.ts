// Entry point — screen flow: Loading -> Main Menu -> Game world (no class select).
// Menu screens are DOM/CSS inside a responsive 16:9 stage; the canvas is used for gameplay.

import type { ClassId } from '@gunaw/shared';
import { Game } from './core/Game';
import { MusicPlayer, SfxPlayer } from './ui/audio';
import { EmberField } from './ui/embers';
import { ModalManager } from './ui/modals';
import { initMainMenu } from './ui/mainMenu';
import { Preloader } from './ui/preloader';
import { loadSettings } from './ui/settings';
import { STAGE_WIDTH, UI_IMAGE_PATHS, SFX_PATHS } from './ui/config';
import './style.css';

type ScreenName = 'loading' | 'mainmenu';

// Default party leader; switch in-game via the character panel (C, keys 1-4).
const DEFAULT_CLASS: ClassId = 'penitente';

const stage = document.getElementById('stage')!;
const gameCanvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const loadingStatus = document.getElementById('loading-status')!;
const loadingFill = document.getElementById('loading-bar-fill')!;

// 1 design px (--u) = stageWidth / 1344, so the whole UI scales with the stage.
const applyStageScale = () => {
  stage.style.setProperty('--u', `${stage.clientWidth / STAGE_WIDTH}px`);
};
new ResizeObserver(applyStageScale).observe(stage);
applyStageScale();

const screens: Record<ScreenName, HTMLElement> = {
  loading: document.getElementById('screen-loading')!,
  mainmenu: document.getElementById('screen-mainmenu')!,
};
let currentScreen: ScreenName = 'loading';

const settings = loadSettings();
const preloader = new Preloader();
const embers = new EmberField(document.getElementById('ember-canvas') as HTMLCanvasElement);

const music = new MusicPlayer('/assets/audio/bgm/menu.mp3', settings.musicVolume);
const sfx = new SfxPlayer(settings);
void sfx.load(SFX_PATHS);

const tryPlayMusic = () => {
  if (currentScreen !== 'mainmenu') return;
  if (!music.isPaused) return;
  music.fadeIn();
};
stage.addEventListener('pointerdown', tryPlayMusic);

const modals = new ModalManager(settings, {
  onExitConfirm: () => window.close(),
  onMusicVolume: (volume) => music.setVolume(volume),
});

initMainMenu({
  onStart: () => startGame(DEFAULT_CLASS),
  onOptions: () => modals.open('options'),
  onExit: () => modals.open('exit'),
  onCredits: () => modals.open('credits'),
});

function showScreen(name: ScreenName): void {
  currentScreen = name;

  for (const [key, el] of Object.entries(screens)) {
    el.classList.toggle('hidden', key !== name);
  }

  if (name === 'mainmenu') {
    embers.start();
    music.fadeIn();
  } else {
    embers.stop();
  }
}

function startGame(classId: ClassId): void {
  music.fadeOut();
  modals.closeAll();
  embers.stop();
  for (const el of Object.values(screens)) el.classList.add('hidden');
  gameCanvas.classList.remove('hidden');
  const game = new Game('game-canvas', classId);
  game.sfx = sfx;
  game.onExitToMenu = () => {
    game.stop();
    gameCanvas.classList.add('hidden');
    showScreen('mainmenu');
  };
}

// Load everything behind the loading screen, then enter the main menu.
showScreen('loading');
preloader
  .load(UI_IMAGE_PATHS, (loaded, total) => {
    const pct = Math.min(100, Math.round((loaded / total) * 100));
    loadingStatus.textContent = `LOADING... ${pct}%`;
    loadingFill.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
  })
  .then(() => {
    loadingStatus.textContent = 'LOADING... 100%';
    loadingFill.style.clipPath = 'inset(0 0% 0 0)';
    setTimeout(() => showScreen('mainmenu'), 400);
  });
