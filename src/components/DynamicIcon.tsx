import React from 'react';
import * as LucideIcons from 'lucide-react';
import { motion } from 'motion/react';
import { resolveIconName } from '../constants/categoryCatalog';

interface IconProps extends Omit<LucideIcons.LucideProps, 'ref'> {
  name: string;
  className?: string;
  animate?: boolean;
}

export const DynamicIcon = ({ name, animate = true, ...props }: IconProps) => {
  const resolved = resolveIconName(name);
  const Icon = (LucideIcons as Record<string, unknown>)[resolved] as
    | React.ComponentType<Omit<LucideIcons.LucideProps, 'ref'>>
    | undefined;

  const RenderedIcon = Icon || LucideIcons.Circle;

  if (!animate) {
    return (
      <span className="inline-flex items-center justify-center shrink-0">
        <RenderedIcon {...props} />
      </span>
    );
  }

  return (
    <motion.span
      whileHover={{ scale: 1.12, rotate: 4 }}
      transition={{ type: 'spring', stiffness: 400, damping: 18 }}
      className="inline-flex items-center justify-center shrink-0"
    >
      <RenderedIcon {...props} />
    </motion.span>
  );
};
