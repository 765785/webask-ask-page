import { useFlowStore } from '../../store/flowStore';

export function StatusBar() {
  const nodes = useFlowStore((state) => state.nodes);
  const edges = useFlowStore((state) => state.edges);
  const questionCount = nodes.filter((node) => node.type === 'question').length;
  const endCount = nodes.filter((node) => node.type === 'end').length;

  return (
    <footer className="wa-statusbar">
      <span>{questionCount} 个询问节点</span>
      <span>{endCount} 个结束节点</span>
      <span>{edges.length} 条连线</span>
      <span className="wa-statusbar__spacer" />
      <span>纯前端原型，回答不保存</span>
    </footer>
  );
}
