import { create } from 'zustand';
import {
  STORAGE_KEY,
  computeAutoLayout,
  createEndNode,
  createQuestionNode,
  getNodeById,
  isEndNode,
  isQuestionNode,
  type AppNode,
  type EndNodeData,
  type QuestionNodeData,
  type WorkflowEdge,
} from '../model/workflow';
import { sampleFlow, type FlowSnapshot } from '../samples/sampleFlow';

type FlowDocument = FlowSnapshot;

type FlowStore = FlowDocument & {
  past: FlowDocument[];
  future: FlowDocument[];
  setNodes: (nodes: AppNode[]) => void;
  setEdges: (edges: WorkflowEdge[]) => void;
  addNode: (node: AppNode) => void;
  pasteSubgraph: (nodes: AppNode[], edges: WorkflowEdge[]) => void;
  removeNodes: (nodeIds: string[]) => void;
  updateNodeData: (nodeId: string, patch: Partial<QuestionNodeData>) => void;
  updateNodeDataLive: (nodeId: string, patch: Partial<QuestionNodeData>) => void;
  updateEndNodeData: (nodeId: string, patch: Partial<EndNodeData>) => void;
  updateEndNodeDataLive: (nodeId: string, patch: Partial<EndNodeData>) => void;
  setStartNodeId: (nodeId: string) => void;
  applyAutoLayout: () => void;
  addEdge: (edge: WorkflowEdge) => boolean;
  removeEdges: (edgeIds: string[]) => void;
  replaceEdge: (oldEdgeId: string, nextEdge: WorkflowEdge) => void;
  clearFlow: () => void;
  loadDocument: (document: FlowDocument) => void;
  undo: () => void;
  redo: () => void;
  commit: () => void;
};

function snapshotOf(state: FlowStore): FlowDocument {
  return {
    nodes: state.nodes,
    edges: state.edges,
    startNodeId: state.startNodeId,
  };
}

export function readInitialDocument(): FlowDocument {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return sampleFlow;
    }
    const parsed = JSON.parse(raw) as FlowDocument;
    if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
      return sampleFlow;
    }
    return parsed;
  } catch {
    return sampleFlow;
  }
}

export function saveDraft(document: FlowDocument) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(document));
  } catch {
    // localStorage may be unavailable; the editor still works in memory.
  }
}

export function clearDraft() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}

function withCommit(
  set: (partial: Partial<FlowStore> | ((state: FlowStore) => Partial<FlowStore>)) => void,
  get: () => FlowStore,
  updater: (state: FlowStore) => Partial<FlowStore>,
) {
  const current = get();
  const snapshot = snapshotOf(current);
  set({
    past: [...current.past, snapshot],
    future: [],
    ...updater(current),
  });
}

function applyNodeDataPatch(
  state: FlowStore,
  nodeId: string,
  patch: Partial<QuestionNodeData>,
) {
  const previousNode = state.nodes.find((node) => node.id === nodeId);
  const previousOptions =
    isQuestionNode(previousNode)
      ? previousNode.data.options ?? []
      : [];
  const nextOptions = patch.options ?? previousOptions;

  let edges = state.edges;
  if (isQuestionNode(previousNode) && patch.options) {
      const optionSet = new Set(nextOptions);
      edges = edges
        .filter((edge) => {
          if (edge.source !== nodeId || edge.data?.kind !== 'choice') {
            return true;
          }
          return Boolean(edge.data.match && optionSet.has(edge.data.match));
        })
        .map((edge) => {
          if (
            edge.source !== nodeId ||
            edge.data?.kind !== 'choice' ||
            !edge.data.match
          ) {
            return edge;
          }
          const nextIndex = nextOptions.indexOf(edge.data.match);
          if (nextIndex === -1) {
            return edge;
          }
          const nextOption = nextOptions[nextIndex];
          return {
            ...edge,
            label: nextOption,
            sourceHandle: `option:${nextIndex}`,
            data: { ...edge.data, match: nextOption },
          };
        });
  }

  const nodes = state.nodes.map((node) => {
    if (node.id !== nodeId || node.type !== 'question') {
      return node;
    }
    return {
      ...node,
      data: {
        ...node.data,
        ...patch,
      },
    };
  });

  return { nodes, edges };
}

export const useFlowStore = create<FlowStore>((set, get) => {
  const initial = readInitialDocument();

  return {
    ...initial,
    past: [],
    future: [],

    setNodes: (nodes) => set({ nodes }),

    setEdges: (edges) => set({ edges }),

    addNode: (node) =>
      withCommit(set, get, (state) => ({
        nodes: [...state.nodes, node],
      })),

    pasteSubgraph: (nodes, edges) =>
      withCommit(set, get, (state) => ({
        nodes: [...state.nodes, ...nodes],
        edges: [...state.edges, ...edges],
      })),

    removeNodes: (nodeIds) =>
      withCommit(set, get, (state) => {
        const ids = new Set(nodeIds);
        const nextStart =
          state.startNodeId && ids.has(state.startNodeId)
            ? state.nodes.find(
                (node) => node.type === 'question' && !ids.has(node.id),
              )?.id ?? null
            : state.startNodeId;

        return {
          nodes: state.nodes.filter((node) => !ids.has(node.id)),
          edges: state.edges.filter(
            (edge) => !ids.has(edge.source) && !ids.has(edge.target),
          ),
          startNodeId: nextStart,
        };
      }),

    updateNodeData: (nodeId, patch) =>
      withCommit(set, get, (state) => applyNodeDataPatch(state, nodeId, patch)),

    updateNodeDataLive: (nodeId, patch) =>
      set((state) => applyNodeDataPatch(state, nodeId, patch)),

    updateEndNodeData: (nodeId, patch) =>
      withCommit(set, get, (state) => ({
        nodes: state.nodes.map((node) =>
          node.id === nodeId && node.type === 'end'
            ? { ...node, data: { ...node.data, ...patch } }
            : node,
        ),
      })),

    updateEndNodeDataLive: (nodeId, patch) =>
      set((state) => ({
        nodes: state.nodes.map((node) =>
          node.id === nodeId && node.type === 'end'
            ? { ...node, data: { ...node.data, ...patch } }
            : node,
        ),
      })),

    setStartNodeId: (nodeId) =>
      withCommit(set, get, (state) => {
        const startNode = getNodeById(state.nodes, nodeId);
        if (!isQuestionNode(startNode)) {
          return { startNodeId: state.startNodeId };
        }

        const hasDefaultEnd = state.nodes.some(
          (node) => isEndNode(node) && node.data.isDefault,
        );
        const defaultPosition = {
          x: startNode.position.x,
          y: startNode.position.y + 360,
        };
        const nodes = hasDefaultEnd
          ? state.nodes.map((node) =>
              isEndNode(node) && node.data.isDefault
                ? { ...node, position: defaultPosition }
                : node,
            )
          : [
              ...state.nodes,
              createEndNode(defaultPosition, {
                isDefault: true,
                enabled: true,
                summary: '感谢你的回答，以上就是本次询问的结果。',
              }),
            ];

        return {
          startNodeId: nodeId,
          nodes,
        };
      }),

    applyAutoLayout: () =>
      withCommit(set, get, (state) => ({
        nodes: computeAutoLayout(state.nodes, state.edges, state.startNodeId),
      })),

    addEdge: (edge) => {
      const state = get();
      const duplicate = state.edges.some(
        (item) =>
          item.source === edge.source &&
          item.target === edge.target &&
          item.data?.kind === edge.data?.kind &&
          item.data?.match === edge.data?.match,
      );
      if (duplicate) {
        return false;
      }

      withCommit(set, get, (current) => ({
        edges: [...current.edges, edge],
      }));
      return true;
    },

    removeEdges: (edgeIds) =>
      withCommit(set, get, (state) => {
        const ids = new Set(edgeIds);
        return {
          edges: state.edges.filter((edge) => !ids.has(edge.id)),
        };
      }),

    replaceEdge: (oldEdgeId, nextEdge) =>
      withCommit(set, get, (state) => ({
        edges: state.edges.map((edge) =>
          edge.id === oldEdgeId ? nextEdge : edge,
        ),
      })),

    clearFlow: () =>
      withCommit(set, get, () => ({
        nodes: [],
        edges: [],
        startNodeId: null,
      })),

    loadDocument: (document) =>
      set({
        nodes: document.nodes,
        edges: document.edges,
        startNodeId: document.startNodeId,
        past: [],
        future: [],
      }),

    undo: () => {
      const state = get();
      const previous = state.past.at(-1);
      if (!previous) {
        return;
      }
      set({
        nodes: previous.nodes,
        edges: previous.edges,
        startNodeId: previous.startNodeId,
        past: state.past.slice(0, -1),
        future: [snapshotOf(state), ...state.future],
      });
    },

    redo: () => {
      const state = get();
      const next = state.future[0];
      if (!next) {
        return;
      }
      set({
        nodes: next.nodes,
        edges: next.edges,
        startNodeId: next.startNodeId,
        past: [...state.past, snapshotOf(state)],
        future: state.future.slice(1),
      });
    },

    commit: () => {
      const state = get();
      set({
        past: [...state.past, snapshotOf(state)],
        future: [],
      });
    },
  };
});

export function createSampleNode(
  type: 'question' | 'end',
  position: { x: number; y: number },
  options: { isDefault?: boolean } = {},
) {
  return type === 'question'
    ? createQuestionNode(position)
    : createEndNode(position, options);
}
