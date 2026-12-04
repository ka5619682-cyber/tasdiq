import { WILAYAS } from "@/lib/wilayas";

export function WilayaSelect({ name = "wilaya", defaultValue, required }: { name?: string; defaultValue?: number; required?: boolean }) {
  return (
    <select name={name} defaultValue={defaultValue ? String(defaultValue) : ""} required={required} className="input">
      <option value="" disabled>اختر الولاية</option>
      {WILAYAS.map((w) => (
        <option key={w.code} value={w.code}>{String(w.code).padStart(2, "0")} - {w.ar}</option>
      ))}
    </select>
  );
}
