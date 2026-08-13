import { CircleStop, MessageSquareText } from 'lucide-react';
import type { DragEvent } from 'react';

type PaletteItem = {
  type: 'question' | 'end';
  title: string;
  description: string;
  icon: typeof MessageSquareText;
};

const paletteItems: PaletteItem[] = [
  {
    type: 'question',
    title: '询问节点',
    description: '输入问题并配置答案类型',
    icon: MessageSquareText,
  },
  {
    type: 'end',
    title: '结束节点',
    description: '填写结果页总结语',
    icon: CircleStop,
  },
];

export function Toolbar() {
  const handleDragStart = (event: DragEvent<HTMLDivElement>, type: string) => {
    event.dataTransfer.setData('application/webask', type);
    event.dataTransfer.effectAllowed = 'move';

    const ghost = document.createElement('div');
    ghost.className = 'wa-toolbar-ghost';
    ghost.textContent = type === 'question' ? '询问节点' : '结束节点';
    document.body.appendChild(ghost);
    event.dataTransfer.setDragImage(ghost, 34, 24);
    window.setTimeout(() => ghost.remove(), 0);
  };

  return (
    <aside className="wa-toolbar" aria-label="组件工具栏">
      <div className="wa-toolbar__heading">组件</div>
      <div className="wa-toolbar__items">
        {paletteItems.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.type}
              className="wa-toolbar-item"
              draggable
              onDragStart={(event) => handleDragStart(event, item.type)}
              title={item.description}
            >
              <span className={`wa-toolbar-item__icon wa-toolbar-item__icon--${item.type}`}>
                <Icon size={20} />
              </span>
              <span className="wa-toolbar-item__copy">
                <strong>{item.title}</strong>
                <small>{item.description}</small>
              </span>
            </div>
          );
        })}
      </div>
      <div className="wa-toolbar__hint">
        拖到右侧画布创建实例
      </div>
    </aside>
  );
}
