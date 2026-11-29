import { Faq } from "./faq";
import { Features } from "./features";
import { FinalCta } from "./final-cta";
import { Hero } from "./hero";
import { HowItWorks } from "./how-it-works";
import { LiveDemo } from "./live-demo";
import { Pricing } from "./pricing";
import { Problem } from "./problem";

/** Approved landing-page sections, in the order fixed by #19 §13 and #11. */
export function LandingPage() {
  return (
    <div className="bg-paper text-coffee">
      <Hero />
      <Problem />
      <HowItWorks />
      <Features />
      <LiveDemo />
      <Pricing />
      <Faq />
      <FinalCta />
    </div>
  );
}
