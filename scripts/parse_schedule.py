#!/usr/bin/env python3
"""Parse IIC Schedule Excel and output SQL INSERT statements for schedule_entries table."""

import openpyxl
import json
from datetime import date

wb = openpyxl.load_workbook('/home/ubuntu/upload/IICSchedule2026(Clean).xlsx', data_only=True)

MONTH_MAP = {
    'Jan 2026': (2026, 1), 'Feb 2026': (2026, 2), 'Mar 2026': (2026, 3),
    'Apr 2026': (2026, 4), 'May 2026': (2026, 5), 'Jun 2026': (2026, 6),
    'Jul 2026': (2026, 7), 'Aug 2026': (2026, 8), 'Sep 2026': (2026, 9),
    'Oct 2026': (2026, 10), 'Nov 2026': (2026, 11), 'Dec 2026': (2026, 12),
    'Jan 2027': (2027, 1),
}

entries = []
holidays = []

for sheet_name, (year, month) in MONTH_MAP.items():
    if sheet_name not in wb.sheetnames:
        continue
    ws = wb[sheet_name]
    rows = list(ws.iter_rows(values_only=True))
    if len(rows) < 3:
        continue

    # Row 0: headers (Region, Name, Products, day_of_week...)
    # Row 1: date numbers
    # Row 2: holidays
    # Row 3+: analyst data

    header_row = rows[0]
    date_row = rows[1]
    holiday_row = rows[2]

    # Build column -> date mapping (columns 3+ are days)
    col_dates = {}
    for col_idx in range(3, len(date_row)):
        day_num = date_row[col_idx]
        if day_num is not None:
            try:
                day = int(day_num)
                col_dates[col_idx] = date(year, month, day)
            except (ValueError, TypeError):
                pass

    # Extract holidays
    for col_idx, d in col_dates.items():
        holiday_val = holiday_row[col_idx] if col_idx < len(holiday_row) else None
        if holiday_val and str(holiday_val).strip():
            holidays.append({
                'date': d.isoformat(),
                'name': str(holiday_val).strip(),
                'region': 'ALL'
            })

    # Extract analyst schedule entries
    current_region = None
    for row in rows[3:]:
        if not row or all(v is None for v in row):
            continue
        region = row[0]
        name = row[1]
        products = row[2]

        if region and not name:
            current_region = str(region).strip()
            continue
        if region:
            current_region = str(region).strip()

        if not name or str(name).strip() == '':
            continue

        name_str = str(name).strip()
        products_str = str(products).strip() if products else ''

        for col_idx, d in col_dates.items():
            shift = row[col_idx] if col_idx < len(row) else None
            if shift is None:
                continue
            shift_str = str(shift).strip()
            if not shift_str:
                continue

            entries.append({
                'analyst_name': name_str,
                'region': current_region or 'UNKNOWN',
                'products': products_str,
                'date': d.isoformat(),
                'shift': shift_str,
                'month_sheet': sheet_name,
            })

print(f"Parsed {len(entries)} schedule entries and {len(holidays)} holidays")

# Write as JSON for the migration script
with open('/home/ubuntu/team-portal-showcase/scripts/schedule_data.json', 'w') as f:
    json.dump({'entries': entries, 'holidays': holidays}, f, indent=2)

print("Written to scripts/schedule_data.json")
