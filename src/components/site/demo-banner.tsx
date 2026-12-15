import { isDemoMode } from "@/lib/env";
import { paymentProvider } from "@/lib/payments";

export function EnvironmentBanner() {
  const demo = isDemoMode();
  const testPay = paymentProvider() === "test";
  if (!demo && !testPay) return null;
  return (
    <div className="border-b border-warning/20 bg-warning/[0.07] px-4 py-1.5 text-center text-xs text-warning">
      {demo && <strong className="font-semibold">Demo environment — sample data is fictional. </strong>}
      {testPay && <span>Payments run in TEST MODE. No real money is charged.</span>}
    </div>
  );
}
