"use client";

import { useRouter } from "next/navigation";
import { App, Button } from "antd";
import { unwrap } from "@/lib/action";

export function DeleteButton({
  label = "Delete",
  confirmTitle = "Delete this item?",
  confirmDescription = "This cannot be undone.",
  onDelete,
  redirectTo,
}: {
  label?: string;
  confirmTitle?: string;
  confirmDescription?: string;
  onDelete: () => Promise<void | { error: string }>;
  redirectTo?: string;
}) {
  const router = useRouter();
  const { message, modal } = App.useApp();

  return (
    <Button
      danger
      size="small"
      onClick={() =>
        modal.confirm({
          title: confirmTitle,
          content: confirmDescription,
          okText: "Delete",
          okButtonProps: { danger: true },
          onOk: async () => {
            try {
              unwrap(await onDelete());
              message.success("Deleted");
              if (redirectTo) router.push(redirectTo);
              else router.refresh();
            } catch (err) {
              message.error(err instanceof Error ? err.message : "Failed");
            }
          },
        })
      }
    >
      {label}
    </Button>
  );
}
