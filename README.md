# Faculty & Teaching release — Fall 2025

Start with [START-HERE-FACULTY.md](START-HERE-FACULTY.md) for the private preview and code-only GitHub upload. Institutional authentication/source configuration is documented in [FACULTY-DEPLOYMENT.md](FACULTY-DEPLOYMENT.md). Production now publishes only **dist**. Real faculty data is never included in this repository.

The original enrollment documentation follows; its standalone HTML instructions apply to public enrollment features, not the new restricted faculty module.

---

# IYA Enrollment Intelligence — Section Efficiency & Savings Planner

An interactive CRM-style leadership workspace using all 13 supplied annual dashboard sources, AY 2014–15 through 2026–27. Includes 1,333 source section records grouped into 944 course-semester records. Saved source snapshots were downloaded November 29, 2026.

## Start using the planner

Open index.html from this folder, or open the separate single-file IYA-Enrollment-Intelligence-Planner.html in a browser. No installation is required. The single-file viewer and hosted site keep separate browser storage.

1. Choose an academic-year range, semester, and program. Initial selection is Fall 2025–26, a completed year. Current year 2026–27 is excluded until you check Include 2026–27.
2. Open Course review. Filter for declining enrollment, decline with steady/rising sections, low utilization, multiple sections, or possible consolidation. Adjust the utilization threshold and minimum decline.
3. Click a course to inspect section enrollment/capacity/units, source link, and the course's same-semester history.
4. Select the sections to retain. Total enrollment must fit inside their reported combined capacity; at least one section must remain, and at least one must be proposed for removal.
5. Enter an avoidable cost per removed section only if you have an assumption to test. Optional transition costs reduce net savings. Optional workload credits per removed section are separate and must follow your institution's workload rules.
6. Add notes and a review status, then save. Scenario workspace summarizes the saved scenarios in the selected period/program/semester. Export review lists or scenarios as CSV.

## Financial interpretation

Illustrative gross savings = sections proposed for removal × entered avoidable cost per section.
Illustrative net savings = gross savings − entered one-time transition costs.
Potential workload freed = sections proposed for removal × entered workload credits per section.

Blank cost stays uncosted. Explicit zero is valid and produces zero gross savings. Blank workload stays unknown. Transition cost defaults to zero only when left blank. Negative net estimates can occur if transition costs exceed gross savings.

These are hypothetical course-semester scenarios using historical enrollment, not actual savings or future forecasts. A salaried faculty reassignment may free workload without reducing payroll. Workload is not derived from course units or student credit hours. No faculty salary, tuition revenue, financial cost, or assignment data is supplied.

## Academic review rules

Consolidation is screened within the same course code, semester and academic year, never by combining different semesters. The arithmetic screen finds the fewest existing section caps that can hold all enrollment, keeping at least one section. It does not establish compatible schedules, mode, academic purpose, faculty assignments, or permission to consolidate.

Research, Special Topics, internships, individual instruction and practicum courses are excluded from automatic consolidation suggestions. Users can inspect them manually but must confirm academic equivalence to save a scenario. Differing section units produce a visible review note.

No renumbering or letter-suffix equivalence is inferred. Course profiles show title and unit changes. Required courses and small specialized offerings should not be cancelled on the strength of this screen alone.

## Source timing and coverage

The user confirmed one end-of-semester count for historical semesters. Original capture dates are not available in the published datasets. Retrieval and preparation dates are distinct from observation dates. Current-year 2026–27 remains provisional and lacks summer data. Missing sources are not zero enrollment. Source coverage is displayed in Data & definitions.

Historical SIS reports and API sources use different inclusion rules and credit-hour coverage. The planner preserves the included source rows and capacity values. SIS EstEnr was confirmed by Academic Program Management as the enrollment cap. Source links are stored in data.json and shown in records. No student-level information or private original reports are bundled. Generic course registrations are not unique headcounts, waitlists, retention or graduation metrics.

Prior comparison uses the immediately preceding academic year and the same semester/course code. No prior offering and unavailable prior dataset are distinct. Annual ranges display multiple independent course-semester evaluations. A changing section count provides context; it does not prove that instructional demand caused the change.

## Local saving and sharing

Statuses and scenarios persist in localStorage for this browser/device and site origin. They are not shared between users or synchronized to GitHub. One scenario per course-semester avoids double counting alternative scenarios. Save updates the existing scenario. CSV export includes assumptions and notes. Export before clearing browser data. If storage is unavailable, work remains in memory only for the visit.

This static version has no authentication or shared database. It is suitable for the supplied aggregate enrollment data and illustrative assumptions. Shared faculty-compensation workflows require a separately configured authenticated service. Do not put faculty pay records into this static website.

## GitHub and Netlify

1. Extract the website ZIP.
2. Create a repository, for example `iya-enrollment-intelligence`.
3. Upload all extracted contents at the repository root. Keep index.html, styles.css, core.js, app.js, data.js, data.json, build.cjs and netlify.toml together.
4. Commit, then import that GitHub repository in Netlify.
5. Use branch `main`; leave Base directory blank; Build command `node build.cjs`; Publish directory `.`.
6. Deploy. The existing annual sites are unchanged.

The site has no third-party runtime dependencies, login, or API requirement. It works with saved source data. No recurring refresh is configured. To update data, normalize revised source records into data.json and run node build.cjs. Preserve stable year/term/course/section keys. Changes to capacity can invalidate saved scenarios, which are excluded from saved totals until reviewed.

For manual static hosting, data.js is already built. For GitHub Pages, deploy main from / (root).

## Verification

Reconciled all section records into course-semester groups without duplicate semester-section IDs. Tested separate semester grouping, prior comparisons, over-capacity rejection, unknown capacity, zero enrollment, blank versus zero cost, transition costs, workload separation, scenario save/remove, program filters and specialized-course handling. Browser-tested the scenario workflow: an entered $8,000 cost less $500 transition cost for one removed section returns $7,500, with workload shown separately. No test scenarios are shipped.

## Forecasting workspace

The Forecasting tab uses independent target-year, semester, program and course controls. It uses completed observations through AY 2025–26, regardless of the historical review filters. Available targets are AY 2026–27 (in progress), 2027–28 and 2028–29. No 2026–27 counts are used to train or score predictions.

Baselines:
- Last comparable semester: latest observed completed same-semester count.
- Recent average: mean of the last three same-semester observations.
- Recent trend: least-squares line through the last three observations using actual academic-year spacing, projected to the target; predictions are floored at zero.

Forecasting requires at least three recent consecutive completed observations, stable reported title/unit signatures, and an offering in AY 2025–26. Specialized courses, limited histories, changed identities/units and recent gaps are flagged for manual assumptions. Missing offerings are not imputed as zero, and course renumberings are not inferred.

Rolling-origin testing uses the same horizon as the requested target and the same eligible held-out semesters for all three methods. Each test uses only earlier data, with at least three consecutive training observations. The latest five eligible tests are scored with MAE (average absolute enrollment error) and signed bias (prediction minus actual). At least two common tests are needed to select a provisional lowest-MAE baseline. Ties prefer last comparable, then average, then trend. Manual-required courses display diagnostics only and no automatic future predictions.

The baseline comparison table and expandable test table expose all predictions, actuals and training cutoff years. A future capacity calculator accepts either a baseline or a nonnegative whole-number manual enrollment assumption, planned sections, and a per-section cap. Forecasts are rounded up only for seat planning. It reports utilization, open seats/shortfall and arithmetic section capacity requirements, not a staffing recommendation. These what-if inputs are for the current visit and can be exported. They are not saved into the historical scenario list.

Backtest errors are not calibrated prediction intervals, so no confidence bands are claimed. Historical capacity limits, source changes and structural shifts can affect estimates. For example, Fall 2027 ACAD 176 has five shared historical tests: last-comparable MAE 11.4, recent-average MAE about 12.7, trend MAE about 23.5. Historical results do not guarantee future accuracy.

Include forecast-core.js and forecast-ui.js alongside the existing website files when uploading to GitHub. Build and Netlify settings are unchanged.

## Explicit semester ranges and Apply filters

The historical workspace uses From semester and Through semester, each labeled with the calendar term and academic year. Ranges are inclusive and chronological: fall, spring, summer, then next fall. Spring 2024 through Fall 2025 includes Spring 2024, Summer 2024, Fall 2024, Spring 2025, Summer 2025, and Fall 2025. An optional within-range filter can restrict the results to fall, spring, or summer only.

Selections remain pending until Apply filters is clicked or Enter submits the filter form. Charts, counts, source coverage, saved-scenario summaries and exports continue to use the last applied scope while edits are pending. Invalid reversed ranges are rejected. A range including AY 2026–27 requires explicit inclusion of in-progress records. Reset immediately returns to Fall 2025. Forecasting continues to have its own target-year, semester and course controls.

The historical chart now shows individual selected semesters, rather than annual bars that could mix partial-year coverage. Year-over-year course decline comparisons still use the same semester in the prior academic year.
## Course review graph views

Choose Graphs + table, Graphs only, or Table only in Course review. Graph metrics include enrollment, sections offered, enrollments per section, capacity utilization, known student credit hours, and enrollment change versus the prior same semester.

Graphs follow the applied semester range, program, course search, and review signal filters. Searches matching up to six courses show separate course charts with fall, spring and summer series. Broader selections show a filtered portfolio summary. A signal filter may change the contributing courses over time, so portfolio changes can reflect that changing cohort. Missing observations are gaps, not zero; incomplete credit-hour totals are withheld. In-progress observations are provisional.

Hover over course points for values or click a point to open section details and scenarios. The value table beneath each graph provides keyboard-accessible semester buttons. Include review-graphs.js when uploading the website to GitHub.

## Multiple program selections
Click the ACAD, IDSN, and PRIN checkboxes to include any combination, then click Apply filters (or submit with Enter). All three are selected initially. Select all restores the three pending selections; Reset applies the default scope with all programs. At least one program is required. Overview totals, semester charts, course review graphs and tables, and scoped scenario exports use the applied selection. Forecasting retains its separate course selector.


## Overview chart styles
The Enrollment by semester card offers Semester bars, Chronological line, and Same-semester trends. Same-semester trends compares separate fall, spring and summer series across academic years; use it to distinguish seasonal differences from longer-term changes. Charts retain applied program and period filters when switching styles. Missing source periods break lines rather than becoming zero. Gold marks indicate in-progress periods. Hover or focus line points for values; View chart data exposes enrollment, sections and status in a table.


## Expanded chart
Use Expand chart on the overview to open a larger modal view. The current applied filters and chart style are retained, and the chart style can be changed while expanded. Close chart or Escape restores the chart to its original position and returns keyboard focus to Expand chart.


Expand chart now applies and validates pending workspace filters before opening. Invalid filters keep the chart closed and show the validation message. The active period, semester selection and program scope are displayed inside the chart.


## Compare individual courses
On Overview, select up to six courses in Compare individual courses. Search by course code or title; searching does not clear selected courses. One color per course shows progression across the applied semesters. Select Fall only, Spring only, or Summer only for like-semester comparisons. Available courses follow the applied period and programs; selections outside that scope are identified and excluded. Choose enrollment, section count, enrollments per section, or utilization. Missing course records create gaps. Click points for section details, expand the comparison, or open the comparison data table. Exact course identities are used; no renumbering or Special Topics equivalence is inferred. Course selections are for the current visit.


Course comparisons now default to separate fall, spring and summer panels across academic years. Every selected semester remains available as an alternative. Selected-course buttons allow removal without scrolling the catalog. Missing records remain gaps, single-observation histories remain dots, and enrollment/section axes use whole-number ticks.


## Units and student credit hours
Overview displays Student Credit Hours: the sum of enrollment multiplied by reported section course units. Totals are labeled partial when enrolled sections have unavailable fixed units. Course review displays reported Course units and labels partial credit-hour subtotals. CSV exports include units. Unknown units are not inferred from other terms or treated as known zero. Source snapshots may differ from newer annual dashboards.


## Updated rule: missing units default to 1 credit
At the user's direction, all 234 sections without reported units now use 1 credit. This supersedes earlier documentation about withholding unknown-unit contributions. Original absence is retained as reportedCredits: null and unitsAssumed: true. The units column labels these values as assumed; overview totals and CSV exports disclose assumed sections. Student credit hours and charts now include enrollment multiplied by the assumed 1 credit for those sections. Reported unit values are unchanged. These are planning assumptions, not recovered SIS values.


## Student Credit Hours by Semester
A separate overview section shows enrollment multiplied by section units, summed for each applied semester and program selection. It offers semester bars, chronological lines, same-semester trends, and an expanded dialog. The chart data table includes the number of sections using assumed 1-credit units. Missing source periods remain gaps and in-progress periods are gold. Expand applies valid pending filters before opening.


## Minor Programs setup
Minor Programs now has five expandable setup pages, explicit unavailable counts, and a downloadable data organization guide. No course mappings or minor-student counts are inferred. minor-programs.json is a starter schema, not an active importer. See Minor-Programs-Data-Guide.md for the five recommended source tables.


## Catalogue requirements loaded
Five user-supplied USC Catalogue 2026-2027 PDFs are now organized under Minor Programs, with source PDFs in catalogue-sources. Requirement groups, course options, Catalogue units, and explicit rules are stored in minor-programs.json and rendered in the pages. Health Innovation totals 28 units; each other minor totals 24 units. Requirements are version-specific. Declared counts, completions, and historical course-demand mappings remain unavailable/unverified. Do not infer student eligibility or substitutions from these pages.


The in-progress inclusion checkbox has been removed. Valid selected ranges automatically include 2026–27 records; in-progress labels remain. Apply filters and reversed-range validation remain in use.
