import React from "react";

export function AwsTopBarLogo({
  className = "h-[22px] w-auto shrink-0 block",
  darkText = false,
}: {
  className?: string;
  darkText?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 64 38"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="AWS"
    >
      <text
        x="2"
        y="22"
        fill={darkText ? "#000716" : "#FFFFFF"}
        fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
        fontSize="24"
        fontWeight="800"
        letterSpacing="-0.8"
      >
        aws
      </text>
      <path
        d="M5.5 27.5C16.5 34.8 36.5 35.4 51.5 28.2"
        stroke="#FF9900"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M47.5 25.6L53.8 27.1L51.2 33.1"
        stroke="#FF9900"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WaffleIcon({
  className = "w-4 h-4 shrink-0 block",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="1.5" y="1.5" width="3" height="3" rx="0.5" />
      <rect x="6.5" y="1.5" width="3" height="3" rx="0.5" />
      <rect x="11.5" y="1.5" width="3" height="3" rx="0.5" />
      <rect x="1.5" y="6.5" width="3" height="3" rx="0.5" />
      <rect x="6.5" y="6.5" width="3" height="3" rx="0.5" />
      <rect x="11.5" y="6.5" width="3" height="3" rx="0.5" />
      <rect x="1.5" y="11.5" width="3" height="3" rx="0.5" />
      <rect x="6.5" y="11.5" width="3" height="3" rx="0.5" />
      <rect x="11.5" y="11.5" width="3" height="3" rx="0.5" />
    </svg>
  );
}

export function Route53BadgeIcon({
  className = "w-6 h-6 shrink-0 block",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="6" fill="#8C4FFF" />
      <circle cx="16" cy="16" r="2.7" fill="#FFFFFF" />
      <circle cx="16" cy="8" r="2.2" fill="#FFFFFF" />
      <circle cx="9" cy="21" r="2.2" fill="#FFFFFF" />
      <circle cx="23" cy="21" r="2.2" fill="#FFFFFF" />
      <path
        d="M16 10.2V13.3M14 17.5L10.8 19.6M18 17.5L21.2 19.6"
        stroke="#FFFFFF"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}
