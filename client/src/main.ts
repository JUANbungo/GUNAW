// Entry point

import { Game } from './core/Game';

// Wait for DOM, hide loading text, start game
const loadingText = document.getElementById('loading-text');
if (loadingText) loadingText.style.display = 'none';

new Game('game-canvas');
