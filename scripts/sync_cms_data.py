import csv
import io
import os
import re
import subprocess
import sys
import tempfile
from collections import defaultdict
from datetime import datetime, timezone

import psycopg2
from psycopg2.extras import execute_values

DB_URL = os.environ.get("SUPABASE_DB_URL")
if not DB_URL:
    sys.exit("ERROR: SUPABASE_DB_URL environment variable is missing.")

# Official CMS CSV download URLs (agar CMS kabhi URL badle to sirf yahan update karna)
URLS = {
    "facilities": os.environ.get(
        "CMS_FACILITIES_URL",
        "https://data.cms.gov/provider-data/api/1/datastore/query/4pq5-n9py/0/download?format=csv",
    ),
    "penalties": os.environ.get(
        "CMS_PENALTIES_URL",
        "https://data.cms.gov/provider-data/api/1/datastore/query/g6vv-u9sr/0/download?format=csv",
    ),
    "deficiencies": os.environ.get(
        "CMS_DEFICIENCIES_URL",
        "https://data.cms.gov/provider-data/api/1/datastore/query/r5ix-sfxw/0/download?format=csv",
    ),
    "pecos": os.environ.get(
        "CMS_PECOS_URL",
        "https://data.cms.gov/data-api/v1/dataset/c99b5865-1119-4436-bb80-c5af2773ea1f/data?format=csv",
    ),
}


def download_csv_rows(url: str):
    print(f"Downloading: {url}")
    fd, tmp_path = tempfile.mkstemp(suffix=".csv")
    os.close(fd)
    try:
        cmd = [
            "curl",
            "-fsSL",
            "--http1.1",
            "--compressed",
            "--retry",
            "5",
            "--retry-delay",
            "5",
            "--retry-all-errors",
            "-H",
            (
                "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/131.0.0.0 Safari/537.36"
            ),
            "-H",
            "Accept: text/csv,application/csv,text/plain;q=0.9,*/*;q=0.8",
            "-H",
            "Accept-Language: en-US,en;q=0.9",
            "-H",
            "Referer: https://data.cms.gov/",
            "-H",
            "Origin: https://data.cms.gov",
            "-H",
            'Sec-Ch-Ua: "Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
            "-H",
            "Sec-Ch-Ua-Mobile: ?0",
            "-H",
            'Sec-Ch-Ua-Platform: "Windows"',
            "-H",
            "Sec-Fetch-Dest: empty",
            "-H",
            "Sec-Fetch-Mode: cors",
            "-H",
            "Sec-Fetch-Site: same-origin",
            "-o",
            tmp_path,
            url,
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            raise RuntimeError(
                f"curl failed (exit {res.returncode}) for {url}: {res.stderr.strip()}"
            )

        with open(tmp_path, "r", encoding="utf-8-sig", errors="replace", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                yield {
                    k.strip(): (v.strip() if isinstance(v, str) else v)
                    for k, v in row.items()
                    if k
                }
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


def to_int(val):
    try:
        return int(float(val)) if val not in (None, "", "N/A", "Not Available") else None
    except ValueError:
        return None


def to_float(val):
    try:
        return float(val) if val not in (None, "", "N/A", "Not Available") else None
    except ValueError:
        return None


def to_bool(val):
    return str(val or "").strip().upper() in ("Y", "YES", "TRUE", "1")


def to_date(val):
    if not val:
        return None
    for fmt in ("%Y-%m-%d", "%m/%d/%Y", "%Y/%m/%d"):
        try:
            return datetime.strptime(val.strip(), fmt).date().isoformat()
        except ValueError:
            continue
    return None


def slugify(name: str, city: str, state: str, ccn: str) -> str:
    raw = f"{name} {city} {state} {ccn}".lower()
    return re.sub(r"[^a-z0-9]+", "-", raw).strip("-")


def sync_nursing_homes(conn):
    cur = conn.cursor()

    # 1. Penalties
    print("Syncing penalties...")
    fines_sum = defaultdict(float)
    fines_count = defaultdict(int)
    penalties_buf = io.StringIO()
    penalties_writer = csv.writer(penalties_buf)
    penalties_total = 0

    for row in download_csv_rows(URLS["penalties"]):
        ccn = row.get("CMS Certification Number (CCN)") or row.get("Federal Provider Number")
        if not ccn:
            continue
        p_date = to_date(row.get("Penalty Date"))
        p_type = row.get("Penalty Type") or None
        fine = to_float(row.get("Fine Amount"))
        if fine and fine > 0:
            fines_sum[ccn] += fine
            fines_count[ccn] += 1
        penalties_writer.writerow([ccn, p_date or "", p_type or "", "" if fine is None else fine])
        penalties_total += 1

    if penalties_total > 0:
        cur.execute("TRUNCATE TABLE public.penalties RESTART IDENTITY;")
        penalties_buf.seek(0)
        cur.copy_expert(
            "COPY public.penalties (ccn, penalty_date, penalty_type, fine_amount) FROM STDIN WITH (FORMAT CSV, NULL '')",
            penalties_buf,
        )
        print(f"Loaded {penalties_total} penalties.")

    # 2. Deficiencies
    print("Syncing deficiencies...")
    def_count = defaultdict(int)
    def_buf = io.StringIO()
    def_writer = csv.writer(def_buf)
    def_total = 0

    for row in download_csv_rows(URLS["deficiencies"]):
        ccn = row.get("CMS Certification Number (CCN)") or row.get("Federal Provider Number")
        if not ccn:
            continue
        s_date = to_date(row.get("Survey Date"))
        tag = row.get("Deficiency Tag Number") or None
        category = row.get("Deficiency Category") or None
        desc = row.get("Deficiency Description") or None
        scope = row.get("Scope Severity Code") or None
        def_count[ccn] += 1
        def_writer.writerow([ccn, s_date or "", tag or "", category or "", desc or "", scope or ""])
        def_total += 1

    if def_total > 0:
        cur.execute("TRUNCATE TABLE public.deficiencies RESTART IDENTITY;")
        def_buf.seek(0)
        cur.copy_expert(
            "COPY public.deficiencies (ccn, survey_date, deficiency_tag, category, description, scope_severity) FROM STDIN WITH (FORMAT CSV, NULL '')",
            def_buf,
        )
        print(f"Loaded {def_total} deficiencies.")

    # 3. Facilities (batch upsert, slug preserved)
    print("Syncing facilities...")
    now_iso = datetime.now(timezone.utc).isoformat()
    fac_values = []

    for row in download_csv_rows(URLS["facilities"]):
        ccn = row.get("CMS Certification Number (CCN)") or row.get("Federal Provider Number")
        name = row.get("Provider Name")
        if not ccn or not name:
            continue
        city = row.get("City/Town") or row.get("Provider City") or ""
        state = row.get("State") or row.get("Provider State") or ""
        slug = slugify(name, city, state, ccn)

        fac_values.append(
            (
                ccn,
                slug,
                name,
                row.get("Provider Address") or None,
                city or None,
                state or None,
                row.get("ZIP Code") or row.get("Provider Zip Code") or None,
                row.get("Telephone Number") or row.get("Provider Phone Number") or None,
                to_int(row.get("Number of Certified Beds")),
                row.get("Ownership Type") or None,
                to_bool(row.get("Provider Changed Ownership in Last 12 Months")),
                to_bool(row.get("Abuse Icon")),
                to_int(row.get("Overall Rating")),
                to_int(row.get("Health Inspection Rating")),
                to_int(row.get("Staffing Rating")),
                to_int(row.get("QM Rating")),
                to_float(row.get("Reported RN Staffing Hours per Resident per Day")),
                to_float(row.get("Reported Total Nurse Staffing Hours per Resident per Day")),
                to_float(
                    row.get(
                        "Total number of nurse staff hours per resident per day on the weekend"
                    )
                ),
                to_float(row.get("Total nursing staff turnover")),
                round(fines_sum.get(ccn, 0.0), 2),
                fines_count.get(ccn, 0),
                def_count.get(ccn, 0),
                now_iso,
            )
        )

    if fac_values:
        execute_values(
            cur,
            """
            INSERT INTO public.facilities (
                ccn, slug, name, address, city, state, zip, phone, beds,
                ownership_type, changed_ownership_last_12m, abuse_icon,
                overall_rating, health_inspection_rating, staffing_rating,
                quality_measure_rating, rn_hours_per_resident_day,
                total_nurse_hours_per_day, weekend_nurse_hours_per_day,
                nurse_turnover_pct, total_fines_amount, total_fines_count,
                total_deficiencies_count, updated_at
            ) VALUES %s
            ON CONFLICT (ccn) DO UPDATE SET
                name = EXCLUDED.name,
                address = EXCLUDED.address,
                city = EXCLUDED.city,
                state = EXCLUDED.state,
                zip = EXCLUDED.zip,
                phone = EXCLUDED.phone,
                beds = EXCLUDED.beds,
                ownership_type = EXCLUDED.ownership_type,
                changed_ownership_last_12m = EXCLUDED.changed_ownership_last_12m,
                abuse_icon = EXCLUDED.abuse_icon,
                overall_rating = EXCLUDED.overall_rating,
                health_inspection_rating = EXCLUDED.health_inspection_rating,
                staffing_rating = EXCLUDED.staffing_rating,
                quality_measure_rating = EXCLUDED.quality_measure_rating,
                rn_hours_per_resident_day = EXCLUDED.rn_hours_per_resident_day,
                total_nurse_hours_per_day = EXCLUDED.total_nurse_hours_per_day,
                weekend_nurse_hours_per_day = EXCLUDED.weekend_nurse_hours_per_day,
                nurse_turnover_pct = EXCLUDED.nurse_turnover_pct,
                total_fines_amount = EXCLUDED.total_fines_amount,
                total_fines_count = EXCLUDED.total_fines_count,
                total_deficiencies_count = EXCLUDED.total_deficiencies_count,
                updated_at = EXCLUDED.updated_at
            """,
            fac_values,
            page_size=500,
        )

    print(f"Upserted {len(fac_values)} facilities.")
    conn.commit()


def sync_pecos(conn):
    print("Syncing PECOS NPI list...")
    seen = set()
    buf = io.StringIO()

    for row in download_csv_rows(URLS["pecos"]):
        npi = (row.get("NPI") or row.get("npi") or "").strip()
        if len(npi) == 10 and npi.isdigit() and npi not in seen:
            seen.add(npi)
            buf.write(f"{npi}\n")

    if len(seen) < 100000:
        print(
            f"WARNING: Only {len(seen)} NPIs fetched from PECOS URL. Skipping truncate for safety."
        )
        return

    cur = conn.cursor()
    cur.execute("TRUNCATE TABLE public.pecos;")
    buf.seek(0)
    cur.copy_expert("COPY public.pecos (npi) FROM STDIN WITH (FORMAT TEXT)", buf)
    conn.commit()
    print(f"Loaded {len(seen)} unique PECOS NPIs.")


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "all"
    with psycopg2.connect(DB_URL) as connection:
        if mode in ("all", "nursing"):
            sync_nursing_homes(connection)
        if mode in ("all", "pecos"):
            sync_pecos(connection)
    print("Sync complete.")