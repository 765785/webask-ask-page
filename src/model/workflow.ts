import type { Edge, Node } from '@xyflow/react';

export type QuestionNodeData = {
  question: string;
  options: string[];
  isStart?: boolean;
  isReachable?: boolean;
  unresolvedOptions?: string[];
};

export type EndNodeData = {
  summary: string;
  isDefault?: boolean;
  enabled?: boolean;
  isReachable?: boolean;
};

export type WorkflowNodeData = QuestionNodeData | EndNodeData;

export type AppNode = Node<WorkflowNodeData>;

export type WorkflowEdgeData = {
  kind: 'sequence' | 'choice';
  match?: string;
};

export type WorkflowEdge = Edge<WorkflowEdgeData> & {
  label?: string;
};

export type FlowValidation = {
  hasEnd: boolean;
  hasStart: boolean;
  hasCycle: boolean;
  danglingNodes: string[];
  isolatedNodes: string[];
  unresolvedOptions: Array<{ nodeId: string; option: string }>;
  issues: string[];
  isComplete: boolean;
};

export const STORAGE_KEY = 'webask:last-flow:v3';

export function createId(prefix: string) {
  const value =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `${prefix}-${value}`;
}

export function createQuestionNode(
  position: { x: number; y: number },
  data: Partial<QuestionNodeData> = {},
): AppNode {
  return {
    id: createId('question'),
    type: 'question',
    position,
    data: {
      question: '请输入问题',
      options: ['是', '否'],
      ...data,
    },
  };
}

export function createEndNode(
  position: { x: number; y: number },
  data: Partial<EndNodeData> = {},
): AppNode {
  return {
    id: createId('end'),
    type: 'end',
    position,
    data: {
      summary: '感谢你的回答，以上就是本次询问的结果。',
      isDefault: false,
      enabled: true,
      ...data,
    },
  };
}

export function createSequenceEdge(
  source: string,
  target: string,
  sourceHandle = 'sequence',
): WorkflowEdge {
  return {
    id: createId('edge'),
    source,
    target,
    sourceHandle,
    type: 'smoothstep',
    label: '下一步',
    data: { kind: 'sequence' },
  };
}

export function createChoiceEdge(
  source: string,
  target: string,
  option: string,
  optionIndex: number,
): WorkflowEdge {
  return {
    id: createId('edge'),
    source,
    target,
    sourceHandle: `option:${optionIndex}`,
    type: 'smoothstep',
    label: option,
    data: { kind: 'choice', match: option },
  };
}

export function isQuestionNode(node: AppNode | undefined): node is AppNode & {
  type: 'question';
  data: QuestionNodeData;
} {
  return node?.type === 'question';
}

export function isEndNode(node: AppNode | undefined): node is AppNode & {
  type: 'end';
  data: EndNodeData;
} {
  return node?.type === 'end';
}

export function getNodeById(nodes: AppNode[], id: string | null | undefined) {
  return nodes.find((node) => node.id === id);
}

export function getDefaultEndNode(nodes: AppNode[]) {
  return (
    nodes.find(
      (node) =>
        isEndNode(node) &&
        node.data.isDefault &&
        node.data.enabled !== false,
    ) ?? null
  );
}

export function getUnresolvedOptions(
  nodeId: string,
  nodes: AppNode[],
  edges: WorkflowEdge[],
) {
  const node = getNodeById(nodes, nodeId);
  if (!isQuestionNode(node)) {
    return [];
  }
  return node.data.options.filter(
    (option) =>
      !edges.some(
        (edge) =>
          edge.source === nodeId &&
          edge.data?.kind === 'choice' &&
          edge.data.match === option,
      ),
  );
}

export function getMaxRemainingDepth(
  nodeId: string,
  nodes: AppNode[],
  edges: WorkflowEdge[],
  seen = new Set<string>(),
): number {
  if (seen.has(nodeId)) {
    return 0;
  }
  const node = getNodeById(nodes, nodeId);
  if (!isQuestionNode(node)) {
    return 0;
  }
  const nextSeen = new Set(seen).add(nodeId);
  const targets = edges
    .filter((edge) => edge.source === nodeId)
    .map((edge) => edge.target);
  if (targets.length === 0) {
    return 1;
  }
  return (
    1 +
    Math.max(
      0,
      ...targets.map((target) =>
        getMaxRemainingDepth(target, nodes, edges, nextSeen),
      ),
    )
  );
}

export function cloneSubgraph(
  nodes: AppNode[],
  edges: WorkflowEdge[],
  selectedIds: string[],
  offset = 32,
): { nodes: AppNode[]; edges: WorkflowEdge[] } {
  const selected = new Set(selectedIds);
  const selectedNodes = nodes.filter((node) => selected.has(node.id));
  const idMap = new Map<string, string>();

  const clonedNodes = selectedNodes.map((node) => {
    const nextId = createId(node.type ?? 'node');
    idMap.set(node.id, nextId);
    return {
      ...node,
      id: nextId,
      position: {
        x: node.position.x + offset,
        y: node.position.y + offset,
      },
      selected: false,
      data: {
        ...node.data,
        isReachable: undefined,
        unresolvedOptions: undefined,
        isDefault: isEndNode(node) ? false : undefined,
      },
    };
  });

  const clonedEdges = edges
    .filter((edge) => idMap.has(edge.source) && idMap.has(edge.target))
    .map((edge) => ({
      ...edge,
      id: createId('edge'),
      source: idMap.get(edge.source) as string,
      target: idMap.get(edge.target) as string,
      selected: false,
    }));

  return { nodes: clonedNodes, edges: clonedEdges };
}

export function computeAutoLayout(
  nodes: AppNode[],
  edges: WorkflowEdge[],
  startNodeId: string | null,
): AppNode[] {
  if (nodes.length === 0) {
    return nodes;
  }

  const defaultEnd = getDefaultEndNode(nodes);
  const nodeIds = new Set(nodes.map((node) => node.id));
  const placed = new Set<string>();
  const layers: string[][] = [];

  if (startNodeId && nodeIds.has(startNodeId)) {
    layers.push([startNodeId]);
    placed.add(startNodeId);
  }

  if (layers.length === 0) {
    return nodes.map((node, index) => ({
      ...node,
      position: {
        x: (index % 3) * 320 + 80,
        y: Math.floor(index / 3) * 260 + 120,
      },
    }));
  }

  let layerIndex = 0;
  while (layerIndex < layers.length) {
    const currentLayer = layers[layerIndex];
    const nextLayer: string[] = [];

    currentLayer.forEach((nodeId) => {
      const node = getNodeById(nodes, nodeId);
      if (!isQuestionNode(node)) {
        return;
      }

      node.data.options.forEach((option) => {
        const target = edges.find(
          (edge) =>
            edge.source === nodeId &&
            edge.data?.kind === 'choice' &&
            edge.data.match === option,
        )?.target;
        if (
          target &&
          nodeIds.has(target) &&
          !placed.has(target)
        ) {
          placed.add(target);
          nextLayer.push(target);
        }
      });
    });

    if (nextLayer.length > 0) {
      layers.push(nextLayer);
    }
    layerIndex += 1;
  }

  const positions = new Map<string, { x: number; y: number }>();
  layers.forEach((layer, currentLayerIndex) => {
    layer.forEach((nodeId, rowIndex) => {
      positions.set(nodeId, {
        x: currentLayerIndex * 340 + 80,
        y: rowIndex * 440 + 120,
      });
    });
  });

  const maxX = Math.max(
    0,
    ...nodes.map((node) => positions.get(node.id)?.x ?? 0),
  );

  if (defaultEnd) {
    const startNode = getNodeById(nodes, startNodeId);
    const startPosition = startNode ? positions.get(startNode.id) : undefined;
    positions.set(defaultEnd.id, startPosition
      ? { x: startPosition.x, y: startPosition.y + 440 }
      : { x: maxX + 340, y: 120 });
  }

  const isolatedNodes = nodes.filter(
    (node) => !positions.has(node.id) && node.id !== defaultEnd?.id,
  );
  isolatedNodes.forEach((node, index) => {
    positions.set(node.id, {
      x: maxX + 340,
      y: index * 440 + 120,
    });
  });

  return nodes.map((node) => ({
    ...node,
    position: positions.get(node.id) ?? { x: 80, y: 120 },
  }));
}

export function inferStartNodeId(nodes: AppNode[], explicitStartId?: string | null) {
  if (explicitStartId && getNodeById(nodes, explicitStartId)?.type === 'question') {
    return explicitStartId;
  }
  return nodes.find((node) => node.type === 'question')?.id ?? null;
}

export function resolveNext(
  nodeId: string,
  answer: string | undefined,
  _nodes: AppNode[],
  edges: WorkflowEdge[],
) {
  const outgoing = edges.filter((edge) => edge.source === nodeId);
  const sequenceEdge = outgoing.find((edge) => edge.data?.kind === 'sequence');
  const choiceEdges = outgoing.filter((edge) => edge.data?.kind === 'choice');

  if (answer !== undefined && choiceEdges.length > 0) {
    const matched = choiceEdges.find((edge) => edge.data?.match === answer);
    if (matched) {
      return matched.target;
    }
  }

  return sequenceEdge?.target ?? null;
}

export function detectCycle(nodes: AppNode[], edges: WorkflowEdge[]) {
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const nodeIds = new Set(nodes.map((node) => node.id));

  const visit = (nodeId: string): boolean => {
    if (visiting.has(nodeId)) {
      return true;
    }
    if (visited.has(nodeId) || !nodeIds.has(nodeId)) {
      return false;
    }

    visiting.add(nodeId);
    for (const edge of edges.filter((item) => item.source === nodeId)) {
      if (visit(edge.target)) {
        return true;
      }
    }
    visiting.delete(nodeId);
    visited.add(nodeId);
    return false;
  };

  return nodes.some((node) => visit(node.id));
}

export function wouldCreateCycle(
  nodes: AppNode[],
  edges: WorkflowEdge[],
  source: string,
  target: string,
) {
  return detectCycle(nodes, [...edges, createSequenceEdge(source, target)]);
}

export function getReachableNodeIds(
  _nodes: AppNode[],
  edges: WorkflowEdge[],
  startNodeId: string | null,
) {
  const reachable = new Set<string>();
  if (!startNodeId) {
    return reachable;
  }

  const queue = [startNodeId];
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || reachable.has(current)) {
      continue;
    }
    reachable.add(current);
    edges
      .filter((edge) => edge.source === current)
      .forEach((edge) => {
        if (!reachable.has(edge.target)) {
          queue.push(edge.target);
        }
      });
  }

  return reachable;
}

export function validateFlow(
  nodes: AppNode[],
  edges: WorkflowEdge[],
  explicitStartId?: string | null,
): FlowValidation {
  const startNodeId = inferStartNodeId(nodes, explicitStartId);
  const hasEnd = nodes.some((node) => node.type === 'end');
  const hasStart = Boolean(startNodeId);
  const hasCycle = detectCycle(nodes, edges);
  const reachable = getReachableNodeIds(nodes, edges, startNodeId);
  const danglingNodes: string[] = [];
  const isolatedNodes = nodes
    .filter(
      (node) =>
        !reachable.has(node.id) &&
        !(isEndNode(node) && node.data.isDefault),
    )
    .map((node) => node.id);
  const unresolvedOptions: Array<{ nodeId: string; option: string }> = [];

  nodes.forEach((node) => {
    if (!isQuestionNode(node) || !reachable.has(node.id)) {
      return;
    }

    const outgoing = edges.filter((edge) => edge.source === node.id);
    if (outgoing.length === 0) {
      danglingNodes.push(node.id);
    }

    const options = node.data.options;
    if (options.length === 0) {
      unresolvedOptions.push({ nodeId: node.id, option: '' });
    }
    options.forEach((option) => {
      const matched = outgoing.some(
        (edge) => edge.data?.kind === 'choice' && edge.data.match === option,
      );
      if (!matched) {
        unresolvedOptions.push({ nodeId: node.id, option });
      }
    });
  });

  const issues: string[] = [];
  if (!hasStart) {
    issues.push('缺少询问节点，无法推断起点');
  }
  if (!hasEnd) {
    issues.push('缺少结束节点');
  }
  if (hasCycle) {
    issues.push('流程中存在循环连线');
  }
  if (danglingNodes.length > 0) {
    issues.push('存在没有下游连接的询问节点');
  }
  if (isolatedNodes.length > 0) {
    issues.push('存在与起点断开的孤立节点');
  }
  if (unresolvedOptions.length > 0) {
    issues.push('存在未连接下游的选项');
  }

  return {
    hasEnd,
    hasStart,
    hasCycle,
    danglingNodes,
    isolatedNodes,
    unresolvedOptions,
    issues,
    isComplete: issues.length === 0,
  };
}
