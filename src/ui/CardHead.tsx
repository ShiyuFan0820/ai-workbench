import { Icon } from './Icon.tsx';
import { T } from './T.tsx';
import type { IconName } from '../lib/icons.ts';
import type { L } from '../i18n/index.ts';

export function CardHead({ icon, color, label, right, href }: { icon: IconName; color: string; label: L | string; right?: L | string; href?: string }) {
  return (
    <div class="card-h" style={`color:${color}`}>
      <Icon name={icon} size={15} />
      <span>
        <T v={label} />
      </span>
      {href ? (
        <a class="right hover:text-ink-2" href={href}>
          <T v={right ?? { zh: '全部', en: 'All' }} />
          <Icon name="chevron" size={11} />
        </a>
      ) : (
        right && (
          <span class="right">
            <T v={right} />
          </span>
        )
      )}
    </div>
  );
}
