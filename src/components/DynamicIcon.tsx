import React from 'react';
import * as LucideIcons from 'lucide-react';
import { resolveIconName } from '../constants/categoryCatalog';

interface IconProps extends Omit<LucideIcons.LucideProps, 'ref'> {
  name: string;
  className?: string;
  animate?: boolean;
}

const iconCache = new Map<string, React.ComponentType<Omit<LucideIcons.LucideProps, 'ref'>>>();

const getResolvedIcon = (name: string) => {
  const cached = iconCache.get(name);
  if (cached) return cached;
  const resolved = resolveIconName(name);
  const Icon =
    ((LucideIcons as Record<string, unknown>)[resolved] as
      | React.ComponentType<Omit<LucideIcons.LucideProps, 'ref'>>
      | undefined) || LucideIcons.Circle;
  iconCache.set(name, Icon);
  return Icon;
};

export const DynamicIcon = React.memo(({ name, animate = false, className, ...props }: IconProps) => {
  const RenderedIcon = getResolvedIcon(name);

  if (!animate) {
    return (
      <span className="inline-flex items-center justify-center shrink-0">
        <RenderedIcon className={className} {...props} />
      </span>
    );
  }

  return (
    <span className="inline-flex items-center justify-center shrink-0 transition-transform duration-150 ease-out hover:scale-110">
      <RenderedIcon className={className} {...props} />
    </span>
  );
});

DynamicIcon.displayName = 'DynamicIcon';
