import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { SectionHeader } from '@/components/common/layout/SectionHeader';
import { PageMeta } from '@/components/common/seo/PageMeta';
import { TEXT_LINK } from '@/components/ui/textLink';
import { CONTACT_EMAIL, PARENT_SITE, SITE_NAME } from '@/constants/site';
import { cn } from '@/lib/utils';

/** One block of a section: a paragraph, or a bulleted list. */
type PolicyBlock = { text: ReactNode } | { list: string[] };

/** One section of the policy: its heading and its blocks, in order. */
interface PolicySection {
	title: string;
	body: PolicyBlock[];
}

/** The classes every paragraph and list of the policy shares. */
const BODY_TEXT = 'wrap-anywhere leading-relaxed text-foreground-secondary';

/**
 * The privacy policy: what the app and the backend keep about a visitor,
 * what stays on their device, who handles it, and how to ask for it to be
 * changed or deleted. The account is shared with Çatire Time, so it says so.
 * It says what is kept and why, never how signing in works (owner): the
 * law asks for the first, and the second only helps an attacker. Written
 * in plain words, short sentences (owner).
 *
 * Real `<h2>`, `<p>` and `<ul>` elements, not styled `<div>`s: in a legal
 * document the structure matters, to screen readers and to anyone linking
 * to a part. Left-aligned and at most about 65 characters a line
 * (`max-w-prose`), as long or centred lines are harder to read.
 *
 * @returns The privacy page.
 */
export default function PrivacyPolicyPage() {
	const { t } = useTranslation();
	// brand names are never translated: the strings take them as values
	const names = { siteName: SITE_NAME, parentSite: PARENT_SITE.name };

	const sections: PolicySection[] = [
		{
			title: t('PAGES.PRIVACY.WHO_TITLE'),
			body: [
				{ text: t('PAGES.PRIVACY.WHO_BODY', names) },
				// the contact for the person in charge of personal information
				{
					text: (
						<>
							{t('PAGES.PRIVACY.CONTACT')}{' '}
							<a href={`mailto:${CONTACT_EMAIL}`} className={TEXT_LINK}>
								{CONTACT_EMAIL}
							</a>
						</>
					),
				},
			],
		},
		{
			title: t('PAGES.PRIVACY.COLLECT_TITLE'),
			body: [
				{ text: t('PAGES.PRIVACY.COLLECT_INTRO') },
				{
					list: [
						t('PAGES.PRIVACY.COLLECT_EMAIL'),
						t('PAGES.PRIVACY.COLLECT_PASSWORD'),
						t('PAGES.PRIVACY.COLLECT_DATES'),
					],
				},
				{ text: t('PAGES.PRIVACY.COLLECT_GOOGLE') },
				{ text: t('PAGES.PRIVACY.COLLECT_LOGS') },
				{ text: t('PAGES.PRIVACY.COLLECT_PURPOSE') },
				{ text: t('PAGES.PRIVACY.COLLECT_APP_DATA') },
			],
		},
		{
			title: t('PAGES.PRIVACY.DEVICE_TITLE'),
			body: [{ text: t('PAGES.PRIVACY.DEVICE_BODY') }],
		},
		{
			title: t('PAGES.PRIVACY.COOKIES_TITLE'),
			body: [
				{ text: t('PAGES.PRIVACY.COOKIES_AUTH', names) },
				{ text: t('PAGES.PRIVACY.COOKIES_NONE') },
			],
		},
		{
			title: t('PAGES.PRIVACY.SHARING_TITLE'),
			body: [
				{ text: t('PAGES.PRIVACY.SHARING_NO_SELL') },
				{ text: t('PAGES.PRIVACY.SHARING_PROVIDERS') },
				{ text: t('PAGES.PRIVACY.SHARING_LOCATION') },
			],
		},
		{
			title: t('PAGES.PRIVACY.RETENTION_TITLE'),
			body: [{ text: t('PAGES.PRIVACY.RETENTION_BODY') }],
		},
		{
			title: t('PAGES.PRIVACY.CHOICES_TITLE'),
			body: [{ text: t('PAGES.PRIVACY.CHOICES_BODY', names) }],
		},
		{
			title: t('PAGES.PRIVACY.CHILDREN_TITLE'),
			body: [{ text: t('PAGES.PRIVACY.CHILDREN_BODY') }],
		},
		{
			title: t('PAGES.PRIVACY.CHANGES_TITLE'),
			body: [{ text: t('PAGES.PRIVACY.CHANGES_BODY') }],
		},
	];

	return (
		<section className="py-6">
			<PageMeta
				title={t('SEO.PRIVACY.TITLE')}
				description={t('SEO.PRIVACY.DESCRIPTION', names)}
			/>
			<SectionHeader title={t('PAGES.PRIVACY.TITLE')} as="h1" />

			<div className="max-w-prose space-y-8">
				<p className="text-sm text-muted-foreground">
					{t('PAGES.PRIVACY.UPDATED')}
				</p>

				{/* each section: its heading, then its paragraphs and lists */}
				{sections.map((section) => (
					<div key={section.title} className="space-y-3">
						<h2 className="text-lg text-foreground">{section.title}</h2>
						{section.body.map((block, index) =>
							'list' in block ? (
								<ul
									key={index}
									className={cn('list-disc space-y-1 pl-6', BODY_TEXT)}
								>
									{block.list.map((item) => (
										<li key={item}>{item}</li>
									))}
								</ul>
							) : (
								<p key={index} className={BODY_TEXT}>
									{block.text}
								</p>
							)
						)}
					</div>
				))}
			</div>
		</section>
	);
}
