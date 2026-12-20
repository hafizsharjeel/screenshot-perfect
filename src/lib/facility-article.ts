import { money, number } from "@/lib/care-data";

interface FacilityRecord {
  name: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  phone?: string | null;
  beds?: number | null;
  ownership_type?: string | null;
  ccn?: string | null;
  updated_at?: string | null;
  abuse_icon?: boolean | null;
  changed_ownership_last_12m?: boolean | null;
  overall_rating?: number | null;
  health_inspection_rating?: number | null;
  staffing_rating?: number | null;
  quality_measure_rating?: number | null;
  rn_hours_per_resident_day?: number | null;
  total_nurse_hours_per_day?: number | null;
  weekend_nurse_hours_per_day?: number | null;
  nurse_turnover_pct?: number | null;
  total_fines_amount?: number | null;
  total_fines_count?: number | null;
}

interface PenaltyRecord {
  penalty_type?: string | null;
  penalty_date?: string | null;
  fine_amount?: number | null;
}

interface DeficiencyRecord {
  survey_date?: string | null;
  deficiency_tag?: string | null;
  scope_severity?: string | null;
  category?: string | null;
  description?: string | null;
}

export interface ArticleSection {
  heading: string;
  paragraphs: string[];
}

export interface ArticleFaq {
  question: string;
  answer: string;
}

export interface GeneratedFacilityArticle {
  title: string;
  sections: ArticleSection[];
  faqs: ArticleFaq[];
}

function cleanFTag(raw?: string | null): string {
  const clean = (raw || "").trim().replace(/^F-?/i, "").replace(/-+$/g, "").trim();
  return clean ? `F-${clean}` : "";
}

function describeRating(value: number | null | undefined, label: string): string {
  if (value == null || value === 0) {
    return `${label} has not yet been assigned a numeric CMS star rating in the latest federal snapshot.`;
  }
  if (value >= 5) {
    return `${label} holds a 5 out of 5 star score, placing it well above average among Medicare-certified nursing homes nationwide.`;
  }
  if (value === 4) {
    return `${label} holds a 4 out of 5 star score, which reflects above-average performance compared to peer facilities.`;
  }
  if (value === 3) {
    return `${label} holds a 3 out of 5 star score, indicating average performance that sits near the middle of federal benchmarks.`;
  }
  if (value === 2) {
    return `${label} holds a 2 out of 5 star score, which is below average and worth discussing carefully during a facility tour.`;
  }
  return `${label} holds a 1 out of 5 star score, meaning performance falls much below federal averages and families should review the underlying details closely.`;
}

function isSevereScope(scope?: string | null): boolean {
  return ["G", "H", "I", "J", "K", "L"].includes((scope || "").trim().toUpperCase());
}

export function buildFacilityArticle(
  f: FacilityRecord,
  penalties: PenaltyRecord[],
  deficiencies: DeficiencyRecord[],
): GeneratedFacilityArticle {
  const cityState = [f.city, f.state].filter(Boolean).join(", ");
  const locationText = cityState ? ` in ${cityState}` : "";
  const bedsText = f.beds ? `${number(f.beds)} certified beds` : "an unreported number of beds";
  const ownerText = f.ownership_type ? f.ownership_type.toLowerCase() : "unreported ownership";
  const overall = f.overall_rating ?? null;
  const inspection = f.health_inspection_rating ?? null;
  const finesTotal = Number(f.total_fines_amount) || 0;
  const finesCount = Number(f.total_fines_count) || penalties.length;
  const severeCitations = deficiencies.filter((d) => isSevereScope(d.scope_severity));
  const rn = f.rn_hours_per_resident_day;
  const totalNurse = f.total_nurse_hours_per_day;
  const weekendNurse = f.weekend_nurse_hours_per_day;
  const turnover = f.nurse_turnover_pct;

  // 1. Overview & Quality Ratings
  const overviewParagraphs: string[] = [
    `${f.name} is a Medicare-certified skilled nursing facility located${locationText}${f.address ? ` at ${f.address}` : ""}. According to federal CMS Care Compare records, the building operates with ${bedsText} under ${ownerText} management and carries CMS Certification Number (CCN) ${f.ccn || "on file"}. For families comparing long-term care or short-term rehabilitation options${locationText}, reviewing public inspection, staffing, and penalty records helps turn a stressful admission decision into an informed one.`,
    overall != null
      ? `In the current federal dataset, ${f.name} carries an Overall rating of ${overall} out of 5 stars. ${describeRating(overall, "Its Overall CMS rating")} ${describeRating(inspection, "Its Health Inspection score")}`
      : `An Overall CMS star rating is not currently published for ${f.name} in this snapshot. When a star rating is missing, families should rely even more heavily on direct staffing hours, recent inspection findings, and an unannounced visit before making a placement decision.`,
  ];

  if (f.abuse_icon) {
    overviewParagraphs.push(
      `Important notice: federal records flag ${f.name} with an active CMS abuse alert icon. This alert indicates that state inspectors previously cited the building for resident abuse, neglect, or exploitation within the federal reporting window. Families should read the exact inspection descriptions below and speak directly with leadership before considering admission.`,
    );
  }

  if (f.changed_ownership_last_12m) {
    overviewParagraphs.push(
      `Federal records also indicate that ${f.name} changed ownership within the past 12 months. Because star ratings and historical inspection scores can lag behind new management practices, families should ask whether the Administrator, Director of Nursing, and weekend staffing ratios have changed since the transition.`,
    );
  }

  // 2. Staffing & Turnover Analysis
  const staffingParagraphs: string[] = [];
  if (totalNurse != null || rn != null) {
    const rnSentence =
      rn != null
        ? `Registered Nurses (RNs) provide an average of ${number(rn)} hours per resident per day. ${
            rn >= 0.75
              ? "That level of RN coverage is strong and helps staff detect infections, medication issues, and subtle changes in health early."
              : "Because RN oversight is critical for clinical safety, families may want to ask how RN hours are split across day, evening, and overnight shifts."
          }`
        : `RN hours per resident per day are not reported in the current payroll snapshot for ${f.name}.`;

    const totalSentence =
      totalNurse != null
        ? `Combining RNs, LPNs, and certified nursing assistants (CNAs), total direct nursing time averages ${number(totalNurse)} hours per resident per day.`
        : `Total combined nurse hours per resident per day are not listed in this snapshot.`;

    staffingParagraphs.push(`${totalSentence} ${rnSentence}`);
  } else {
    staffingParagraphs.push(
      `Detailed daily nurse staffing hours are not currently populated for ${f.name}. During any tour or phone call, ask the admissions office for their posted daily staffing sheet showing actual nurse and aide ratios on every shift.`,
    );
  }

  if (weekendNurse != null && totalNurse != null) {
    const diff = totalNurse - weekendNurse;
    staffingParagraphs.push(
      diff > 0.7
        ? `On weekends, total nursing coverage drops to ${number(weekendNurse)} hours per resident per day, which is noticeably lower than the overall daily average of ${number(totalNurse)} hours. A steep weekend dip is a common warning sign for delayed call light response, missed showers, and rushed meals on Saturdays and Sundays, so stopping by for a weekend visit is strongly recommended.`
        : `On weekends, ${f.name} reports ${number(weekendNurse)} nurse hours per resident per day, staying reasonably consistent with the overall daily average of ${number(totalNurse)} hours. Steady weekend coverage helps residents receive reliable care throughout the entire week rather than only during weekday office hours.`,
    );
  } else if (weekendNurse == null) {
    staffingParagraphs.push(
      `Weekend nurse hours are not reported in this federal snapshot for ${f.name}. Whenever weekend payroll figures are unavailable, visiting unannounced on a Saturday or Sunday afternoon is the most dependable way to verify that call lights are answered promptly and dining rooms remain well supported.`,
    );
  }

  if (turnover != null) {
    staffingParagraphs.push(
      turnover <= 35
        ? `Annual nurse turnover at ${f.name} is ${number(turnover)}%, which is notably low compared to many skilled nursing facilities nationwide. Lower turnover usually means familiar caregivers stay long enough to learn each resident's daily habits, mobility limits, and subtle warning signs.`
        : turnover <= 50
          ? `Annual nurse turnover at ${f.name} sits at ${number(turnover)}%. While moderate turnover is common across long-term care, families should ask how the building retains experienced aides and whether temporary agency staff are used to cover open shifts.`
          : `Annual nurse turnover at ${f.name} is ${number(turnover)}%, which is high. When more than half of the nursing team turns over in a single year, continuity of care can suffer and new staff spend more time learning basic routines. Ask management what concrete steps are being taken to stabilize the workforce.`,
    );
  }

  // 3. Federal Fines & Enforcement
  const finesParagraphs: string[] = [];
  if (finesTotal === 0) {
    finesParagraphs.push(
      `According to the current CMS enforcement record, ${f.name} reports $0 in total federal civil money penalties and no payment denials listed in this snapshot. Avoiding federal financial penalties is a positive sign, though families should still review the individual inspection findings and staffing metrics to get the full picture of everyday care quality.`,
    );
  } else {
    const latestPenalty = penalties[0];
    finesParagraphs.push(
      `Federal records show that ${f.name} has received ${money(finesTotal)} in total civil money penalties across ${finesCount} reported enforcement action${finesCount === 1 ? "" : "s"}.${
        latestPenalty?.penalty_date
          ? ` The most recent listed penalty is dated ${latestPenalty.penalty_date}${latestPenalty.penalty_type ? ` (${latestPenalty.penalty_type})` : ""}.`
          : ""
      } Financial penalties are issued when inspectors find serious, repeated, or uncorrected safety violations, so families should match each fine date against the inspection findings below and ask leadership what corrective steps are now in place.`,
    );
  }

  // 4. Inspection Violations Summary
  const categories = Array.from(
    new Set(deficiencies.map((d) => (d.category || "").trim()).filter(Boolean)),
  );
  const topTags = Array.from(
    new Set(deficiencies.map((d) => cleanFTag(d.deficiency_tag)).filter(Boolean)),
  ).slice(0, 5);

  const inspectionParagraphs: string[] = [];
  if (deficiencies.length === 0) {
    inspectionParagraphs.push(
      `There are no inspection deficiencies currently listed in this data snapshot for ${f.name}. Even with a clean public citation list, families should always confirm recent state survey dates and tour the building in person during mealtime or late afternoon hours.`,
    );
  } else {
    const topCategoryText = categories.slice(0, 4).join(", ");
    inspectionParagraphs.push(
      `${f.name} has ${deficiencies.length} inspection finding${deficiencies.length === 1 ? "" : "s"} recorded in this federal report${topCategoryText ? `, covering areas such as ${topCategoryText}` : ""}.${
        topTags.length ? ` Notable federal citation codes on file include ${topTags.join(", ")}.` : ""
      } Not every inspection tag carries the same risk, so pay close attention to both the written description and the scope and severity letter assigned by state surveyors.`,
    );

    if (severeCitations.length > 0) {
      inspectionParagraphs.push(
        `Notably, ${severeCitations.length} of the listed citation${severeCitations.length === 1 ? " is" : "s are"} scored at scope and severity level G through L, which indicates actual harm or immediate jeopardy to resident safety. Bring those specific survey dates to your care or admissions meeting and ask how leadership audits staff to prevent a repeat event.`,
      );
    } else {
      inspectionParagraphs.push(
        `None of the listed citations in this snapshot are scored at the highest actual harm or immediate jeopardy tiers (G through L). Still, reading the inspector summaries helps families spot everyday patterns around hygiene, documentation, resident rights, or kitchen safety before move-in day.`,
      );
    }
  }

  // 5. Practical Next Steps for Families
  const nextStepsParagraphs: string[] = [
    `Numbers on a public report give families an objective starting point, and a thoughtful walkthrough confirms what daily life feels like inside ${f.name}. When visiting, take note of whether call lights are answered promptly, whether residents appear cleanly dressed and hydrated, and whether staff greet residents warmly by name. If you are reviewing the facility for short-term rehabilitation after a hospital stay, confirm therapy schedules and verify that the ordering physicians overseeing your loved one's care are actively enrolled in Medicare PECOS.`,
  ];

  const faqs: ArticleFaq[] = [
    {
      question: `What is the CMS Overall rating for ${f.name}?`,
      answer:
        overall != null
          ? `${f.name} currently holds a ${overall} out of 5 star Overall rating in CMS Care Compare data, alongside a ${inspection ?? "not reported"} star Health Inspection rating and ${f.staffing_rating ?? "not reported"} star Staffing rating.`
          : `CMS has not yet published a numeric Overall star rating for ${f.name} in the current snapshot.`,
    },
    {
      question: `Does ${f.name} have any federal fines or penalties?`,
      answer:
        finesTotal === 0
          ? `No. Current federal records show $0 in total civil money penalties reported for ${f.name}.`
          : `Yes. Current federal records list ${money(finesTotal)} in total federal fines across ${finesCount} reported penalty action${finesCount === 1 ? "" : "s"} for ${f.name}.`,
    },
    {
      question: `What are the nurse staffing and turnover numbers at ${f.name}?`,
      answer:
        totalNurse != null || turnover != null
          ? `${f.name} reports ${totalNurse != null ? `${number(totalNurse)} total nurse hours per resident per day` : "unreported total nurse hours"}, ${rn != null ? `${number(rn)} RN hours per resident per day` : "unreported RN hours"}, and ${turnover != null ? `${number(turnover)}% annual nurse turnover` : "unreported annual turnover"}.`
          : `Detailed staffing hours and turnover percentages are not currently available in the federal payroll snapshot for ${f.name}.`,
    },
    {
      question: `How many inspection violations are listed for ${f.name}?`,
      answer: `There are currently ${deficiencies.length} inspection finding${deficiencies.length === 1 ? "" : "s"} listed for ${f.name}${severeCitations.length > 0 ? `, including ${severeCitations.length} citation(s) scored at actual harm or immediate jeopardy severity (G through L)` : ", with no citations scored at severity levels G through L in this snapshot"}.`,
    },
  ];

  return {
    title: `Safety & Care Quality Analysis for ${f.name}`,
    sections: [
      { heading: "Facility Overview & CMS Quality Profile", paragraphs: overviewParagraphs },
      { heading: "Staffing Levels & Workforce Stability", paragraphs: staffingParagraphs },
      { heading: "Federal Fines & Enforcement Record", paragraphs: finesParagraphs },
      { heading: "Inspection Violations Breakdown", paragraphs: inspectionParagraphs },
      { heading: "What Families Should Check Before Admission", paragraphs: nextStepsParagraphs },
    ],
    faqs,
  };
}