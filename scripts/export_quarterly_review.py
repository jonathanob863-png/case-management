#!/usr/bin/env python3
"""
Export quarterly SOP review report to Google Docs via python-docx + gws CLI.
Usage: python3 export_quarterly_review.py '<report_json>'
"""
import sys
import json
import subprocess
from pathlib import Path
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.text import WD_PARAGRAPH_ALIGNMENT
from docx.enum.table import WD_TABLE_ALIGNMENT


def upload_to_gdocs(docx_path, title):
    """Upload .docx to Google Drive and convert to Google Docs format"""
    cmd = [
        'gws', 'drive', 'files', 'create',
        '--upload', str(docx_path),
        '--json', json.dumps({
            'name': title,
            'mimeType': 'application/vnd.google-apps.document'
        }),
        '--upload-content-type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        raise Exception(f"gws upload failed: {result.stderr}")
    response = json.loads(result.stdout)
    file_id = response.get('id')
    if not file_id:
        raise Exception("No file ID returned from gws")
    return f"https://docs.google.com/document/d/{file_id}/edit"


def create_quarterly_report(data, output_path):
    """Create a quarterly SOP review report as a Word document"""
    doc = Document()

    summary = data.get('summary', {})
    quarter = data.get('quarter', 'Q?')
    year = data.get('year', '????')

    # Title
    title = doc.add_heading(f'{quarter} {year} — SOP Review Report', level=0)
    title.alignment = WD_PARAGRAPH_ALIGNMENT.CENTER

    # Metadata
    meta = doc.add_paragraph()
    meta.alignment = WD_PARAGRAPH_ALIGNMENT.CENTER
    meta.add_run(f"Generated: {data.get('generatedAt', '')[:10]}  |  By: {data.get('generatedBy', 'System')}")
    meta.runs[0].font.size = Pt(9)
    meta.runs[0].font.color.rgb = RGBColor(128, 128, 128)
    doc.add_paragraph()

    # ── Executive Summary ─────────────────────────────────────────────
    doc.add_heading('Executive Summary', level=1)
    summary_table = doc.add_table(rows=7, cols=2)
    summary_table.style = 'Light Grid Accent 1'
    summary_table.alignment = WD_TABLE_ALIGNMENT.CENTER

    summary_fields = [
        ('Total SOPs in Library', str(summary.get('totalSops', 0))),
        ('Reviews Due This Quarter', str(summary.get('dueThisQuarter', 0))),
        ('Reviews Completed', str(summary.get('completed', 0))),
        ('Reviews Missed / Overdue', str(summary.get('missed', 0))),
        ('Reviews Upcoming', str(summary.get('upcoming', 0))),
        ('Completion Rate', f"{summary.get('completionRate', 0)}%"),
        ('Global Training Coverage', f"{summary.get('globalTrainingCoverage', 0)}%"),
    ]
    for i, (label, value) in enumerate(summary_fields):
        summary_table.rows[i].cells[0].text = label
        cell = summary_table.rows[i].cells[1]
        cell.text = value
        for run in cell.paragraphs[0].runs:
            run.bold = True
    doc.add_paragraph()

    # ── Category Breakdown ────────────────────────────────────────────
    categories = data.get('categories', [])
    if categories:
        doc.add_heading('Category Breakdown', level=1)
        cat_table = doc.add_table(rows=len(categories) + 1, cols=6)
        cat_table.style = 'Light Grid Accent 1'
        cat_table.alignment = WD_TABLE_ALIGNMENT.CENTER

        headers = ['Category', 'Total SOPs', 'Completed', 'Missed', 'Upcoming', 'Training %']
        for j, h in enumerate(headers):
            cell = cat_table.rows[0].cells[j]
            cell.text = h
            for run in cell.paragraphs[0].runs:
                run.bold = True

        for i, cat in enumerate(categories):
            cat_table.rows[i + 1].cells[0].text = cat.get('name', '')
            cat_table.rows[i + 1].cells[1].text = str(cat.get('total', 0))
            cat_table.rows[i + 1].cells[2].text = str(cat.get('completed', 0))
            cat_table.rows[i + 1].cells[3].text = str(cat.get('missed', 0))
            cat_table.rows[i + 1].cells[4].text = str(cat.get('upcoming', 0))
            cat_table.rows[i + 1].cells[5].text = f"{cat.get('trainingCoverage', 0)}%"
        doc.add_paragraph()

    # ── Completed Reviews ─────────────────────────────────────────────
    completed = data.get('completedReviews', [])
    if completed:
        doc.add_heading('Completed Reviews', level=1)
        comp_table = doc.add_table(rows=len(completed) + 1, cols=4)
        comp_table.style = 'Light Grid Accent 1'
        comp_table.alignment = WD_TABLE_ALIGNMENT.CENTER

        for j, h in enumerate(['SOP Title', 'Category', 'Reviewed By', 'Date']):
            cell = comp_table.rows[0].cells[j]
            cell.text = h
            for run in cell.paragraphs[0].runs:
                run.bold = True

        for i, r in enumerate(completed):
            comp_table.rows[i + 1].cells[0].text = r.get('title', '')
            comp_table.rows[i + 1].cells[1].text = r.get('category', '')
            comp_table.rows[i + 1].cells[2].text = r.get('reviewedBy', '')
            comp_table.rows[i + 1].cells[3].text = r.get('reviewedAt', '')[:10]
        doc.add_paragraph()

    # ── Missed / Overdue Reviews ──────────────────────────────────────
    missed = data.get('missedReviews', [])
    if missed:
        doc.add_heading('Missed / Overdue Reviews', level=1)
        miss_table = doc.add_table(rows=len(missed) + 1, cols=5)
        miss_table.style = 'Light Grid Accent 1'
        miss_table.alignment = WD_TABLE_ALIGNMENT.CENTER

        for j, h in enumerate(['SOP Title', 'Category', 'Owner', 'Due Date', 'Days Overdue']):
            cell = miss_table.rows[0].cells[j]
            cell.text = h
            for run in cell.paragraphs[0].runs:
                run.bold = True

        for i, m in enumerate(missed):
            miss_table.rows[i + 1].cells[0].text = m.get('title', '')
            miss_table.rows[i + 1].cells[1].text = m.get('category', '')
            miss_table.rows[i + 1].cells[2].text = m.get('owner', '')
            miss_table.rows[i + 1].cells[3].text = str(m.get('dueDate', ''))[:10]
            miss_table.rows[i + 1].cells[4].text = str(m.get('daysPastDue', 0))
        doc.add_paragraph()

    # ── Upcoming Reviews ──────────────────────────────────────────────
    upcoming = data.get('upcomingReviews', [])
    if upcoming:
        doc.add_heading('Upcoming Reviews', level=1)
        up_table = doc.add_table(rows=len(upcoming) + 1, cols=4)
        up_table.style = 'Light Grid Accent 1'
        up_table.alignment = WD_TABLE_ALIGNMENT.CENTER

        for j, h in enumerate(['SOP Title', 'Category', 'Owner', 'Due Date']):
            cell = up_table.rows[0].cells[j]
            cell.text = h
            for run in cell.paragraphs[0].runs:
                run.bold = True

        for i, u in enumerate(upcoming):
            up_table.rows[i + 1].cells[0].text = u.get('title', '')
            up_table.rows[i + 1].cells[1].text = u.get('category', '')
            up_table.rows[i + 1].cells[2].text = u.get('owner', '')
            up_table.rows[i + 1].cells[3].text = str(u.get('dueDate', ''))[:10]

    doc.save(str(output_path))


def main():
    if len(sys.argv) < 2:
        print("Usage: python3 export_quarterly_review.py '<report_json>'", file=sys.stderr)
        sys.exit(1)

    report_json = sys.argv[1]
    try:
        data = json.loads(report_json)
    except json.JSONDecodeError as e:
        print(f"Invalid JSON: {e}", file=sys.stderr)
        sys.exit(1)

    quarter = data.get('quarter', 'Q')
    year = data.get('year', '2026')
    temp_docx = Path('.') / f"quarterly_review_{quarter}_{year}.docx"

    create_quarterly_report(data, temp_docx)
    title = f"{quarter} {year} — SOP Review Report"
    gdocs_url = upload_to_gdocs(temp_docx, title)
    temp_docx.unlink()
    print(json.dumps({'url': gdocs_url}))


if __name__ == '__main__':
    main()
