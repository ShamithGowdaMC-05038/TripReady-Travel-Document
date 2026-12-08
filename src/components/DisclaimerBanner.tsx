import { ShieldAlert } from 'lucide-react';

interface DisclaimerBannerProps {
  compact?: boolean;
}

export function DisclaimerBanner({ compact = false }: DisclaimerBannerProps) {
  return (
    <div
      role="note"
      className={`flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/80 text-slate-600 ${
        compact ? 'px-3.5 py-2.5 text-xs' : 'px-4 py-3.5 text-xs sm:text-sm'
      }`}
    >
      <ShieldAlert className="w-4 h-4 text-[#173B67] shrink-0 mt-0.5" aria-hidden="true" />
      <p className="leading-relaxed">
        <span className="font-semibold text-slate-800">Planning Disclaimer: </span>
        Suggested checklists and a 100% readiness score are organizational aids only and do not
        guarantee visa approval, airline boarding, immigration eligibility, or legal entry into any
        country. Always verify official entry, passport validity, and health requirements directly
        with government authorities and your carrier.
      </p>
    </div>
  );
}
