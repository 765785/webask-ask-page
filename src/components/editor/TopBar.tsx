import {
  CheckCircle2,
  CircleAlert,
  FilePlus2,
  FolderOpen,
  Network,
  Play,
  Redo2,
  Save,
  Undo2,
  X,
} from 'lucide-react';
import { useReactFlow } from '@xyflow/react';
import { useState } from 'react';
import type { FlowValidation } from '../../model/workflow';
import { useFlowStore } from '../../store/flowStore';

type TopBarProps = {
  validation: FlowValidation;
  previewOpen: boolean;
  onGenerate: () => void;
  onNew: () => void;
  onLoadSample: () => void;
  onSave: () => void;
  saveStatus: string;
};

export function TopBar({
  validation,
  previewOpen,
  onGenerate,
  onNew,
  onLoadSample,
  onSave,
  saveStatus,
}: TopBarProps) {
  const undo = useFlowStore((state) => state.undo);
  const redo = useFlowStore((state) => state.redo);
  const past = useFlowStore((state) => state.past);
  const future = useFlowStore((state) => state.future);
  const applyAutoLayout = useFlowStore((state) => state.applyAutoLayout);
  const { fitView } = useReactFlow();
  const [danglingIndex, setDanglingIndex] = useState(0);
  const [isolatedIndex, setIsolatedIndex] = useState(0);
  const [showAutoLayoutConfirm, setShowAutoLayoutConfirm] = useState(false);

  const focusNodeIds =
    validation.isolatedNodes.length > 0
      ? validation.isolatedNodes
      : validation.danglingNodes;

  const handleStatusClick = () => {
    if (focusNodeIds.length === 0) {
      return;
    }
    const indexState = validation.isolatedNodes.length > 0
      ? isolatedIndex
      : danglingIndex;
    const index = Math.min(indexState, focusNodeIds.length - 1);
    fitView({
      nodes: [{ id: focusNodeIds[index] }],
      duration: 600,
      padding: 0.45,
    });
    if (validation.isolatedNodes.length > 0) {
      setIsolatedIndex((index + 1) % focusNodeIds.length);
    } else {
      setDanglingIndex((index + 1) % focusNodeIds.length);
    }
  };

  const handleAutoLayout = () => {
    setShowAutoLayoutConfirm(true);
  };

  const confirmAutoLayout = () => {
    applyAutoLayout();
    setShowAutoLayoutConfirm(false);
    window.setTimeout(() => {
      fitView({ duration: 600, padding: 0.2 });
    }, 50);
  };

  const statusText = !validation.hasStart
    ? '未设置起点'
    : validation.isolatedNodes.length > 0
      ? `孤立节点 ${validation.isolatedNodes.length}`
      : validation.danglingNodes.length > 0
        ? `未连接下游 ${validation.danglingNodes.length}`
        : '流程完整';

  return (
    <header className="wa-topbar">
      <div className="wa-brand">
        <span className="wa-brand__mark">W</span>
        <div>
          <strong>WebAsk</strong>
          <small>询问流程工作站</small>
        </div>
      </div>

      <div className="wa-topbar__actions">
        <button
          type="button"
          className="wa-tool-button"
          title="撤销"
          aria-label="撤销"
          onClick={undo}
          disabled={past.length === 0}
        >
          <Undo2 size={17} />
        </button>
        <button
          type="button"
          className="wa-tool-button"
          title="重做"
          aria-label="重做"
          onClick={redo}
          disabled={future.length === 0}
        >
          <Redo2 size={17} />
        </button>
        <span className="wa-topbar__divider" />
        <button
          type="button"
          className="wa-tool-button"
          title="新建流程"
          aria-label="新建流程"
          onClick={onNew}
        >
          <FilePlus2 size={17} />
        </button>
        <button
          type="button"
          className="wa-tool-button"
          title="加载上次示例"
          aria-label="加载上次示例"
          onClick={onLoadSample}
        >
          <FolderOpen size={17} />
        </button>
        <button
          type="button"
          className="wa-tool-button"
          title="立即保存"
          aria-label="立即保存"
          onClick={onSave}
        >
          <Save size={17} />
        </button>
        <button
          type="button"
          className="wa-tool-button"
          title="自动布局"
          aria-label="自动布局"
          onClick={handleAutoLayout}
        >
          <Network size={17} />
        </button>
        <span className="wa-save-status">{saveStatus}</span>

        <button
          type="button"
          className={`wa-completeness ${validation.isComplete ? 'is-complete' : ''}`}
          title={
            focusNodeIds.length > 0
              ? '点击定位下一个问题节点'
              : validation.issues.join('；') || '流程完整'
          }
          onClick={handleStatusClick}
          disabled={focusNodeIds.length === 0}
        >
          {validation.isComplete ? <CheckCircle2 size={15} /> : <CircleAlert size={15} />}
          <span>{statusText}</span>
        </button>
      </div>

      <button
        type="button"
        className="wa-primary-button"
        onClick={onGenerate}
      >
        <Play size={17} />
        {previewOpen ? '关闭网页预览' : '生成网页预览'}
      </button>

      {showAutoLayoutConfirm && (
        <div className="wa-confirm-overlay">
          <div className="wa-confirm-dialog">
            <div className="wa-confirm-dialog__header">
              <strong>自动布局</strong>
              <button
                type="button"
                className="wa-icon-button"
                title="取消"
                aria-label="取消"
                onClick={() => setShowAutoLayoutConfirm(false)}
              >
                <X size={15} />
              </button>
            </div>
            <p>将重新排列所有节点位置，是否继续？</p>
            <div className="wa-confirm-dialog__actions">
              <button
                type="button"
                className="wa-secondary-button"
                onClick={() => setShowAutoLayoutConfirm(false)}
              >
                取消
              </button>
              <button
                type="button"
                className="wa-primary-button"
                onClick={confirmAutoLayout}
              >
                重新排列
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
