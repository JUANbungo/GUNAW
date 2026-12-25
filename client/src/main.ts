// Entry point — screen flow: Loading -> Main Menu -> Class Select -> Game world.
// Menu screens are DOM/CSS inside a responsive 16:9 stage; the canvas is used for gameplay.

import type { ClassId } from '@gunaw/shared';
import { Game } from './core/Game';
import { MusicPlayer } from './ui/audio';
import { EmberField } from './ui/embers';
import { ClassSelectUI } from './ui/classSelect';
import { ModalManager } from './ui/modals';
import { initMainMenu } from './ui/mainMenu';
import { Preloader } from './ui/preloader';
import { initSfx } from './ui/sfx';
import { loadSettings } from './ui/settings';
import { STAGE_WIDTH, UI_IMAGE_PATHS } from './ui/config';
import './style.css';

type ScreenName = 'loading' | 'mainmenu' | 'classselect';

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
  classselect: document.getElementById('screen-classselect')!,
};
let currentScreen: ScreenName = 'loading';

const settings = loadSettings();
initSfx(settings);
const preloader = new Preloader();
const embers = new EmberField(document.getElementById('ember-canvas') as HTMLCanvasElement);

const music = new MusicPlayer(`${import.meta.env.BASE_URL}assets/audio/bgm/menu.mp3`, settings.musicVolume);

const tryPlayMusic = () => {
  if (currentScreen !== 'mainmenu' && currentScreen !== 'classselect') return;
  if (!music.isPaused) return;
  music.fadeIn();
};
stage.addEventListener('pointerdown', tryPlayMusic);

const modals = new ModalManager(settings, {
  onExitConfirm: () => {
    window.close();
    // Browsers only let scripts close tabs they opened; otherwise say what to do.
    setTimeout(() => {
      document.querySelector('#modal-exit .modal-text')!.textContent =
        'Your browser does not let the game close this tab. Please close it yourself.';
    }, 200);
  },
  onMusicVolume: (volume) => music.setVolume(volume),
});

const classSelectUI = new ClassSelectUI(preloader, {
  onBack: () => showScreen('mainmenu'),
  onPlay: (classId) => startGame(classId),
});

initMainMenu({
  onStart: () => showScreen('classselect'),
  onOptions: () => modals.open('options'),
  onExit: () => modals.open('exit'),
  onCredits: () => modals.open('credits'),
});

function showScreen(name: ScreenName): void {
  if (currentScreen === 'classselect') classSelectUI.exit();
  currentScreen = name;

  for (const [key, el] of Object.entries(screens)) {
    el.classList.toggle('hidden', key !== name);
  }

  if (name === 'classselect') {
    classSelectUI.enter();
  }
  if (name === 'mainmenu') {
    embers.start();
  } else {
    embers.stop();
  }
  if (name === 'mainmenu' || name === 'classselect') {
    music.fadeIn();
  }
}

function startGame(classId: ClassId): void {
  music.fadeOut();
  modals.closeAll();
  classSelectUI.exit();
  embers.stop();
  for (const el of Object.values(screens)) el.classList.add('hidden');
  gameCanvas.classList.remove('hidden');
  new Game('game-canvas', classId);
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
