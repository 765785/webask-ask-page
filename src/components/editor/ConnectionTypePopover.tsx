import { useState } from 'react';
import { ArrowRight, GitBranch, X } from 'lucide-react';
import type {
  AppNode,
  QuestionNodeData,
  WorkflowEdgeData,
} from '../../model/workflow';

type ConnectionTypePopoverProps = {
  source: AppNode;
  target: AppNode;
  onCancel: () => void;
  onCreate: (kind: WorkflowEdgeData['kind'], match?: string) => void;
};

export function ConnectionTypePopover({
  source,
  target,
  onCancel,
  onCreate,
}: ConnectionTypePopoverProps) {
  const sourceData = source.data as QuestionNodeData;
  const options = sourceData.options ?? [];
  const [kind, setKind] = useState<WorkflowEdgeData['kind']>('sequence');
  const [match, setMatch] = useState(options[0] ?? '');

  return (
    <div className="wa-connection-popover">
      <div className="wa-connection-popover__header">
        <div>
          <strong>选择连接类型</strong>
          <small>
            {sourceData.question || '询问节点'} → {target.type === 'end' ? '结束节点' : '询问节点'}
          </small>
        </div>
        <button
          type="button"
          className="wa-icon-button"
          title="取消"
          aria-label="取消"
          onClick={onCancel}
        >
          <X size={15} />
        </button>
      </div>

      <div className="wa-connection-options">
        <button
          type="button"
          className={`wa-connection-option ${kind === 'sequence' ? 'is-selected' : ''}`}
          onClick={() => setKind('sequence')}
        >
          <ArrowRight size={17} />
          <span>
            <strong>顺序连接</strong>
            <small>仅表示下一步</small>
          </span>
        </button>
        <button
          type="button"
          className={`wa-connection-option ${kind === 'choice' ? 'is-selected' : ''}`}
          disabled={options.length === 0}
          onClick={() => {
            setKind('choice');
            setMatch(options[0] ?? '');
          }}
        >
          <GitBranch size={17} />
          <span>
            <strong>条件分支</strong>
            <small>按选项匹配走向</small>
          </span>
        </button>
      </div>

      {kind === 'choice' && (
        <label className="wa-connection-match">
          <span>匹配选项</span>
          <select value={match} onChange={(event) => setMatch(event.target.value)}>
            {options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      )}

      <button
        type="button"
        className="wa-primary-button wa-connection-popover__submit"
        onClick={() => onCreate(kind, kind === 'choice' ? match : undefined)}
      >
        创建连线
      </button>
    </div>
  );
}
