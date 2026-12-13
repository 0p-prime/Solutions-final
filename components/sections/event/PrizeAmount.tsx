/**
 * "₹15,000" with the rupee sign set in the sans face: the mono face has no ₹ glyph, and
 * the fallback one sits oversized next to the digits.
 */
export function PrizeAmount({ label }: { label: string }) {
  if (!label.startsWith("₹")) return <>{label}</>;
  return (
    <>
      <span className="mr-0.5 font-sans text-[0.8em]">₹</span>
      {label.slice(1)}
    </>
  );
}
