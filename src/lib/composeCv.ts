import type {
	ProfileType,
	LangType,
	TranslatedText,
	TranslatedArray,
	ProfiledText,
	ProfiledBullet,
	ProfiledTechnologies,
	ExperienceSection,
	ComposedCV,
	ComposedPersonalInfo,
	ComposedSection,
	ComposedExperience,
	ComposedEducation,
	ComposedAchievement,
} from './types';
import {
	PROFILES,
	isTranslatedText,
	isTranslatedArray,
	isProfiledText,
	isProfiledBulletArray,
	isProfiledTechnologies,
} from './types';

import { personalInfo } from '../data/personal-info';
import { summary } from '../data/summary';
import { experiences, EXPERIENCE_CATEGORIES } from '../data/experiences';
import { education } from '../data/education';
import { awards, teaching } from '../data/achievements';
import { generateTags, getTagsForProfile } from '../data/tags';

// === Text Extraction Helpers ===

/**
 * Extract text from TranslatedText by language
 */
export function getText(value: string | TranslatedText, lang: LangType): string {
	if (typeof value === 'string') return value;
	return value[lang] || value.en;
}

/**
 * Extract text from ProfiledText by profile and language
 * Falls back to base if no profile override exists
 */
export function getProfiledText(value: string | TranslatedText | ProfiledText, profile: ProfileType, lang: LangType): string {
	// Plain string
	if (typeof value === 'string') return value;
	
	// ProfiledText (has base)
	if (isProfiledText(value)) {
		const override = value.profiles?.[profile];
		if (override) {
			return override[lang] || override.en;
		}
		return value.base[lang] || value.base.en;
	}
	
	// TranslatedText (no base, just en/ru)
	return value[lang] || value.en;
}

/**
 * Extract array of strings from TranslatedArray or ProfiledBullet[] 
 * Filters by profile when using ProfiledBullet[]
 */
export function getBullets(
	value: string[] | TranslatedArray | ProfiledBullet[] | undefined,
	profile: ProfileType,
	lang: LangType
): string[] {
	if (!value) return [];
	
	// Plain string array
	if (Array.isArray(value) && value.length > 0 && typeof value[0] === 'string') {
		return value as string[];
	}
	
	// ProfiledBullet[] (new format)
	if (isProfiledBulletArray(value)) {
		return (value as ProfiledBullet[])
			.filter(bullet => {
				// If showIn is not specified, show in all profiles
				if (!bullet.showIn || bullet.showIn.length === 0) return true;
				return bullet.showIn.includes(profile);
			})
			.map(bullet => {
				// Check for profile-specific override
				const override = bullet.overrides?.[profile];
				if (override) {
					return override[lang] || override.en;
				}
				return bullet.base[lang] || bullet.base.en;
			});
	}
	
	// TranslatedArray (old format)
	if (isTranslatedArray(value)) {
		return value[lang] || value.en;
	}

	return [];
}

/**
 * Compose grouped sections for an experience: filter bullets by profile,
 * resolve category labels by lang, drop sections that end up empty.
 */
export function composeSections(
	sections: ExperienceSection[] | undefined,
	profile: ProfileType,
	lang: LangType
): ComposedSection[] {
	if (!sections) return [];
	return sections
		.map(section => {
			const items = section.items
				.filter(b => !b.showIn || b.showIn.length === 0 || b.showIn.includes(profile))
				.map(b => {
					const override = b.overrides?.[profile];
					return override ? (override[lang] || override.en) : (b.base[lang] || b.base.en);
				});
			const label = section.cat
				? (EXPERIENCE_CATEGORIES[section.cat][lang] || EXPERIENCE_CATEGORIES[section.cat].en)
				: undefined;
			return { label, items };
		})
		.filter(s => s.items.length > 0);
}

/**
 * Extract technologies list for a specific profile
 * Supports both plain string[] and ProfiledTechnologies
 */
export function getTechnologies(
	value: string[] | ProfiledTechnologies | undefined,
	profile: ProfileType
): string[] {
	if (!value) return [];
	
	// Plain string array — return as-is for 'all', filter for other profiles
	if (Array.isArray(value)) {
		return value;
	}
	
	// ProfiledTechnologies
	if (isProfiledTechnologies(value)) {
		// If profile has specific list, use it
		const profileList = value.byProfile?.[profile];
		if (profileList) {
			return profileList;
		}
		// Otherwise use base (same as 'all')
		return value.base;
	}
	
	return [];
}

function composeTechnologyTags(value: string[] | ProfiledTechnologies | undefined, profile: ProfileType, extra: string[] = []) {
	const technologies = getTechnologies(value, profile);
	const all = new Set([...PROFILES.flatMap(p => getTechnologies(value, p)), ...extra]);
	return { technologies, hiddenTechnologies: [...all].filter(tag => !technologies.includes(tag)) };
}


// === Main Composer ===

export function composeCv(profile: ProfileType, lang: LangType): ComposedCV {
	// === Personal Info ===
	const composedPersonalInfo: ComposedPersonalInfo = {
		// Name is now language-aware (TranslatedText); fall back to the raw
		// string for backwards compat if someone passes a plain literal.
		name: typeof personalInfo.name === 'string'
			? personalInfo.name
			: personalInfo.name[lang],
		title: getProfiledText(personalInfo.title, profile, lang),
		email: personalInfo.email,
		description: getProfiledText(personalInfo.description, profile, lang),
		links: personalInfo.links,
	};

	// === Summary ===
	const composedSummary = getProfiledText(summary.content, profile, lang);

	// === Experiences ===
	const composedExperiences: ComposedExperience[] = experiences.map(exp => {
		const sections = composeSections(exp.description, profile, lang);
		return {
			id: exp.id,
			title: getProfiledText(exp.title, profile, lang),
			icon: exp.icon,
			company: getText(exp.company, lang),
			location: getText(exp.location, lang),
			dateStart: exp.date_start,
			dateEnd: exp.date_end,
			intro: exp.intro ? getProfiledText(exp.intro, profile, lang) : undefined,
			sections,
			description: sections.flatMap(s => s.items),
			...composeTechnologyTags(exp.technologies, profile, exp.filterTags),
		};
	});

	// === Education ===
	const composedEducation: ComposedEducation[] = education.map(edu => ({
		id: edu.id,
		icon: edu.icon,
		degree: getText(edu.degree, lang),
		specialization: edu.specialization ? getText(edu.specialization, lang) : undefined,
		institution: getText(edu.institution, lang),
		dateStart: edu.date_start,
		dateEnd: edu.date_end,
		highlights: getBullets(edu.highlights, profile, lang),
		projects: edu.projects ? getBullets(edu.projects, profile, lang) : undefined,
		...composeTechnologyTags(edu.technologies, profile),
	}));

	// === Awards ===
	const composedAwards: ComposedAchievement[] = awards
		.filter(award => {
			// Filter by showIn if it's a ProfiledBullet
			const details = award.details;
			if (!details.showIn || details.showIn.length === 0) return true;
			return details.showIn.includes(profile) || details.overrides?.[profile];
		})
		.map(award => {
			const details = award.details;
			const subDetails = award.subDetails;
			
			// Get details text (with override support)
			const override = details.overrides?.[profile];
			const detailsText = override 
				? (override[lang] || override.en)
				: (details.base[lang] || details.base.en);
			
			// Get subDetails text (only if visible for this profile)
			let subDetailsText: string | undefined;
			if (subDetails) {
				const showSub = !subDetails.showIn || subDetails.showIn.length === 0 || subDetails.showIn.includes(profile);
				if (showSub) {
					const subOverride = subDetails.overrides?.[profile];
					subDetailsText = subOverride
						? (subOverride[lang] || subOverride.en)
						: (subDetails.base[lang] || subDetails.base.en);
				}
			}
			
			return { details: detailsText, subDetails: subDetailsText };
		});

	// === Teaching ===
	const composedTeaching: ComposedAchievement[] = teaching
		.filter(t => {
			const details = t.details;
			if (!details.showIn || details.showIn.length === 0) return true;
			return details.showIn.includes(profile) || details.overrides?.[profile];
		})
		.map(t => {
			const details = t.details;
			const subDetails = t.subDetails;
			
			const override = details.overrides?.[profile];
			const detailsText = override 
				? (override[lang] || override.en)
				: (details.base[lang] || details.base.en);
			
			let subDetailsText: string | undefined;
			if (subDetails) {
				const showSub = !subDetails.showIn || subDetails.showIn.length === 0 || subDetails.showIn.includes(profile);
				if (showSub) {
					const subOverride = subDetails.overrides?.[profile];
					subDetailsText = subOverride
						? (subOverride[lang] || subOverride.en)
						: (subDetails.base[lang] || subDetails.base.en);
				}
			}
			
			return { details: detailsText, subDetails: subDetailsText };
		});

	// === Tags ===
	const composedTags = getTagsForProfile(profile);

	return {
		profile,
		lang,
		personalInfo: composedPersonalInfo,
		summary: composedSummary,
		experiences: composedExperiences,
		education: composedEducation,
		awards: composedAwards,
		teaching: composedTeaching,
		tags: composedTags,
	};
}
