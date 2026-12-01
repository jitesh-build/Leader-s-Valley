// client/src/Features/Settings/components/RemindersSection.tsx
import MessageTemplates from "./MessageTemplates";
import { SectionCard } from "./ui";

/** Messages that nudge people to use their attacks or raids. */
export default function RemindersSection() {
  return (
    <SectionCard
      id="reminders"
      eyebrow="REMINDERS"
      title="Reminders"
      description="Messages that nudge people to use their attacks. Copy them from the Clan War page and Capital Hall — {players} becomes the names of everyone who still has attacks left — then paste into clan chat."
    >
      <MessageTemplates type="reminder" />
    </SectionCard>
  );
}