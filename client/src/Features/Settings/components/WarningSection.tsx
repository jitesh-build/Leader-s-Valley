import { DEFAULT_SETTINGS, useSettings } from "../settingsStore";
import MessageTemplates from "./MessageTemplates";
import { SectionCard } from "./ui";

const PLACEHOLDERS = {
  war: "Warning for players who broke the war rules (wrong target, missed attacks...)",
  cwl: "Warning for players who broke the CWL rules (wrong base, missed attacks...)",
  capital: "Warning for players who didn't use their raid attacks",
  other: "Any other warning for the clan",
};

const NO_EXTRA_TOKENS = { war: [], cwl: [], capital: [], other: [] };

/** The messages the leader sends to rule breakers: one for clan wars, CWL, Capital Hall and everything else. */
export default function WarningSection() {
  const [settings, update] = useSettings();

  return (
    <SectionCard
      id="warnings"
      eyebrow="WARNINGS"
      title="Rule breaker warnings"
      description="Write the message you send to players who break the rules. Copy it from here (or from the Rule breakers panel on the Clan War page and the Raiders list on Capital Hall) and paste it into clan chat."
    >
      <MessageTemplates
        values={settings.warningTemplates}
        defaults={DEFAULT_SETTINGS.warningTemplates}
        clanName={settings.clanName}
        placeholders={PLACEHOLDERS}
        tokens={NO_EXTRA_TOKENS}
        copiedToast="Warning copied — paste it in clan chat, then tag the players yourself"
        onSave={(next) => update({ warningTemplates: next })}
      />
    </SectionCard>
  );
}