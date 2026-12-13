import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { scrollToTrackedCard, readingCardGap } from './useExperienceCentering';

interface SectionHeadingProps {
  title: string;
  meta?: string;
  pickerLabel?: string;
  filtered?: boolean;
  filterControl?: import('react').ReactNode;
  stops?: { disabled?: boolean; startsGroup?: boolean; company: string; period: string; from: string; until: string; role: string; startTime: number; endTime: number; months: number; icon?: string }[];
}

export default function SectionHeading({ title, meta, pickerLabel, filtered, filterControl, stops = [] }: SectionHeadingProps) {
  const headingRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [preview, setPreview] = useState<number | null>(null);
  const count = stops.length;
  const [today, setToday] = useState<number | null>(null);
  useEffect(() => { if (count) setToday(Date.now()); }, [count]);
  const monthMs = 30.44 * 86400000;
  const latestEnd = stops[0]?.endTime ?? 0;
  const gap = Math.max(0, ((today ?? latestEnd) - latestEnd) / monthMs);
  let elapsedMonths = gap;
  const starts = stops.map(stop => {
    const start = elapsedMonths;
    elapsedMonths += stop.months;
    return start;
  });
  const yearMarks = new Map<number, { position: number; index: number; fraction: number }>();
  if (today && gap > 0) {
    for (let year = new Date(today).getFullYear(); new Date(year, 0, 1).getTime() > latestEnd; year--) {
      const sinceJanuary = today - new Date(year, 0, 1).getTime();
      yearMarks.set(year, { position: sinceJanuary / monthMs / elapsedMonths, index: -1, fraction: sinceJanuary / (monthMs * gap) });
    }
  }
  stops.forEach((stop, index) => {
    const oldest = new Date(stop.startTime).getFullYear();
    for (let year = new Date(stop.endTime).getFullYear(); year >= oldest; year--) {
      if (yearMarks.has(year)) continue;
      const january = new Date(year, 0, 1).getTime();
      if (january < stop.startTime && stops.slice(index + 1).some(next => new Date(next.endTime).getFullYear() >= year)) continue;
      const fraction = Math.min(1, (stop.endTime - january) / Math.max(1, stop.endTime - stop.startTime));
      yearMarks.set(year, { position: (starts[index] + fraction * stop.months) / elapsedMonths, index, fraction });
    }
  });
  const openIndex = preview ?? current;
  useLayoutEffect(() => {
    const heading = headingRef.current;
    const segment = heading?.querySelector<HTMLElement>('[data-preview]');
    const caption = segment?.querySelector<HTMLElement>('.cv-reading-caption');
    if (!heading || !count) return;
    const axis = heading.querySelector<HTMLElement>('.cv-reading-axis');
    if (!axis) return;
    const years = Array.from(axis.querySelectorAll<HTMLElement>('.cv-reading-year'));
    const buttons = Array.from(axis.querySelectorAll<HTMLElement>('.cv-reading-segment'));
    const measure = () => {
      const axisBox = axis.getBoundingClientRect();
      if (!axisBox.width) return;
      const periods = buttons.map(button => button.getBoundingClientRect());
      const gapBox = axis.querySelector('.cv-reading-gap')?.getBoundingClientRect();
      buttons.forEach((button, index) => {
        const period = periods[index];
        button.style.setProperty('--segment-center', String((period.left - axisBox.left + period.width / 2) / axisBox.width));
      });
      const ticks = years.map(year => {
        const period = periods[Number(year.dataset.period)] ?? gapBox!;
        const tick = period.left + period.width * Number(year.dataset.fraction);
        year.style.setProperty('--tick-offset', `${tick - axisBox.left}px`);
        return tick;
      });
      const range = document.createRange();
      const labels = Array.from(caption?.children ?? [], label => {
        range.selectNodeContents(label);
        const text = range.getBoundingClientRect();
        const box = label.getBoundingClientRect();
        return { left: Math.max(text.left, box.left), right: Math.min(text.right, box.right) };
      });
      if (segment) labels.push(segment.getBoundingClientRect());
      const candidates = years.map((year, index) => {
        const box = year.getBoundingClientRect();
        const tick = ticks[index];
        return { year, box, distance: Math.abs(box.left + box.width / 2 - tick) };
      });
      candidates.sort((a, b) => a.distance - b.distance);
      candidates.forEach(({ year, box }) => {
        const crowded = labels.some(label => box.left < label.right + 4 && box.right > label.left - 4);
        year.toggleAttribute('data-crowded', crowded);
        if (!crowded) labels.push(box);
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(axis);
    if (caption) observer.observe(caption);
    return () => {
      observer.disconnect();
      years.forEach(year => year.removeAttribute('data-crowded'));
    };
  }, [preview, elapsedMonths, stops, count]);
  const navigate = (index: number) => {
    const visibleIndex = stops.slice(0, index).filter(stop => !stop.disabled).length;
    const card = headingRef.current?.closest('section')?.querySelectorAll<HTMLElement>('[data-reading-block]')[visibleIndex];
    if (card) scrollToTrackedCard(card);
  };

  useEffect(() => {
    const heading = headingRef.current;
    const section = heading?.closest('section');
    if (!heading || !section) return;
    const body = heading.nextElementSibling;
    const insetCards = Array.from(section.querySelectorAll<HTMLElement>('[data-sticky-card]'));
    const blocks = Array.from(section.querySelectorAll<HTMLElement>('[data-reading-block]'));
    const collapseHeights = new Map([...insetCards, ...blocks].map(card =>
      [card, 2 * parseFloat(getComputedStyle(card).borderTopLeftRadius)] as const));
    const clipCard = (card: HTMLElement, rect: DOMRect, boundary: number) => {
      const visible = rect.bottom - boundary;
      const cutoff = collapseHeights.get(card) ?? 0;
      const fadeDistance = Math.max(1, Math.min(32, rect.height - cutoff));
      const t = Math.max(0, Math.min(1, (visible - cutoff) / fadeDistance));
      card.style.setProperty('--fold-opacity', String(t * t * (3 - 2 * t)));
      card.style.setProperty('--card-clip', `${visible <= cutoff ? rect.height : boundary - rect.top}px`);
    };
    const visibleIndices = stops.map((_, i) => i).filter(i => !stops[i].disabled);
    const sectionStyle = getComputedStyle(section);
    const progressLeadIn = 96;
    const progressEnterDistance = 40;
    const progressExitDistance = 12;
    let active: HTMLElement | undefined;
    let frame = 0;
    const syncAnchor = (id = '') => {
      if (!count) return;
      const hash = location.hash;
      const requested = id && body?.hasAttribute('data-track-next-scroll');
      if (!requested && (hash ? !/^#(?:experience|education)-/.test(hash) : !history.state?.trackExperience)) return;
      if (requested) body?.removeAttribute('data-track-next-scroll');
      const next = id ? `#${id}` : '';
      if (hash === next) return;
      const url = new URL(location.href);
      url.hash = next;
      history.replaceState({ ...history.state, trackExperience: true, scrollX, scrollY }, '', url);
    };
    const update = () => {
      frame = 0;
      const bounds = section.getBoundingClientRect();
      const header = heading.getBoundingClientRect();
      const pinned = count > 0 && bounds.top < 0 && Math.abs(header.top) < 1;
      const cardBoundary = header.bottom + (pinned ? readingCardGap : 0);
      if (count) {
        const distanceInside = Math.min(
          progressLeadIn - bounds.top - parseFloat(sectionStyle.paddingTop),
          bounds.bottom - header.height - parseFloat(sectionStyle.paddingBottom),
        );
        const threshold = heading.hasAttribute('data-pinned') ? progressExitDistance : progressEnterDistance;
        const showProgress = distanceInside >= threshold;
        heading.toggleAttribute('data-pinned', showProgress);
        const meter = heading.querySelector<HTMLElement>('.cv-reading-meter');
        if (meter) meter.inert = !showProgress;
        if (!showProgress) setPreview(null);
      }
      if (body instanceof HTMLElement) {
        const clip = bounds.top < 0 && bounds.bottom > 0
          ? Math.max(0, cardBoundary - body.getBoundingClientRect().top)
          : 0;
        if (clip) body.style.setProperty('--reading-clip', `${clip}px`);
        else body.style.removeProperty('--reading-clip');
        for (const card of insetCards) {
          if (clip) {
            const rect = card.getBoundingClientRect();
            if (rect.top < cardBoundary && rect.bottom > cardBoundary) {
              clipCard(card, rect, cardBoundary);
              continue;
            }
          }
          card.style.removeProperty('--card-clip');
          card.style.removeProperty('--fold-opacity');
        }
      }
      if (!count || !blocks.length || bounds.bottom <= 0 || bounds.top >= window.innerHeight) {
        syncAnchor();
        return;
      }
      const positions = blocks.map(block => block.getBoundingClientRect());
      const heights = positions.map(position => position.height).sort((left, right) => left - right);
      const middle = Math.floor(heights.length / 2);
      const typicalHeight = (heights[middle] + heights[Math.floor((heights.length - 1) / 2)]) / 2;
      const center = window.innerHeight / 2;
      const zoneTop = center / 2;
      const zoneBottom = center + zoneTop;
      const centerDistance = (position: DOMRect) => Math.max(0, position.top - center, center - position.bottom);
      const central = positions.reduce((nearest, position, candidate) =>
        centerDistance(position) < centerDistance(positions[nearest]) ? candidate : nearest, 0);
      const coverage = (position: DOMRect) => {
        const overlap = Math.max(0, Math.min(position.bottom, zoneBottom) - Math.max(position.top, zoneTop));
        return overlap / Math.max(1, Math.min(position.height, zoneBottom - zoneTop));
      };
      let index = central;
      let bestCoverage = coverage(positions[central]);
      positions.forEach((position, candidate) => {
        if (position.height >= typicalHeight * 0.8) return;
        const share = coverage(position);
        if (share > bestCoverage || (share === bestCoverage && centerDistance(position) < centerDistance(positions[index]))) {
          index = candidate;
          bestCoverage = share;
        }
      });
      positions.forEach((position, blockIndex) => {
        if (position.top < cardBoundary && position.bottom > cardBoundary) {
          clipCard(blocks[blockIndex], position, cardBoundary);
          const visibleHeight = position.bottom - cardBoundary;
          blocks[blockIndex].style.setProperty('--fold-content-opacity', String(Math.max(0, Math.min(1, (visibleHeight - 48) / 32))));
        } else {
          blocks[blockIndex].style.removeProperty('--card-clip');
          blocks[blockIndex].style.removeProperty('--fold-opacity');
          blocks[blockIndex].style.removeProperty('--fold-content-opacity');
        }
      });
      const block = positions[index];
      const readingExperience = scrollY > 0 && center >= positions[0].top && center <= positions[positions.length - 1].bottom;
      syncAnchor(readingExperience ? blocks[index].id : '');
      if (body instanceof HTMLElement) {
        if (active && active !== blocks[index]) body.setAttribute('data-slide', '');
        body.style.setProperty('--active-top', `${blocks[index].offsetTop}px`);
        body.style.setProperty('--active-height', `${block.height}px`);
      }
      if (active !== blocks[index]) {
        active?.removeAttribute('data-current');
        active = blocks[index];
        active.setAttribute('data-current', '');
      }
      const readMonths = positions.reduce((total, position, blockIndex) => {
        const fraction = Math.max(0, Math.min(1, (center - position.top) / Math.max(1, position.height)));
        return total + fraction * stops[visibleIndices[blockIndex]].months;
      }, 0);
      const skippedMonths = stops.slice(0, visibleIndices[index])
        .reduce((sum, stop) => sum + (stop.disabled ? stop.months : 0), 0);
      heading.style.setProperty('--cv-read-months', String(readMonths + skippedMonths));
      setCurrent(visibleIndices[index]);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const observer = new ResizeObserver(schedule);
    observer.observe(section);
    const alignCardLayers = () => {
      if (body instanceof HTMLElement) body.style.setProperty('--reading-anchor-inset', `${heading.offsetHeight + readingCardGap}px`);
      for (const card of blocks) card.style.setProperty('--card-top', `${card.offsetTop}px`);
    };
    const layoutObserver = new ResizeObserver(alignCardLayers);
    if (body && blocks.length) {
      layoutObserver.observe(heading);
      layoutObserver.observe(body);
      blocks.forEach(card => layoutObserver.observe(card));
      alignCardLayers();
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      observer.disconnect();
      layoutObserver.disconnect();
      if (body instanceof HTMLElement) body.style.removeProperty('--reading-clip');
      insetCards.forEach(card => {
        card.style.removeProperty('--card-clip');
        card.style.removeProperty('--fold-opacity');
      });
      if (body instanceof HTMLElement) {
        body.removeAttribute('data-slide');
        body.style.removeProperty('--active-top');
        body.style.removeProperty('--active-height');
      }
      active?.removeAttribute('data-current');
      blocks.forEach(block => {
        block.style.removeProperty('--card-top');
        block.style.removeProperty('--card-clip');
        block.style.removeProperty('--fold-opacity');
        block.style.removeProperty('--fold-content-opacity');
      });
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
    };
  }, [count, stops]);

  return (
    <div ref={headingRef} className="cv-reading-heading">
      <div className="cv-reading-label">
        <h2 className="section-title">{title}</h2>
        {filtered ? <div className="cv-reading-filter">{filterControl}</div> : meta && <span className="section-meta">{meta}</span>}
      </div>
      {count > 0 && <nav className="cv-reading-meter" aria-label={pickerLabel ?? title}
        onPointerLeave={() => setPreview(null)} onBlur={() => setPreview(null)}>
        <div className="cv-reading-axis" style={{ '--reading-target-width': `${count * 44}px` } as CSSProperties}>
        <div className="cv-reading-rail" data-filtered={filtered ? true : undefined}>
        {gap > 0 && <span aria-hidden="true" className="cv-reading-gap" style={{ flexGrow: gap }} />}
        {stops.map((stop, index) => (
          <button type="button" className="cv-reading-segment" key={index}
            style={{ flexGrow: stop.months, '--segment-center': (starts[index] + stop.months / 2) / elapsedMonths, '--period-start': starts[index] - gap, '--period-months': stop.months } as CSSProperties}
            disabled={stop.disabled}
            aria-label={`${stop.company}, ${stop.role}, ${stop.period}`}
            aria-current={current === index ? 'step' : undefined}
            data-open={index === openIndex || undefined}
            data-group-start={stop.startsGroup || undefined}
            data-preview={index === preview && !stop.disabled || undefined}
            onPointerMove={event => {
              if (event.pointerType === 'mouse' && preview !== index) setPreview(index);
            }}
            onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setPreview(index); }}
            onClick={() => navigate(index)}>
            <span className="cv-reading-bar" aria-hidden="true" />
            <span className="cv-reading-caption" aria-hidden="true">
              <span className="cv-reading-date">{stop.until}</span>
              <span className="cv-reading-name">{stop.company.replace(/^.*?\s+(?:—|--)\s+/, '')}</span>
              <span className="cv-reading-date">{stop.from}</span>
            </span>
            <span className="cv-reading-icon" aria-hidden="true">
              {stop.icon ? <img src={stop.icon} alt="" width="20" height="20" /> : stop.company.slice(0, 1)}
            </span>
          </button>
        ))}
        </div>
        {Array.from(yearMarks, ([year, mark]) => (
          <span key={year} className="cv-reading-year" aria-hidden="true" data-period={mark.index} data-fraction={mark.fraction}
            style={{ left: `clamp(1ch, var(--tick-offset, ${mark.position * 100}%), calc(100% - 1ch))`, '--mark-month': mark.position * elapsedMonths - gap } as CSSProperties}
            data-current-year={mark.index === current || undefined}><span>{String(year).slice(-2)}</span></span>
        ))}
        </div>
      </nav>}
    </div>
  );
}
