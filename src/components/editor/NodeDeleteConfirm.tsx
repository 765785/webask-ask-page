import { Trash2, X } from 'lucide-react';

type NodeDeleteConfirmProps = {
  nodeTitle: string;
  position: { x: number; y: number };
  onCancel: () => void;
  onConfirm: () => void;
};

export function NodeDeleteConfirm({
  nodeTitle,
  position,
  onCancel,
  onConfirm,
}: NodeDeleteConfirmProps) {
  return (
    <div
      className="wa-node-delete-confirm"
      style={{ left: position.x, top: position.y }}
    >
      <div className="wa-node-delete-confirm__header">
        <strong>删除节点</strong>
        <button
          type="button"
          className="wa-icon-button"
          title="取消"
          aria-label="取消"
          onClick={onCancel}
        >
          <X size={14} />
        </button>
      </div>
      <p>
        确定要删除 <b>{nodeTitle}</b> 吗？
      </p>
      <div className="wa-node-delete-confirm__actions">
        <button type="button" className="wa-secondary-button" onClick={onCancel}>
          取消
        </button>
        <button type="button" className="wa-danger-button" onClick={onConfirm}>
          <Trash2 size={15} />
          删除
        </button>
      </div>
    </div>
  );
}
