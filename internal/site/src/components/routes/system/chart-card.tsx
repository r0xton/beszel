import { t } from "@lingui/core/macro"
import { Trans, useLingui } from "@lingui/react/macro"
import { useStore } from "@nanostores/react"
import { ListFilterIcon, XIcon } from "lucide-react"
import React, { type JSX, memo, useCallback, useEffect, useMemo, useState } from "react"
import { isReadOnlyUser, queueUserSettings } from "@/lib/api"
import { shownChartLabels } from "@/lib/chart-labels"
import { $containerFilter, $containerStackFilter, $containerStacks, $userSettings } from "@/lib/stores"
import { useIntersectionObserver } from "@/lib/use-intersection-observer"
import { cn } from "@/lib/utils"
import type { UserSettings } from "@/types"
import Spinner from "../../spinner"
import { Button } from "../../ui/button"
import { Card, CardDescription, CardHeader, CardTitle } from "../../ui/card"
import { ChartAverage, ChartMax } from "../../ui/icons"
import type { ChartConfig } from "../../ui/chart"
import { Input } from "../../ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select"
import { MultiSelect } from "../../network-monitors-table/monitor-dialog"
import { ChartLabelsButton } from "./chart-labels-button"

/**
 * Catches an error while a chart draws, so one broken chart shows a note in its card
 * instead of taking the whole page down.
 */
class ChartErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
	state = { failed: false }
	static getDerivedStateFromError() {
		return { failed: true }
	}
	componentDidCatch(error: unknown) {
		console.error("chart", error)
	}
	render() {
		if (this.state.failed) {
			return (
				<div className="absolute inset-0 grid place-content-center bg-card opacity-100 text-sm text-muted-foreground">
					{t`This chart could not be drawn`}
				</div>
			)
		}
		return this.props.children
	}
}

export function FilterBar({ store = $containerFilter }: { store?: typeof $containerFilter }) {
	const storeValue = useStore(store)
	const [inputValue, setInputValue] = useState(storeValue)
	const { t } = useLingui()

	useEffect(() => {
		setInputValue(storeValue)
	}, [storeValue])

	useEffect(() => {
		if (inputValue === storeValue) {
			return
		}
		const handle = window.setTimeout(() => store.set(inputValue), 80)
		return () => clearTimeout(handle)
	}, [inputValue, storeValue, store])

	const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
		const value = e.target.value
		setInputValue(value)
	}, [])

	const handleClear = useCallback(() => {
		setInputValue("")
		store.set("")
	}, [store])

	return (
		<>
			<Input
				placeholder={t`Filter...`}
				className="ps-4 pe-8 w-full sm:w-44"
				onChange={handleChange}
				value={inputValue}
			/>
			{inputValue && (
				<Button
					type="button"
					variant="ghost"
					size="icon"
					aria-label="Clear"
					className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
					onClick={handleClear}
				>
					<XIcon className="h-4 w-4" />
				</Button>
			)}
		</>
	)
}

/**
 * Text filter for container charts, with a stack select when the chart has containers in stacks.
 * Only stacks with a series in the chart are offered, so removed containers don't add empty stacks.
 * Charts using another filter store (e.g. Proxmox guests) only get the text filter.
 */
export function ContainerFilterBar({
	chartConfig,
	store = $containerFilter,
}: {
	chartConfig: ChartConfig
	store?: typeof $containerFilter
}) {
	const stackFilter = useStore($containerStackFilter)
	const containerStacks = useStore($containerStacks)
	const showStacks = store === $containerFilter
	const options = useMemo(() => {
		if (!showStacks) {
			return []
		}
		const stacks = new Set(stackFilter)
		for (const name in chartConfig) {
			const stack = containerStacks[name]
			if (stack) {
				stacks.add(stack)
			}
		}
		return [...stacks].sort((a, b) => a.localeCompare(b)).map((stack) => ({ id: stack, label: stack }))
	}, [chartConfig, containerStacks, stackFilter, showStacks])

	if (!options.length) {
		return (
			<div className="relative">
				<FilterBar store={store} />
			</div>
		)
	}

	return (
		<div className="flex flex-col sm:flex-row gap-2">
			<MultiSelect
				id="container-chart-stacks"
				className="sm:w-40"
				options={options}
				selectedIds={stackFilter}
				onChange={(ids) => $containerStackFilter.set(ids)}
				icon={ListFilterIcon}
				placeholder={t({ message: "All stacks", context: "Docker stack" })}
				searchPlaceholder={t({ message: "Search stacks", context: "Docker stack" })}
				emptyText={<Trans context="Docker stack">No stacks found.</Trans>}
			/>
			<div className="relative">
				<FilterBar store={store} />
			</div>
		</div>
	)
}

/** Applies to all charts and is remembered for the next visit. */
function setChartValue(chartValue: UserSettings["chartValue"]) {
	$userSettings.setKey("chartValue", chartValue)
	queueUserSettings({ chartValue })
}

export const SelectAvgMax = memo(({ max }: { max: boolean }) => {
	const Icon = max ? ChartMax : ChartAverage
	return (
		<Select value={max ? "max" : "avg"} onValueChange={(v) => setChartValue(v as UserSettings["chartValue"])}>
			<SelectTrigger className="relative ps-10 pe-5 w-full sm:w-44">
				<Icon className="h-4 w-4 absolute start-4 top-1/2 -translate-y-1/2 opacity-85" />
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				<SelectItem key="avg" value="avg">
					<Trans>Average</Trans>
				</SelectItem>
				<SelectItem key="max" value="max">
					<Trans comment="Chart select field. Please try to keep this short.">Max 1 min</Trans>
				</SelectItem>
			</SelectContent>
		</Select>
	)
})

export function ChartCard({
	title,
	description,
	children,
	grid,
	empty,
	cornerEl,
	className,
	labelSeries,
}: {
	title: string
	description: React.ReactNode
	/** the chart's series, when the user may rename them too */
	labelSeries?: Array<{ key: string; label: string }>
	children: React.ReactNode
	grid?: boolean
	empty?: boolean
	cornerEl?: JSX.Element | null
	className?: string
}) {
	const { isIntersecting, ref } = useIntersectionObserver()
	const { chartLabels } = useStore($userSettings, { keys: ["chartLabels"] })
	const labels = chartLabels?.[title]
	const shown = shownChartLabels(title, description, labels)

	return (
		<Card
			className={cn(
				"px-3 pt-5 pb-4 sm:pt-6 sm:pb-5 sm:px-6 odd:last-of-type:col-span-full min-h-full",
				{ "col-span-full": !grid },
				className
			)}
			ref={ref}
		>
			<CardHeader className="gap-1.5 relative p-0 mb-3 sm:mb-4">
				<CardTitle className="flex items-center gap-1">
					<span className="min-w-0">{shown.title}</span>
					{!isReadOnlyUser() && (
						<ChartLabelsButton
							chartKey={title}
							original={{
								title,
								description: typeof description === "string" ? description : undefined,
								series: labelSeries,
							}}
							labels={labels}
						/>
					)}
				</CardTitle>
				<CardDescription>{shown.description}</CardDescription>
				{cornerEl && <div className="grid sm:justify-end sm:absolute sm:top-0 sm:end-0 my-1 sm:my-0">{cornerEl}</div>}
			</CardHeader>
			<div className="ps-0 -me-1 -ms-3.5 relative group h-54 md:h-56">
				{
					<Spinner
						msg={empty ? t`Waiting for enough records to display` : undefined}
						className="group-has-[.opacity-100]:invisible duration-100"
					/>
				}
				{isIntersecting && <ChartErrorBoundary>{children}</ChartErrorBoundary>}
			</div>
		</Card>
	)
}
