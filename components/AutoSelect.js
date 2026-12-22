'use client';

// Seçim değişince formu gönderir. JavaScript yoksa formdaki "Uygula" düğmesi aynı işi yapar.
export default function AutoSelect({ label, options, ...props }) {
  return (
    <label className="field">
      {label}
      <select {...props} onChange={(event) => event.currentTarget.form.requestSubmit()}>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
