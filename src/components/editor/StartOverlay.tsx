import { FilePlus2, FolderOpen } from 'lucide-react';

type StartOverlayProps = {
  hasDraft: boolean;
  onNew: () => void;
  onLoadSample: () => void;
};

export function StartOverlay({
  hasDraft,
  onNew,
  onLoadSample,
}: StartOverlayProps) {
  return (
    <div className="wa-start-overlay">
      <div className="wa-start-panel">
        <div className="wa-start-panel__mark">W</div>
        <h1>WebAsk</h1>
        <p>画一个询问流程，再一键生成可交互的询问网页。</p>

        <div className="wa-start-actions">
          <button type="button" className="wa-start-action" onClick={onNew}>
            <FilePlus2 size={20} />
            <span>
              <strong>新建流程</strong>
              <small>从空白画布开始</small>
            </span>
          </button>
          <button type="button" className="wa-start-action" onClick={onLoadSample}>
            <FolderOpen size={20} />
            <span>
              <strong>加载上次示例</strong>
              <small>{hasDraft ? '恢复最近一次本地草稿' : '使用内置示例流程'}</small>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
