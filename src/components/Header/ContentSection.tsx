import { useState, type ReactNode } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import SocialIcon from './SocialIcon';
import { LangSwitcher } from '../QuickLanguageSwitcher';
import QRCode from './QRCode';
import type { ProfileType } from '../../lib/types';

interface ContentSectionProps {
  name: string;
  title: string;
  email: string;
  links: {
    name: string;
    url: string;
    icon: string;
    displayText: string;
  }[];
  profile: ProfileType;
  /** Optional pill rendered to the right of name/title (e.g. ProfileSwitcher).
   *  Keeps the heading row aligned with the switcher on a shared baseline. */
  profileSwitcher?: ReactNode;
}

const ContentSection = ({ name, title, email, links, profile, profileSwitcher }: ContentSectionProps) => {
  const { t, currentLang } = useTranslation();
  const [copyStatus, setCopyStatus] = useState<'copied' | 'failed' | null>(null);
  const russian = currentLang === 'ru';
  const copyLabel = russian ? 'Скопировать адрес' : 'Copy address';
  const sendLabel = russian ? 'Отправить письмо' : 'Send email';

  const translatedName = t?.personalInfo?.name || name;

  const copyEmailToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  };

  return (
    <div className="cv-header-content flex-1 min-w-0 flex justify-between items-stretch relative print:py-0">
      <div className="cv-header-details flex flex-col justify-start md:justify-between min-w-0 flex-1 gap-2 md:gap-2.5">
        <div className="cv-header-identity">
          <div className="cv-header-heading min-w-0 flex-1 pl-2 md:pl-0">
            <h1 className="mb-1 md:mb-2 text-xl md:text-4xl font-bold tracking-tight leading-tight">{translatedName}</h1>
            <h2 className="text-text-primary text-sm md:text-xl font-medium opacity-85 mb-0 print:mb-1">{title}</h2>
          </div>
          {profileSwitcher && (
            <div className="cv-header-switchers hidden print:hidden">
              <LangSwitcher profile={profile} currentLang={currentLang} />
              {profileSwitcher}
            </div>
          )}
        </div>

        {/* Social row — handoff "cv-social" style: clean rectangular pills,
            email shows text + icon, others icon-only with title tooltip.
            Negative margin pulls the FIRST pill's icon flush with text above
            (text starts at column 0; pill has internal padding). Hover-bg
            slight visual offset is intentional. */}
        <div className="cv-header-contacts flex flex-wrap items-center gap-2 print:hidden md:-ml-[10px]">
          <button type="button" className="cv-social custom-link cv-email-trigger" popoverTarget="cv-email-options"
            aria-label={russian ? 'Электронная почта' : 'Email'} aria-haspopup="dialog"
            onClick={() => setCopyStatus(null)}>
            <SocialIcon type="email" />
            <span className="hidden md:inline text-sm">{email}</span>
          </button>
          <div id="cv-email-options" className="cv-email-options" popover="auto" role="dialog"
            aria-label={russian ? 'Электронная почта' : 'Email'}>
            <code className="select-all md:hidden" title={email}>{email}</code>
            <button type="button" onClick={copyEmailToClipboard} aria-label={copyLabel}
              title={copyStatus ? t.clipboard[copyStatus] : copyLabel}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {copyStatus === 'copied' ? <path d="m5 12 4 4 10-10" />
                  : copyStatus === 'failed' ? <path d="M12 5v9m0 4v1" />
                  : <><rect x="8" y="8" width="12" height="13" rx="2" /><path d="M15 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>}
              </svg>
            </button>
            <a href={`mailto:${email}`} aria-label={sendLabel} title={sendLabel}>
              <SocialIcon type="email" size={16} />
            </a>
            <span role="status" className="sr-only">{copyStatus && t.clipboard[copyStatus]}</span>
          </div>

          {links.map((link) => {
            // Telegram gets text+icon treatment matching email (alias is short
            // and verifiable). Other socials remain icon-only with tooltip.
            const isTelegram = link.name === 'Telegram';
            return (
              <a
                key={link.name}
                className={`cv-social custom-link ${isTelegram ? '' : 'cv-social--icon'}`}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                title={link.displayText}
                aria-label={link.displayText}
              >
                <SocialIcon type={link.icon} />
                {isTelegram && <span className="hidden md:inline text-sm">{link.displayText}</span>}
              </a>
            );
          })}
          <div className="hidden md:block ml-auto">
            <button
              id="cv-pdf-btn"
              type="button"
              className="cv-pdf-iconbtn cv-tip"
              data-tip="PDF"
              aria-label={currentLang === 'ru' ? 'Открыть PDF' : 'Open PDF'}
              onClick={() => window.dispatchEvent(new CustomEvent('cv-pdf-open'))}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="12" y1="12" x2="12" y2="18" />
                <polyline points="9 15 12 18 15 15" />
              </svg>
            </button>
          </div>
        </div>

        {/* Print-only contact line */}
        <div className="hidden print:flex print:flex-row print:items-center print:gap-x-2">
          <span className="text-text-primary text-sm">telegram: {links.filter(link => link.name === 'Telegram')[0]?.displayText},</span>
          <span className="text-text-primary text-sm">email: {email}</span>
        </div>
      </div>
      <QRCode profile={profile} />
    </div>
  );
};

export default ContentSection;
