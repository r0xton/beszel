/**
 * Names the user gave a chart in the page, stored in the user settings by the title the
 * page gives the chart. They replace the chart's own title and subtitle only for that user.
 */
export interface ChartLabels {
	title?: string
	description?: string
	/** names of the chart's series, by series key, for charts that let them be renamed */
	series?: Record<string, string>
}

/**
 * The names to store from what the user entered: only fields that differ from the chart's
 * own names, trimmed, so clearing a field brings the original back. Returns undefined when
 * nothing is left to store.
 */
export function chartLabelsToStore(
	entered: { title: string; description: string; series?: Record<string, string> },
	original: { title: string; description?: string; series?: Record<string, string> }
): ChartLabels | undefined {
	const changed = (value: string, from?: string) => {
		const text = value.trim()
		return text && text !== (from ?? "") ? text : undefined
	}
	const labels: ChartLabels = {}
	const title = changed(entered.title, original.title)
	const description =
		original.description === undefined ? undefined : changed(entered.description, original.description)
	if (title) labels.title = title
	if (description) labels.description = description
	const series: Record<string, string> = {}
	for (const [key, value] of Object.entries(entered.series ?? {})) {
		const label = original.series && key in original.series ? changed(value, original.series[key]) : undefined
		if (label) series[key] = label
	}
	if (Object.keys(series).length) labels.series = series
	return Object.keys(labels).length ? labels : undefined
}

/**
 * The title and subtitle a chart shows: the user's names where they gave some. A subtitle
 * that is not plain text, such as one with a link, keeps its own content.
 */
export function shownChartLabels<D>(
	title: string,
	description: D,
	labels?: ChartLabels
): { title: string; description: D | string } {
	return {
		title: labels?.title?.trim() || title,
		description: (typeof description === "string" && labels?.description?.trim()) || description,
	}
}

/** A series' name: the one the user gave it, else its own. */
export function shownSeriesLabel(key: string, label: string, labels?: ChartLabels): string {
	return labels?.series?.[key]?.trim() || label
}
