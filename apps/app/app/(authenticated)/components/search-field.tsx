import { SearchIcon } from 'lucide-react';

/** The box over a long list that finds the few you want as you type. */
export function SearchField({
  label,
  placeholder,
  value,
  onChange,
}: {
  /** What it does, for somebody who cannot see it: "Find an enquiry". */
  label: string;
  placeholder: string;
  value: string;
  onChange: (typed: string) => void;
}) {
  return (
    <div className="relative">
      <SearchIcon
        aria-hidden
        className="-translate-y-1/2 absolute top-1/2 left-3.5 size-5 text-muted-foreground"
      />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="field pl-11"
      />
    </div>
  );
}
