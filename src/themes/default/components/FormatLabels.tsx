/** What a file offers ("4K", "Dolby Vision", "Dolby Atmos" …) as labels in a line of facts. */
export function FormatLabels({
  formats,
  className,
}: {
  formats: readonly string[];
  className?: string;
}) {
  return formats.map((format) => (
    <span key={format} className={className}>
      {format}
    </span>
  ));
}
