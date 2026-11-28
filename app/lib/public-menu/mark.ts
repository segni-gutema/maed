/** Geometry and colours shared by the React and proxy-served brand marks. */
export const MAED_MARK = {
  viewBox: "0 0 48 48",
  size: 48,
  background: "#FDEDE8",
  stroke: "#B93A1D",
  paths: [
    "M12 19h24M15 19v14c0 3 2 5 5 5h8c3 0 5-2 5-5V19",
    "M19 11c1.5 2 3 3 5 3s3.5-1 5-3",
  ],
} as const;

export function maedMarkSvg(size = 44): string {
  const paths = MAED_MARK.paths
    .map(
      (path) =>
        `<path d="${path}" stroke="${MAED_MARK.stroke}" stroke-width="3" stroke-linecap="round"/>`,
    )
    .join("");

  return `<svg width="${size}" height="${size}" viewBox="${MAED_MARK.viewBox}" fill="none" aria-hidden="true"><rect x="5" y="5" width="38" height="38" rx="12" fill="${MAED_MARK.background}"/>${paths}</svg>`;
}
