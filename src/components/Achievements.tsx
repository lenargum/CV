import { useTranslation } from '../i18n/useTranslation';
import { MarkdownText } from '../utils/markdown';
import Reveal from './Reveal';
import SectionHeading from './SectionHeading';
import type { ComposedAchievement } from '../lib/types';

export interface AchievementsProps {
  awards: ComposedAchievement[];
  teaching: ComposedAchievement[];
  nested?: boolean;
}

export default function Achievements({ awards, teaching, nested = false }: AchievementsProps) {
  const { t } = useTranslation();

  const asTag = nested ? 'div' : 'section';
  const wrapperClass = nested ? '' : 'cv-section';
  const teachingWrapperClass = nested ? 'print:hidden' : 'cv-section print:hidden';
  const HeadingTag = nested ? 'h3' : 'h2';
  const headingClass = nested ? 'subsection-title' : 'section-title';

  return (
    <>
      <Reveal id="cv-awards" as={asTag} className={wrapperClass} disabled={nested}>
        {nested ? <HeadingTag className={headingClass}>{t.sections.awards}</HeadingTag> : <SectionHeading title={t.sections.awards} />}
        <ul className="list-disc">
          {awards.map((achievement, index) => (
            <li key={index}>
              <p><MarkdownText>{achievement.details}</MarkdownText></p>
              {achievement.subDetails && (
                <p className="text-text-tertiary text-sm">
                  <MarkdownText>{achievement.subDetails}</MarkdownText>
                </p>
              )}
            </li>
          ))}
        </ul>
      </Reveal>
      <Reveal id="cv-teaching" as={asTag} className={teachingWrapperClass} disabled={nested}>
        {nested ? <HeadingTag className={headingClass}>{t.sections.teaching}</HeadingTag> : <SectionHeading title={t.sections.teaching} />}
        <ul className="list-disc">
          {teaching.map((achievement, index) => (
            <li key={index}>
              <p><MarkdownText>{achievement.details}</MarkdownText></p>
              {achievement.subDetails && (
                <p className="text-text-tertiary text-sm">
                  <MarkdownText>{achievement.subDetails}</MarkdownText>
                </p>
              )}
            </li>
          ))}
        </ul>
      </Reveal>
    </>
  );
}
