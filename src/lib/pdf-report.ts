import { money, number, type Deficiency, type Facility, type Penalty } from "./care-data";

const SEVERITY_ORDER = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];

function formatFTag(rawTag: string | null | undefined): string {
  const clean = (rawTag || "").trim().replace(/^F-?/i, "").replace(/-+$/g, "").trim();
  return clean ? `F-${clean}` : "N/A";
}

function decodeScopeSeverity(codeRaw: string): string {
  const code = (codeRaw || "").trim().toUpperCase();
  const map: Record<string, string> = {
    A: "Isolated | No actual harm (minimal potential)",
    B: "Pattern | No actual harm (minimal potential)",
    C: "Widespread | No actual harm (minimal potential)",
    D: "Isolated | Potential for more than minimal harm",
    E: "Pattern | Potential for more than minimal harm",
    F: "Widespread | Potential for more than minimal harm",
    G: "Isolated | Actual harm (not immediate jeopardy)",
    H: "Pattern | Actual harm (not immediate jeopardy)",
    I: "Widespread | Actual harm (not immediate jeopardy)",
    J: "Isolated | Immediate jeopardy to resident safety",
    K: "Pattern | Immediate jeopardy to resident safety",
    L: "Widespread | Immediate jeopardy to resident safety",
  };
  return map[code] ? `${code} - ${map[code]}` : code || "Not specified";
}

function fmtVal(val: number | null | undefined, suffix = ""): string {
  if (val == null || Number.isNaN(Number(val))) return "Not reported";
  return `${number(Number(val))}${suffix}`;
}

function computeAuditAssessment(
  f: Facility,
  penalties: Penalty[],
  deficiencies: Deficiency[],
) {
  let riskScore = 0;
  const triggers: string[] = [];
  const questions: { topic: string; question: string }[] = [];

  const rating = f.overall_rating != null ? Number(f.overall_rating) : null;
  const fines = Number(f.total_fines_amount) || 0;
  const rnHrs = f.rn_hours_per_resident_day != null ? Number(f.rn_hours_per_resident_day) : null;
  const totHrs = f.total_nurse_hours_per_day != null ? Number(f.total_nurse_hours_per_day) : null;
  const wkndHrs =
    f.weekend_nurse_hours_per_day != null ? Number(f.weekend_nurse_hours_per_day) : null;
  const turnover = f.nurse_turnover_pct != null ? Number(f.nurse_turnover_pct) : null;

  if (f.abuse_icon) {
    riskScore += 25;
    triggers.push("Active CMS abuse/neglect consumer alert icon on record");
    questions.push({
      topic: "Abuse Prevention & Supervision",
      question:
        "CMS records reflect an abuse citation for this facility. What specific staff retraining, background screening, and floor-supervision changes were verified by state surveyors?",
    });
  }

  if (fines >= 50000) {
    riskScore += 20;
    triggers.push(`Substantial federal Civil Money Penalties (${money(fines)})`);
  } else if (fines > 0) {
    riskScore += 12;
    triggers.push(`Federal monetary enforcement actions (${money(fines)})`);
  }

  if (penalties.length > 0) {
    questions.push({
      topic: "Federal Enforcement History",
      question: `This facility incurred ${penalties.length} federal penalty action(s) totaling ${money(
        fines,
      )}. Have all underlying Plans of Correction achieved full state sign-off without repeat citations?`,
    });
  }

  if (rating != null) {
    if (rating === 1) {
      riskScore += 15;
      triggers.push("Lowest possible CMS overall star rating (1 / 5)");
    } else if (rating === 2) {
      riskScore += 10;
      triggers.push("Below-average CMS overall star rating (2 / 5)");
    } else if (rating === 3) {
      riskScore += 4;
    }
  }

  if (rnHrs != null && rnHrs < 0.55) {
    riskScore += rnHrs < 0.3 ? 12 : 7;
    triggers.push(`RN hours (${number(rnHrs)}/day) fall below the 0.55 CMS benchmark`);
    questions.push({
      topic: "Registered Nurse Coverage",
      question: `Reported RN coverage is ${number(
        rnHrs,
      )} hrs/resident/day (below the 0.55 benchmark). How many RNs are physically on duty during overnight (11 PM - 7 AM) shifts?`,
    });
  }

  if (totHrs != null && totHrs < 3.48) {
    riskScore += 6;
    triggers.push(`Total nurse hours (${number(totHrs)}/day) fall below the 3.48 CMS benchmark`);
  }

  if (totHrs != null && wkndHrs != null && totHrs > 0) {
    const dropPct = Math.round(((totHrs - wkndHrs) / totHrs) * 100);
    if (dropPct >= 15) {
      riskScore += 5;
      triggers.push(`Weekend nurse staffing drops ${dropPct}% compared to weekday average`);
      questions.push({
        topic: "Weekend Staffing Drop",
        question: `Nurse coverage drops ${dropPct}% on weekends (${number(wkndHrs)} hrs/day vs ${number(
          totHrs,
        )} hrs/day overall). How does the facility maintain call-light response times on Saturdays and Sundays?`,
      });
    }
  }

  if (turnover != null && turnover > 50) {
    riskScore += turnover > 65 ? 10 : 6;
    triggers.push(`Elevated annual nursing turnover (${number(turnover)}%)`);
    questions.push({
      topic: "Staff Turnover & Agency Reliance",
      question: `Annual nursing turnover is reported at ${number(
        turnover,
      )}%. What percentage of current nursing shifts are filled by temporary agency staff versus permanent employees?`,
    });
  }

  if (f.changed_ownership_last_12m) {
    riskScore += 5;
    triggers.push("Facility underwent ownership transfer within the past 12 months");
    questions.push({
      topic: "Recent Ownership Transition",
      question:
        "Ownership changed within the last 12 months. Were key clinical leaders (Director of Nursing and Medical Director) retained through the transition?",
    });
  }

  const highSeverityCount = deficiencies.filter((d) =>
    ["G", "H", "I", "J", "K", "L"].includes((d.scope_severity || "").trim().toUpperCase()),
  ).length;

  if (highSeverityCount > 0) {
    riskScore += Math.min(20, highSeverityCount * 5);
    triggers.push(
      `${highSeverityCount} citation(s) involving Actual Harm or Immediate Jeopardy (Level G-L)`,
    );
  }

  if (deficiencies.length > 0) {
    riskScore += Math.min(10, Math.ceil(deficiencies.length / 3));
    const topTags = Array.from(
      new Set(deficiencies.slice(0, 3).map((d) => formatFTag(d.deficiency_tag))),
    ).join(", ");
    questions.push({
      topic: "Cited F-Tag Remediation",
      question: `Please provide the CMS-2567 Plan of Correction and current internal audit logs for recently cited tags (${topTags}).`,
    });
  }

  if (questions.length < 3) {
    questions.push({
      topic: "Care Plan & Emergency Escalation",
      question:
        "How frequently are individualized resident care plans updated, and within how many minutes is a family notified after a fall or medication error?",
    });
  }

  const normalizedScore = Math.min(100, Math.max(0, riskScore));

  let tierLabel = "LOW COMPLIANCE RISK";
  let badgeRgb: [number, number, number] = [21, 128, 61]; // Emerald
  if (normalizedScore >= 55) {
    tierLabel = "CRITICAL LITIGATION & SAFETY WATCH";
    badgeRgb = [185, 28, 28]; // Red
  } else if (normalizedScore >= 28) {
    tierLabel = "ELEVATED COMPLIANCE RISK";
    badgeRgb = [180, 83, 9]; // Amber
  } else if (normalizedScore >= 12) {
    tierLabel = "MODERATE WATCH";
    badgeRgb = [46, 26, 107]; // Violet
  }

  const summary =
    triggers.length > 0
      ? `Key Risk Indicators Identified: ${triggers.join("; ")}.`
      : "No major federal regulatory red flags, monetary fines, or abuse icons appear in the current CMS Care Compare reporting window. Standard pre-admission verification is still recommended.";

  return {
    riskScore: normalizedScore,
    tierLabel,
    badgeRgb,
    summary,
    questions: questions.slice(0, 5),
    highSeverityCount,
  };
}

function summarizeCategories(deficiencies: Deficiency[]) {
  const map = new Map<
    string,
    {
      category: string;
      count: number;
      surveys: Set<string>;
      maxSeverity: string;
      tags: Set<string>;
    }
  >();

  for (const d of deficiencies) {
    const cat = d.category || "General Regulatory";
    const entry = map.get(cat) ?? {
      category: cat,
      count: 0,
      surveys: new Set<string>(),
      maxSeverity: "",
      tags: new Set<string>(),
    };
    entry.count += 1;
    if (d.survey_date) entry.surveys.add(d.survey_date);
    const formattedTag = formatFTag(d.deficiency_tag);
    if (formattedTag !== "N/A") entry.tags.add(formattedTag);

    const sev = (d.scope_severity || "").trim().toUpperCase();
    if (
      sev &&
      (!entry.maxSeverity ||
        SEVERITY_ORDER.indexOf(sev) > SEVERITY_ORDER.indexOf(entry.maxSeverity))
    ) {
      entry.maxSeverity = sev;
    }
    map.set(cat, entry);
  }

  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

export async function downloadAuditPdf({
  facility: f,
  penalties,
  deficiencies,
  tier,
}: {
  facility: Facility;
  penalties: Penalty[];
  deficiencies: Deficiency[];
  tier: "free" | "pro";
}) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "letter" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 38;
  const isPro = tier === "pro";
  const auditId = `CA-${f.ccn}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`;

  const getLastY = () =>
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 52) {
      doc.addPage();
      y = 46;
    }
  };

  // =========================================================================
  // 1. OFFICIAL TOP BANNER
  // =========================================================================
  doc.setFillColor(46, 26, 107);
  doc.rect(0, 0, pageWidth, 78, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("CareAudit USA", margin, 30);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(225, 220, 248);
  doc.text(
    isPro
      ? "OFFICIAL PRO LEGAL, COMPLIANCE & DUE-DILIGENCE DOSSIER"
      : "PUBLIC FACILITY CARE SNAPSHOT (FREE SUMMARY EDITION)",
    margin,
    48,
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(
    isPro
      ? `Dossier ID: ${auditId}  |  Unredacted Federal CMS & Regulatory Audit`
      : "Summary Edition  |  Full Legal Analysis & Unredacted F-Tags at CareAuditUSA.com",
    margin,
    63,
  );

  doc.setFontSize(8.5);
  doc.text(
    `CCN: ${f.ccn} | ${new Date().toLocaleDateString("en-US")}`,
    pageWidth - margin,
    30,
    { align: "right" },
  );
  doc.text("Source: Federal CMS Care Compare", pageWidth - margin, 48, { align: "right" });

  // =========================================================================
  // 2. FACILITY IDENTITY & CORPORATE METADATA
  // =========================================================================
  let y = 100;
  doc.setTextColor(22, 24, 34);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15.5);
  const titleLines = doc.splitTextToSize(f.name, pageWidth - margin * 2);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 18 + 3;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(75, 80, 95);
  doc.text(
    `Location: ${f.address}, ${f.city}, ${f.state} ${f.zip}   |   Phone: ${f.phone || "Not reported"}`,
    margin,
    y,
  );
  y += 13;
  doc.text(
    `Ownership: ${f.ownership_type || "Not reported"}   |   Certified Beds: ${number(f.beds)}   |   CMS Data Updated: ${
      f.updated_at ? new Date(f.updated_at).toLocaleDateString("en-US") : "N/A"
    }`,
    margin,
    y,
  );
  y += 15;

  // =========================================================================
  // PRO-ONLY: COMPOSITE AUDIT RISK CALLOUT + 0-100 RISK SCORE + MATRIX
  // =========================================================================
  if (isPro) {
    const assessment = computeAuditAssessment(f, penalties, deficiencies);
    const totalBoxWidth = pageWidth - margin * 2;
    const scoreColWidth = 104;
    const textColWidth = totalBoxWidth - scoreColWidth - 24;

    const summaryLines = doc.splitTextToSize(assessment.summary, textColWidth);
    const boxHeight = Math.max(66, 34 + summaryLines.length * 11.5);

    doc.setFillColor(248, 247, 255);
    doc.setDrawColor(...assessment.badgeRgb);
    doc.setLineWidth(1.2);
    doc.roundedRect(margin, y, totalBoxWidth, boxHeight, 4, 4, "FD");
    doc.setLineWidth(0.5);

    // Left Numeric Risk Score Panel (0-100)
    const scoreX = margin + 8;
    const scoreY = y + 8;
    const scoreH = boxHeight - 16;
    doc.setFillColor(...assessment.badgeRgb);
    doc.roundedRect(scoreX, scoreY, scoreColWidth, scoreH, 3, 3, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.text("AUDIT RISK INDEX", scoreX + scoreColWidth / 2, scoreY + 13, { align: "center" });

    doc.setFontSize(19);
    doc.text(`${assessment.riskScore}`, scoreX + scoreColWidth / 2, scoreY + 33, {
      align: "center",
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text("OUT OF 100", scoreX + scoreColWidth / 2, scoreY + 44, { align: "center" });

    // Right Classification & Key Risk Triggers
    const infoX = scoreX + scoreColWidth + 12;
    doc.setTextColor(...assessment.badgeRgb);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text(`CLASSIFICATION: ${assessment.tierLabel}`, infoX, y + 18);

    doc.setTextColor(40, 44, 56);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.text(summaryLines, infoX, y + 32);

    y += boxHeight + 16;

    // Section 1: Executive Compliance Matrix
    doc.setTextColor(46, 26, 107);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("1. Executive Risk & Regulatory Compliance Matrix", margin, y);
    y += 7;

    const rnHrs = f.rn_hours_per_resident_day != null ? Number(f.rn_hours_per_resident_day) : null;
    const totHrs =
      f.total_nurse_hours_per_day != null ? Number(f.total_nurse_hours_per_day) : null;
    const wkndHrs =
      f.weekend_nurse_hours_per_day != null ? Number(f.weekend_nurse_hours_per_day) : null;
    const turnover = f.nurse_turnover_pct != null ? Number(f.nurse_turnover_pct) : null;
    const finesTotal = Number(f.total_fines_amount) || 0;
    const wkndDropText =
      totHrs != null && wkndHrs != null && totHrs > 0
        ? `${Math.round(((totHrs - wkndHrs) / totHrs) * 100)}% weekend drop`
        : "Weekend data N/A";

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: "grid",
      headStyles: { fillColor: [46, 26, 107], textColor: [255, 255, 255], fontStyle: "bold" },
      styles: { fontSize: 8.1, cellPadding: 5, textColor: [30, 32, 42] },
      columnStyles: {
        0: { cellWidth: 132, fontStyle: "bold" },
        1: { cellWidth: 135 },
        2: { cellWidth: "auto" },
      },
      head: [["Audit Risk Domain", "Facility Status", "Legal & Clinical Significance"]],
      body: [
        [
          "Abuse & Neglect Record",
          f.abuse_icon ? "FLAGGED (Abuse Icon)" : "No Active Abuse Flag",
          f.abuse_icon
            ? "Substantiated CMS abuse/neglect citation requires immediate review of CMS-2567 records."
            : "No active consumer abuse alert icon reported in current CMS dataset.",
        ],
        [
          "Federal Fines Exposure",
          finesTotal > 0 ? `${money(finesTotal)} (${f.total_fines_count ?? 0} fines)` : "$0 (Zero Fines)",
          finesTotal > 0
            ? "Federal Civil Money Penalties indicate substantiated regulatory non-compliance."
            : "No federal Civil Money Penalties recorded in current CMS enforcement window.",
        ],
        [
          "RN Clinical Coverage",
          rnHrs != null
            ? `${number(rnHrs)} hrs/day — ${rnHrs >= 0.55 ? "Above" : "Below"} 0.55`
            : "Not reported",
          "CMS federal staffing standard benchmarks Registered Nurse care at 0.55 hrs/resident/day.",
        ],
        [
          "Total & Weekend Staffing",
          totHrs != null ? `${number(totHrs)} hrs/day — ${wkndDropText}` : "Not reported",
          "CMS benchmark is 3.48 total nurse hrs/day. Sharp weekend drops correlate with neglect risk.",
        ],
        [
          "Workforce Stability",
          turnover != null
            ? `${number(turnover)}% — ${turnover > 50 ? "High Turnover" : turnover > 35 ? "Moderate" : "Stable"}`
            : "Not reported",
          "Annual nursing turnover above 50% signals institutional instability and agency reliance.",
        ],
        [
          "Severe Citations (G-L)",
          assessment.highSeverityCount > 0
            ? `${assessment.highSeverityCount} Harm/Jeopardy Citation(s)`
            : "0 Level G-L Citations",
          "Levels G-L denote Actual Harm or Immediate Jeopardy under 42 CFR 488.404.",
        ],
      ],
    });

    y = getLastY() + 18;
  } else if (f.abuse_icon || f.changed_ownership_last_12m) {
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(220, 38, 38);
    doc.roundedRect(margin, y, pageWidth - margin * 2, 32, 4, 4, "FD");
    doc.setTextColor(185, 28, 28);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    const notices = [
      f.abuse_icon ? "REPORTED CMS ABUSE CITATION" : "",
      f.changed_ownership_last_12m ? "OWNERSHIP CHANGED IN LAST 12 MONTHS" : "",
    ]
      .filter(Boolean)
      .join("   |   ");
    doc.text(`SAFETY & OWNERSHIP NOTICE: ${notices}`, margin + 10, y + 20);
    y += 44;
  }

  // =========================================================================
  // CMS 5-STAR QUALITY & STAFFING BENCHMARK TABLE
  // =========================================================================
  ensureSpace(155);
  doc.setTextColor(46, 26, 107);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    isPro
      ? "2. CMS 5-Star Quality Pillars & Staffing Benchmark Variance"
      : "1. CMS Quality Ratings & Nurse Staffing Summary",
    margin,
    y,
  );
  y += 7;

  if (isPro) {
    const rnHrs = f.rn_hours_per_resident_day != null ? Number(f.rn_hours_per_resident_day) : null;
    const totHrs =
      f.total_nurse_hours_per_day != null ? Number(f.total_nurse_hours_per_day) : null;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: "grid",
      headStyles: { fillColor: [243, 240, 255], textColor: [46, 26, 107], fontStyle: "bold" },
      styles: { fontSize: 8.2, cellPadding: 5, textColor: [30, 32, 42] },
      head: [["CMS Quality Pillar", "Star Score", "Staffing Metric", "Reported", "Benchmark Variance"]],
      body: [
        [
          "Overall Star Rating",
          f.overall_rating != null ? `${f.overall_rating} / 5 Stars` : "Not yet rated",
          "RN Hours / Resident / Day",
          fmtVal(f.rn_hours_per_resident_day),
          rnHrs != null ? `${rnHrs >= 0.55 ? "+" : ""}${number(rnHrs - 0.55)} vs 0.55 std` : "0.55 std",
        ],
        [
          "Health Inspections",
          f.health_inspection_rating != null ? `${f.health_inspection_rating} / 5 Stars` : "N/A",
          "Total Nurse Hrs / Resident / Day",
          fmtVal(f.total_nurse_hours_per_day),
          totHrs != null ? `${totHrs >= 3.48 ? "+" : ""}${number(totHrs - 3.48)} vs 3.48 std` : "3.48 std",
        ],
        [
          "Staffing Rating",
          f.staffing_rating != null ? `${f.staffing_rating} / 5 Stars` : "N/A",
          "Weekend Nurse Hrs / Day",
          fmtVal(f.weekend_nurse_hours_per_day),
          totHrs != null && f.weekend_nurse_hours_per_day != null
            ? `${number(Number(f.weekend_nurse_hours_per_day) - totHrs)} vs weekday`
            : "Weekend shift",
        ],
        [
          "Quality Measures",
          f.quality_measure_rating != null ? `${f.quality_measure_rating} / 5 Stars` : "N/A",
          "Annual Nurse Turnover",
          fmtVal(f.nurse_turnover_pct, "%"),
          "Lower is better",
        ],
      ],
    });
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: "grid",
      headStyles: { fillColor: [243, 240, 255], textColor: [46, 26, 107], fontStyle: "bold" },
      styles: { fontSize: 8.5, cellPadding: 5.5, textColor: [30, 32, 42] },
      head: [["CMS Quality Pillar", "Score", "Nurse Staffing Metric", "Reported Value"]],
      body: [
        [
          "Overall Star Rating",
          f.overall_rating != null ? `${f.overall_rating} / 5` : "Not yet rated",
          "Registered Nurse (RN) Hrs / Day",
          fmtVal(f.rn_hours_per_resident_day),
        ],
        [
          "Health Inspections",
          f.health_inspection_rating != null ? `${f.health_inspection_rating} / 5` : "N/A",
          "Total Nurse Hrs / Resident / Day",
          fmtVal(f.total_nurse_hours_per_day),
        ],
        [
          "Staffing Rating",
          f.staffing_rating != null ? `${f.staffing_rating} / 5` : "N/A",
          "Weekend Nurse Hrs / Day",
          fmtVal(f.weekend_nurse_hours_per_day),
        ],
        [
          "Quality Measures",
          f.quality_measure_rating != null ? `${f.quality_measure_rating} / 5` : "N/A",
          "Annual Nursing Staff Turnover",
          fmtVal(f.nurse_turnover_pct, "%"),
        ],
      ],
    });
  }

  y = getLastY() + 18;

  // =========================================================================
  // FEDERAL FINANCIAL PENALTIES LEDGER
  // =========================================================================
  ensureSpace(120);
  doc.setTextColor(46, 26, 107);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    `${isPro ? "3" : "2"}. Federal Financial Penalties Ledger (${money(f.total_fines_amount)} Total | ${
      f.total_fines_count ?? 0
    } Fines)`,
    margin,
    y,
  );
  y += 7;

  if (isPro) {
    const avgFine =
      penalties.length > 0
        ? penalties.reduce((acc, p) => acc + (Number(p.fine_amount) || 0), 0) / penalties.length
        : 0;
    const maxFine =
      penalties.length > 0
        ? Math.max(...penalties.map((p) => Number(p.fine_amount) || 0))
        : 0;

    const penaltyRows = penalties.length
      ? [
          ...penalties.map((p) => [
            p.penalty_date || "N/A",
            p.penalty_type,
            money(p.fine_amount),
          ]),
          [
            "SUMMARY",
            `${penalties.length} Action(s) | Avg Fine: ${money(avgFine)} | Largest Single Fine: ${money(
              maxFine,
            )}`,
            money(f.total_fines_amount),
          ],
        ]
      : [["N/A", "No federal Civil Money Penalties reported in CMS records.", "$0"]];

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: "striped",
      headStyles: { fillColor: [46, 26, 107], textColor: [255, 255, 255], fontStyle: "bold" },
      styles: { fontSize: 8.2, cellPadding: 5 },
      head: [["Enforcement Date", "Penalty Type / Regulatory Action", "Fine Amount"]],
      body: penaltyRows,
      didParseCell: (hookData) => {
        if (penalties.length && hookData.row.index === penaltyRows.length - 1) {
          hookData.cell.styles.fontStyle = "bold";
          hookData.cell.styles.fillColor = [243, 240, 255];
        }
      },
    });
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: "grid",
      styles: { fontSize: 8.3, cellPadding: 6, textColor: [75, 80, 95] },
      body: [
        [
          penalties.length > 0
            ? `Summary Edition: ${penalties.length} federal penalty record(s) totaling ${money(
                f.total_fines_amount,
              )} exist on file. Full enforcement dates, average/peak penalty analytics, and itemized ledger are included in the Pro Legal Dossier.`
            : "No federal monetary penalties reported in CMS records ($0 total).",
        ],
      ],
    });
  }

  y = getLastY() + 18;

  // =========================================================================
  // PRO-ONLY: DEFICIENCY PATTERN & ROOT-CAUSE BREAKDOWN BY CATEGORY
  // =========================================================================
  if (isPro) {
    ensureSpace(140);
    doc.setTextColor(46, 26, 107);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("4. Deficiency Pattern & Systemic Root-Cause Breakdown", margin, y);
    y += 7;

    const catSummary = summarizeCategories(deficiencies);

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: "grid",
      headStyles: { fillColor: [243, 240, 255], textColor: [46, 26, 107], fontStyle: "bold" },
      styles: { fontSize: 8, cellPadding: 5 },
      columnStyles: {
        0: { cellWidth: 145, fontStyle: "bold" },
        1: { cellWidth: 48, halign: "center" },
        2: { cellWidth: 92 },
        3: { cellWidth: 65, halign: "center" },
        4: { cellWidth: "auto" },
      },
      head: [["Regulatory Category", "Count", "Pattern Indicator", "Peak Level", "Cited F-Tags"]],
      body: catSummary.length
        ? catSummary.map((c) => [
            c.category,
            String(c.count),
            c.surveys.size > 1
              ? `Recurring (${c.surveys.size} surveys)`
              : c.count > 1
                ? "Multiple in 1 survey"
                : "Single citation",
            c.maxSeverity ? `Level ${c.maxSeverity}` : "N/A",
            Array.from(c.tags).join(", ") || "N/A",
          ])
        : [["Clean Inspection Record", "0", "No deficiencies cited", "-", "-"]],
    });

    y = getLastY() + 18;
  }

  // =========================================================================
  // INSPECTION VIOLATIONS (F-TAGS + LEGAL SEVERITY DECODING)
  // =========================================================================
  ensureSpace(150);
  const visibleDeficiencies = isPro ? deficiencies : deficiencies.slice(0, 1);
  doc.setTextColor(46, 26, 107);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    isPro
      ? `5. Unredacted CMS Health & Safety Inspection Log (${deficiencies.length} Total Citations)`
      : `3. Inspection Violations Preview (Showing ${visibleDeficiencies.length} of ${deficiencies.length})`,
    margin,
    y,
  );
  y += 7;

  if (isPro) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin, bottom: 48 },
      theme: "striped",
      rowPageBreak: "avoid",
      headStyles: { fillColor: [46, 26, 107], textColor: [255, 255, 255], fontStyle: "bold" },
      styles: { fontSize: 7.8, cellPadding: 5, overflow: "linebreak" },
      columnStyles: {
        0: { cellWidth: 62 },
        1: { cellWidth: 48, fontStyle: "bold" },
        2: { cellWidth: 122 },
        3: { cellWidth: "auto" },
      },
      head: [["Survey Date", "F-Tag", "Category & Legal Severity", "Verbatim CMS Regulatory Finding"]],
      body: visibleDeficiencies.length
        ? visibleDeficiencies.map((d) => [
            d.survey_date || "N/A",
            formatFTag(d.deficiency_tag),
            `${d.category || "General"}\n[${decodeScopeSeverity(d.scope_severity)}]`,
            d.description || "No description provided.",
          ])
        : [["N/A", "-", "Clean Survey", "No inspection violations reported."]],
    });

    y = getLastY() + 20;

    // =======================================================================
    // PRO-ONLY SECTION 6: TAILORED INTERVIEW & TOUR QUESTIONS
    // =======================================================================
    const assessment = computeAuditAssessment(f, penalties, deficiencies);
    ensureSpace(175);
    doc.setTextColor(46, 26, 107);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("6. Tailored Administrator Interview & Facility Tour Questions", margin, y);
    y += 8;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin, bottom: 48 },
      theme: "grid",
      rowPageBreak: "avoid",
      headStyles: { fillColor: [243, 240, 255], textColor: [46, 26, 107], fontStyle: "bold" },
      styles: { fontSize: 8, cellPadding: 5.5, overflow: "linebreak" },
      columnStyles: {
        0: { cellWidth: 135, fontStyle: "bold" },
        1: { cellWidth: "auto" },
      },
      head: [["Audit Focus Area", "Recommended Question to Ask Facility Leadership"]],
      body: assessment.questions.map((item) => [item.topic, item.question]),
    });

    y = getLastY() + 20;

    // =======================================================================
    // PRO-ONLY SECTION 7: READY-TO-USE CMS-2567 & FOIA RECORDS REQUEST NOTICE
    // =======================================================================
    ensureSpace(190);
    doc.setTextColor(46, 26, 107);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("7. Ready-to-Use Federal Records Request Template (42 CFR 483.10)", margin, y);
    y += 8;

    const citedTagsList =
      Array.from(
        new Set(
          deficiencies
            .map((d) => formatFTag(d.deficiency_tag))
            .filter((tag) => tag !== "N/A"),
        ),
      ).join(", ") || "All recent survey cycles";

    const requestTemplate =
      `TO: Facility Administrator / Medical Records Custodian - ${f.name} (CCN: ${f.ccn})\n` +
      `ADDRESS: ${f.address}, ${f.city}, ${f.state} ${f.zip}\n` +
      `SUBJECT: Request for Inspection Results & Plans of Correction Pursuant to 42 CFR 483.10(g)(11)\n\n` +
      `Pursuant to federal nursing home transparency regulations (42 CFR 483.10(g)(11)), please make available for immediate inspection and copying:\n` +
      `1. Complete CMS Form 2567 (Statement of Deficiencies and Plan of Correction) covering cited tags: ${citedTagsList}.\n` +
      `2. Daily posted nurse staffing sheets (PBJ / CMS-671) for the preceding 90-day period.\n` +
      `3. Current state licensure certificate and Long-Term Care Ombudsman contact posting.`;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin, bottom: 48 },
      theme: "grid",
      styles: {
        fontSize: 7.9,
        cellPadding: 8,
        fillColor: [250, 250, 253],
        textColor: [30, 32, 42],
        overflow: "linebreak",
      },
      body: [[requestTemplate]],
    });

    y = getLastY() + 18;

    // =======================================================================
    // PRO-ONLY SECTION 8: PRE-ADMISSION LEGAL PROTECTIONS CHECKLIST
    // =======================================================================
    ensureSpace(175);
    doc.setTextColor(46, 26, 107);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("8. 5 Federal Legal Protections Before Signing Admission Contracts", margin, y);
    y += 8;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin, bottom: 48 },
      theme: "grid",
      rowPageBreak: "avoid",
      headStyles: { fillColor: [243, 240, 255], textColor: [46, 26, 107], fontStyle: "bold" },
      styles: { fontSize: 7.9, cellPadding: 5, overflow: "linebreak" },
      columnStyles: {
        0: { cellWidth: 150, fontStyle: "bold" },
        1: { cellWidth: "auto" },
      },
      head: [["Federal Protection & Citation", "What Families Must Verify Before Signing"]],
      body: [
        [
          "Refuse Binding Arbitration\n(42 CFR § 483.70(n))",
          "Facilities CANNOT require you to sign a binding arbitration clause as a condition of admission. Cross out or decline arbitration clauses to preserve your right to a jury trial.",
        ],
        [
          "No Third-Party Guarantor\n(42 CFR § 483.15(a)(3))",
          "Federal law prohibits requiring family members to personally guarantee nursing home bills. Sign strictly as 'Responsible Party / Agent', never as personal financial guarantor.",
        ],
        [
          "48-Hour Baseline Care Plan\n(42 CFR § 483.21(a))",
          "Demand a written Baseline Care Plan within 48 hours of admission covering medications, fall precautions, dietary needs, and physician orders.",
        ],
        [
          "Discharge & Bed-Hold Notice\n(42 CFR § 483.15(c))",
          "A facility cannot evict a resident without 30 days' written notice, specific statutory grounds, and appeal instructions to the State Long-Term Care Ombudsman.",
        ],
        [
          "Unrestricted Visitation & Access\n(42 CFR § 483.10(f)(4))",
          "Immediate family and resident representatives have federal rights to immediate access, clinical record inspection within 24 hours, and independent medical opinions.",
        ],
      ],
    });

    y = getLastY() + 18;

    // =======================================================================
    // PRO-ONLY SECTION 9: CMS SCOPE & SEVERITY LEGAL REFERENCE LEGEND
    // =======================================================================
    ensureSpace(135);
    doc.setTextColor(46, 26, 107);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.text("9. CMS Scope & Severity Matrix Quick Reference (42 CFR 488.404)", margin, y);
    y += 7;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin, bottom: 48 },
      theme: "grid",
      headStyles: { fillColor: [46, 26, 107], textColor: [255, 255, 255], fontStyle: "bold" },
      styles: { fontSize: 7.5, cellPadding: 4.5 },
      head: [["Severity Tier", "Isolated", "Pattern", "Widespread", "Legal Threshold"]],
      body: [
        ["Level 4: Immediate Jeopardy", "Code J", "Code K", "Code L", "Serious injury, harm, impairment, or death"],
        ["Level 3: Actual Harm", "Code G", "Code H", "Code I", "Measurable physical/mental decline"],
        ["Level 2: Potential > Minimal Harm", "Code D", "Code E", "Code F", "Risk of harm without documented injury yet"],
        ["Level 1: Minimal Harm Potential", "Code A", "Code B", "Code C", "Minor procedural/administrative deficiency"],
      ],
    });
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin, bottom: 48 },
      theme: "striped",
      headStyles: { fillColor: [46, 26, 107], textColor: [255, 255, 255], fontStyle: "bold" },
      styles: { fontSize: 8, cellPadding: 5, overflow: "linebreak" },
      columnStyles: {
        0: { cellWidth: 66 },
        1: { cellWidth: 50 },
        2: { cellWidth: 115 },
        3: { cellWidth: "auto" },
      },
      head: [["Date", "F-Tag", "Category", "Finding Summary"]],
      body: visibleDeficiencies.length
        ? visibleDeficiencies.map((d) => [
            d.survey_date || "N/A",
            formatFTag(d.deficiency_tag),
            d.category || "General",
            d.description || "N/A",
          ])
        : [["N/A", "-", "No inspection violations reported", "-"]],
    });

    if (deficiencies.length > 1) {
      const finalY = getLastY() + 14;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.3);
      doc.setTextColor(46, 26, 107);
      doc.text(
        `[Locked in Free Edition: ${
          deficiencies.length - 1
        } more F-tag citations, 0-100 Risk Score, Recurring Pattern Table, Interview Questions & CMS-2567 Legal Request Template]`,
        margin,
        Math.min(finalY, pageHeight - 48),
      );
    }
  }

  // =========================================================================
  // 10. OFFICIAL FOOTER & PAGE NUMBERS ON EVERY PAGE
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(220, 222, 230);
    doc.line(margin, pageHeight - 34, pageWidth - margin, pageHeight - 34);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(115, 120, 135);
    doc.text(
      `CareAuditUSA.com  |  Verification ID: ${auditId}  |  Federal CMS Data (Not medical or legal advice)`,
      margin,
      pageHeight - 20,
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 20, { align: "right" });
  }

  const suffix = isPro ? "Pro-Legal-Dossier" : "Free-Summary";
  doc.save(`CareAuditUSA-${f.slug}-${suffix}.pdf`);
}