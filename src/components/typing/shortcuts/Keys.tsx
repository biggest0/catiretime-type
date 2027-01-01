interface KeysProps {
	/** The keys pressed together, by their names on the keyboard. */
	keys: readonly string[];
}

/**
 * Keys pressed together, each drawn as a key: `Alt + Backspace`. A key's
 * name never breaks inside its box (French "Retour arrière" did at 320 px).
 * The typing settings' shortcuts and the typing page's (12.11).
 *
 * @param props - The keys' names.
 * @returns The keys, with a `+` between them.
 */
export function Keys({ keys }: KeysProps) {
	return keys.map((key, index) => (
		<span key={key}>
			{index > 0 && ' + '}
			<kbd className="rounded-sm border border-border bg-muted px-1.5 py-0.5 text-xs whitespace-nowrap text-foreground">
				{key}
			</kbd>
		</span>
	));
}
