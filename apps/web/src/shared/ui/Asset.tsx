import type { CSSProperties } from 'react';
import { ASSET_MANIFEST, assetUrl } from '@/shared/assets/manifest';

interface Props {
  id: string;
  alt?: string;
  className?: string;
  style?: CSSProperties;
}

/** Картинка по asset id. Размеры берутся из манифеста, чтобы не было прыжков вёрстки. */
export function Asset({ id, alt = '', className, style }: Props) {
  const e = ASSET_MANIFEST[id];
  return (
    <img
      src={assetUrl(id)}
      alt={alt}
      width={e?.width}
      height={e?.height}
      className={className}
      style={style}
      draggable={false}
      decoding="async"
    />
  );
}
