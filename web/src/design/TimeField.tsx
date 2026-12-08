/** The browser's own time picker (a wheel or clock on phones). */
export function TimeField({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <input
      type="time"
      className="se-time"
      value={value}
      disabled={disabled}
      aria-label={label}
      required
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
