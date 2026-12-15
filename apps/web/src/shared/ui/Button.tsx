import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
}

/** Основная кнопка проекта. Все варианты (secondary/ghost/block) — классы на .btn. */
export function Button({ children, className, type = 'button', ...rest }: Props) {
  return (
    <button type={type} className={`btn btn--primary${className ? ` ${className}` : ''}`} {...rest}>
      {children}
    </button>
  );
}
