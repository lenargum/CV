import { useEffect, useRef } from 'react';

export const readingCardGap = 16;

function scrollToCard(card: HTMLElement, behavior: ScrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth') {
  const heading = card.closest('section')?.querySelector('.cv-reading-heading');
  const rect = card.getBoundingClientRect();
  const clearTop = (heading?.getBoundingClientRect().height ?? 0) + readingCardGap;
  const targetTop = Math.max(clearTop, (window.innerHeight - rect.height) / 2);
  window.scrollTo({ top: Math.floor(window.scrollY + rect.top - targetTop), behavior });
}

export function scrollToTrackedCard(card: HTMLElement) {
  card.closest('.cv-experience-stack')?.setAttribute('data-track-next-scroll', '');
  scrollToCard(card);
}

export default function useExperienceCentering() {
  const stackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stack = stackRef.current;
    if (!stack) return;
    let press: { card: HTMLElement; x: number; y: number; started: number; pointer: number } | undefined;
    const cancel = () => {
      press = undefined;
    };
    const start = (event: PointerEvent) => {
      cancel();
      if (!event.isPrimary || event.button !== 0 || !window.getSelection()?.isCollapsed) return;
      const target = event.target;
      if (!(target instanceof Element) || target.closest('a, button, input, select, textarea, [contenteditable=true]')) return;
      const card = target.closest<HTMLElement>('article[data-reading-block]');
      if (card && !card.hasAttribute('data-current') && stack.contains(card)) {
        press = { card, x: event.clientX, y: event.clientY, started: event.timeStamp, pointer: event.pointerId };
      }
    };
    const move = (event: PointerEvent) => {
      if (press?.pointer === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) cancel();
    };
    const click = (event: MouseEvent) => {
      const gesture = press;
      cancel();
      const target = event.target instanceof Element ? event.target : null;
      const card = target?.closest<HTMLElement>('article[data-reading-block]');
      if (card && !card.hasAttribute('data-current') && stack.querySelector('[data-current]') && target?.closest('a, button')) {
        event.preventDefault();
        event.stopPropagation();
        if (event.detail === 0) scrollToTrackedCard(card);
        return;
      }
      if (!gesture || event.detail !== 1 || event.defaultPrevented || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
      if (event.timeStamp - gesture.started > 500 || !(event.target instanceof Node) || !gesture.card.contains(event.target)) return;
      if (!window.getSelection()?.isCollapsed) return;
      if (!gesture.card.hasAttribute('data-current')) scrollToTrackedCard(gesture.card);
    };
    const controller = new AbortController();
    const options = { signal: controller.signal, capture: true, passive: true };
    document.addEventListener('pointerdown', start, options);
    document.addEventListener('pointermove', move, options);
    document.addEventListener('pointercancel', cancel, options);
    document.addEventListener('keydown', cancel, options);
    window.addEventListener('scroll', cancel, options);
    stack.addEventListener('click', click, { capture: true, signal: controller.signal });
    let frame = 0;
    const restoreAnchor = () => {
      const id = location.hash.slice(1);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const card = document.getElementById(id);
        if (card && stack.contains(card) && card.matches('article[data-reading-block]')) {
          scrollToCard(card, 'instant');
        }
      });
    };
    restoreAnchor();
    window.addEventListener('hashchange', restoreAnchor, { signal: controller.signal });
    return () => { controller.abort(); cancelAnimationFrame(frame); cancel(); };
  }, []);

  return stackRef;
}
