import React from "react";

export function AwsCubeLogo({ className = "w-7 h-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* AWS-style 3D cube mark */}
      <path
        d="M18 1.5L29 7.2V18.8L18 22.5L7 18.8V7.2L18 1.5Z"
        stroke="#FFFFFF"
        strokeWidth="1.6"
        strokeLinejoin="round"
        fill="#232F3E"
      />
      <path
        d="M7 7.2L18 12.6L29 7.2"
        stroke="#FF9900"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18 12.6V22.5"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M11.5 15.2C14.8 17.5 21.2 17.5 24.5 15.2"
        stroke="#FF9900"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Route53BadgeIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="6" fill="#8C4FFF" />
      <path
        d="M16 5L25 9.8V22.2L16 27L7 22.2V9.8L16 5Z"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="3" fill="#FFFFFF" />
      <path
        d="M16 10V13M16 19V22M10.5 13L13.3 14.5M18.7 17.5L21.5 19M21.5 13L18.7 14.5M13.3 17.5L10.5 19"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
