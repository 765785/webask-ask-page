import { ArrowLeft, RotateCcw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { generateStandaloneHtml } from '../../standalone/export';
import {
  getMaxRemainingDepth,
  getDefaultEndNode,
  getNodeById,
  isEndNode,
  isQuestionNode,
  resolveNext,
  type AppNode,
  type FlowValidation,
  type WorkflowEdge,
} from '../../model/workflow';

type AnswerRecord = {
  nodeId: string;
  question: string;
  answer: string;
};

type PreviewPanelProps = {
  nodes: AppNode[];
  edges: WorkflowEdge[];
  startNodeId: string | null;
  validation: FlowValidation;
  onClose: () => void;
};

export function PreviewPanel({
  nodes,
  edges,
  startNodeId,
  validation,
  onClose,
}: PreviewPanelProps) {
  const [currentNodeId, setCurrentNodeId] = useState<string | null>(startNodeId);
  const [history, setHistory] = useState<AnswerRecord[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState('');
  const [finished, setFinished] = useState(false);
  const [exportUrl, setExportUrl] = useState<string | null>(null);
  const [web3formsKey, setWeb3formsKey] = useState(() => {
    try {
      return window.localStorage.getItem('webask:web3forms-key') ?? '';
    } catch {
      return '';
    }
  });

  const currentNode = currentNodeId
    ? getNodeById(nodes, currentNodeId)
    : undefined;
  const currentQuestion = isQuestionNode(currentNode) ? currentNode : undefined;
  const previousAnswer = currentNodeId ? answers[currentNodeId] : undefined;
  const remainingDepth = currentQuestion
    ? getMaxRemainingDepth(currentQuestion.id, nodes, edges)
    : 0;
  const totalSteps = history.length + remainingDepth;
  const progress = finished ? 100 : Math.round((history.length / Math.max(1, totalSteps)) * 100);
  const breadcrumbQuestions = finished
    ? history.map((item) => item.question)
    : [
        ...history.map((item) => item.question),
        currentQuestion?.data.question ?? '',
      ].filter(Boolean);

  const restart = () => {
    setCurrentNodeId(startNodeId);
    setHistory([]);
    setAnswers({});
    setSummary('');
    setFinished(false);
  };

  useEffect(() => {
    if (!finished && !currentQuestion && startNodeId) {
      restart();
    }
  }, [currentQuestion, finished, nodes, edges, startNodeId]);

  const recordAndAdvance = (answer: string) => {
    if (!currentQuestion) {
      return;
    }

    setAnswers((current) => ({ ...current, [currentQuestion.id]: answer }));
    const nextHistory = [
      ...history,
      {
        nodeId: currentQuestion.id,
        question: currentQuestion.data.question,
        answer,
      },
    ];
    const nextId = resolveNext(currentQuestion.id, answer, nodes, edges);
    const nextNode = getNodeById(nodes, nextId);

    if (isEndNode(nextNode)) {
      setHistory(nextHistory);
      setSummary(nextNode.data.summary);
      setCurrentNodeId(null);
      setFinished(true);
      return;
    }

    setHistory(nextHistory);
    if (nextId) {
      setCurrentNodeId(nextId);
    } else {
      const defaultEnd = getDefaultEndNode(nodes);
      const defaultEndNode = defaultEnd ?? undefined;
      setCurrentNodeId(null);
      setSummary(
        isEndNode(defaultEndNode)
          ? defaultEndNode.data.summary
          : '询问结束',
      );
      setFinished(true);
    }
  };

  const goBack = () => {
    const previous = history.at(-1);
    if (!previous) {
      return;
    }
    setHistory(history.slice(0, -1));
    setCurrentNodeId(previous.nodeId);
    setSummary('');
    setFinished(false);
  };

  const createExport = () => {
    const html = generateStandaloneHtml(nodes, edges, startNodeId, {
      web3formsKey,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    setExportUrl(url);
  };

  const downloadExport = () => {
    if (!exportUrl) {
      return;
    }
    const link = document.createElement('a');
    link.href = exportUrl;
    link.download = 'webask-ask-page.html';
    link.click();
  };

  const handleKeyChange = (value: string) => {
    setWeb3formsKey(value);
    try {
      if (value.trim()) {
        window.localStorage.setItem('webask:web3forms-key', value.trim());
      } else {
        window.localStorage.removeItem('webask:web3forms-key');
      }
    } catch {
      // Ignore storage failures.
    }
  };

  return (
    <aside className="wa-preview-panel">
      <header className="wa-preview-panel__header">
        <div>
          <strong>网页预览</strong>
          <small>当前流程实时预览</small>
        </div>
        <button
          type="button"
          className="wa-icon-button"
          title="关闭预览"
          aria-label="关闭预览"
          onClick={onClose}
        >
          <X size={16} />
        </button>
      </header>

      <div className="wa-preview-panel__export">
        <label className="wa-export-key">
          <span>Web3Forms Access Key</span>
          <input
            value={web3formsKey}
            placeholder="可选，用于自动接收结果"
            onChange={(event) => handleKeyChange(event.target.value)}
          />
          <small>
            未填写时，结果页只提供复制和邮件按钮。
          </small>
        </label>
        <button type="button" className="wa-secondary-button" onClick={createExport}>
          生成真实网页
        </button>
        {exportUrl && (
          <div className="wa-export-links">
            <a href={exportUrl} target="_blank" rel="noreferrer">
              在新标签打开
            </a>
            <button type="button" className="wa-text-button" onClick={downloadExport}>
              下载 HTML
            </button>
          </div>
        )}
      </div>

      {!validation.isComplete && (
        <div className="wa-preview-panel__warning">
          {validation.issues.join('；')}
        </div>
      )}

      <main className="wa-preview-panel__main">
        {!startNodeId || (!finished && !currentQuestion) ? (
          <div className="wa-preview-panel__empty">
            <h2>暂无可预览流程</h2>
            <p>请在画布中添加一个询问节点并设为起点。</p>
          </div>
        ) : finished ? (
          <section className="wa-panel-result">
            <div className="wa-breadcrumb">
              {breadcrumbQuestions.map((question, index, list) => (
                <span className="wa-breadcrumb__segment" key={`${question}-${index}`}>
                  <span className="wa-breadcrumb__item">{question}</span>
                  {index < list.length - 1 && (
                    <span className="wa-breadcrumb__separator">→</span>
                  )}
                </span>
              ))}
            </div>
            <div className="wa-panel-result__eyebrow">询问完成</div>
            <h2>你的回答</h2>
            <div className="wa-panel-result__list">
              {history.map((item, index) => (
                <div className="wa-panel-result__row" key={`${item.nodeId}-${index}`}>
                  <span>{index + 1}. {item.question}</span>
                  <strong>{item.answer}</strong>
                </div>
              ))}
            </div>
            <div className="wa-panel-result__summary">
              <strong>总结</strong>
              <p>{summary}</p>
            </div>
            <div className="wa-panel-result__actions">
              <button type="button" className="wa-secondary-button" onClick={restart}>
                <RotateCcw size={15} />
                重新开始
              </button>
              <button type="button" className="wa-primary-button" onClick={onClose}>
                返回编辑
              </button>
            </div>
          </section>
        ) : (
          <section className="wa-panel-question">
            <div className="wa-breadcrumb">
              {breadcrumbQuestions.map((question, index, list) => (
                <span className="wa-breadcrumb__segment" key={`${question}-${index}`}>
                  <span
                    className={`wa-breadcrumb__item ${
                      index === list.length - 1 ? 'is-current' : ''
                    }`}
                  >
                    {question}
                  </span>
                  {index < list.length - 1 && (
                    <span className="wa-breadcrumb__separator">→</span>
                  )}
                </span>
              ))}
            </div>
            <div className="wa-preview-progress">
              <div className="wa-preview-progress__fill" style={{ width: `${progress}%` }} />
            </div>
            <div className="wa-panel-question__step">
              第 {history.length + 1} 个问题
            </div>
            <h2>{currentQuestion!.data.question}</h2>
            <div className="wa-choice-grid">
              {currentQuestion!.data.options.map((option) => (
                <button
                  type="button"
                  className={`wa-choice-button ${previousAnswer === option ? 'is-selected' : ''}`}
                  key={option}
                  onClick={() => recordAndAdvance(option)}
                >
                  {option}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="wa-panel-back-button"
              disabled={history.length === 0}
              onClick={goBack}
            >
              <ArrowLeft size={15} />
              上一题
            </button>
          </section>
        )}
      </main>
    </aside>
  );
}
