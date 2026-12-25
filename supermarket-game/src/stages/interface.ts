/**
 * Everything the interface is made of: ?stage=interface&page=order. In scripts __sc.page('order') turns to another one.
 */
import type { Module, Stage } from '../app';
import { createInterface } from '../ui/module';
import { openPage, type PageName } from '../ui/samples/pages';
import type { Sheet } from '../ui/screens/daysheet.lines';

declare module '../test/api' {
  interface TestApi {
    /** `sheet`: what stands on the day sheet, in place of the example. */
    page(name: PageName, sheet?: Sheet): void;
  }
}

const samples: Module = {
  id: 'interface_samples',
  init(ctx) {
    if (ctx.test) ctx.test.page = (name, sheet) => openPage(ctx, name, sheet);
  },
  reset(ctx) {
    openPage(ctx, (new URLSearchParams(location.search).get('page') ?? 'order') as PageName);
  },
};

export const stage: Stage = { preset: 'slice', modules: [createInterface(), samples] };
