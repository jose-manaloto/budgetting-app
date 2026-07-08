"use client";

import { useActionState, useEffect, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { toggleTransactionPaidWithFeedbackAction, type TogglePaidState } from "@/app/actions";
import { PaidAllIcon, UnpaidAllMarkIcon } from "@/app/icons";

type ToggleTransactionPaidFormProps = {
  groupId: string;
  transactionId: string;
  allPaid: boolean;
};

const initialState: TogglePaidState = {
  successKey: 0,
  isPaid: false
};

const confettiPieces = Array.from({ length: 48 }, (_, index) => ({
  id: index,
  left: (index * 37) % 100,
  delay: (index % 12) * 60,
  duration: 1700 + (index % 7) * 130,
  hue: [38, 148, 173, 199, 341][index % 5],
  drift: ((index % 9) - 4) * 16
}));

function ToggleButton({ allPaid, error }: { allPaid: boolean; error?: string }) {
  const { pending } = useFormStatus();
  const label = allPaid ? "Mark all unpaid" : "Mark all paid";

  return (
    <button
      aria-busy={pending}
      aria-label={error ? `${label}: ${error}` : label}
      className={`icon-button ${allPaid ? "icon-button-danger" : "icon-button-success"}`.trim()}
      disabled={pending}
      title={error ?? label}
      type="submit"
    >
      {pending ? <span className="button-spinner" aria-hidden="true" /> : allPaid ? <UnpaidAllMarkIcon /> : <PaidAllIcon />}
    </button>
  );
}

export function ToggleTransactionPaidForm({ groupId, transactionId, allPaid }: ToggleTransactionPaidFormProps) {
  const router = useRouter();
  const [state, formAction] = useActionState(toggleTransactionPaidWithFeedbackAction, initialState);

  useEffect(() => {
    if (!state.successKey || state.error) {
      return;
    }

    router.refresh();
  }, [router, state.successKey, state.error]);

  const confetti =
    state.successKey && state.isPaid && !state.error && typeof document !== "undefined"
      ? createPortal(
          <div className="confetti-layer" aria-hidden="true" key={state.successKey}>
            {confettiPieces.map((piece) => (
              <span
                className="confetti-piece"
                key={piece.id}
                style={
                  {
                    "--confetti-left": `${piece.left}%`,
                    "--confetti-delay": `${piece.delay}ms`,
                    "--confetti-duration": `${piece.duration}ms`,
                    "--confetti-color": `hsl(${piece.hue} 75% 56%)`,
                    "--confetti-drift": `${piece.drift}px`
                  } as CSSProperties
                }
              />
            ))}
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <form action={formAction}>
        <input name="groupId" type="hidden" value={groupId} />
        <input name="transactionId" type="hidden" value={transactionId} />
        <input name="isPaid" type="hidden" value={allPaid ? "false" : "true"} />
        <ToggleButton allPaid={allPaid} error={state.error} />
      </form>
      {confetti}
    </>
  );
}
