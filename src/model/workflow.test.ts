import { describe, expect, it } from 'vitest';
import {
  createChoiceEdge,
  createEndNode,
  createQuestionNode,
  createSequenceEdge,
  cloneSubgraph,
  computeAutoLayout,
  detectCycle,
  getMaxRemainingDepth,
  getUnresolvedOptions,
  inferStartNodeId,
  resolveNext,
  validateFlow,
} from './workflow';

describe('workflow model', () => {
  it('infers the first question node as the start node', () => {
    const second = createQuestionNode({ x: 200, y: 0 });
    const first = createQuestionNode({ x: 0, y: 0 });
    const end = createEndNode({ x: 300, y: 0 });

    expect(inferStartNodeId([first, second, end])).toBe(first.id);
  });

  it('detects cycles', () => {
    const a = createQuestionNode({ x: 0, y: 0 });
    const b = createQuestionNode({ x: 200, y: 0 });
    const edges = [
      createSequenceEdge(a.id, b.id),
      createSequenceEdge(b.id, a.id),
    ];

    expect(detectCycle([a, b], edges)).toBe(true);
  });

  it('resolves choice branches before a generic sequence edge', () => {
    const a = createQuestionNode(
      { x: 0, y: 0 },
      { question: '吃什么？', options: ['火锅', '烧烤'] },
    );
    const hotpot = createQuestionNode({ x: 200, y: 0 });
    const fallback = createQuestionNode({ x: 200, y: 120 });
    const edges = [
      createChoiceEdge(a.id, hotpot.id, '火锅', 0),
      createSequenceEdge(a.id, fallback.id),
    ];

    expect(resolveNext(a.id, '火锅', [a, hotpot, fallback], edges)).toBe(hotpot.id);
    expect(resolveNext(a.id, '烧烤', [a, hotpot, fallback], edges)).toBe(fallback.id);
  });

  it('returns null when an option has no outgoing branch', () => {
    const a = createQuestionNode(
      { x: 0, y: 0 },
      { question: '吃什么？', options: ['火锅', '烧烤'] },
    );
    const end = createEndNode({ x: 200, y: 0 });
    const edges = [createChoiceEdge(a.id, end.id, '火锅', 0)];

    expect(resolveNext(a.id, '烧烤', [a, end], edges)).toBeNull();
  });

  it('reports unresolved option branches while remaining previewable', () => {
    const question = createQuestionNode(
      { x: 0, y: 0 },
      { question: '吃什么？', options: ['火锅', '烧烤'] },
    );
    const end = createEndNode({ x: 300, y: 0 });
    const edges = [createChoiceEdge(question.id, end.id, '火锅', 0)];

    const validation = validateFlow([question, end], edges, question.id);

    expect(validation.hasEnd).toBe(true);
    expect(validation.isComplete).toBe(false);
    expect(validation.unresolvedOptions).toEqual([
      { nodeId: question.id, option: '烧烤' },
    ]);
  });

  it('clones selected nodes and only their internal edges', () => {
    const a = createQuestionNode({ x: 0, y: 0 });
    const b = createQuestionNode({ x: 200, y: 0 });
    const outside = createQuestionNode({ x: 400, y: 0 });
    const edges = [
      createSequenceEdge(a.id, b.id),
      createSequenceEdge(b.id, outside.id),
    ];

    const clone = cloneSubgraph([a, b, outside], edges, [a.id, b.id], 32);

    expect(clone.nodes).toHaveLength(2);
    expect(clone.edges).toHaveLength(1);
    expect(clone.nodes[0].id).not.toBe(a.id);
    expect(clone.nodes[1].position.x).toBe(b.position.x + 32);
    expect(clone.edges[0].source).not.toBe(a.id);
  });

  it('returns unresolved options for a question node', () => {
    const a = createQuestionNode(
      { x: 0, y: 0 },
      { options: ['火锅', '烧烤'] },
    );
    const b = createQuestionNode({ x: 200, y: 0 });
    const edges = [createChoiceEdge(a.id, b.id, '火锅', 0)];

    expect(getUnresolvedOptions(a.id, [a, b], edges)).toEqual(['烧烤']);
  });

  it('computes the maximum remaining question depth', () => {
    const a = createQuestionNode({ x: 0, y: 0 });
    const b = createQuestionNode({ x: 200, y: 0 });
    const end = createEndNode({ x: 400, y: 0 });
    const edges = [
      createSequenceEdge(a.id, b.id),
      createSequenceEdge(b.id, end.id),
    ];

    expect(getMaxRemainingDepth(a.id, [a, b, end], edges)).toBe(2);
  });

  it('identifies isolated nodes that are not reachable from the start', () => {
    const a = createQuestionNode({ x: 0, y: 0 });
    const b = createQuestionNode({ x: 200, y: 0 });
    const isolated = createQuestionNode({ x: 400, y: 0 });
    const edges = [createSequenceEdge(a.id, b.id)];

    const validation = validateFlow([a, b, isolated], edges, a.id);

    expect(validation.isolatedNodes).toEqual([isolated.id]);
  });

  it('lays nodes out from left to right by flow depth', () => {
    const a = createQuestionNode({ x: 0, y: 0 });
    const b = createQuestionNode({ x: 100, y: 100 });
    const end = createEndNode({ x: 200, y: 200 });
    const edges = [
      createChoiceEdge(a.id, b.id, '是', 0),
      createChoiceEdge(b.id, end.id, '是', 0),
    ];

    const laidOut = computeAutoLayout([a, b, end], edges, a.id);
    const positions = Object.fromEntries(
      laidOut.map((node) => [node.id, node.position]),
    );

    expect(positions[a.id].x).toBeLessThan(positions[b.id].x);
    expect(positions[b.id].x).toBeLessThan(positions[end.id].x);
  });
});
