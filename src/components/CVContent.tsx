import LanguageProvider from '../i18n/LanguageProvider';
import Header from './Header';
import Summary from './Summary';
import Tags from './Tags';
import Experience from './Experience';
import Achievements from './Achievements';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { 
  ComposedPersonalInfo, 
  ComposedExperience, 
  ComposedEducation, 
  ComposedAchievement,
  ProfileType,
  LangType
} from '../lib/types';

interface CVContentProps {
  personalInfo: ComposedPersonalInfo;
  summary: string;
  experiences: ComposedExperience[];
  education: ComposedEducation[];
  awards: ComposedAchievement[];
  teaching: ComposedAchievement[];
  allTags: string[];
  initialLang?: LangType;
  profile?: ProfileType;
} 

export default function CVContent({ 
  personalInfo, 
  summary, 
  experiences, 
  education, 
  awards, 
  teaching, 
  allTags, 
  initialLang = 'en',
  profile = 'all'
}: CVContentProps) {
  const [filters, setFilters] = useState<string[]>([]);
  const availableTags = useMemo(() => new Set([
    ...allTags,
    ...[...experiences, ...education].flatMap(item => [...item.technologies, ...item.hiddenTechnologies]),
  ]), [allTags, experiences, education]);
  const readFilters = useCallback(() => {
    const tags = new URLSearchParams(location.search).getAll('tag');
    return [...new Set(tags.filter(tag => availableTags.has(tag)))];
  }, [availableTags]);
  const filterAnimations = useRef(new Map<HTMLElement, Animation>());
  const afterFilterCommit = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    const finish = afterFilterCommit.current;
    afterFilterCommit.current = null;
    finish?.();
  }, [filters]);
  const filterRevision = useRef(0);
  const cancelFilterAnimations = useCallback(() => {
    afterFilterCommit.current = null;
    filterRevision.current++;
    for (const animation of filterAnimations.current.values()) animation.cancel();
    filterAnimations.current.clear();
  }, []);
  useEffect(() => {
    const sync = () => {
      cancelFilterAnimations();
      setFilters(readFilters());
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      cancelFilterAnimations();
    };
  }, [readFilters, cancelFilterAnimations]);
  const selectTag = async (tag: string, button: HTMLButtonElement) => {
    const url = new URL(location.href);
    const previous = readFilters();
    const next = previous.includes(tag) ? previous.filter(value => value !== tag) : [...previous, tag];
    url.searchParams.delete('tag');
    next.forEach(value => url.searchParams.append('tag', value));
    history.pushState({ ...history.state, scrollX, scrollY }, '', url);
    const originCard = button.closest<HTMLElement>('.cv-experience-stack > article');
    const previousOpacity = new Map(Array.from(filterAnimations.current.keys(),
      element => [element, Number(getComputedStyle(element).opacity)] as const));
    cancelFilterAnimations();
    const revision = filterRevision.current;
    const motionEnabled = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cards = () => Array.from(document.querySelectorAll<HTMLElement>('.cv-experience-stack > article[data-reading-block]'));
    const before = new Set(cards());
    const matches = new Set([...experiences, ...education].filter(item =>
      next.every(value => item.technologies.includes(value) || item.hiddenTechnologies.includes(value))
    ).map(item => item.id));
    const fade = (element: HTMLElement, from: number, to: number) => {
      const rect = element.getBoundingClientRect();
      if (!motionEnabled || rect.bottom <= 0 || rect.top >= innerHeight || element === originCard) return;
      const animation = element.animate([{ opacity: from }, { opacity: to }], {
        duration: to === 0 ? 100 : 160, easing: 'ease-out', fill: 'forwards',
      });
      filterAnimations.current.set(element, animation);
      return animation.finished.catch(() => {});
    };
    const exits = [];
    for (const card of before) {
      if (!matches.has(card.id)) {
        const exit = fade(card, previousOpacity.get(card) ?? Number(getComputedStyle(card).opacity), 0);
        if (exit) exits.push(exit);
      }
    }
    if (exits.length) await Promise.all(exits);
    if (revision !== filterRevision.current) return;
    const anchors = [originCard, button, button.nextElementSibling, button.previousElementSibling,
      button.parentElement, button.closest('article'), button.closest('section')]
      .filter((element): element is Element => element !== null)
      .map(element => ({ element, top: element.getBoundingClientRect().top }));
    afterFilterCommit.current = async () => {
      const anchor = anchors.find(({ element }) => element.isConnected);
      if (anchor) window.scrollBy({ top: anchor.element.getBoundingClientRect().top - anchor.top, behavior: 'instant' });
      const entries = [];
      for (const card of cards()) {
        if (before.has(card) && !previousOpacity.has(card)) continue;
        const entry = fade(card, previousOpacity.get(card) ?? 0, Number(getComputedStyle(card).opacity));
        if (entry) entries.push(entry);
      }
      const filterRow = document.querySelector<HTMLElement>('.cv-reading-filter');
      if (filterRow) {
        const entry = fade(filterRow, previousOpacity.get(filterRow) ?? 0.6, 1);
        if (entry) entries.push(entry);
      }
      await Promise.all(entries);
      if (revision === filterRevision.current) cancelFilterAnimations();
    };
    setFilters(next);
  };
  const [isContentHidden, setIsContentHidden] = useState(false);
  const { name, title, email, links } = personalInfo;

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { on?: boolean } | undefined;
      if (typeof detail?.on === 'boolean') setIsContentHidden(detail.on);
      else setIsContentHidden(document.body.classList.contains('lava-mode'));
    };
    window.addEventListener('lava-mode-change', handler as EventListener);
    // init sync
    setIsContentHidden(document.body.classList.contains('lava-mode'));
    return () => window.removeEventListener('lava-mode-change', handler as EventListener);
  }, []);

  return (
    <>
      <motion.div
        id="cv-content"
        className={`cv-card my-0 md:my-20 max-w-[920px] mx-auto print:max-w-full print:my-0 ${isContentHidden ? 'pointer-events-none select-none' : ''}`}
        initial={false}
        animate={{ opacity: isContentHidden ? 0 : 1 }}
        transition={{ duration: 0.8, ease: 'easeInOut' }}
        inert={isContentHidden}
        aria-hidden={isContentHidden}
      >
        <LanguageProvider initialLang={initialLang}>
          {/* CV Content */}
          <Header name={name} title={title} email={email} links={links} profile={profile} />

          <div className="flex flex-col print:bg-white">
            <Summary summary={summary} />
            <Experience filters={filters} selectTag={selectTag} experiences={experiences} education={education} profile={profile} />
            <Tags filters={filters} selectTag={selectTag} allTags={allTags} profile={profile} />
            <Achievements awards={awards} teaching={teaching} />
          </div>
        </LanguageProvider>
      </motion.div>
      {/* toggle button moved to Layout */}
    </>
  );
}
