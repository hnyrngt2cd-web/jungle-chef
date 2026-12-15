interface Props {
  title: string;
  hint?: string;
}

/** Заголовок экрана с необязательной подсказкой. */
export function ScreenHead({ title, hint }: Props) {
  return (
    <div className="screen-head">
      <h1 className="screen-head__title">{title}</h1>
      {hint && <p className="screen-head__hint">{hint}</p>}
    </div>
  );
}
