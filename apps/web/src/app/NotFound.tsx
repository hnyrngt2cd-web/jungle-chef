import { Link } from 'react-router-dom';
import { ScreenHead } from '@/shared/ui/ScreenHead';

export default function NotFound() {
  return (
    <>
      <ScreenHead title="Страница не найдена" hint="Такого экрана нет. Вернись в комнату." />
      <Link to="/" className="btn btn--primary btn--block">
        В комнату
      </Link>
    </>
  );
}
