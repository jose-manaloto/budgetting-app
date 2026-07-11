import { toggleGroupArchiveAction } from "@/app/actions";
import { Icon } from "@/app/icons";
import { SubmitButton } from "@/app/SubmitButton";

type ToggleGroupArchiveFormProps = {
  groupId: string;
  archivedAt: Date | null;
};

export function ToggleGroupArchiveForm({ groupId, archivedAt }: ToggleGroupArchiveFormProps) {
  const isArchived = archivedAt !== null;

  return (
    <form action={toggleGroupArchiveAction}>
      <input name="groupId" type="hidden" value={groupId} />
      <input name="shouldArchive" type="hidden" value={isArchived ? "false" : "true"} />
      <SubmitButton
        className="button button-secondary button-small"
        loadingText={isArchived ? "Unarchiving..." : "Archiving..."}
      >
        <Icon name={isArchived ? "unarchive" : "archive"} />
        {isArchived ? "Unarchive group" : "Archive group"}
      </SubmitButton>
    </form>
  );
}
