import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Plus, Star, Trash2 } from 'lucide-react';
import {
  getNodeById,
  type AppNode,
  type QuestionNodeData,
} from '../../model/workflow';
import { useFlowStore } from '../../store/flowStore';

export function QuestionNode({ id, data, selected }: NodeProps<AppNode>) {
  const question = data as QuestionNodeData;
  const updateNodeData = useFlowStore((state) => state.updateNodeData);
  const updateNodeDataLive = useFlowStore((state) => state.updateNodeDataLive);
  const setStartNodeId = useFlowStore((state) => state.setStartNodeId);
  const commit = useFlowStore((state) => state.commit);
  const startNodeId = useFlowStore((state) => state.startNodeId);
  const allNodes = useFlowStore((state) => state.nodes);
  const allEdges = useFlowStore((state) => state.edges);
  const options = question.options ?? [];

  const optionHandleClass = (option: string) => {
    const isQuestionBranch = allEdges.some(
      (edge) =>
        edge.source === id &&
        edge.data?.kind === 'choice' &&
        edge.data.match === option &&
        getNodeById(allNodes, edge.target)?.type === 'question',
    );
    return `wa-handle wa-handle--source wa-handle--option ${
      isQuestionBranch
        ? 'wa-handle--option-green'
        : 'wa-handle--option-red'
    }`;
  };

  return (
    <div
      className={`wa-node wa-node--question ${selected ? 'is-selected' : ''} ${
        question.isReachable === false ? 'is-unreachable' : ''
      }`}
    >
      <div className="wa-node__title">
        <span>询问节点</span>
        {startNodeId === id && (
          <span className="wa-node__start-badge">
            <Star size={12} />
            起点
          </span>
        )}
        {startNodeId && startNodeId !== id && (
          <span className="wa-node__start-locked">起点已设置</span>
        )}
      </div>

      <Handle
        type="target"
        position={Position.Left}
        id="target"
        className="wa-handle wa-handle--target"
      />

      <div className="wa-node__body">
        <label className="wa-field__label" htmlFor={`question-${id}`}>
          问题文本
        </label>
        <textarea
          id={`question-${id}`}
          className="wa-node__question nodrag"
          value={question.question}
          rows={3}
          onChange={(event) =>
            updateNodeDataLive(id, { question: event.target.value })
          }
          onFocus={commit}
        />

        <div className="wa-node__options">
          <div className="wa-field__label">可选项</div>
          {options.map((option, index) => (
            <div className="wa-option-row" key={`${id}-${index}`}>
              <input
                className="wa-node__option-input nodrag"
                value={option}
                onChange={(event) => {
                  const nextOptions = [...options];
                  nextOptions[index] = event.target.value;
                  updateNodeDataLive(id, { options: nextOptions });
                }}
                onFocus={commit}
              />
              <button
                type="button"
                className="wa-icon-button wa-icon-button--danger"
                title="删除选项"
                aria-label="删除选项"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() =>
                  updateNodeData(id, {
                    options: options.filter((_, optionIndex) => optionIndex !== index),
                  })
                }
              >
                <Trash2 size={14} />
              </button>
              <Handle
                type="source"
                position={Position.Right}
                id={`option:${index}`}
                className={optionHandleClass(option)}
              />
            </div>
          ))}
          <button
            type="button"
            className="wa-text-button nodrag"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => updateNodeData(id, { options: [...options, '新选项'] })}
          >
            <Plus size={14} />
            添加选项
          </button>
        </div>
      </div>

      <div className="wa-node__footer">
        <label className="wa-check-label nodrag">
          <input
            type="checkbox"
            checked={startNodeId === id}
            onChange={(event) => {
              if (event.target.checked) {
                setStartNodeId(id);
              }
            }}
          />
          设为起始节点
        </label>
      </div>
    </div>
  );
}
