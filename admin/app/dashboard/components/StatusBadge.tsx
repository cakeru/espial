type AnyStatus = string;

const STYLE: Record<string, string> = {
  approved: "bg-tertiary-container text-on-tertiary-container",
  active: "bg-tertiary-container text-on-tertiary-container",
  confirmed: "bg-tertiary-container text-on-tertiary-container",
  completed: "bg-surface-container-highest text-on-surface-variant",
  pending: "bg-secondary-container text-on-secondary-container",
  suspended: "bg-error/10 text-error",
  rejected: "bg-error/10 text-error",
  cancelled: "bg-error/10 text-error",
};

const LABEL: Record<string, string> = {
  approved: "Approved",
  active: "Active",
  confirmed: "Confirmed",
  completed: "Completed",
  pending: "Pending",
  suspended: "Suspended",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

export default function StatusBadge({ status }: { status: AnyStatus }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-label font-bold ${STYLE[status] ?? "bg-surface-container text-on-surface-variant"}`}>
      {LABEL[status] ?? status}
    </span>
  );
}
