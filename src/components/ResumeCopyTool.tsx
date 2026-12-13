import { useEffect, useMemo, useRef, useState } from 'react';
import { composeCv } from '../lib/composeCv';
import { buildCopyBlocks } from '../lib/resumeCopy';
import type { LangType, ProfileType } from '../lib/types';

const PROFILE_OPTIONS: ProfileType[] = ['all', 'react', 'vue', 'fullstack'];
const LANG_OPTIONS: LangType[] = ['en', 'ru'];

async function writeToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const trigger = document.activeElement;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.readOnly = true;
    textarea.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(textarea);
    try {
      textarea.select();
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      textarea.remove();
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    }
  }
}

interface ResumeCopyToolProps {
  initialLang?: LangType;
  initialProfile?: ProfileType;
}

type CopyStatus = 'idle' | 'ok' | 'error';

function statusText(status: CopyStatus, fallback: string, lang: LangType): string {
  if (status === 'ok') return lang === 'ru' ? 'Скопировано' : 'Copied';
  if (status === 'error') return lang === 'ru' ? 'Ошибка' : 'Failed';
  return fallback;
}

function plainTitle(text: string): string {
  return text
    .replace(/\*\*\[([^\]]+)\]\(([^)]+)\)\*\*/g, '$1')
    .replace(/\*\[([^\]]+)\]\(([^)]+)\)\*/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1');
}

const PROFILE_LABELS: Record<LangType, Record<ProfileType, string>> = {
  en: { all: 'All', react: 'React', vue: 'Vue', fullstack: 'Fullstack' },
  ru: { all: 'Всё', react: 'React', vue: 'Vue', fullstack: 'Fullstack' },
};

export default function ResumeCopyTool({
  initialLang = 'en',
  initialProfile = 'react',
}: ResumeCopyToolProps) {
  const [lang, setLang] = useState<LangType>(initialLang);
  const [profile, setProfile] = useState<ProfileType>(initialProfile);
  const [useMarkdown, setUseMarkdown] = useState(true);
  const [catHeadings, setCatHeadings] = useState(false);
  const [numericDates, setNumericDates] = useState(true);
  const [stackAsText, setStackAsText] = useState(false);
  const [copyStatusById, setCopyStatusById] = useState<Record<string, CopyStatus>>({});

  const [queryReady, setQueryReady] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [manualCopy, setManualCopy] = useState<{ label: string; text: string } | null>(null);
  const recoveryDialog = useRef<HTMLDialogElement>(null);
  const recoveryText = useRef<HTMLTextAreaElement>(null);
  const copyAttempt = useRef(0);

  useEffect(() => {
    if (manualCopy) {
      recoveryDialog.current?.showModal();
      recoveryText.current?.focus();
      recoveryText.current?.select();
    }
  }, [manualCopy]);

  // Read initial state from query params (?lang=en&profile=react) on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const langParam = params.get('lang');
    const profileParam = params.get('profile');
    if (langParam && LANG_OPTIONS.includes(langParam as LangType)) setLang(langParam as LangType);
    if (profileParam && PROFILE_OPTIONS.includes(profileParam as ProfileType)) setProfile(profileParam as ProfileType);
    setQueryReady(true);
  }, []);

  // Reflect lang/profile in the URL so a copy-tool URL is shareable
  useEffect(() => {
    if (!queryReady) return;
    document.documentElement.lang = lang;
    document.title = lang === 'ru' ? 'Конструктор резюме' : 'Resume Copy';
    const url = new URL(window.location.href);
    url.searchParams.set('lang', lang);
    url.searchParams.set('profile', profile);
    window.history.replaceState(window.history.state, '', url);
  }, [lang, profile, queryReady]);

  const cv = useMemo(() => composeCv(profile, lang), [profile, lang]);
  const blocks = useMemo(
    () =>
      buildCopyBlocks(cv, {
        markdown: useMarkdown,
        dateFormat: numericDates ? 'numeric' : 'month-year',
        categoryStyle: catHeadings ? 'heading' : 'bold',
      }),
    [cv, useMarkdown, numericDates, catHeadings]
  );

  const t = useMemo(
    () =>
      lang === 'ru'
        ? {
            heading: 'Конструктор резюме',
            subtitle: 'Скопируй любую часть: саммари, опыт, образование, достижения, преподавание.',
            useMarkdown: 'Markdown',
            catHeadings: 'Категории как ####',
            numericDates: 'Даты как ДД.ММ.ГГГГ',
            stackAsText: 'Стек одной строкой',
            copyBlock: 'Скопировать',
            copyBody: 'Скопировать описание',
            copySkills: 'Скопировать навыки',
            copyStack: 'Скопировать стек',
            copy: 'Копия',
            sections: {
              summary: 'Обо мне',
              keySkills: 'Ключевые навыки',
              experience: 'Опыт',
              education: 'Образование',
              awards: 'Достижения',
              teaching: 'Преподавание',
            },
            expMeta: { company: 'Компания', role: 'Должность', location: 'Локация', dates: 'Даты' },
            eduMeta: { institution: 'Учебное заведение', degree: 'Степень', specialization: 'Специализация', dates: 'Даты' },
            techStack: 'Технологии',
            controls: 'Настройки',
          }
        : {
            heading: 'Resume Copy',
            subtitle: 'Copy any block: summary, experience, education, awards, teaching.',
            useMarkdown: 'Markdown',
            catHeadings: 'Categories as ####',
            numericDates: 'Dates as DD.MM.YYYY',
            stackAsText: 'Stack as comma text',
            copyBlock: 'Copy',
            copyBody: 'Copy body',
            copySkills: 'Copy skills',
            copyStack: 'Copy stack',
            copy: 'Copy',
            sections: {
              summary: 'Summary',
              keySkills: 'Key Skills',
              experience: 'Experience',
              education: 'Education',
              awards: 'Awards',
              teaching: 'Teaching',
            },
            expMeta: { company: 'Company', role: 'Role', location: 'Location', dates: 'Dates' },
            eduMeta: { institution: 'Institution', degree: 'Degree', specialization: 'Specialization', dates: 'Dates' },
            techStack: 'Tech stack',
            controls: 'Settings',
          },
    [lang]
  );

  const summaryBlock = blocks.filter((block) => block.section === 'summary')[0];
  const awardsBlocks = blocks.filter((block) => block.section === 'awards');
  const teachingBlocks = blocks.filter((block) => block.section === 'teaching');

  const summaryCopyStatus = copyStatusById[summaryBlock.id] ?? 'idle';

  const experienceCards = useMemo(
    () =>
      cv.experiences.map((exp, index) => {
        const metaItems = [
          { key: 'company' as const, block: blocks.find((b) => b.id === `experience-meta-company-${index}`) },
          { key: 'role' as const, block: blocks.find((b) => b.id === `experience-meta-role-${index}`) },
          { key: 'location' as const, block: blocks.find((b) => b.id === `experience-meta-location-${index}`) },
          { key: 'dates' as const, block: blocks.find((b) => b.id === `experience-meta-dates-${index}`) },
        ].filter((item) => Boolean(item.block));

        const body = blocks.find((b) => b.id === `experience-${index}`);

        return {
          id: `experience-card-${index}`,
          title: plainTitle(exp.company),
          metaItems: metaItems as Array<{ key: keyof typeof t.expMeta; block: (typeof blocks)[number] }>,
          body,
          stack: exp.technologies,
        };
      }),
    [blocks, cv.experiences, t]
  );

  const educationCards = useMemo(
    () =>
      cv.education.map((edu, index) => {
        const metaItems = [
          { key: 'institution' as const, block: blocks.find((b) => b.id === `education-meta-institution-${index}`) },
          { key: 'degree' as const, block: blocks.find((b) => b.id === `education-meta-degree-${index}`) },
          { key: 'specialization' as const, block: blocks.find((b) => b.id === `education-meta-specialization-${index}`) },
          { key: 'dates' as const, block: blocks.find((b) => b.id === `education-meta-dates-${index}`) },
        ].filter((item) => Boolean(item.block));

        const body = blocks.find((b) => b.id === `education-${index}`);

        return {
          id: `education-card-${index}`,
          title: plainTitle(edu.institution),
          metaItems: metaItems as Array<{ key: keyof typeof t.eduMeta; block: (typeof blocks)[number] }>,
          body,
          stack: edu.technologies,
        };
      }),
    [blocks, cv.education, t]
  );

  const handleCopyBlock = async (id: string, text: string, label: string) => {
    const attempt = ++copyAttempt.current;
    const ok = await writeToClipboard(text);
    if (attempt !== copyAttempt.current) return;
    setCopyStatusById({ [id]: ok ? 'ok' : 'error' });
    setAnnouncement(ok ? (lang === 'ru' ? 'Скопировано: ' : 'Copied: ') + label : '');
    if (!ok) {
      setManualCopy({ label, text });
      return;
    }
    window.setTimeout(() => {
      if (attempt === copyAttempt.current) setCopyStatusById({});
    }, 1400);
  };

  return (
    <article className="cv-card my-0 md:my-16 max-w-[920px] mx-auto">
      {/* === HEADER === */}
      <header className="cv-inset !rounded-none cv-copy-header">
        <h1 className="cv-copy-title">{t.heading}</h1>
        <p className="cv-copy-subtitle">{t.subtitle}</p>

        {/* Switchers — pure state, NO navigation. Uses the design-system
            pill styles (cv-profile-inline / cv-lang) so it matches every
            other switcher on the site. */}
        <div className="cv-copy-switchers">
          <div className="cv-profile-inline" role="radiogroup" aria-label={lang === 'ru' ? 'Профиль' : 'Profile'}>
            {PROFILE_OPTIONS.map(p => (
              <label key={p} className={`cv-profile-inline__btn custom-link ${profile === p ? 'is-active' : ''}`}>
                <input className="sr-only" type="radio" name="copy-profile" checked={profile === p} onChange={() => setProfile(p)} />
                {PROFILE_LABELS[lang][p]}
              </label>
            ))}
          </div>

          <div className="cv-lang" role="radiogroup" aria-label={lang === 'ru' ? 'Язык' : 'Language'}>
            {LANG_OPTIONS.map(l => (
              <label key={l} className={`cv-lang__btn custom-link ${lang === l ? 'is-active' : ''}`}>
                <input className="sr-only" type="radio" name="copy-language" checked={lang === l} onChange={() => setLang(l)} />
                {l === 'en' ? 'EN' : 'РУС'}
              </label>
            ))}
          </div>
        </div>

        {/* Format toggles */}
        <div className="cv-copy-toggles">
          <span className="cv-copy-toggles__label">{t.controls}:</span>
          <label className="cv-copy-toggle">
            <input type="checkbox" checked={useMarkdown} onChange={(e) => setUseMarkdown(e.target.checked)} />
            <span>{t.useMarkdown}</span>
          </label>
          {useMarkdown && (
            <label className="cv-copy-toggle">
              <input type="checkbox" checked={catHeadings} onChange={(e) => setCatHeadings(e.target.checked)} />
              <span>{t.catHeadings}</span>
            </label>
          )}
          <label className="cv-copy-toggle">
            <input type="checkbox" checked={numericDates} onChange={(e) => setNumericDates(e.target.checked)} />
            <span>{t.numericDates}</span>
          </label>
          <label className="cv-copy-toggle">
            <input type="checkbox" checked={stackAsText} onChange={(e) => setStackAsText(e.target.checked)} />
            <span>{t.stackAsText}</span>
          </label>
        </div>
      </header>

      <div className="cv-copy-body">
        {/* === SUMMARY === */}
        <section className="cv-section">
          <div className="cv-copy-section-head">
            <h2 className="section-title">{t.sections.summary}</h2>
            <button
              type="button"
              onClick={() => handleCopyBlock(summaryBlock.id, summaryBlock.text, t.sections.summary)}
              className="cv-copy-btn cv-copy-btn--primary"
            >
              {statusText(summaryCopyStatus, t.copyBlock, lang)}
            </button>
          </div>
          <article className="cv-inset cv-copy-card">
            <textarea aria-label={t.sections.summary} readOnly value={summaryBlock.text} rows={5} className="cv-copy-textarea" />
          </article>
        </section>

        {/* === KEY SKILLS === */}
        <section className="cv-section">
          <div className="cv-copy-section-head">
            <h2 className="section-title">{t.sections.keySkills}</h2>
            {stackAsText && (
              <button
                type="button"
                onClick={() => handleCopyBlock('key-skills-all', cv.tags.join(', '), t.sections.keySkills)}
                className="cv-copy-btn cv-copy-btn--primary"
              >
                {statusText(copyStatusById['key-skills-all'] ?? 'idle', t.copySkills, lang)}
              </button>
            )}
          </div>
          <article className="cv-inset cv-copy-card">
            {!stackAsText ? (
              <div className="cv-copy-chips">
                {cv.tags.map((skill, idx) => {
                  const skillId = `key-skills-${idx}`;
                  const status = copyStatusById[skillId] ?? 'idle';
                  return (
                    <button
                      key={skillId}
                      type="button"
                      onClick={() => handleCopyBlock(skillId, skill, skill)}
                      className={`cv-copy-chip ${status === 'ok' ? 'is-copied' : ''}`}
                      title={statusText(status, t.copy, lang)}
                    >
                      {status === 'ok' ? `✓ ${skill}` : skill}
                    </button>
                  );
                })}
              </div>
            ) : (
              <input aria-label={t.sections.keySkills} readOnly value={cv.tags.join(', ')} className="cv-copy-input" />
            )}
          </article>
        </section>

        {/* === EXPERIENCE === */}
        <section className="cv-section">
          <h2 className="section-title">{t.sections.experience}</h2>
          <div className="cv-stack">
            {experienceCards.map((card) => (
              <article key={card.id} className="cv-inset cv-copy-card">
                <h3 className="cv-copy-card-title">{card.title}</h3>
                <div className="cv-copy-meta-grid">
                  {card.metaItems.map(({ key, block }) => (
                    <div key={block.id} className="cv-copy-meta-row">
                      <label htmlFor={block.id} className="cv-copy-meta-label">{t.expMeta[key]}<span className="sr-only"> — {card.title}</span></label>
                      <input id={block.id} readOnly value={block.text} className="cv-copy-input" />
                      <button
                        type="button"
                        onClick={() => handleCopyBlock(block.id, block.text, `${card.title} — ${t.expMeta[key]}`)}
                        className="cv-copy-btn cv-copy-btn--ghost"
                      >
                        {statusText(copyStatusById[block.id] ?? 'idle', t.copy, lang)}
                      </button>
                    </div>
                  ))}
                </div>

                {card.body && (
                  <div className="cv-copy-block">
                    <div className="cv-copy-block__bar">
                      <button
                        type="button"
                        onClick={() => handleCopyBlock(card.body!.id, card.body!.text, card.title)}
                        className="cv-copy-btn cv-copy-btn--primary"
                      >
                        {statusText(copyStatusById[card.body.id] ?? 'idle', t.copyBody, lang)}
                      </button>
                    </div>
                    <textarea aria-label={`${card.title} — ${lang === 'ru' ? 'Описание' : 'Description'}`} readOnly value={card.body.text} rows={10} className="cv-copy-textarea" />
                  </div>
                )}

                {card.stack.length > 0 && (
                  <div className="cv-copy-stack">
                    <div className="cv-copy-stack__label">{t.techStack}</div>
                    {!stackAsText ? (
                      <div className="cv-copy-chips">
                        {card.stack.map((tech, idx) => {
                          const techId = `${card.id}-stack-${idx}`;
                          const status = copyStatusById[techId] ?? 'idle';
                          return (
                            <button
                              key={techId}
                              type="button"
                              onClick={() => handleCopyBlock(techId, tech, tech)}
                              className={`cv-copy-chip ${status === 'ok' ? 'is-copied' : ''}`}
                              title={statusText(status, t.copy, lang)}
                            >
                              {status === 'ok' ? `✓ ${tech}` : tech}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="cv-copy-inline">
                        <input aria-label={`${card.title} — ${t.techStack}`} readOnly value={card.stack.join(', ')} className="cv-copy-input" />
                        <button
                          type="button"
                          onClick={() => handleCopyBlock(`${card.id}-stack-all`, card.stack.join(', '), `${card.title} — ${t.techStack}`)}
                          className="cv-copy-btn cv-copy-btn--primary"
                        >
                          {statusText(copyStatusById[`${card.id}-stack-all`] ?? 'idle', t.copyStack, lang)}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>

        {/* === EDUCATION === */}
        <section className="cv-section">
          <h2 className="section-title">{t.sections.education}</h2>
          <div className="cv-stack">
            {educationCards.map((card) => (
              <article key={card.id} className="cv-inset cv-copy-card">
                <h3 className="cv-copy-card-title">{card.title}</h3>
                <div className="cv-copy-meta-grid">
                  {card.metaItems.map(({ key, block }) => (
                    <div key={block.id} className="cv-copy-meta-row">
                      <label htmlFor={block.id} className="cv-copy-meta-label">{t.eduMeta[key]}<span className="sr-only"> — {card.title}</span></label>
                      <input id={block.id} readOnly value={block.text} className="cv-copy-input" />
                      <button
                        type="button"
                        onClick={() => handleCopyBlock(block.id, block.text, `${card.title} — ${t.eduMeta[key]}`)}
                        className="cv-copy-btn cv-copy-btn--ghost"
                      >
                        {statusText(copyStatusById[block.id] ?? 'idle', t.copy, lang)}
                      </button>
                    </div>
                  ))}
                </div>

                {card.body && (
                  <div className="cv-copy-block">
                    <div className="cv-copy-block__bar">
                      <button
                        type="button"
                        onClick={() => handleCopyBlock(card.body!.id, card.body!.text, card.title)}
                        className="cv-copy-btn cv-copy-btn--primary"
                      >
                        {statusText(copyStatusById[card.body.id] ?? 'idle', t.copyBody, lang)}
                      </button>
                    </div>
                    <textarea aria-label={`${card.title} — ${lang === 'ru' ? 'Описание' : 'Description'}`} readOnly value={card.body.text} rows={4} className="cv-copy-textarea" />
                  </div>
                )}

                {card.stack.length > 0 && (
                  <div className="cv-copy-stack">
                    <div className="cv-copy-stack__label">{t.techStack}</div>
                    {!stackAsText ? (
                      <div className="cv-copy-chips">
                        {card.stack.map((tech, idx) => {
                          const techId = `${card.id}-stack-${idx}`;
                          const status = copyStatusById[techId] ?? 'idle';
                          return (
                            <button
                              key={techId}
                              type="button"
                              onClick={() => handleCopyBlock(techId, tech, tech)}
                              className={`cv-copy-chip ${status === 'ok' ? 'is-copied' : ''}`}
                              title={statusText(status, t.copy, lang)}
                            >
                              {status === 'ok' ? `✓ ${tech}` : tech}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="cv-copy-inline">
                        <input aria-label={`${card.title} — ${t.techStack}`} readOnly value={card.stack.join(', ')} className="cv-copy-input" />
                        <button
                          type="button"
                          onClick={() => handleCopyBlock(`${card.id}-stack-all`, card.stack.join(', '), `${card.title} — ${t.techStack}`)}
                          className="cv-copy-btn cv-copy-btn--primary"
                        >
                          {statusText(copyStatusById[`${card.id}-stack-all`] ?? 'idle', t.copyStack, lang)}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>

        {/* === AWARDS + TEACHING === Each section has a single combined block;
              header carries the title + Copy button (mirrors Summary). */}
        {[
          { title: t.sections.awards, block: awardsBlocks[0] },
          { title: t.sections.teaching, block: teachingBlocks[0] },
        ]
          .filter(({ block }) => Boolean(block))
          .map(({ title, block }) => {
            const status = copyStatusById[block!.id] ?? 'idle';
            return (
              <section key={title} className="cv-section">
                <div className="cv-copy-section-head">
                  <h2 className="section-title">{title}</h2>
                  <button
                    type="button"
                    onClick={() => handleCopyBlock(block!.id, block!.text, title)}
                    className="cv-copy-btn cv-copy-btn--primary"
                  >
                    {statusText(status, t.copyBlock, lang)}
                  </button>
                </div>
                <article className="cv-inset cv-copy-card">
                  <textarea aria-label={title} readOnly value={block!.text} rows={3} className="cv-copy-textarea" />
                </article>
              </section>
            );
          })}
      </div>
      <span role="status" className="sr-only">{announcement}</span>
      {manualCopy && (
        <dialog ref={recoveryDialog} className="cv-copy-recovery" aria-labelledby="copy-recovery-title"
          onClose={() => { setManualCopy(null); setCopyStatusById({}); }}>
          <h2 id="copy-recovery-title">{lang === 'ru' ? 'Скопируй выделенный текст вручную' : 'Copy the selected text manually'}</h2>
          <p>{lang === 'ru' ? 'Браузер не разрешил запись в буфер обмена.' : 'The browser could not write to the clipboard.'}</p>
          <label htmlFor="copy-recovery-text">{manualCopy.label}</label>
          <textarea id="copy-recovery-text" ref={recoveryText} readOnly value={manualCopy.text} className="cv-copy-textarea" />
          <button type="button" className="cv-copy-btn" onClick={() => recoveryDialog.current?.close()}>
            {lang === 'ru' ? 'Закрыть' : 'Close'}
          </button>
        </dialog>
      )}
    </article>
  );
}
