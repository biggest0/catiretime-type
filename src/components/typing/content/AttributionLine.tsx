import { useTranslation } from 'react-i18next';
import { LuExternalLink } from 'react-icons/lu';

import { TEXT_LINK } from '@/components/ui/textLink';
import type { Attribution } from '@/types/typingTypes';

interface AttributionLineProps {
	/** The text's title, for the link's name. */
	title: string;
	/** Who published it and where it can be read in full. */
	attribution: Attribution;
}

/**
 * The credit under a text (owner, plan 11d): "From Çatire Time", the
 * publisher's name a link to the text there, opening in a new tab so the
 * run isn't lost. Screen readers hear where it goes and that it opens a
 * tab ("Read “Cat Wins Election” on Çatire Time (opens in a new tab)"),
 * a name that holds the words on screen (WCAG 2.5.3). `noreferrer`: the
 * site sends no referrer anywhere (`index.html`, owner BD1).
 *
 * @param props.title - The text's title.
 * @param props.attribution - Its publisher and address.
 * @returns The credit's line.
 */
export function AttributionLine({ title, attribution }: AttributionLineProps) {
	const { t } = useTranslation();
	const { publisher, sourceUrl } = attribution;

	return (
		<p className="mt-2 text-sm text-muted-foreground">
			{t('TYPING.CREDIT_FROM')}{' '}
			<a
				href={sourceUrl}
				target="_blank"
				rel="noopener noreferrer"
				aria-label={t('TYPING.CREDIT_LINK', { title, publisher })}
				className={TEXT_LINK}
			>
				{publisher}
				{/* a new tab, for the eye: the name says it to screen readers */}
				<LuExternalLink
					aria-hidden="true"
					className="ml-1 inline size-[1em] align-[-0.125em]"
				/>
			</a>
		</p>
	);
}
