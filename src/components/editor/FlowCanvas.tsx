import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  applyEdgeChanges,
  applyNodeChanges,
  useReactFlow,
  type Connection,
  type EdgeChange,
  type NodeChange,
  type OnNodeDrag,
} from '@xyflow/react';
import {
  useEffect,
  useCallback,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
} from 'react';
import {
  createChoiceEdge,
  createSequenceEdge,
  cloneSubgraph,
  getNodeById,
  getReachableNodeIds,
  getUnresolvedOptions,
  isEndNode,
  isQuestionNode,
  wouldCreateCycle,
  type AppNode,
  type WorkflowEdge,
} from '../../model/workflow';
import { createSampleNode, useFlowStore } from '../../store/flowStore';
import { EndNode } from './EndNode';
import { QuestionNode } from './QuestionNode';
import { ConnectionTypePopover } from './ConnectionTypePopover';
import { NodeDeleteConfirm } from './NodeDeleteConfirm';

const nodeTypes = {
  question: QuestionNode,
  end: EndNode,
};

type PendingConnection = {
  source: AppNode;
  target: AppNode;
  sourceHandle: string | null;
  targetHandle: string | null;
};

type NodeMenuState = {
  nodeId: string;
  x: number;
  y: number;
};

export function FlowCanvas() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition, flowToScreenPosition } = useReactFlow();
  const nodes = useFlowStore((state) => state.nodes);
  const edges = useFlowStore((state) => state.edges);
  const startNodeId = useFlowStore((state) => state.startNodeId);
  const setNodes = useFlowStore((state) => state.setNodes);
  const setEdges = useFlowStore((state) => state.setEdges);
  const addNode = useFlowStore((state) => state.addNode);
  const pasteSubgraph = useFlowStore((state) => state.pasteSubgraph);
  const addEdge = useFlowStore((state) => state.addEdge);
  const removeEdges = useFlowStore((state) => state.removeEdges);
  const removeNodes = useFlowStore((state) => state.removeNodes);
  const replaceEdge = useFlowStore((state) => state.replaceEdge);
  const commit = useFlowStore((state) => state.commit);
  const [pendingConnection, setPendingConnection] = useState<PendingConnection | null>(
    null,
  );
  const [toast, setToast] = useState('');
  const [nodeMenu, setNodeMenu] = useState<NodeMenuState | null>(null);
  const [clipboard, setClipboard] = useState<{
    nodes: AppNode[];
    edges: WorkflowEdge[];
  } | null>(null);
  const [alignmentGuides, setAlignmentGuides] = useState<{
    vertical: number | null;
    horizontal: number | null;
  }>({ vertical: null, horizontal: null });

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 1800);
  };

  const reachableIds = getReachableNodeIds(nodes, edges, startNodeId);
  const displayNodes = nodes.map((node) => {
    const isReachable =
      reachableIds.has(node.id) ||
      (isEndNode(node) && node.data.isDefault === true);
    return {
      ...node,
      data: {
        ...node.data,
        isReachable,
        unresolvedOptions:
          node.type === 'question'
            ? getUnresolvedOptions(node.id, nodes, edges)
            : undefined,
      },
    } as AppNode;
  });
  const displayEdges = edges.map((edge) => ({
    ...edge,
    className:
      reachableIds.has(edge.source) && reachableIds.has(edge.target)
        ? 'wa-edge-reachable'
        : 'wa-edge-unreachable',
  }));

  const getSelectedIds = () =>
    nodes.filter((node) => node.selected).map((node) => node.id);

  const copySelected = (offset = 0) => {
    const selectedIds = getSelectedIds();
    if (selectedIds.length === 0) {
      return null;
    }
    return cloneSubgraph(nodes, edges, selectedIds, offset);
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const isEditing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement;
      const modifier = event.metaKey || event.ctrlKey;

      if (modifier && event.key.toLowerCase() === 'c' && !isEditing) {
        const copy = copySelected(0);
        if (copy) {
          setClipboard(copy);
          notify('已复制选中节点');
        }
      }

      if (modifier && event.key.toLowerCase() === 'v' && clipboard) {
        event.preventDefault();
        const fresh = cloneSubgraph(
          clipboard.nodes,
          clipboard.edges,
          clipboard.nodes.map((node) => node.id),
          32,
        );
        pasteSubgraph(fresh.nodes, fresh.edges);
        notify('已粘贴节点');
      }

      if (modifier && event.key.toLowerCase() === 'd' && !isEditing) {
        event.preventDefault();
        const duplicate = copySelected(32);
        if (duplicate) {
          pasteSubgraph(duplicate.nodes, duplicate.edges);
          notify('已快速复制');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [clipboard, nodes, edges, pasteSubgraph]);

  const onDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const type = event.dataTransfer.getData('application/webask') as
        | 'question'
        | 'end'
        | '';
      if (!type) {
        return;
      }

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      addNode(
        createSampleNode(type, {
          x: position.x - 135,
          y: position.y - 50,
        }),
      );
    },
    [addNode, screenToFlowPosition],
  );

  const onNodesChange = useCallback(
    (changes: NodeChange<AppNode>[]) => {
      const changesWithoutRemove = changes.filter((change) => change.type !== 'remove');
      setNodes(applyNodeChanges(changesWithoutRemove, nodes) as AppNode[]);
    },
    [nodes, setNodes],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange<WorkflowEdge>[]) => {
      setEdges(applyEdgeChanges(changes, edges) as WorkflowEdge[]);
    },
    [edges, setEdges],
  );

  const createEdgeFromConnection = (
    source: AppNode,
    target: AppNode,
    sourceHandle: string | null,
    kind: 'sequence' | 'choice',
    match?: string,
  ) => {
    if (kind === 'choice') {
      if (!isQuestionNode(source)) {
        notify('条件分支仅支持询问节点');
        return false;
      }
      const options = source.data.options ?? [];
      const optionIndex = options.indexOf(match ?? '');
      if (optionIndex === -1) {
        notify('未找到匹配选项');
        return false;
      }
      return addEdge(createChoiceEdge(source.id, target.id, options[optionIndex], optionIndex));
    }

    return addEdge(
      createSequenceEdge(source.id, target.id, sourceHandle ?? 'sequence'),
    );
  };

  const onConnect = useCallback(
    (connection: Connection) => {
      const source = getNodeById(nodes, connection.source);
      const target = getNodeById(nodes, connection.target);
      if (!source || !target) {
        return;
      }
      if (connection.source === connection.target) {
        notify('不能将节点连接到自身');
        return;
      }
      if (wouldCreateCycle(nodes, edges, connection.source, connection.target)) {
        notify('不能创建循环连线');
        return;
      }

      if (connection.sourceHandle?.startsWith('option:')) {
        if (!isQuestionNode(source)) {
          notify('该端口不是有效的选项分支');
          return;
        }
        const optionIndex = Number(connection.sourceHandle.split(':')[1]);
        const option = source.data.options?.[optionIndex];
        if (!option) {
          notify('未找到匹配选项');
          return;
        }
        createEdgeFromConnection(
          source,
          target,
          connection.sourceHandle,
          'choice',
          option,
        );
        return;
      }

      setPendingConnection({
        source,
        target,
        sourceHandle: connection.sourceHandle ?? null,
        targetHandle: connection.targetHandle ?? null,
      });
    },
    [edges, nodes],
  );

  const handleCreateConnection = (
    kind: 'sequence' | 'choice',
    match?: string,
  ) => {
    if (!pendingConnection) {
      return;
    }
    const created = createEdgeFromConnection(
      pendingConnection.source,
      pendingConnection.target,
      pendingConnection.sourceHandle,
      kind,
      match,
    );
    if (!created) {
      return;
    }
    setPendingConnection(null);
  };

  const onEdgesDelete = useCallback(
    (deletedEdges: WorkflowEdge[]) => {
      removeEdges(deletedEdges.map((edge) => edge.id));
    },
    [removeEdges],
  );

  const onReconnect = useCallback(
    (oldEdge: WorkflowEdge, connection: Connection) => {
      const source = getNodeById(nodes, connection.source);
      const target = getNodeById(nodes, connection.target);
      if (!source || !target || connection.source === connection.target) {
        return;
      }
      if (wouldCreateCycle(nodes, edges, connection.source, connection.target)) {
        notify('不能创建循环连线');
        return;
      }

      const sourceHandle = connection.sourceHandle ?? null;
      if (sourceHandle?.startsWith('option:')) {
        if (!isQuestionNode(source)) {
          return;
        }
        const optionIndex = Number(sourceHandle.split(':')[1]);
        const option = source.data.options?.[optionIndex];
        if (!option) {
          return;
        }
        replaceEdge(
          oldEdge.id,
          createChoiceEdge(source.id, target.id, option, optionIndex),
        );
        return;
      }

      replaceEdge(
        oldEdge.id,
        createSequenceEdge(source.id, target.id, sourceHandle ?? 'sequence'),
      );
    },
    [edges, nodes, replaceEdge],
  );

  const onNodesDelete = useCallback(
    (deletedNodes: AppNode[]) => {
      removeNodes(deletedNodes.map((node) => node.id));
    },
    [removeNodes],
  );

  const onNodeDrag = useCallback<OnNodeDrag<AppNode>>(
    (_event, draggedNode) => {
      const dragX =
        draggedNode.position.x + (draggedNode.measured?.width ?? 0) / 2;
      const dragY =
        draggedNode.position.y + (draggedNode.measured?.height ?? 0) / 2;
      let vertical: number | null = null;
      let horizontal: number | null = null;

      nodes.forEach((other) => {
        if (other.id === draggedNode.id || !other.measured) {
          return;
        }
        const otherX = other.position.x + (other.measured.width ?? 0) / 2;
        const otherY = other.position.y + (other.measured.height ?? 0) / 2;
        if (Math.abs(dragX - otherX) < 8) {
          vertical = otherX;
        }
        if (Math.abs(dragY - otherY) < 8) {
          horizontal = otherY;
        }
      });

      setAlignmentGuides({ vertical, horizontal });
    },
    [nodes],
  );

  const handleNodeContextMenu = useCallback(
    (event: MouseEvent, node: AppNode) => {
      event.preventDefault();
      event.stopPropagation();
      setPendingConnection(null);
      setNodeMenu({
        nodeId: node.id,
        x: event.clientX,
        y: event.clientY,
      });
    },
    [],
  );

  const handleConfirmDelete = () => {
    if (!nodeMenu) {
      return;
    }
    removeNodes([nodeMenu.nodeId]);
    setNodeMenu(null);
  };

  const wrapperRect = wrapperRef.current?.getBoundingClientRect();
  const verticalGuide =
    alignmentGuides.vertical === null
      ? null
      : flowToScreenPosition({ x: alignmentGuides.vertical, y: 0 }).x -
        (wrapperRect?.left ?? 0);
  const horizontalGuide =
    alignmentGuides.horizontal === null
      ? null
      : flowToScreenPosition({ x: 0, y: alignmentGuides.horizontal }).y -
        (wrapperRect?.top ?? 0);

  return (
    <div className="wa-canvas" ref={wrapperRef}>
      <ReactFlow
        nodes={displayNodes}
        edges={displayEdges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onEdgesDelete={onEdgesDelete}
        onNodesDelete={onNodesDelete}
        onReconnect={onReconnect}
        onNodeContextMenu={handleNodeContextMenu}
        onNodeDragStart={commit}
        onNodeDrag={onNodeDrag}
        onNodeDragStop={() => setAlignmentGuides({ vertical: null, horizontal: null })}
        onPaneClick={() => {
          setPendingConnection(null);
          setNodeMenu(null);
          setAlignmentGuides({ vertical: null, horizontal: null });
        }}
        onDragOver={onDragOver}
        onDrop={onDrop}
        deleteKeyCode={['Backspace', 'Delete']}
        selectionOnDrag
        selectionKeyCode="Shift"
        panOnScroll
        zoomOnScroll
        snapToGrid
        snapGrid={[16, 16]}
        fitView
        proOptions={{ hideAttribution: true }}
        connectionLineStyle={{ stroke: '#2563eb', strokeWidth: 2 }}
        defaultEdgeOptions={{
          type: 'smoothstep',
          animated: false,
        }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={22}
          size={1.2}
          color="#cbd5e1"
        />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap
          position="bottom-right"
          pannable
          zoomable
          nodeStrokeWidth={2}
          nodeColor={(node) => (node.type === 'end' ? '#0f766e' : '#2563eb')}
          maskColor="rgba(248,250,252,0.7)"
        />
      </ReactFlow>

      {verticalGuide !== null && (
        <div
          className="wa-alignment-guide wa-alignment-guide--vertical"
          style={{ left: verticalGuide }}
        />
      )}
      {horizontalGuide !== null && (
        <div
          className="wa-alignment-guide wa-alignment-guide--horizontal"
          style={{ top: horizontalGuide }}
        />
      )}

      {pendingConnection && (
        <ConnectionTypePopover
          source={pendingConnection.source}
          target={pendingConnection.target}
          onCancel={() => setPendingConnection(null)}
          onCreate={handleCreateConnection}
        />
      )}

      {toast && <div className="wa-toast">{toast}</div>}

      {nodeMenu && (
        <NodeDeleteConfirm
          nodeTitle={
            getNodeById(nodes, nodeMenu.nodeId)?.type === 'end'
              ? '结束节点'
              : '询问节点'
          }
          position={{ x: nodeMenu.x, y: nodeMenu.y }}
          onCancel={() => setNodeMenu(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
