import type { SVGProps } from "react";

// Exact, static presentation glyphs from the Fable prototype. No prototype behavior.
const glyphs = {
  search: {
    size: 18,
    props: {
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2",
      strokeLinecap: "round",
    } as SVGProps<SVGSVGElement>,
    drawing: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </>
    ),
  },
  plus: {
    size: 18,
    props: {
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.4",
      strokeLinecap: "round",
    } as SVGProps<SVGSVGElement>,
    drawing: (
      <>
        <path d="M12 5v14M5 12h14" />
      </>
    ),
  },
  refresh: {
    size: 18,
    props: {
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2",
      strokeLinecap: "round",
      strokeLinejoin: "round",
    } as SVGProps<SVGSVGElement>,
    drawing: (
      <>
        <path d="M21 12a9 9 0 1 1-2.6-6.4" />
        <path d="M21 3v6h-6" />
      </>
    ),
  },
  spark: {
    size: 18,
    props: {
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2",
      strokeLinecap: "round",
      strokeLinejoin: "round",
    } as SVGProps<SVGSVGElement>,
    drawing: (
      <>
        <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
        <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
      </>
    ),
  },
  list: {
    size: 18,
    props: {
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.2",
      strokeLinecap: "round",
    } as SVGProps<SVGSVGElement>,
    drawing: (
      <>
        <path d="M4 6h16M4 12h16M4 18h10" />
      </>
    ),
  },
  gear: {
    size: 18,
    props: {
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2",
      strokeLinecap: "round",
      strokeLinejoin: "round",
    } as SVGProps<SVGSVGElement>,
    drawing: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
      </>
    ),
  },
  dots: {
    size: 18,
    props: { fill: "currentColor" } as SVGProps<SVGSVGElement>,
    drawing: (
      <>
        <circle cx="5" cy="12" r="2" />
        <circle cx="12" cy="12" r="2" />
        <circle cx="19" cy="12" r="2" />
      </>
    ),
  },
  play: {
    size: 14,
    props: { fill: "currentColor" } as SVGProps<SVGSVGElement>,
    drawing: (
      <>
        <path d="M7 5v14l11-7z" />
      </>
    ),
  },
  star: {
    size: 14,
    props: {
      fill: "currentColor",
      style: { color: "#D97706" },
    } as SVGProps<SVGSVGElement>,
    drawing: (
      <>
        <path d="m12 2 3 6.6 7 .9-5.1 4.9 1.3 7.1L12 18l-6.2 3.5 1.3-7.1L2 9.5l7-.9z" />
      </>
    ),
  },
  check: {
    size: 14,
    props: {
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "3",
      strokeLinecap: "round",
      strokeLinejoin: "round",
    } as SVGProps<SVGSVGElement>,
    drawing: (
      <>
        <path d="m5 12 5 5L20 7" />
      </>
    ),
  },
  chevR: {
    size: 14,
    props: {
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.4",
      strokeLinecap: "round",
      strokeLinejoin: "round",
    } as SVGProps<SVGSVGElement>,
    drawing: (
      <>
        <path d="m9 6 6 6-6 6" />
      </>
    ),
  },
  chevL: {
    size: 14,
    props: {
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.4",
      strokeLinecap: "round",
      strokeLinejoin: "round",
    } as SVGProps<SVGSVGElement>,
    drawing: (
      <>
        <path d="m15 6-6 6 6 6" />
      </>
    ),
  },
  cal: {
    size: 14,
    props: {
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2",
    } as SVGProps<SVGSVGElement>,
    drawing: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </>
    ),
  },
  logo: {
    size: 18,
    props: {
      fill: "none",
      stroke: "#fff",
      strokeWidth: "2.2",
      strokeLinecap: "round",
      strokeLinejoin: "round",
    } as SVGProps<SVGSVGElement>,
    drawing: (
      <>
        <rect x="3" y="5" width="18" height="13" rx="2" />
        <path d="M9 9.5v4l4-2z" fill="#fff" />
        <path d="M8 21h8" />
      </>
    ),
  },
};

export default function FableIcon({
  name,
  size,
  className,
}: {
  name: keyof typeof glyphs;
  size?: number;
  className?: string;
}) {
  const glyph = glyphs[name];
  return (
    <svg
      width={size ?? glyph.size}
      height={size ?? glyph.size}
      viewBox="0 0 24 24"
      {...glyph.props}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {glyph.drawing}
    </svg>
  );
}
