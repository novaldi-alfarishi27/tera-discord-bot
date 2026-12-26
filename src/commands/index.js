import { all, resolve, define } from './registry.js';

import './help.js';
import './play.js';
import './pause.js';
import './skip.js';
import './stop.js';
import './queue.js';
import './nowplaying.js';
import './volume.js';
import './loop.js';
import './shuffle.js';
import './seek.js';
import './join.js';
import './leave.js';
import './previous.js';
import './autoplay.js';

export function registerAll() {
  return { all, resolve, define };
}
