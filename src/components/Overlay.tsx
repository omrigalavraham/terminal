import { useEffect, useRef } from 'react';

interface Props {
  onClose: () => void;
  children: React.ReactNode;
  width?: number | string;
  height?: number | string;
}

export function Overlay({ onClose, children, width = 760, height }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center animate-fade-in"
      style={{
        background: 'rgba(0, 0, 0, 0.45)',
        backdropFilter: 'blur(6px)',
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        className="mt-20 animate-slide-up overflow-hidden rounded-xl"
        style={{
          width,
          maxWidth: '90vw',
          height,
          maxHeight: '80vh',
          background: 'var(--surface)',
          border: '1px solid var(--border-strong)',
          boxShadow: '0 24px 80px rgba(0,0,0,0.5), 0 0 0 1px var(--accent-dim)',
        }}
      >
        {children}
      </div>
    </div>
  );
}
