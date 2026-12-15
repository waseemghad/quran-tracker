import type { LocalDate } from '../../logic/dates';

/** The browser's own date picker. Its value is already "YYYY-MM-DD", the format we store. */
export function DateInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: LocalDate;
  onChange: (date: LocalDate) => void;
}) {
  return (
    <label>
      <span className="label">{label}</span>
      <input type="date" value={value} required onChange={(event) => event.target.value && onChange(event.target.value)} />
    </label>
  );
}
