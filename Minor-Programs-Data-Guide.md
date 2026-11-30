# Minor Programs: Data Organization Guide

Start with five spreadsheet tabs or lists. Record the source and observation date with every import. Do not enter zero when a value is unknown.

## 1. Minor directory
One row per minor. Fields: minor_id, official_name, official_code, school, program_owner, active_from, active_through, verification_status, source, verified_date.

Initial names: Health Innovation; Designing Products; Extended Reality Design and Development; Disruptive Innovation; Designing for Digital Experiences. Confirm names and official codes before reporting.

## 2. Course requirements
One row per course option per minor and catalog version. Fields: minor_id, catalog_year, effective_from, effective_through, course_code, course_title, requirement_type (required/elective), choice_group, units, group_units_required, group_courses_required, approved_substitution_for, source, verified_date, notes.

Keep course choices in the same group (for example, choose two of five). Do not count every elective option as a required course. Retain older catalog versions and dated substitutions; do not apply current requirements to every historical student.

## 3. Participation counts
One row per minor, semester and snapshot. Fields: minor_id, academic_year, semester, snapshot_date, snapshot_basis (census/end of term/other), active_declared_students, new_declarations, exits, source, verification_status, notes.

Use consistent snapshot timing for trends. New declarations need a declaration date or explicit source count; a change in active headcount is not the number of new declarations. Leave unknown counts blank. Students in multiple minors appear in each applicable minor. Combined unique counts require a deduplicated source.

## 4. Completions
One row per minor and award semester. Fields: minor_id, award_academic_year, award_semester, awards_count, snapshot_date, source, verification_status, notes.

Awards are separate from active declarations. Do not calculate a completion rate from awards divided by a same-term active count; a rate needs a defined entry cohort and follow-up period.

## 5. Source register
Fields: source_id, file_or_report_name, owner, extraction_date, terms_covered, snapshot_basis, definitions, limitations, verification_status.

## What we can connect later
Verified course mappings can link to the existing course-section history to show enrollment, sections, credit hours, utilization and semester trends. These measures describe demand for mapped courses, not the number of minor students. A course shared by multiple minors can appear on each minor page but must be deduplicated in combined demand totals. Minor student demand requires a source identifying students' declared programs or an approved aggregate report.

## First collection task
Choose one minor. Confirm its official code and current catalog requirements. Obtain a dated aggregate active-declaration count and its report definition. Repeat that structure for the remaining minors. Historical semester counts can be added later.

Use aggregate counts for the public dashboard. Keep student-level records in an approved restricted source; names and USC IDs are not needed for this setup.

The website's minor-programs.json is a starter schema only. It contains empty arrays and is not yet an import pipeline. Adding a file or editing its arrays does not automatically activate charts; data validation and reporting must be connected when records are ready.
