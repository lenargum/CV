import { useTranslation } from '../i18n/useTranslation';
import { MarkdownText } from '@/utils/markdown';
import Reveal from './Reveal';
import SectionHeading from './SectionHeading';

interface SummaryProps {
    summary: string; // Now receives pre-composed string
}

export default function Summary({ summary }: SummaryProps) {
    const { t } = useTranslation();

    return (
        <Reveal as="section" id="cv-summary" className="cv-section">
            <SectionHeading title={t.sections.summary} />
            <div className="subsection">
                <MarkdownText as="div" className="text-text-primary leading-relaxed whitespace-pre-line">{summary}</MarkdownText>
            </div>
        </Reveal>
    );
}
