import ReportsList from '@/components/reports/ReportsList';

/** Read-only meeting reports for teammates (developers). Customer contact details are masked by the API. */
export default function TeamReportsPage() {
  return <ReportsList scope="team" />;
}
