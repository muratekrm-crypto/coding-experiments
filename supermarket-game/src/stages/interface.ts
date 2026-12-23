/**
 * Everything the interface is made of: ?stage=interface&page=order. In scripts __sc.page('order') turns to another one.
 */
import type { Module, Stage } from '../app';
import { createInterface } from '../ui/module';
import { openPage, type PageName } from '../ui/samples/pages';

declare module '../test/api' {
  interface TestApi {
    page(name: PageName): void;
  }
}

const samples: Module = {
  id: 'interface_samples',
  init(ctx) {
    if (ctx.test) ctx.test.page = (name) => openPage(ctx, name);
  },
  reset(ctx) {
    openPage(ctx, (new URLSearchParams(location.search).get('page') ?? 'order') as PageName);
  },
};

export const stage: Stage = { preset: 'slice', modules: [createInterface(), samples] };
