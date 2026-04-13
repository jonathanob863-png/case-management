#!/usr/bin/env python3
"""
Export report data to Google Docs via python-docx + gws CLI.
Usage: python3 export_report_to_gdocs.py <report_type> <report_json>
"""
import sys
import json
import subprocess
from pathlib import Path
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.text import WD_PARAGRAPH_ALIGNMENT

def create_ir_doc(data, output_path):
    """Create Investigation Report Google Doc"""
    doc = Document()
    
    # Title
    title = doc.add_heading(data.get('caseName', 'Investigation Report'), level=0)
    title.alignment = WD_PARAGRAPH_ALIGNMENT.CENTER
    
    # Case Information Section
    doc.add_heading('Case Information', level=1)
    info_table = doc.add_table(rows=9, cols=2)
    info_table.style = 'Light Grid Accent 1'
    
    fields = [
        ('Case Name', data.get('caseName', '')),
        ('Incident Date', data.get('incidentDate', '')),
        ('Business Unit', data.get('businessUnit', '')),
        ('Case Reference', data.get('caseRef', '')),
        ('Secondary Reference', data.get('secondaryRef', '')),
        ('Location', data.get('incidentLocation', '')),
        ('Investigator', data.get('investigator', '')),
        ('Department', data.get('department', '')),
        ('Category', f"{data.get('category', '')} / {data.get('subcategory', '')}"),
    ]
    
    for i, (label, value) in enumerate(fields):
        info_table.rows[i].cells[0].text = label
        info_table.rows[i].cells[1].text = value
    
    doc.add_paragraph()
    
    # Basis of Investigation
    doc.add_heading('Basis of Investigation', level=1)
    doc.add_paragraph(data.get('basisOfInvestigation', 'Not provided'))
    
    # Summary of Investigation
    doc.add_heading('Summary of Investigation', level=1)
    doc.add_paragraph(data.get('summaryOfInvestigation', 'Not provided'))
    
    # Findings
    doc.add_heading('Findings', level=1)
    doc.add_paragraph(data.get('findings', 'Not provided'))
    
    # Timeline
    if data.get('timeline'):
        doc.add_heading('Timeline', level=1)
        doc.add_paragraph(data.get('timelineDescription', ''))
        doc.add_paragraph(data.get('timeline', ''))
    
    # Evidence
    if data.get('evidence') or data.get('additionalEvidence'):
        doc.add_heading('Evidence', level=1)
        if data.get('evidence'):
            doc.add_paragraph(data.get('evidence', ''))
        if data.get('additionalEvidence'):
            doc.add_paragraph(data.get('additionalEvidence', ''))
    
    doc.save(output_path)

def create_ddrs_doc(data, output_path):
    """Create DDRS Report Google Doc"""
    doc = Document()
    
    # Title
    title = doc.add_heading(f"DDRS Report: {data.get('subjectName', 'Unknown Subject')}", level=0)
    title.alignment = WD_PARAGRAPH_ALIGNMENT.CENTER
    
    # Report Information
    doc.add_heading('Report Information', level=1)
    info_table = doc.add_table(rows=5, cols=2)
    info_table.style = 'Light Grid Accent 1'
    
    fields = [
        ('Report Reference', data.get('reportRef', '')),
        ('Subject Name', data.get('subjectName', '')),
        ('Company', data.get('company', '')),
        ('Region', data.get('region', '')),
        ('Report Type', data.get('reportType', '')),
    ]
    
    for i, (label, value) in enumerate(fields):
        info_table.rows[i].cells[0].text = label
        info_table.rows[i].cells[1].text = str(value)
    
    doc.add_paragraph()
    
    # Executive Summary
    if data.get('execSummary'):
        doc.add_heading('Executive Summary', level=1)
        doc.add_paragraph(data.get('execSummary', ''))
    
    # Research Sections
    sections = [
        ('Corporate Profile', data.get('corporateNotes', '')),
        ('Financial Analysis', data.get('financialNotes', '')),
        ('Legal Review', data.get('legalNotes', '')),
        ('Reputational Risk', data.get('reputationalNotes', '')),
        ('Sanctions Screening', data.get('sanctionsNotes', '')),
        ('Adverse Media', data.get('adverseMediaNotes', '')),
        ('PEPs Check', data.get('pepsNotes', '')),
        ('Cyber Threat Profile', data.get('cyberNotes', '')),
    ]
    
    for heading, content in sections:
        if content:
            doc.add_heading(heading, level=1)
            doc.add_paragraph(content)
    
    doc.save(output_path)

def create_orp_doc(data, output_path):
    """Create Online Risk Profile Google Doc"""
    doc = Document()
    
    # Title
    title = doc.add_heading(f"Online Risk Profile: {data.get('subjectName', 'Unknown Subject')}", level=0)
    title.alignment = WD_PARAGRAPH_ALIGNMENT.CENTER
    
    # Profile Information
    doc.add_heading('Profile Information', level=1)
    info_table = doc.add_table(rows=6, cols=2)
    info_table.style = 'Light Grid Accent 1'
    
    fields = [
        ('Subject Name', data.get('subjectName', '')),
        ('Title / Company', data.get('titleCompany', '')),
        ('Case Reference', data.get('caseRef', '')),
        ('Risk Category', data.get('riskCategory', '')),
        ('Media Profile Level', data.get('mediaProfileLevel', '')),
        ('Profile Reference', data.get('profileRef', '')),
    ]
    
    for i, (label, value) in enumerate(fields):
        info_table.rows[i].cells[0].text = label
        info_table.rows[i].cells[1].text = str(value)
    
    doc.add_paragraph()
    
    # Executive Summary
    if data.get('execSummary'):
        doc.add_heading('Executive Summary', level=1)
        doc.add_paragraph(data.get('execSummary', ''))
    
    # Subject Profile
    if data.get('subjectNotes'):
        doc.add_heading('Subject Profile', level=1)
        doc.add_paragraph(data.get('subjectNotes', ''))
    
    # Address Information
    if data.get('addressNotes'):
        doc.add_heading('Address Information', level=1)
        doc.add_paragraph(data.get('addressNotes', ''))
    
    # Social Media Analysis
    if data.get('socialMediaNotes'):
        doc.add_heading('Social Media Analysis', level=1)
        doc.add_paragraph(data.get('socialMediaNotes', ''))
    
    # Negative Media
    if data.get('mediaNegative'):
        doc.add_heading('Negative Media Coverage', level=1)
        doc.add_paragraph(data.get('mediaNegative', ''))
    
    # Affiliations
    if data.get('mediaAffiliations'):
        doc.add_heading('Affiliations', level=1)
        doc.add_paragraph(data.get('mediaAffiliations', ''))
    
    # Family Connections
    if data.get('familyNotes'):
        doc.add_heading('Family Connections', level=1)
        doc.add_paragraph(data.get('familyNotes', ''))
    
    # Cyber Risk
    if data.get('cyberNotes'):
        doc.add_heading('Cyber Risk Profile', level=1)
        doc.add_paragraph(data.get('cyberNotes', ''))
    
    doc.save(output_path)

def create_ra_doc(data, output_path):
    """Create Risk Assessment (TRA/ERA) Google Doc"""
    doc = Document()
    
    # Title
    report_type = data.get('reportType', 'TRA')
    title = doc.add_heading(f"{report_type}: {data.get('location', 'Unknown Location')}", level=0)
    title.alignment = WD_PARAGRAPH_ALIGNMENT.CENTER
    
    # Report Information
    doc.add_heading('Report Information', level=1)
    info_table = doc.add_table(rows=7, cols=2)
    info_table.style = 'Light Grid Accent 1'
    
    fields = [
        ('Report Reference', data.get('reportRef', '')),
        ('Report Type', report_type),
        ('Location', data.get('location', '')),
        ('Country', data.get('country', '')),
        ('Event Name', data.get('eventName', '')),
        ('Venue', data.get('venue', '')),
        ('Risk Rating', data.get('riskRating', '')),
    ]
    
    for i, (label, value) in enumerate(fields):
        info_table.rows[i].cells[0].text = label
        info_table.rows[i].cells[1].text = str(value)
    
    doc.add_paragraph()
    
    # Executive Summary
    if data.get('execSummary'):
        doc.add_heading('Executive Summary', level=1)
        doc.add_paragraph(data.get('execSummary', ''))
    
    # Assessment Sections
    sections = [
        ('Country Overview', data.get('countryOverview', '')),
        ('Security Environment', data.get('securityEnvironment', '')),
        ('Terrorism Threat', data.get('terrorismNotes', '')),
        ('Crime Risk', data.get('crimeNotes', '')),
        ('Civil Unrest', data.get('civilUnrestNotes', '')),
        ('Health Considerations', data.get('healthNotes', '')),
        ('Natural Disaster Risk', data.get('naturalDisasterNotes', '')),
        ('Transportation', data.get('transportNotes', '')),
        ('Recommendations', data.get('recommendations', '')),
    ]
    
    for heading, content in sections:
        if content:
            doc.add_heading(heading, level=1)
            doc.add_paragraph(content)
    
    doc.save(output_path)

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

def main():
    if len(sys.argv) < 3:
        print("Usage: export_report_to_gdocs.py <report_type> <report_json>", file=sys.stderr)
        sys.exit(1)
    
    report_type = sys.argv[1]
    report_json = sys.argv[2]
    
    try:
        data = json.loads(report_json)
    except json.JSONDecodeError as e:
        print(f"Invalid JSON: {e}", file=sys.stderr)
        sys.exit(1)
    
    # Create temp .docx file in current directory (gws requires path within cwd)
    temp_dir = Path('.')
    temp_docx = temp_dir / f"report_{report_type}_{data.get('id', 'new')}.docx"
    
    # Generate document based on type
    if report_type == 'ir':
        create_ir_doc(data, temp_docx)
        title = f"Investigation Report: {data.get('caseName', 'Untitled')}"
    elif report_type == 'ddrs':
        create_ddrs_doc(data, temp_docx)
        title = f"DDRS Report: {data.get('subjectName', 'Untitled')}"
    elif report_type == 'orp':
        create_orp_doc(data, temp_docx)
        title = f"Online Risk Profile: {data.get('subjectName', 'Untitled')}"
    elif report_type == 'ra':
        create_ra_doc(data, temp_docx)
        title = f"{data.get('reportType', 'TRA')}: {data.get('location', 'Untitled')}"
    else:
        print(f"Unknown report type: {report_type}", file=sys.stderr)
        sys.exit(1)
    
    # Upload to Google Docs
    gdocs_url = upload_to_gdocs(temp_docx, title)
    
    # Clean up temp file
    temp_docx.unlink()
    
    # Return URL as JSON
    print(json.dumps({'url': gdocs_url}))

if __name__ == '__main__':
    main()
