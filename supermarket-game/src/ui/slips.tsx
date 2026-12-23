/** News on small slips in the corner, the last one below. They come and go by themselves and take no clicks. */
import type { ReadonlySignal } from '@preact/signals';
import { Icon } from './icons/icon';
import { Paper } from './paper/paper';
import type { OpenSlip } from './ui';

export function SlipsLayer({ slips }: { slips: ReadonlySignal<readonly OpenSlip[]> }) {
  return (
    <div class="layer layer-slips" role="status">
      {slips.value.map(({ key, text, icon, stock = 'milk' }) => (
        <div key={key} class="news">
          <Paper shape="slip" stock={stock}>
            {icon && <Icon name={icon} />}
            <span>{text}</span>
          </Paper>
        </div>
      ))}
    </div>
  );
}
