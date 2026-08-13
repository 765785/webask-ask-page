import {
  createChoiceEdge,
  createEndNode,
  createQuestionNode,
  type AppNode,
  type WorkflowEdge,
} from '../model/workflow';

export type FlowSnapshot = {
  nodes: AppNode[];
  edges: WorkflowEdge[];
  startNodeId: string | null;
};

export const sampleFlow: FlowSnapshot = (() => {
  const meal = createQuestionNode(
    { x: 140, y: 180 },
    {
      question: '今天想吃什么？',
      options: ['火锅', '烧烤', '大排档'],
    },
  );
  const timing = createQuestionNode(
    { x: 540, y: 120 },
    {
      question: '想约几点？',
      options: ['18:00', '19:00', '20:00'],
    },
  );
  const nightMarket = createQuestionNode(
    { x: 540, y: 420 },
    {
      question: '大排档想选哪一种？',
      options: ['本地小炒', '海鲜排档', '烧烤排档'],
    },
  );
  const location = createQuestionNode(
    { x: 940, y: 210 },
    {
      question: '计划在哪里吃？',
      options: ['家', '公司楼下', '餐厅'],
    },
  );
  const end = createEndNode(
    { x: 140, y: 520 },
    {
      summary: '看来你已经安排好这次聚餐了，祝你们吃得开心。',
      isDefault: true,
      enabled: true,
    },
  );

  return {
    nodes: [meal, timing, nightMarket, location, end],
    edges: [
      createChoiceEdge(meal.id, timing.id, '火锅', 0),
      createChoiceEdge(meal.id, timing.id, '烧烤', 1),
      createChoiceEdge(meal.id, nightMarket.id, '大排档', 2),
      createChoiceEdge(timing.id, location.id, '18:00', 0),
      createChoiceEdge(timing.id, location.id, '19:00', 1),
      createChoiceEdge(timing.id, location.id, '20:00', 2),
      createChoiceEdge(nightMarket.id, location.id, '本地小炒', 0),
      createChoiceEdge(nightMarket.id, location.id, '海鲜排档', 1),
      createChoiceEdge(nightMarket.id, location.id, '烧烤排档', 2),
    ],
    startNodeId: meal.id,
  };
})();
