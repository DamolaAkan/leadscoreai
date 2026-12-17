import type { Metadata } from "next";
import QASurvey from "./QASurvey";
import { QA_COPY } from "@/lib/qa-survey";

export const metadata: Metadata = {
  title: { absolute: `${QA_COPY.headline} | LeadScoreAI` },
  description: QA_COPY.sub,
  openGraph: {
    title: QA_COPY.headline,
    description: QA_COPY.sub,
    url: "https://app.leadscoreai.com/qa-survey",
    type: "website",
  },
  twitter: { card: "summary", title: QA_COPY.headline, description: QA_COPY.sub },
};

export default function QASurveyPage() {
  return <QASurvey />;
}
