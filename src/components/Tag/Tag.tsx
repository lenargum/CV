import { cn } from '@/lib/utils';
import React from 'react';
import { CORE_TAGS, REACT_ECOSYSTEM_TAGS, VUE_ECOSYSTEM_TAGS, BACKEND_TAGS, ARCHITECTURE_TAGS, PRINCIPLES_TAGS, PROCESS_TAGS, RENDERING_TAGS, FRONTEND_CORE_TAGS, TOOLING_TAGS, UI_VISUAL_TAGS, MOBILE_TAGS } from '@/data/tags';
import type { ProfileType } from '@/lib/types';

interface TagProps {
  tag: string;
  profile?: ProfileType;
  selected?: boolean;
  clearLabel?: string;
  onSelect?: (tag: string, button: HTMLButtonElement) => void;
}

const Tag: React.FC<TagProps> = ({ tag, profile = 'all', selected, clearLabel, onSelect }) => {
  const render = (className: string) => onSelect
    ? <button type="button" className={cn(className, clearLabel && 'inline-flex items-center gap-1.5')}
        aria-label={clearLabel} aria-pressed={selected} onClick={event => onSelect(tag, event.currentTarget)}>
        {tag}
        {clearLabel && <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path d="m2.5 2.5 5 5m0-5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>}
      </button>
    : <span className={className}>{tag}</span>;
  // For non-all profiles: uniform style
  if (profile !== 'all') {
    return render(cn('px-2 py-1 text-xs rounded-md', 'bg-secondary text-text-primary print:bg-white print:text-black print:border border-zinc-900'));
  }

  // === 'all' profile: colored by group ===
  const isCore = CORE_TAGS.includes(tag);
  const isArchitecture = ARCHITECTURE_TAGS.includes(tag);
  const isPrinciples = PRINCIPLES_TAGS.includes(tag);
  const isMobile = MOBILE_TAGS.includes(tag);
  const isProcess = PROCESS_TAGS.includes(tag);
  const isReactEco = REACT_ECOSYSTEM_TAGS.includes(tag);
  const isVueEco = VUE_ECOSYSTEM_TAGS.includes(tag);
  const isBackend = BACKEND_TAGS.includes(tag);
  const isRendering = RENDERING_TAGS.includes(tag);
  const isFrontendCore = FRONTEND_CORE_TAGS.includes(tag);
  const isTools = TOOLING_TAGS.includes(tag);
  const isUxVisual = UI_VISUAL_TAGS.includes(tag);

  // Priority: Architecture/Principles/Processes > React/Vue/Backend ecosystem > default
  let bgClass = 'bg-transparent border border-zinc-900';
  let colorClass = 'text-primary';
  if (isCore) { bgClass = 'bg-primary-bg print:border print:border-zinc-900'; colorClass = 'text-text-primary'; }
  else if (isMobile) { bgClass = 'bg-blue-500'; colorClass = 'text-white'; }
  else if (isArchitecture) { bgClass = 'bg-orange-500'; colorClass = 'text-white'; }
  else if (isPrinciples) { bgClass = 'bg-violet-500'; colorClass = 'text-white'; }
  else if (isProcess) { bgClass = 'bg-zinc-700'; colorClass = 'text-white'; }
  else if (isReactEco) { bgClass = 'bg-[#61DBFB]'; colorClass = 'text-black'; }
  else if (isVueEco) { bgClass = 'bg-emerald-500'; colorClass = 'text-white'; }
  else if (isBackend) { bgClass = 'bg-[#00ADD8]'; colorClass = 'text-white'; } // Go blue
  else if (isRendering) { bgClass = 'bg-blue-600'; colorClass = 'text-white'; }
  else if (isFrontendCore) { bgClass = 'bg-primary-bg border border-zinc-900 print:border-none'; colorClass = 'text-text-primary'; }
  else if (isTools) { bgClass = 'bg-slate-500'; colorClass = 'text-white'; }
  else if (isUxVisual) { bgClass = 'bg-yellow-400'; colorClass = 'text-black'; }
  
  return render(cn('px-2 py-1 text-xs rounded-md', bgClass, colorClass));
};

export default Tag;
