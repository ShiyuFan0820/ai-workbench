import { ICONS, type IconName } from '../lib/icons.ts';

export function Icon({ name, size = 18, class: cls, style }: { name: IconName; size?: number; class?: string; style?: string }) {
  return (
    <span
      class={cls ? `icon ${cls}` : 'icon'}
      style={`width:${size}px;height:${size}px;${style ?? ''}`}
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  );
}
