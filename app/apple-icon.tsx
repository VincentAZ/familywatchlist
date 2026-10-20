import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS ignores manifest icons, so the home-screen icon comes from this
// build-time render of the icon.svg design (iOS masks its own corners).
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #8b5cf6, #0ea5e9)",
        }}
      >
        <div
          style={{
            width: 112,
            height: 76,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 12,
            background: "rgba(11, 13, 18, 0.85)",
          }}
        >
          <svg width="40" height="40" viewBox="0 0 24 24">
            <path d="M7 4.5l13 7.5-13 7.5z" fill="#fff" />
          </svg>
        </div>
      </div>
    ),
    size
  );
}
