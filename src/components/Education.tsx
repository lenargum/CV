import { useTranslation } from '../i18n/useTranslation';
import { MarkdownText } from '../utils/markdown';
import type { ComposedEducation, ProfileType } from '../lib/types';
import Tag from './Tag/Tag';
import Reveal from './Reveal';
import { withBasePath } from '../lib/utils';

export interface EducationProps {
  education: ComposedEducation[];
  profile: ProfileType;
  selectedTags: string[];
  onSelect: (tag: string, button: HTMLButtonElement) => void;
}

export default function Education({ education, profile, selectedTags, onSelect }: EducationProps) {
  const { t, currentLang } = useTranslation();

  // Format date range using date objects - only show years for education
  const getFormattedDateRange = (startDate: Date, endDate: Date): string => {
    // For education, we only need years
    const startYear = startDate.getFullYear();
    const endYear = endDate.getFullYear();

    // Return simple year range
    return `${startYear} — ${endYear}`;
  };

  return (
    <>
      <div id="cv-education" data-filter-empty={!education.length || undefined}>
        <h2 className="section-title">{t.sections.education}</h2>
        {!education.length && <p>{currentLang === 'ru' ? 'Образование скрыто фильтром навыков.' : 'Education is hidden by the skills filter.'}</p>}
      </div>
        {education.map(edu => {
          const displayTags = [...edu.technologies, ...selectedTags.filter(tag => edu.hiddenTechnologies.includes(tag))];
          return (
          <Reveal as="article" readingBlock key={edu.id} id={edu.id} className="cv-exp cv-exp--edu print:break-inside-avoid">
            <div className="cv-exp__head">
              <img
                src={withBasePath(edu.icon || '')}
                alt={edu.institution}
                width={40}
                height={40}
                loading="lazy"
                decoding="async"
                className="cv-exp__icon"
              />
              {/* Mirror the Experience block structure:
                    cv-exp__company = degree (large, bold)
                    cv-exp__title   = specialization (subtitle)
                    cv-exp__meta    = years (top) + institution (bottom),
                                      analog of dates + location in Experience. */}
              <div className="cv-exp__heading">
                <div className="cv-exp__company">{edu.degree}</div>
                {edu.specialization && (
                  <div className="cv-exp__title">{edu.specialization}</div>
                )}
              </div>
              <div className="cv-exp__meta">
                <div>{getFormattedDateRange(edu.dateStart, edu.dateEnd)}</div>
                <div className="cv-exp__loc">
                  <MarkdownText as="span">{edu.institution}</MarkdownText>
                </div>
              </div>
            </div>
            {edu.highlights.length > 0 && (
              <ul className="cv-exp__bullets">
                {edu.highlights.map((highlight, idx) => (
                  <li key={idx}>
                    <MarkdownText>{highlight}</MarkdownText>
                  </li>
                ))}
              </ul>
            )}
            {displayTags.length > 0 && (
              <div className="cv-exp__tags">
                {displayTags.map((tech, idx) => (
                  <Tag key={idx} tag={tech} profile={profile} selected={selectedTags.includes(tech)} onSelect={onSelect} />
                ))}
              </div>
            )}
          </Reveal>
          );
        })}
    </>
  );
}
