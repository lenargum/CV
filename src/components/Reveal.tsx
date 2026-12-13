import { useEffect, useRef, type ReactNode } from 'react';

type RevealTag = 'div' | 'section' | 'article';

interface RevealProps {
  id?: string;
  readingBlock?: boolean;
  children: ReactNode;
  /** Which element to render. Keeps DOM semantics identical to the original markup. */
  as?: RevealTag;
  className?: string;
  /** How much of the element must be visible before it fires (0..1). */
  amount?: number;
  /** Render the plain element with no animation (e.g. nested/compact layouts). */
  disabled?: boolean;
}

/**
 * Scroll-into-view reveal: content fades in the first time it
 * enters the viewport (once per mount — re-runs when the CV re-mounts on a
 * profile/language View Transition, which reads as a pleasant re-reveal).
 *
 * Honors prefers-reduced-motion (renders static, no transform/opacity anim).
 * Printing is unaffected: the downloadable PDFs come from the separate /pdf
 * route, and a print-media guard in global.css neutralises any inline motion
 * styles if someone prints the live site mid-animation.
 */
export default function Reveal({
  children,
  as = 'div',
  className,
  amount = 0,
  disabled = false,
  readingBlock = false,
  id,
}: RevealProps) {
  const elementRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const element = elementRef.current;
    if (!element || disabled || !('IntersectionObserver' in window)) return;
    const bounds = element.getBoundingClientRect();
    if (bounds.top < window.innerHeight && bounds.bottom > 0) return;

    let animation: Animation | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      animation = element.animate(
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: 200, easing: 'ease-out' }
      );
    }, { threshold: amount });
    observer.observe(element);
    return () => {
      observer.disconnect();
      animation?.cancel();
    };
  }, [amount, disabled]);

  const Tag = as;
  return (
    <Tag id={id} className={className} data-reading-block={readingBlock || undefined} ref={element => { elementRef.current = element; }}>
      {children}
    </Tag>
  );
}
