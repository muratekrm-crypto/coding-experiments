// Entry point. Milestone M0 skeleton: proves the canvas gets a WebGL 2 context
// and that the test hooks are compiled into test builds only.

import { WebGLRenderer } from 'three';

const canvas = document.getElementById('view') as HTMLCanvasElement;
canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block';
document.body.style.margin = '0';

function boot(): void {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true });
  } catch {
    document.getElementById('ui')!.textContent = 'Hold the Sprinkles needs WebGL 2, and this browser would not start it.';
    return;
  }
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0xff9ec0, 1);
  renderer.clear();
  if (__TEST_HOOKS__) {
    void import('./testhooks/index.ts').then((m) => m.installTestHooks({ webgl2: renderer.capabilities.isWebGL2 }));
  }
}

boot();
