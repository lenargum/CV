import { useTranslation } from '../i18n/useTranslation';
import { MarkdownText, parseMarkdown } from '../utils/markdown';
import type { ComposedEducation, ComposedExperience, ProfileType } from '../lib/types';
import Tag from './Tag/Tag';
import Education from './Education';
import Reveal from './Reveal';
import SectionHeading from './SectionHeading';
import useExperienceCentering from './useExperienceCentering';
import { withBasePath } from '../lib/utils';
import { TAGS_PRIORITY } from '@/data/tags';


interface ExperienceProps {
  filters: string[];
  selectTag: (tag: string, button: HTMLButtonElement) => void;
  experiences: ComposedExperience[];
  education: ComposedEducation[];
  profile: ProfileType;
}

// Helper function to format duration in years and months
function formatDuration(months: number, lang: string, shorten: boolean = false): string {
  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;

  if (lang === 'ru') {
    // Russian format
    let result = '';
    if (years > 0) {
      // Basic Russian pluralization
      if (years === 1) {
        result += `${years} ${shorten ? 'г' : 'год'}`;
      } else if (years >= 2 && years <= 4) {
        result += `${years} ${shorten ? 'г' : 'года'}`;
      } else {
        result += `${years} лет`;
      }
    }

    if (remainingMonths > 0) {
      if (result) result += ' ';

      // Basic Russian pluralization for months
      if (remainingMonths === 1) {
        result += `${remainingMonths} ${shorten ? 'мес' : 'месяц'}`;
      } else if (remainingMonths >= 2 && remainingMonths <= 4) {
        result += `${remainingMonths} ${shorten ? 'мес' : 'месяца'}`;
      } else {
        result += `${remainingMonths} ${shorten ? 'мес' : 'месяцев'}`;
      }
    }

    return result || '< 1 ' + (shorten ? 'мес' : 'месяц');
  } else {
    // English format
    let result = '';
    if (years > 0) {
      result += `${years} ${shorten ? 'y' : years === 1 ? 'year' : 'years'}`;
    }

    if (remainingMonths > 0) {
      if (result) result += ' ';
      result += `${remainingMonths} ${shorten ? 'm' : remainingMonths === 1 ? 'month' : 'months'}`;
    }

    return result || '< 1 ' + (shorten ? 'm' : 'month');
  }
}

// Calculate months between two dates (rounded to nearest month from actual day-difference)
function monthsBetween(startDate: Date, endDate: Date | null): number {
  // Use current date if endDate is null (current position)
  const actualEndDate = endDate || new Date();

  const diffMs = actualEndDate.getTime() - startDate.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  return Math.max(1, Math.round(diffDays / 30.44)); // average month length; min 1 to avoid "0 мес"
}

export default function Experience({ experiences, education, profile, filters, selectTag }: ExperienceProps) {
  const { t, currentLang } = useTranslation();
  const matches = (item: { technologies: string[]; hiddenTechnologies?: string[] }) =>
    filters.every(tag => item.technologies.includes(tag) || item.hiddenTechnologies?.includes(tag));
  const stackRef = useExperienceCentering();

  // Format date range using date objects
  const getFormattedDateRange = (startDate: Date, endDate: Date | null): string => {
    const locale = t.dateFormat?.locale || (currentLang === 'ru' ? 'ru-RU' : 'en-US');
    const options: Intl.DateTimeFormatOptions = {
      month: 'short',
      year: 'numeric'
    };

    // Format start date
    const startFormatted = new Intl.DateTimeFormat(locale, options).format(startDate);

    // Format end date or use "Present" text if null
    let endFormatted;
    if (endDate) {
      endFormatted = new Intl.DateTimeFormat(locale, options).format(endDate);
    } else {
      endFormatted = currentLang === 'ru' ? 'По настоящее время' : 'Present';
    }

    if (endDate) {
      // Create the date range text without duration (duration will be added separately)
      return `${capitalizeFirstLetter(startFormatted)} — ${capitalizeFirstLetter(endFormatted)}`;
    } else {
      return `${currentLang === 'ru' ? 'С' : 'From'} ${capitalizeFirstLetter(startFormatted)}`;
    }


  };

  // Helper function to capitalize first letter
  const capitalizeFirstLetter = (string: string): string => {
    return string.charAt(0).toUpperCase() + string.slice(1);
  };

  // Calculate total experience in months - cumulative approach
  const calculateTotalExperience = (): number => {
    // Simply sum the duration of each position - this counts overlapping months multiple times
    // which better represents the cumulative experience gained across different roles
    return experiences.reduce((total, exp) => {
      const months = monthsBetween(exp.dateStart, exp.dateEnd);
      return total + months;
    }, 0);
  };

  const totalExperienceMonths = calculateTotalExperience();
  const totalExperienceText = formatDuration(totalExperienceMonths, currentLang);
  const axisMonth = new Intl.DateTimeFormat(currentLang === 'ru' ? 'ru-RU' : 'en-GB', { month: 'short' });
  const axisDate = (date: Date) =>
    `${axisMonth.format(date).replace(/\.$/, '')} ${String(date.getFullYear()).slice(-2)}`;

  const compareByPriority = (a: string, b: string) => {
    const ai = TAGS_PRIORITY.indexOf(a);
    const bi = TAGS_PRIORITY.indexOf(b);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.localeCompare(b);
  };

  return (
    <section id="cv-experience" tabIndex={-1} className="cv-section">
      <SectionHeading title={t.sections.experience} meta={totalExperienceText}
        filtered={filters.length > 0}
        filterControl={filters.length > 0 && filters.map(filter => <Tag key={filter} tag={filter} profile={profile} onSelect={selectTag}
          clearLabel={currentLang === 'ru' ? `Сбросить фильтр ${filter}` : `Clear filter ${filter}`} />)}
        pickerLabel={`${t.sections.experience} / ${t.sections.education}`} stops={[...experiences.map(exp => ({
        disabled: !matches(exp),
        company: parseMarkdown(exp.company).map(node => node.content).join(''),
        role: parseMarkdown(exp.title).map(node => node.content).join(''),
        period: getFormattedDateRange(exp.dateStart, exp.dateEnd),
        from: axisDate(exp.dateStart),
        until: exp.dateEnd ? axisDate(exp.dateEnd) : (currentLang === 'ru' ? 'Сейчас' : 'Present'),
        startTime: exp.dateStart.getTime(),
        endTime: (exp.dateEnd ?? new Date()).getTime(),
        months: monthsBetween(exp.dateStart, exp.dateEnd),
        icon: exp.icon ? withBasePath(exp.icon) : undefined,
      })), ...education.map((edu, index) => ({
        startsGroup: index === 0 && experiences.length > 0,
        disabled: !matches(edu),
        company: parseMarkdown(edu.institution).map(node => node.content).join(''),
        role: edu.degree,
        period: getFormattedDateRange(edu.dateStart, edu.dateEnd),
        from: axisDate(edu.dateStart),
        until: axisDate(edu.dateEnd),
        startTime: edu.dateStart.getTime(),
        endTime: edu.dateEnd.getTime(),
        months: monthsBetween(edu.dateStart, edu.dateEnd),
        icon: edu.icon ? withBasePath(edu.icon) : undefined,
      }))]} />
      <div ref={stackRef} className="cv-stack cv-experience-stack">
        {experiences.map(exp => {
          if (!matches(exp)) return null;
          const visibleTags = profile === 'all' ? [...exp.technologies].sort(compareByPriority) : exp.technologies;
          const displayTags = [...visibleTags, ...filters.filter(tag => exp.hiddenTechnologies.includes(tag))];
          return (
          <Reveal as="article" key={exp.id} id={exp.id} className="cv-exp print:break-inside-avoid" readingBlock>
            <div className="cv-exp__head">
              <img
                src={withBasePath(exp.icon || '')}
                alt={exp.company}
                width={40}
                height={40}
                loading="lazy"
                decoding="async"
                className="cv-exp__icon"
              />
              <div className="cv-exp__heading">
                <div className="cv-exp__company"><MarkdownText>{exp.company}</MarkdownText></div>
                <div className="cv-exp__title"><MarkdownText>{exp.title}</MarkdownText></div>
              </div>
              <div className="cv-exp__meta">
                <div>
                  {/* Desktop: "duration · dates". Mobile (<=480): swap to
                      "dates · duration" so the most-scannable info (when)
                      comes first. CSS hides one or the other per breakpoint. */}
                  <span className="cv-exp__dates--desktop">
                    <span className="cv-exp__dur">{formatDuration(monthsBetween(exp.dateStart, exp.dateEnd), currentLang, true)} · </span>
                    {getFormattedDateRange(exp.dateStart, exp.dateEnd)}
                  </span>
                  <span className="cv-exp__dates--mobile">
                    {getFormattedDateRange(exp.dateStart, exp.dateEnd)}
                    <span className="cv-exp__dur"> · {formatDuration(monthsBetween(exp.dateStart, exp.dateEnd), currentLang, true)}</span>
                  </span>
                </div>
                <div className="cv-exp__loc">{exp.location}</div>
              </div>
            </div>
            {exp.intro && (
              <p className="cv-exp__intro"><MarkdownText>{exp.intro}</MarkdownText></p>
            )}
            {exp.sections.map((section, sIdx) => (
              <div key={sIdx} className="cv-exp__section">
                {section.label && <h4 className="cv-exp__cat">{section.label}</h4>}
                <ul className="cv-exp__bullets">
                  {section.items.map((item, idx) => (
                    <li key={idx}>
                      <MarkdownText>{item}</MarkdownText>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {displayTags.length > 0 && (
              <div className="cv-exp__tags">
                {displayTags.map(tech => <Tag key={tech} tag={tech} profile={profile} selected={filters.includes(tech)} onSelect={selectTag} />)}
              </div>
            )}
          </Reveal>
          );
        })}
        {filters.length > 0 && !experiences.some(matches) && !education.some(matches) && (
          <p role="status">{currentLang === 'ru' ? 'В резюме пока нет привязки этих навыков к конкретным проектам.' : 'These skills have not yet been linked to specific projects in the CV.'}</p>
        )}
        <Education education={education.filter(matches)} profile={profile} selectedTags={filters} onSelect={selectTag} />
      </div>
    </section>
  );
}
