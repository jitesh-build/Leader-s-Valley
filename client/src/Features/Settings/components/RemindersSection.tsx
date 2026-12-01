import { DEFAULT_SETTINGS, useSettings } from "../settingsStore";
import MessageTemplates from "./MessageTemplates";
import { SectionCard } from "./ui";

const PLACEHOLDERS = {
  war: "Reminder to use war attacks before the war ends",
  cwl: "Reminder to attack in today's CWL war",
  capital: "Raid weekend reminder. Add {players} to list who still has attacks left",
  other: "Any other reminder for the clan",
};

const TOKENS = {
  war: [],
  cwl: [],
  capital: [{ token: "{players}", hint: "who still has raid attacks left", sample: "Pixel_Pete (2), Tinker (1), LittleBob (1)" }],
  other: [],
};

/** The messages the leader sends to remind people to attack or raid. The capital one is used by "Copy reminder" on the Capital Hall page. */
export default function RemindersSection() {
  const [settings, update] = useSettings();

  return (
    <SectionCard
      id="reminders"
      eyebrow="REMINDERS"
      title="Reminders"
      description="Messages that nudge people to use their attacks. The Capital Hall one is what the “Copy reminder” button on that page puts on your clipboard, with the names of who still has raid attacks left."
    >
      <MessageTemplates
        values={settings.reminderTemplates}
        defaults={DEFAULT_SETTINGS.reminderTemplates}
        clanName={settings.clanName}
        placeholders={PLACEHOLDERS}
        tokens={TOKENS}
        copiedToast="Reminder copied — paste it in clan chat, then tag the players yourself"
        onSave={(next) => update({ reminderTemplates: next })}
      />
    </SectionCard>
  );
}