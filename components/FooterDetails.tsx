import packageInfo from "@/package.json";

const releaseDate = process.env.NEXT_PUBLIC_RELEASE_DATE;
const revision = process.env.NEXT_PUBLIC_RELEASE_REVISION;

export function FooterCopyright() {
  return <>© {releaseDate?.slice(0, 4) ?? new Date().getUTCFullYear()} Serpico AI</>;
}

export function FooterVersion() {
  return (
    <span>
      v{packageInfo.version}{revision && ` (${revision})`}
      {releaseDate && <> · <time dateTime={releaseDate}>{releaseDate}</time></>}
    </span>
  );
}
