"use client";

import { DeleteOutlined } from "@ant-design/icons";
import { useRouter } from "next/navigation";
import { App, Button } from "antd";
import { RowIconButton } from "@/components/row-actions";
import { unwrap } from "@/lib/action";

export function DeleteButton({
  label = "Delete",
  iconOnly = false,
  confirmTitle = "Delete this item?",
  confirmDescription = "This cannot be undone.",
  onDelete,
  redirectTo,
}: {
  label?: string;
  /** Show only a bin icon, for table rows. `label` is still read out and shown on hover. */
  iconOnly?: boolean;
  confirmTitle?: string;
  confirmDescription?: string;
  onDelete: () => Promise<void | { error: string }>;
  redirectTo?: string;
}) {
  const router = useRouter();
  const { message, modal } = App.useApp();

  const confirm = () =>
    modal.confirm({
      title: confirmTitle,
      content: confirmDescription,
      okText: "Delete",
      okButtonProps: { color: "default", variant: "solid" },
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
    });

  if (iconOnly) {
    return <RowIconButton label={label} icon={<DeleteOutlined />} onClick={confirm} />;
  }
  return (
    <Button size="small" onClick={confirm}>
      {label}
    </Button>
  );
}
