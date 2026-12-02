// Open reports_v2.js and wrap your very first code lines like this:
document.addEventListener("DOMContentLoaded", () => {
	console.log("reports_v2.js loaded successfully");

	const dbEntries = JSON.parse($('#data').text())
	console.log("dbEntries = ", dbEntries[0])

	const scriptElement = document.getElementById("reports-script");
	if (!scriptElement) {
		console.error("Critical: Could not find script element placeholder");
		return;
	}
	const jsonFileUrl = scriptElement.dataset.jsonUrl;

	console.log("Targeting JSON endpoint location:", jsonFileUrl);

	fetch(jsonFileUrl)
		.then((response) => {
			if (!response.ok)
				throw new Error(`Network failure. Status: ${response.status}`);
			return response.json();
		})
		.then((raw) => {
			console.log("JSON file successfully imported! Record count:", raw.length);
			console.log("raw = ", raw[0])
			const combinedData = [...raw, ...dbEntries];
			const loadedData = cleanData(combinedData)
			
			renderDashboardWithData(loadedData);
		})
		.catch((error) => {
			console.error(
				"Critical Failure: Unable to fetch JSON file:",
				error
			);
		});
}); // 👈 Close the DOMContentLoaded block here

function cleanData(raw) {
	// window.parseISOString = d3.utcParse("%Y-%m-%d %H:%M:%S.%L%Z");
	const parseDate = d3.utcParse("%Y-%m-%dT%H:%M:%S.%L%Z");

	// Pre-process raw data fields cleanly for Crossfilter
	raw.forEach((d) => {
		// Parse into a standard Date object
		const dateObj = parseDate(d.order_date.substring(0, 29)) || new Date(d.order_date);
		
		// FIX: Extract the primitive epoch millisecond number for Crossfilter sorting!
		d.timestampObj = dateObj; // Keep the object handy for d3 scale utilities if needed
		d.timestampEpoch = dateObj.getTime(); // This raw number safely prevents sorting recursion loops
		
		// Standardize metrics safely
		// Strictly cast all numeric strings to Numbers
		d.quantity = Number(d.quantity) || 0;
		d.price_unit = Number(d.price_unit) || 0;
		d.price_line_total = Number(d.price_line_total) || 0;
		d.gross_calculated = d.quantity * d.price_unit;
		// Only count discount if it was a paid item with a reduced line total
		const method = (d.payment_method || "").trim().toLowerCase();
        const isUnpaid = method === "complimentary" || method === "waste";
        d.discount_calculated = isUnpaid ? 0 : Math.max(0, d.gross_calculated - d.price_line_total);
	});
	return raw;
}

var ndx;

/**
 * Pre-populates HTML date inputs with dataset boundary limits
 */
// function prepopulateDatePickers(orderData) {
// 	if (!orderData || orderData.length === 0) return;

// 	let minDate = null;
// 	let maxDate = null;

// 	orderData.forEach((item) => {
// 		const rawDate = item.order_date;
// 		if (!rawDate) return;

// 		const currentParsed = new Date(rawDate);
// 		if (isNaN(currentParsed.getTime())) return;

// 		// 🚀 FIX 1: Mutate the item so Crossfilter gets the true Date Object!
// 		item.order_date = currentParsed;

// 		if (!minDate || currentParsed < minDate) minDate = currentParsed;
// 		if (!maxDate || currentParsed > maxDate) maxDate = currentParsed;
// 	});

// 	function formatToDateInputString(dateObject) {
// 		if (!dateObject) return "";
// 		const year = dateObject.getFullYear();
// 		const month = String(dateObject.getMonth() + 1).padStart(2, "0");
// 		const day = String(dateObject.getDate()).padStart(2, "0");
// 		return `${year}-${month}-${day}`;
// 	}

// 	if (minDate && maxDate) {
// 		const fromInput = document.getElementById("date-from");
// 		const toInput = document.getElementById("date-to");

// 		if (fromInput && toInput) {
// 			fromInput.value = formatToDateInputString(minDate);
// 			toInput.value = formatToDateInputString(maxDate);
// 		}
// 	}
// }

/**
 * Initializes date picker inputs using native Crossfilter range controls
 */
// function initDatePickerListeners(orderData) {
// 	const fromInput = document.getElementById("date-from");
// 	const toInput = document.getElementById("date-to");
// 	const clearButton = document.getElementById("clear-date-filter");

// 	function processAndFilterData() {
// 		const fromVal = fromInput.value;
// 		const toVal = toInput.value;

// 		if (!fromVal || !toVal) return;

// 		const fromDate = new Date(fromVal);
// 		fromDate.setHours(0, 0, 0, 0);

// 		const toDate = new Date(toVal);
// 		toDate.setHours(23, 59, 59, 999);

// 		if (fromDate <= toDate) {
// 			console.log(
// 				`Filtering crossfilter data layer between: ${fromVal} and ${toVal}`
// 			);
// 			dateDimension.filterRange([fromDate, toDate]);
// 			dc.redrawAll();
// 		}
// 	}

// 	fromInput.addEventListener("change", processAndFilterData);
// 	toInput.addEventListener("change", processAndFilterData);

// 	clearButton.addEventListener("click", function () {
// 		console.log(
// 			"Resetting calendar ranges cleanly via crossfilter engine."
// 		);
// 		prepopulateDatePickers(orderData);
// 		dateDimension.filterAll();
// 		dc.redrawAll();
// 	});
// }

// 1. Declare your locale settings array

const euroLocale = d3.formatLocale({
    decimal: ".",
    thousands: ",",
    grouping: [3],
    currency: ["€", ""] // This swaps the default dollar character with Euros globally
});

// Create a fast formatting helper to keep code clean
const formatEuro = euroLocale.format("$,.2f");

function renderDashboardWithData(orderData) {
	// orderData.forEach(item => {
	// 	console.log(typeof(item["discount_calculated"]))
	// 	if(Number.isInteger(item["gross_calculated"])) {
	// 		// continue;
	// 		console.log(item)
	// 	}
	// })
	console.log("renderDashboardWithData", orderData)
	ndx = crossfilter(orderData);

	// Dimensions
	const eventDim = ndx.dimension((d) => d.event_name || "Missing Event");
	// Dimension 2: Dedicated strictly to the Event Dropdown Filter
	const eventFilterDim = ndx.dimension((d) => d.event_name || "Missing Event");
	const paymentDim = ndx.dimension((d) => d.payment_method || "Unspecified");
	const staffDim = ndx.dimension((d) => d.staff_member || "Unknown");
	const categoryDim = ndx.dimension((d) => d.category || "Uncategorized");
	const productDim = ndx.dimension((d) => d.name || "Unknown Item");
	// New stable setup:
	// Grouping by rolling hour windows using the fast primitive timestamp integer
	const hourDim = ndx.dimension(d => d3.utcDay(d.timestampObj).getTime());

	const timelineVolumeGroup = hourDim.group().reduceSum(d => Number(d.gross_calculated) || 0);
	// Isolate Accumulators (The custom reducers preventing dimension clashing)

	// Wrapper that strips out 0-value days/hours so elasticX knows the true active date range
	const activeTimelineGroup = {
		all: () => {
			const nonZero = timelineVolumeGroup.all().filter((d) => d.value > 0);
			// Fallback to full list if filters return 0 results so the chart doesn't crash
			return nonZero.length > 0 ? nonZero : timelineVolumeGroup.all();
		}
	};

	function buildMultiMetricReducer() {
		return {
			add: (p, v) => {
				// console.log(p, v)
				p.qty += Number(v.quantity) || 0;
            	p.gross += Number(v.gross_calculated) || 0;
				p.net += Number(v.price_line_total) || 0;
            	p.discount += Number(v.discount_calculated) || 0;
				const method = (v.payment_method || "").trim().toLowerCase();
				if (method === "cash") {
					p.cash += Number(v.price_line_total) || 0;
				} else if (method === "credit card") {
					p.card += Number(v.price_line_total) || 0;
				} else if (method === "complimentary") {
					// Use gross_calculated since price_line_total is null for comp drinks
					p.complimentary += Number(v.gross_calculated) || 0;
				} else if (method === "waste") {
					// Use gross_calculated since price_line_total is null for waste
					p.waste += Number(v.gross_calculated) || 0;
				}
				return p;
			},
			remove: (p, v) => {
				p.qty -= Number(v.quantity) || 0;
				p.gross -= Number(v.gross_calculated) || 0;
				p.net -= Number(v.price_line_total) || 0;
				p.discount -= Number(v.discount_calculated) || 0;

				const method = (v.payment_method || "").trim().toLowerCase();
				if (method === "cash") {
					p.cash -= Number(v.price_line_total) || 0;
				} else if (method === "credit card") {
					p.card -= Number(v.price_line_total) || 0;
				} else if (method === "complimentary") {
					p.complimentary -= Number(v.gross_calculated) || 0;
				} else if (method === "waste") {
					p.waste -= Number(v.gross_calculated) || 0;
				}
				return p;
			},
			init: () => ({
				qty: 0,
				gross: 0,
				net: 0,
				discount: 0,
				cash: 0,
				card: 0,
				complimentary: 0,
				waste: 0,
			}),
		};
	}

	const masterGroupAll = ndx
		.groupAll()
		.reduce(
			buildMultiMetricReducer().add,
			buildMultiMetricReducer().remove,
			buildMultiMetricReducer().init
		);
	const eventGroupMetrics = eventDim
		.group()
		.reduce(
			buildMultiMetricReducer().add,
			buildMultiMetricReducer().remove,
			buildMultiMetricReducer().init
		);
	const productGroupMetrics = productDim
		.group()
		.reduce(
			buildMultiMetricReducer().add,
			buildMultiMetricReducer().remove,
			buildMultiMetricReducer().init
		);
		// 1. Create a lightweight wrapper that filters out 0-quantity rows
	const activeEventGroup = {
		all: () => eventGroupMetrics.all().filter((d) => d.value.qty > 0),
		top: (n) => eventGroupMetrics.top(n).filter((d) => d.value.qty > 0),
		bottom: (n) => eventGroupMetrics.top(n).filter((d) => d.value.qty > 0)
	};
	

	// 1. KPI Value Assignments
	new dc.NumberDisplay("#kpi-cash")
		.group(masterGroupAll)
		.valueAccessor((d) => d.cash)
		.formatNumber(euroLocale.format("$,.2f")); 
	new dc.NumberDisplay("#kpi-card")
		.group(masterGroupAll)
		.valueAccessor((d) => d.card)
		.formatNumber(euroLocale.format("$,.2f")); 
	new dc.NumberDisplay("#kpi-discount")
		.group(masterGroupAll)
		.valueAccessor((d) => d.discount)
		.formatNumber(euroLocale.format("$,.2f")); 
	new dc.NumberDisplay("#kpi-complimentary")
		.group(masterGroupAll)
		.valueAccessor((d) => d.complimentary)
		.formatNumber(euroLocale.format("$,.2f")); 
	new dc.NumberDisplay("#kpi-waste")
		.group(masterGroupAll)
		.valueAccessor((d) => d.waste)
		.formatNumber(euroLocale.format("$,.2f")); 
	new dc.NumberDisplay("#kpi-qty")
		.group(masterGroupAll)
		.valueAccessor((d) => d.qty)
		.formatNumber(d3.format(",d"));

	// 2. Dropdowns Setup
	new dc.SelectMenu("#filter-event")
		.dimension(eventFilterDim)
		.group(eventFilterDim.group().reduceCount())
		.title((d) => d.key)
		.promptText("All Events");
	new dc.SelectMenu("#filter-payment")
		.dimension(paymentDim)
		.group(paymentDim.group().reduceCount())
		.title((d) => d.key)
		.promptText("All Payments");
	new dc.SelectMenu("#filter-staff")
		.dimension(staffDim)
		.group(staffDim.group().reduceCount())
		.title((d) => d.key)
		.promptText("All Staff");

	new dc.SelectMenu("#filter-category")
		.dimension(categoryDim)
		.group(categoryDim.group().reduceCount())
		.title((d) => d.key.charAt(0).toUpperCase() + d.key.slice(1).replace(/_/g, " "))
		.controlsUseVisibility(true)
		.promptText("All Categories");
	// 3. Time Series Linear Chart Setup
	// Isolate boundary points as raw timestamps
	const minDateEpoch = hourDim.bottom(1)[0].timestampEpoch;
	const maxDateEpoch = hourDim.top(1)[0].timestampEpoch;

	const timelineChart = new dc.BarChart("#chart-timeline");
	timelineChart
		.width(document.getElementById("chart-timeline").parentElement.offsetWidth - 40)
		.height(300)
		.margins({ top: 10, right: 30, bottom: 120, left: 65 }) // Prevents Y-axis label overlap
		.dimension(hourDim)
		.group(timelineVolumeGroup)
		// FIX: Using the raw numeric range limits natively
    	.x(d3.scaleTime().domain([minDateEpoch - 86400000, maxDateEpoch + 86400000])) // +/- 1 day padding
		.xUnits(d3.utcHours)
		// .elasticX(true)
		// .xAxisPadding(1) // Adds 1 day of breathing room on left and right edges
		.xAxisPaddingUnit(d3.utcDay) // Use d3.utcHour if grouping by hour
		.elasticY(true)
		.brushOn(true)
		.yAxisLabel("Income €");

		timelineChart.on("renderlet", function (chart) {
			// 1. Only label events that are currently active (not filtered out)
			const activeEvents = eventGroupMetrics.all().filter((d) => d.value.qty > 0);
			const activeEventNames = new Set(activeEvents.map((d) => d.key));
		
			// 2. Calculate the center timestamp for each active event
			const eventRanges = d3.rollup(
				orderData.filter((d) => activeEventNames.has(d.event_name)),
				(v) => ({
					min: d3.min(v, (d) => d.timestampEpoch),
					max: d3.max(v, (d) => d.timestampEpoch)
				}),
				(d) => d.event_name
			);
		
			const labelsData = Array.from(eventRanges, ([name, stats]) => ({
				name,
				midDate: (stats.min + stats.max) / 2
			}));
		
			// 3. Position labels below the X-axis ticks inside chart.g()
			const yPos = chart.height() - chart.margins().bottom + 32;
			const leftMargin = chart.margins().left;
		
			const labels = chart.g().selectAll("text.event-cluster-label").data(labelsData, (d) => d.name);
		
			// const labels = chart.g().selectAll("text.event-cluster-label").data(labelsData, (d) => d.name);

    const labelsMerged = labels.enter()
        .append("text")
        .attr("class", "event-cluster-label")
        .merge(labels)
        .attr("transform", (d) => {
            const xPos = leftMargin + chart.x()(new Date(d.midDate));
            // Translate to the anchor point first, then rotate -45 degrees
            return `translate(${xPos}, ${yPos}) rotate(-90)`;
        })
        .attr("text-anchor", "end") // Aligns the end of the slanted text neatly under the date
        .style("font-size", "10px")
        .style("font-weight", "600")
        .style("fill", "#2b5c8f");

		// 4. Wrap text into multiple <tspan> lines if longer than 14 characters
		labelsMerged.each(function (d) {
			const textEl = d3.select(this);
			textEl.text(null); // Clear existing text on redraw

			const words = d.name.split(/\s+/);
			let lines = [];
			let currentLine = "";

			words.forEach((word) => {
				if ((currentLine + " " + word).trim().length > 18 && currentLine !== "") {
					lines.push(currentLine);
					currentLine = word;
				} else {
					currentLine = (currentLine + " " + word).trim();
				}
			});
			if (currentLine) lines.push(currentLine);

			// Append each wrapped line as a stacked <tspan>
			lines.forEach((line, index) => {
				textEl.append("tspan")
					.attr("x", 0)
					.attr("dy", index === 0 ? "0em" : "1.15em")
					.text(line);
			});
		});

		labels.exit().remove();
	});
		
	// 4. Matrix Breakdown Tables
	new dc.DataTable("#table-events")
		.dimension(activeEventGroup)
		.group(() => "Event Aggregates")
		.size(Infinity)
		.columns([
			// FIX: Pull directly from the record row fields instead of d.key lookups!   .formatNumber(euroLocale.format("$,.2f")); 
			(d) => d.key,
			(d) => d.value.qty,
			(d) => formatEuro(d.value.cash || 0),
			(d) => formatEuro(d.value.card || 0),
			(d) => formatEuro(d.value.discount || 0),
			(d) => formatEuro(d.value.complimentary || 0),
			(d) => formatEuro(d.value.waste || 0)
		])
		// FIX: Access the field property name directly from the row record!
		.sortBy((d) => d.value.cash) // Natively sorts rows cleanly
    	.order(d3.descending);

	// 1. Point the product group to its own internal top-down sorting fallback
	productGroupMetrics.bottom = productGroupMetrics.top;
	new dc.DataTable("#table-products")
		.dimension(productGroupMetrics)
		.group(() => "Product Aggregates")
		.data((group) => group.all())
		.size(Infinity)
		.columns([
			// FIX 2: Since we are reading crossfilter GROUPS now, 'd' has a .key and a .value block!
			(d) => d.key,                                   // Unique Product Name
			(d) => d.value.qty,           // Beautifully Formatted Net Sales
			(d) => formatEuro(d.value.cash || 0),           // Combined Cash Volume
			(d) => formatEuro(d.value.card || 0),                             // Total Combined Quantity
			(d) => formatEuro(d.value.discount || 0),
			(d) => formatEuro(d.value.complimentary || 0),          // Beautifully Formatted Gross Sales
			(d) => formatEuro(d.value.waste || 0)             // Combined Card Volume
		])
		// FIX 3: Read your aggregate net values cleanly from the active group block
		.sortBy((d) => d.value.qty)
		.order(d3.descending);
	// Global Execution
	dc.renderAll();
}
