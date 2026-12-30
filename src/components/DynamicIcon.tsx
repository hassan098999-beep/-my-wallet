import React from 'react';
import * as LucideIcons from 'lucide-react';
import { resolveIconName } from '../constants/categoryCatalog';

interface IconProps extends Omit<LucideIcons.LucideProps, 'ref'> {
  name: string;
  className?: string;
  animate?: boolean;
}

const iconCache = new Map<string, React.ComponentType<Omit<LucideIcons.LucideProps, 'ref'>>>();

const isValidComponent = (
  candidate: unknown
): candidate is React.ComponentType<Omit<LucideIcons.LucideProps, 'ref'>> =>
  typeof candidate === 'function' ||
  (typeof candidate === 'object' && candidate !== null && '$$typeof' in candidate);

const getResolvedIcon = (name: string) => {
  const safeKey = typeof name === 'string' && name ? name : 'Circle';
  const cached = iconCache.get(safeKey);
  if (cached) return cached;
  const resolved = resolveIconName(safeKey);
  const candidate = (LucideIcons as Record<string, unknown>)[resolved];
  const Icon = isValidComponent(candidate) ? candidate : LucideIcons.Circle;
  iconCache.set(safeKey, Icon);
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
