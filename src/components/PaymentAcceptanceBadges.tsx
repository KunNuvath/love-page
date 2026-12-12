import React from "react";

interface PaymentAcceptanceBadgesProps {
  compact?: boolean;
  className?: string;
}

/**
 * ABA PayWay-compliant "We Accept" payment method badge strip.
 * Used in the site footer and inside the checkout modal.
 */
export default function PaymentAcceptanceBadges({
  compact = false,
  className = "",
}: PaymentAcceptanceBadgesProps) {
  const pillClass = compact
    ? "h-6 px-2 rounded-md bg-white border border-black/10 shadow-[0_1px_2px_rgba(0,0,0,0.05)] inline-flex items-center justify-center shrink-0 select-none"
    : "h-8 px-2.5 rounded-lg bg-white border border-[#e3d5c3] shadow-[0_1px_2px_rgba(43,31,26,0.06)] inline-flex items-center justify-center shrink-0 select-none";

  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-2 ${className}`}
      aria-label="Accepted payment methods: ABA PAY, KHQR, Visa, Mastercard, JCB, UnionPay"
    >
      <span
        className={
          compact
            ? "text-[10px] font-bold uppercase tracking-wider text-[#1d2742]/70 mr-0.5"
            : "text-[11px] font-bold uppercase tracking-wider text-[#6e5c50] mr-1"
        }
      >
        We Accept:
      </span>

      {/* ABA PAY */}
      <span className={pillClass} title="ABA PAY">
        <span className="inline-flex items-center gap-0.5 font-extrabold tracking-tight leading-none">
          <span className={`${compact ? "text-[10px]" : "text-[11.5px]"} text-[#005f87]`}>
            ABA
          </span>
          <span
            className={`${compact ? "text-[9px] px-1 py-0.5" : "text-[10px] px-1.5 py-0.5"} rounded bg-[#e31e24] text-white font-bold ml-0.5`}
          >
            PAY
          </span>
        </span>
      </span>

      {/* KHQR */}
      <span
        className={`${compact ? "h-6 px-2 rounded-md" : "h-8 px-2.5 rounded-lg"} bg-[#e1232e] text-white border border-[#c41b25] shadow-[0_1px_2px_rgba(0,0,0,0.08)] inline-flex items-center justify-center shrink-0 select-none`}
        title="KHQR"
      >
        <span
          className={`${compact ? "text-[10px]" : "text-[11.5px]"} font-black tracking-wider leading-none`}
        >
          KHQR
        </span>
      </span>

      {/* VISA */}
      <span className={pillClass} title="Visa">
        <svg
          viewBox="0 0 48 16"
          className={compact ? "h-3 w-auto" : "h-3.5 w-auto"}
          aria-hidden="true"
        >
          <text
            x="24"
            y="13"
            textAnchor="middle"
            fill="#1434CB"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="900"
            fontStyle="italic"
            fontSize="14"
            letterSpacing="-0.5"
          >
            VISA
          </text>
        </svg>
      </span>

      {/* Mastercard */}
      <span className={pillClass} title="Mastercard">
        <svg
          viewBox="0 0 36 22"
          className={compact ? "h-3.5 w-auto" : "h-4 w-auto"}
          aria-hidden="true"
        >
          <circle cx="13" cy="11" r="8" fill="#EB001B" />
          <circle cx="23" cy="11" r="8" fill="#F79E1B" fillOpacity="0.92" />
        </svg>
      </span>

      {/* JCB */}
      <span className={pillClass} title="JCB">
        <span className="inline-flex items-center gap-[1px] font-black leading-none">
          <span
            className={`${compact ? "text-[8.5px] px-0.5 py-0.5" : "text-[9.5px] px-1 py-0.5"} rounded-sm bg-[#0E4C96] text-white`}
          >
            J
          </span>
          <span
            className={`${compact ? "text-[8.5px] px-0.5 py-0.5" : "text-[9.5px] px-1 py-0.5"} rounded-sm bg-[#CC0000] text-white`}
          >
            C
          </span>
          <span
            className={`${compact ? "text-[8.5px] px-0.5 py-0.5" : "text-[9.5px] px-1 py-0.5"} rounded-sm bg-[#007B40] text-white`}
          >
            B
          </span>
        </span>
      </span>

      {/* UnionPay */}
      <span className={pillClass} title="UnionPay">
        <span className="inline-flex items-center gap-1 leading-none">
          <span className="inline-flex h-3 w-4 overflow-hidden rounded-[2px]">
            <span className="w-1/3 bg-[#E21836]" />
            <span className="w-1/3 bg-[#00447C]" />
            <span className="w-1/3 bg-[#007B84]" />
          </span>
          <span
            className={`${compact ? "text-[9px]" : "text-[10px]"} font-bold text-[#1d2742] tracking-tight`}
          >
            UnionPay
          </span>
        </span>
      </span>
    </div>
  );
}
