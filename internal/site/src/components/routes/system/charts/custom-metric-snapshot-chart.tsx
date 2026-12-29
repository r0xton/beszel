import { t } from "@lingui/core/macro"
import { Bar, BarChart, Cell, LabelList, Pie, PieChart, Tooltip, XAxis, YAxis } from "recharts"
import { ChartNoValues } from "@/components/charts/chart-no-values"
import { ChartContainer } from "@/components/ui/chart"
import type { CustomMetricSlice } from "@/lib/custom-metrics"
import { cn, formatShortDate } from "@/lib/utils"

const containerClass = "h-full w-full absolute aspect-auto bg-card opacity-100"

/** Longest label the bar chart's axis makes room for, in characters; longer ones are cut. */
const maxLabelChars = 22

const shortLabel = (label: string) => (label.length > maxLabelChars ? `${label.slice(0, maxLabelChars - 1)}…` : label)

/** Tooltip for one bar or slice: its color, name, value and share of the total. */
function SliceTooltip({
	active,
	payload,
	format,
	total,
}: {
	active?: boolean
	// biome-ignore lint/suspicious/noExplicitAny: recharts tooltip payload
	payload?: any[]
	format: (slice: CustomMetricSlice) => string
	total: number
}) {
	const slice: CustomMetricSlice | undefined = payload?.[0]?.payload
	if (!active || !slice) return null
	const share = total > 0 ? Math.round((slice.value / total) * 1000) / 10 : 0
	return (
		<div className="grid min-w-32 gap-1 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
			<div className="flex items-center gap-2">
				<span className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ background: slice.color }} />
				<span className="font-medium">{slice.label}</span>
			</div>
			<div className="flex justify-between gap-4 text-muted-foreground">
				<span className="font-medium text-foreground tabular-nums">{format(slice)}</span>
				<span className="tabular-nums">{share.toLocaleString()} %</span>
			</div>
		</div>
	)
}

/** When the values were reported, under the chart. */
function SnapshotTime({ created }: { created: string | number | null }) {
	// chart data keeps times as milliseconds; a time no date can be made of is left out
	if (created === null || Number.isNaN(new Date(created).getTime())) return null
	return (
		<div className="absolute bottom-0 end-1 text-[0.7rem] text-muted-foreground">
			{t`As of`} {formatShortDate(created as string)}
		</div>
	)
}

/**
 * The latest values of a custom metric chart, ranked in horizontal bars or as a donut with
 * its legend. Unlike the line chart it shows one moment, the newest record in the range.
 */
export function CustomMetricSnapshotChart({
	type,
	slices,
	created,
	format,
	showTotal,
}: {
	type: "bar" | "pie"
	slices: CustomMetricSlice[]
	created: string | number | null
	format: (slice: CustomMetricSlice) => string
	/** whether the slices add up to something meaningful, shown in the middle of the donut */
	showTotal: boolean
}) {
	if (!slices.length) return <ChartNoValues />
	const total = slices.reduce((sum, slice) => sum + slice.value, 0)
	const tooltip = (
		<Tooltip
			isAnimationActive={false}
			cursor={type === "bar" ? { fillOpacity: 0.4 } : false}
			content={<SliceTooltip format={format} total={total} />}
		/>
	)

	if (type === "bar") {
		const longest = Math.max(...slices.map((slice) => shortLabel(slice.label).length))
		return (
			<>
				<ChartContainer className={cn(containerClass, "pb-4")}>
					<BarChart
						layout="vertical"
						data={slices}
						margin={{ top: 2, right: 56, bottom: 2, left: 14 }}
						barCategoryGap="18%"
						accessibilityLayer
					>
						<XAxis type="number" hide domain={[0, "dataMax"]} />
						<YAxis
							type="category"
							dataKey="label"
							width={Math.min(170, 18 + longest * 6.4)}
							tickFormatter={shortLabel}
							tickLine={false}
							axisLine={false}
							interval={0}
						/>
						{tooltip}
						<Bar dataKey="value" radius={[0, 3, 3, 0]} isAnimationActive={false} maxBarSize={22}>
							{slices.map((slice) => (
								<Cell key={slice.key} fill={slice.color} />
							))}
							<LabelList
								position="right"
								className="fill-foreground tabular-nums"
								valueAccessor={(entry: { payload: CustomMetricSlice }) => format(entry.payload)}
							/>
						</Bar>
					</BarChart>
				</ChartContainer>
				<SnapshotTime created={created} />
			</>
		)
	}

	return (
		<div className={cn(containerClass, "flex items-center gap-3 ps-4 pb-4")}>
			<div className="relative h-full aspect-square max-w-[50%]">
				<ChartContainer className="h-full w-full">
					<PieChart>
						{tooltip}
						<Pie
							data={slices}
							dataKey="value"
							nameKey="label"
							innerRadius="58%"
							outerRadius="96%"
							paddingAngle={slices.length > 1 ? 1.5 : 0}
							stroke="none"
							isAnimationActive={false}
						>
							{slices.map((slice) => (
								<Cell key={slice.key} fill={slice.color} />
							))}
						</Pie>
					</PieChart>
				</ChartContainer>
				{showTotal && (
					<div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
						<span className="text-lg font-semibold leading-none tabular-nums">
							{format({ ...slices[0], value: total })}
						</span>
						<span className="text-[0.7rem] text-muted-foreground">{t`Total`}</span>
					</div>
				)}
			</div>
			{/* centered while it fits, scrolls inside the card once it does not */}
			<ul className="grid max-h-full min-w-0 flex-1 gap-y-0.5 overflow-y-auto pe-2 text-xs scrollbar-visible">
				{slices.map((slice) => (
					<li key={slice.key} className="flex min-w-0 items-center gap-2">
						<span className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ background: slice.color }} />
						<span className="truncate" title={slice.label}>
							{slice.label}
						</span>
						<span className="ms-auto ps-2 tabular-nums text-muted-foreground">{format(slice)}</span>
					</li>
				))}
			</ul>
			<SnapshotTime created={created} />
		</div>
	)
}
