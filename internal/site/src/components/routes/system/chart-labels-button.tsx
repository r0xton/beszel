import { t } from "@lingui/core/macro"
import { PencilIcon } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { queueUserSettings } from "@/lib/api"
import { type ChartLabels, chartLabelsToStore } from "@/lib/chart-labels"
import { $userSettings } from "@/lib/stores"

/** Stores the names for a chart, by its original title, or drops them when none are left. */
function saveLabels(key: string, labels: ChartLabels | undefined) {
	const all: Record<string, ChartLabels> = { ...$userSettings.get().chartLabels }
	if (labels) all[key] = labels
	else delete all[key]
	$userSettings.setKey("chartLabels", all)
	queueUserSettings({ chartLabels: all })
}

/**
 * The pencil after a chart's title, and the dialog it opens to rename the chart, its
 * subtitle and, where the chart offers them, its series. Each field shows the original name as placeholder; a field left empty or set
 * back to that name keeps the original.
 */
export function ChartLabelsButton({
	chartKey,
	original,
	labels,
}: {
	/** the title the page gives the chart, which its names are stored under */
	chartKey: string
	/** original names; a subtitle that is not plain text cannot be renamed and is left out */
	original: { title: string; description?: string; series?: Array<{ key: string; label: string }> }
	labels?: ChartLabels
}) {
	const [open, setOpen] = useState(false)
	const [title, setTitle] = useState("")
	const [description, setDescription] = useState("")
	const [series, setSeries] = useState<Record<string, string>>({})
	const seriesList = original.series ?? []

	const openDialog = () => {
		setTitle(labels?.title ?? "")
		setDescription(labels?.description ?? "")
		setSeries({ ...labels?.series })
		setOpen(true)
	}

	const save = (event: React.FormEvent) => {
		event.preventDefault()
		const originalSeries = Object.fromEntries(seriesList.map((line) => [line.key, line.label]))
		saveLabels(chartKey, chartLabelsToStore({ title, description, series }, { ...original, series: originalSeries }))
		setOpen(false)
	}

	const reset = () => {
		saveLabels(chartKey, undefined)
		setOpen(false)
	}

	return (
		<>
			<Button
				type="button"
				variant="ghost"
				size="icon"
				className="h-6 w-6 shrink-0 text-muted-foreground opacity-50 hover:opacity-100 focus-visible:opacity-100"
				aria-label={t`Edit labels`}
				title={t`Edit labels`}
				onClick={openDialog}
			>
				<PencilIcon className="h-3.5 w-3.5" />
			</Button>
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent className="w-[calc(100%-2rem)] max-w-lg">
					<form onSubmit={save} className="grid gap-4">
						<DialogHeader>
							<DialogTitle>{t`Edit labels`}</DialogTitle>
							<DialogDescription>
								{t`Empty fields keep the original name. The names apply to your account only.`}
							</DialogDescription>
						</DialogHeader>
						<div className="grid gap-1.5">
							<Label htmlFor="chart-label-title">{t`Title`}</Label>
							<Input
								id="chart-label-title"
								value={title}
								placeholder={original.title}
								onChange={(e) => setTitle(e.target.value)}
							/>
						</div>
						{original.description !== undefined && (
							<div className="grid gap-1.5">
								<Label htmlFor="chart-label-description">{t`Subtitle`}</Label>
								<Input
									id="chart-label-description"
									value={description}
									placeholder={original.description}
									onChange={(e) => setDescription(e.target.value)}
								/>
							</div>
						)}
						{seriesList.length > 1 && (
							<div className="grid gap-1.5">
								<Label>{t`Series`}</Label>
								<div className="grid max-h-72 gap-1.5 overflow-y-auto pe-1">
									{seriesList.map((line) => (
										<Input
											key={line.key}
											aria-label={line.label}
											title={line.key}
											value={series[line.key] ?? ""}
											placeholder={line.label}
											onChange={(e) => setSeries((prev) => ({ ...prev, [line.key]: e.target.value }))}
										/>
									))}
								</div>
							</div>
						)}
						<DialogFooter className="gap-2">
							<Button type="button" variant="outline" onClick={reset} disabled={!labels}>
								{t`Reset`}
							</Button>
							<Button type="submit">{t`Save`}</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</>
	)
}
