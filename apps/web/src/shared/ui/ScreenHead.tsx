interface Props {
  title: string;
  hint?: string;
}

export function ScreenHead({ title, hint }: Props) {
  return (
    <header className="screen-head">
      <h1 className="screen-head__title">{title}</h1>
      {hint && <p className="screen-head__hint">{hint}</p>}
    </header>
  );
}
