#!/usr/bin/env python3
"""Convert meshit.xls (old BIFF .xls, needs `pip install xlrd`) into data/questions.json."""
import json
import os
import sys

import xlrd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "meshit.xls")
DST = os.path.join(ROOT, "data", "questions.json")

# Column indices in sheet rptSheelotAndTshuvot
COL_DISQ = 0
COL_ANSWER = 1
COL_DESC = 2
COL_ANSWERS_NUM = 3
COL_QUESTION = 4
COL_CATEGORY = 5
COL_EXAM_TYPES = 6
COL_STATUS = 7
COL_NUMBER = 8


def main():
    wb = xlrd.open_workbook(SRC)
    sheet = wb.sheet_by_index(0)

    questions = []
    current = None

    for r in range(2, sheet.nrows):
        row = [sheet.cell_value(r, c) for c in range(sheet.ncols)]
        disq, answer, desc, answers_num, qtext, category, exam_types, status, number = row

        if all(str(v).strip() == "" for v in row):
            continue

        if str(qtext).strip() != "":
            current = {
                "id": int(number) if number != "" else None,
                "number": number,
                "question": qtext,
                "category": category,
                "examTypes": [t.strip() for t in exam_types.split(",") if t.strip()],
                "status": status,
                "answers": [],
            }
            questions.append(current)

        if current is not None and str(desc).strip() != "":
            current["answers"].append(
                {
                    "text": desc,
                    "correct": str(answer).strip() == "+",
                    "disqualifying": str(disq).strip() == "+",
                    "order": answers_num,
                }
            )

    active = [q for q in questions if str(q["status"]).strip() == "פעיל"]
    active.sort(key=lambda q: q["number"])

    os.makedirs(os.path.dirname(DST), exist_ok=True)
    with open(DST, "w", encoding="utf-8") as f:
        json.dump(active, f, ensure_ascii=False, indent=2)

    print(f"Wrote {len(active)} active questions to {DST}")


if __name__ == "__main__":
    main()
