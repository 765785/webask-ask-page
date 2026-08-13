import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { AppNode, EndNodeData } from '../../model/workflow';
import { useFlowStore } from '../../store/flowStore';

export function EndNode({ id, data, selected }: NodeProps<AppNode>) {
  const endData = data as EndNodeData;
  const updateEndNodeDataLive = useFlowStore((state) => state.updateEndNodeDataLive);
  const updateEndNodeData = useFlowStore((state) => state.updateEndNodeData);
  const commit = useFlowStore((state) => state.commit);

  return (
    <div
      className={`wa-node wa-node--end ${selected ? 'is-selected' : ''} ${
        endData.isReachable === false ? 'is-unreachable' : ''
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="target"
        className="wa-handle wa-handle--target"
      />
      <div className="wa-node__title">
        <span>{endData.isDefault ? '统一结束节点' : '自定义结束节点'}</span>
      </div>
      <div className="wa-node__body">
        {endData.isDefault && (
          <label className="wa-check-label nodrag">
            <input
              type="checkbox"
              checked={endData.enabled !== false}
              onChange={(event) =>
                updateEndNodeData(id, { enabled: event.target.checked })
              }
            />
            使用统一结束语句
          </label>
        )}
        <label className="wa-field__label" htmlFor={`summary-${id}`}>
          {endData.isDefault ? '统一结束语句' : '自定义结束语句'}
        </label>
        <textarea
          id={`summary-${id}`}
          className="wa-node__summary nodrag"
          value={endData.summary}
          rows={4}
          onChange={(event) =>
            updateEndNodeDataLive(id, { summary: event.target.value })
          }
          onFocus={commit}
        />
      </div>
    </div>
  );
}
