#!/usr/bin/env python3
"""
Export T&D Weekly Recap to Google Docs.
Usage: python3 export_td_recap_to_gdocs.py <week_key> <recap_text>
"""
import sys
import json
import subprocess
from pathlib import Path
from docx import Document
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_PARAGRAPH_ALIGNMENT

def create_recap_doc(week_key, recap_text, output_path):
    """Create T&D Weekly Recap Google Doc"""
    doc = Document()
    
    # Title
    title = doc.add_heading(f"IIC T&D Weekly Recap", level=0)
    title.alignment = WD_PARAGRAPH_ALIGNMENT.CENTER
    
    # Week info
    subtitle = doc.add_heading(f"Week of {week_key}", level=1)
    subtitle.alignment = WD_PARAGRAPH_ALIGNMENT.CENTER
    
    doc.add_paragraph()
    
    # Recap content (already formatted by LLM)
    # Split by double newlines to preserve paragraph structure
    paragraphs = recap_text.split('\n\n')
    
    for para_text in paragraphs:
        if not para_text.strip():
            continue
        
        # Check if it's a heading (starts with ##, ###, or all caps line)
        if para_text.strip().startswith('##'):
            heading_text = para_text.strip().lstrip('#').strip()
            doc.add_heading(heading_text, level=2)
        elif para_text.strip().startswith('###'):
            heading_text = para_text.strip().lstrip('#').strip()
            doc.add_heading(heading_text, level=3)
        elif para_text.strip().isupper() and len(para_text.strip()) < 50:
            # Short all-caps line is likely a section heading
            doc.add_heading(para_text.strip(), level=2)
        else:
            # Regular paragraph
            doc.add_paragraph(para_text.strip())
    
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
        print("Usage: export_td_recap_to_gdocs.py <week_key> <recap_text>", file=sys.stderr)
        sys.exit(1)
    
    week_key = sys.argv[1]
    recap_text = sys.argv[2]
    
    # Create temp .docx file in current directory (gws requires path within cwd)
    temp_dir = Path('.')
    temp_docx = temp_dir / f"td_recap_{week_key.replace('-', '_')}.docx"
    
    # Generate document
    create_recap_doc(week_key, recap_text, temp_docx)
    title = f"IIC T&D Weekly Recap - {week_key}"
    
    # Upload to Google Docs
    gdocs_url = upload_to_gdocs(temp_docx, title)
    
    # Clean up temp file
    temp_docx.unlink()
    
    # Return URL as JSON
    print(json.dumps({'url': gdocs_url}))

if __name__ == '__main__':
    main()
