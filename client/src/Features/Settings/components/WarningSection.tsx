// client/src/Features/Settings/components/WarningSection.tsx
import MessageTemplates from "./MessageTemplates";
import { SectionCard } from "./ui";

/** Messages for players who break the rules: one set for clan wars, CWL, Capital Hall and everything else. */
export default function WarningSection() {
  return (
    <SectionCard
      id="warnings"
      eyebrow="WARNINGS"
      title="Rule breaker warnings"
      description="Write the message you send to players who break a rule, and save versions as presets, each for a different rule. Copy them from the Rule breakers panel on the Clan War page and the Raiders list on Capital Hall, then paste into clan chat."
    >
      <MessageTemplates type="warning" />
    </SectionCard>
  );
}