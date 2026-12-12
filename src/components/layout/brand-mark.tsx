import React from "react";

/**
 * Original HuquqLab emblemasi: ochiq kitob sahifasi va strukturalangan bilim xaritasi chiziqlari.
 * Hech qanday an'anaviy tarozi yoki bolg'acha klishelari ishlatilmagan.
 */
export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="32" height="32" rx="9" fill="#102A43" />
      <path
        d="M10 11.5C10 10.67 10.67 10 11.5 10H16.5C17.33 10 18 10.67 18 11.5V25.5C18 25.5 15.5 24 11.5 24C10.67 24 10 23.33 10 22.5V11.5Z"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M26 11.5C26 10.67 25.33 10 24.5 10H19.5C18.67 10 18 10.67 18 11.5V25.5C18 25.5 20.5 24 24.5 24C25.33 24 26 23.33 26 22.5V11.5Z"
        stroke="#D6A84F"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="22" cy="15.5" r="1.4" fill="#D6A84F" />
    </svg>
  );
}
