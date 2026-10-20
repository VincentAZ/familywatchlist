"use client";
/* Argon's reference glyphs are from lucide-react 1.59.0. Keep this presentation
   snapshot local so other layouts and shared screens retain their existing set.
   ISC and derived Feather MIT notices: ../../licenses/lucide-argon.txt. */
import { forwardRef } from "react";
import {
  createLucideIcon,
  type IconNode,
  type LucideIcon,
  type LucideProps,
  Bookmark as OriginalBookmark,
  Calendar as OriginalCalendar,
  CheckCircle2 as OriginalCheckCircle2,
  Clapperboard as OriginalClapperboard,
  Compass as OriginalCompass,
  Edit3 as OriginalEdit3,
  Heart as OriginalHeart,
  List as OriginalList,
  LogOut as OriginalLogOut,
  Menu as OriginalMenu,
  Moon as OriginalMoon,
  Play as OriginalPlay,
  Search as OriginalSearch,
  Settings as OriginalSettings,
  Sparkles as OriginalSparkles,
  ThumbsDown as OriginalThumbsDown,
  ThumbsUp as OriginalThumbsUp,
  Trash2 as OriginalTrash2,
  Tv as OriginalTv,
  Users as OriginalUsers,
} from "lucide-react";
import { useAppearance } from "@/components/AppearanceProvider";

function referenceIcon(name: string, Original: LucideIcon, nodes: IconNode) {
  const Argon = createLucideIcon(name, nodes);
  const Reference = forwardRef<SVGSVGElement, LucideProps>((props, ref) => {
    const { appearance } = useAppearance();
    const Icon = appearance.layout === "board" ? Argon : Original;
    return <Icon {...props} ref={ref} />;
  });
  Reference.displayName = name;
  return Reference;
}

export const Bookmark = referenceIcon("Bookmark", OriginalBookmark, [
  [
    "path",
    {
      "d": "M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z",
      "key": "oz39mx"
    }
  ]
]);

export const Calendar = referenceIcon("Calendar", OriginalCalendar, [
  [
    "path",
    {
      "d": "M8 2v3",
      "key": "1ioesn"
    }
  ],
  [
    "path",
    {
      "d": "M16 2v3",
      "key": "otl347"
    }
  ],
  [
    "rect",
    {
      "x": "3",
      "y": "3",
      "width": "18",
      "height": "18",
      "rx": "2",
      "key": "h1oib"
    }
  ],
  [
    "path",
    {
      "d": "M3 9h18",
      "key": "1pudct"
    }
  ]
]);

export const CheckCircle2 = referenceIcon("CheckCircle2", OriginalCheckCircle2, [
  [
    "circle",
    {
      "cx": "12",
      "cy": "12",
      "r": "10",
      "key": "1mglay"
    }
  ],
  [
    "path",
    {
      "d": "m16 9-5.5 5.5L8 12",
      "key": "xofnsj"
    }
  ]
]);

export const Clapperboard = referenceIcon("Clapperboard", OriginalClapperboard, [
  [
    "path",
    {
      "d": "m12.296 3.464 3.02 3.956",
      "key": "qash78"
    }
  ],
  [
    "path",
    {
      "d": "M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z",
      "key": "1h7j8b"
    }
  ],
  [
    "path",
    {
      "d": "M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
      "key": "4lm6w1"
    }
  ],
  [
    "path",
    {
      "d": "m6.18 5.276 3.1 3.899",
      "key": "zjj9t3"
    }
  ]
]);

export const Compass = referenceIcon("Compass", OriginalCompass, [
  [
    "circle",
    {
      "cx": "12",
      "cy": "12",
      "r": "10",
      "key": "1mglay"
    }
  ],
  [
    "path",
    {
      "d": "m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z",
      "key": "9ktpf1"
    }
  ]
]);

export const Edit3 = referenceIcon("Edit3", OriginalEdit3, [
  [
    "path",
    {
      "d": "M13 21h8",
      "key": "1jsn5i"
    }
  ],
  [
    "path",
    {
      "d": "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z",
      "key": "1a8usu"
    }
  ]
]);

export const Heart = referenceIcon("Heart", OriginalHeart, [
  [
    "path",
    {
      "d": "M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5",
      "key": "mvr1a0"
    }
  ]
]);

export const List = referenceIcon("List", OriginalList, [
  [
    "path",
    {
      "d": "M3 5h.01",
      "key": "18ugdj"
    }
  ],
  [
    "path",
    {
      "d": "M3 12h.01",
      "key": "nlz23k"
    }
  ],
  [
    "path",
    {
      "d": "M3 19h.01",
      "key": "noohij"
    }
  ],
  [
    "path",
    {
      "d": "M8 5h13",
      "key": "1pao27"
    }
  ],
  [
    "path",
    {
      "d": "M8 12h13",
      "key": "1za7za"
    }
  ],
  [
    "path",
    {
      "d": "M8 19h13",
      "key": "m83p4d"
    }
  ]
]);

export const LogOut = referenceIcon("LogOut", OriginalLogOut, [
  [
    "path",
    {
      "d": "m16 17 5-5-5-5",
      "key": "1bji2h"
    }
  ],
  [
    "path",
    {
      "d": "M21 12H9",
      "key": "dn1m92"
    }
  ],
  [
    "path",
    {
      "d": "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4",
      "key": "1uf3rs"
    }
  ]
]);

export const Menu = referenceIcon("Menu", OriginalMenu, [
  [
    "path",
    {
      "d": "M4 5h16",
      "key": "1tepv9"
    }
  ],
  [
    "path",
    {
      "d": "M4 12h16",
      "key": "1lakjw"
    }
  ],
  [
    "path",
    {
      "d": "M4 19h16",
      "key": "1djgab"
    }
  ]
]);

export const Moon = referenceIcon("Moon", OriginalMoon, [
  [
    "path",
    {
      "d": "M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401",
      "key": "kfwtm"
    }
  ]
]);

export const Play = referenceIcon("Play", OriginalPlay, [
  [
    "path",
    {
      "d": "M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z",
      "key": "10ikf1"
    }
  ]
]);

export const Search = referenceIcon("Search", OriginalSearch, [
  [
    "path",
    {
      "d": "m21 21-4.34-4.34",
      "key": "14j7rj"
    }
  ],
  [
    "circle",
    {
      "cx": "11",
      "cy": "11",
      "r": "8",
      "key": "4ej97u"
    }
  ]
]);

export const Settings = referenceIcon("Settings", OriginalSettings, [
  [
    "path",
    {
      "d": "M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915",
      "key": "1i5ecw"
    }
  ],
  [
    "circle",
    {
      "cx": "12",
      "cy": "12",
      "r": "3",
      "key": "1v7zrd"
    }
  ]
]);

export const Sparkles = referenceIcon("Sparkles", OriginalSparkles, [
  [
    "path",
    {
      "d": "M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z",
      "key": "1s2grr"
    }
  ],
  [
    "path",
    {
      "d": "M20 2v4",
      "key": "1rf3ol"
    }
  ],
  [
    "path",
    {
      "d": "M22 4h-4",
      "key": "gwowj6"
    }
  ],
  [
    "circle",
    {
      "cx": "4",
      "cy": "20",
      "r": "2",
      "key": "6kqj1y"
    }
  ]
]);

export const ThumbsDown = referenceIcon("ThumbsDown", OriginalThumbsDown, [
  [
    "path",
    {
      "d": "M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z",
      "key": "m61m77"
    }
  ],
  [
    "path",
    {
      "d": "M17 14V2",
      "key": "8ymqnk"
    }
  ]
]);

export const ThumbsUp = referenceIcon("ThumbsUp", OriginalThumbsUp, [
  [
    "path",
    {
      "d": "M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z",
      "key": "emmmcr"
    }
  ],
  [
    "path",
    {
      "d": "M7 10v12",
      "key": "1qc93n"
    }
  ]
]);

export const Trash2 = referenceIcon("Trash2", OriginalTrash2, [
  [
    "path",
    {
      "d": "M10 11v6",
      "key": "nco0om"
    }
  ],
  [
    "path",
    {
      "d": "M14 11v6",
      "key": "outv1u"
    }
  ],
  [
    "path",
    {
      "d": "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6",
      "key": "miytrc"
    }
  ],
  [
    "path",
    {
      "d": "M3 6h18",
      "key": "d0wm0j"
    }
  ],
  [
    "path",
    {
      "d": "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2",
      "key": "e791ji"
    }
  ]
]);

export const Tv = referenceIcon("Tv", OriginalTv, [
  [
    "path",
    {
      "d": "m17 2-5 5-5-5",
      "key": "16satq"
    }
  ],
  [
    "rect",
    {
      "width": "20",
      "height": "15",
      "x": "2",
      "y": "7",
      "rx": "2",
      "key": "1e6viu"
    }
  ]
]);

export const Users = referenceIcon("Users", OriginalUsers, [
  [
    "path",
    {
      "d": "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
      "key": "1yyitq"
    }
  ],
  [
    "path",
    {
      "d": "M16 3.128a4 4 0 0 1 0 7.744",
      "key": "16gr8j"
    }
  ],
  [
    "path",
    {
      "d": "M22 21v-2a4 4 0 0 0-3-3.87",
      "key": "kshegd"
    }
  ],
  [
    "circle",
    {
      "cx": "9",
      "cy": "7",
      "r": "4",
      "key": "nufk8"
    }
  ]
]);

export {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsUp,
  Circle,
  Columns3,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Globe,
  HelpCircle,
  Info,
  LayoutGrid,
  Plus,
  RefreshCw,
  Star,
  Sun,
  User,
  X,
} from "lucide-react";
