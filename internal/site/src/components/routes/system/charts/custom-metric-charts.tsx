import { t } from "@lingui/core/macro"
import { useStore } from "@nanostores/react"
import { ChartBarBigIcon, ChartLineIcon, ChartPieIcon } from "lucide-react"
import LineChartDefault, { isolatedDot } from "@/components/charts/line-chart"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select"
import { isReadOnlyUser, queueUserSettings } from "@/lib/api"
import {
	type CustomChartType,
	customChartType,
	customMetricCharts,
	customMetricLegend,
	customMetricLines,
	customMetricSnapshot,
	formatCustomMetric,
} from "@/lib/custom-metrics"
import { shownSeriesLabel } from "@/lib/chart-labels"
import { $userSettings } from "@/lib/stores"
import { formatBytes, formatTemperature } from "@/lib/utils"
import type { ChartData, SystemRecord } from "@/types"
import { ChartCard } from "../chart-card"
import { CustomMetricSnapshotChart } from "./custom-metric-snapshot-chart"

const converters = { formatBytes, formatTemperature }

/** Units whose values do not add up to a meaningful total in the middle of a donut. */
const unsummable = new Set(["celsius", "percent", "ratio"])

const typeIcons = { line: ChartLineIcon, bar: ChartBarBigIcon, pie: ChartPieIcon }

/** Remembers the picked type in the user's settings, so it follows them to other browsers. */
function pickChartType(title: string, type: CustomChartType) {
	const picked = { ...$userSettings.get().customChartTypes }
	if (type === "line") delete picked[title]
	else picked[title] = type
	$userSettings.setKey("customChartTypes", picked)
	if (!isReadOnlyUser()) queueUserSettings({ customChartTypes: picked })
}

function SelectChartType({ title, type }: { title: string; type: CustomChartType }) {
	const labels = { line: t`History`, bar: t`Bars`, pie: t`Pie` }
	const Icon = typeIcons[type]
	return (
		<Select value={type} onValueChange={(value) => pickChartType(title, value as CustomChartType)}>
			<SelectTrigger className="h-8 w-auto gap-2 px-2.5" aria-label={t`Chart type`} title={t`Chart type`}>
				<Icon className="h-4 w-4 opacity-85" />
				<span className="sr-only sm:not-sr-only">{labels[type]}</span>
			</SelectTrigger>
			<SelectContent>
				{(["line", "bar", "pie"] as const).map((value) => {
					const ItemIcon = typeIcons[value]
					return (
						<SelectItem key={value} value={value}>
							<span className="flex items-center gap-2">
								<ItemIcon className="h-4 w-4 opacity-85" />
								{labels[value]}
							</span>
						</SelectItem>
					)
				})}
			</SelectContent>
		</Select>
	)
}

/**
 * One chart per title the agent resolved: a source's chart setting, or one per metric.
 * Renders nothing without custom metrics. What each chart shows is worked out in
 * lib/custom-metrics, where it is tested. Each chart draws its history as lines, or its
 * latest values as bars or a pie, as the user picks.
 */
export function CustomMetricCharts({
	system,
	chartData,
	grid,
	dataEmpty,
}: {
	system: SystemRecord
	chartData: ChartData
	grid: boolean
	dataEmpty: boolean
}) {
	const settings = useStore($userSettings, { keys: ["unitTemp", "unitDisk", "customChartTypes", "chartLabels"] })
	const charts = customMetricCharts(system, chartData.customData)
	if (!charts.length) return null
	return (
		<>
			{charts.map((chart) => {
				const agentLines = customMetricLines(system, chart.keys)
				const chartLabels = settings.chartLabels?.[chart.title]
				const lines = agentLines.map((line) => ({
					...line,
					label: shownSeriesLabel(line.key, line.label, chartLabels),
				}))
				const units = new Map(lines.map((line) => [line.label, line.unit]))
				const type = customChartType(settings.customChartTypes, chart.title)
				const legend = type === "line" && customMetricLegend(chart)
				const snapshot = type === "line" ? null : customMetricSnapshot(chartData.customData, lines)
				return (
					<ChartCard
						key={chart.title}
						empty={dataEmpty}
						grid={grid}
						legend={legend || (type !== "line" && chart.keys.length > 6)}
						title={chart.title}
						description={chart.description ?? t`Values reported by scripts and exporters on this system`}
						labelSeries={agentLines}
						cornerEl={<SelectChartType title={chart.title} type={type} />}
					>
						{snapshot ? (
							<CustomMetricSnapshotChart
								type={type as "bar" | "pie"}
								slices={snapshot.slices}
								created={snapshot.created}
								showTotal={chart.unit !== undefined && !unsummable.has(chart.unit)}
								format={(slice) => formatCustomMetric(slice.value, slice.unit, settings, converters)}
							/>
						) : (
							<LineChartDefault
								chartData={chartData}
								customData={chartData.customData}
								legend={legend}
								domain={["auto", "auto"]}
								tickFormatter={(value) => formatCustomMetric(value, chart.unit ?? "", settings, converters)}
								contentFormatter={({ value }, label) =>
									formatCustomMetric(value, units.get(label) ?? "", settings, converters)
								}
								dataPoints={lines.map((line) => ({
									label: line.label,
									color: line.color,
									dot: isolatedDot,
									dataKey: line.value,
								}))}
							/>
						)}
					</ChartCard>
				)
			})}
		</>
	)
}
