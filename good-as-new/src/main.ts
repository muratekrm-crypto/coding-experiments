/** Good as New. Everything begins here. */
import { App } from './app/app.ts';
import { Loop } from './app/loop.ts';
import { handles } from './app/handles.ts';
import { wanted } from './app/scenes.ts';
import { installTestApi, whenReady } from './test/api.ts';

const [view, papers] = ['view', 'ui'].map((id) => document.getElementById(id));
if (!view || !papers) throw new Error('index.html has lost the place for the picture or the one for the papers');

const loop = new Loop('real');
installTestApi(loop);
const app = new App(view, papers, loop, wanted());
handles(app);
whenReady(app.open(), 'the shop');
loop.start();
