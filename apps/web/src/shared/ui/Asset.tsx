import { type CSSProperties } from 'react';
import { assetUrl, isAssetId } from '@/shared/assets/manifest';

interface Props {
  /** Ключ из манифеста ассетов (см. shared/assets/manifest.ts). */
  id: string;
  alt?: string;
  className?: string;
  style?: CSSProperties;
}

/** Картинка из манифеста: пути к файлам живут в одном месте, шаблоны не знают о папках. */
export function Asset({ id, alt = '', className, style }: Props) {
  if (!isAssetId(id)) return null;
  return <img src={assetUrl(id)} alt={alt} className={className} style={style} draggable={false} decoding="async" />;
}
