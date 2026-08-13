import { ReactFlowProvider } from '@xyflow/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  STORAGE_KEY,
  validateFlow,
} from '../../model/workflow';
import {
  clearDraft,
  readInitialDocument,
  saveDraft,
  useFlowStore,
} from '../../store/flowStore';
import { FlowCanvas } from './FlowCanvas';
import { StartOverlay } from './StartOverlay';
import { StatusBar } from './StatusBar';
import { Toolbar } from './Toolbar';
import { TopBar } from './TopBar';
import { PreviewPanel } from '../preview/PreviewPanel';

function WorkbenchInner() {
  const nodes = useFlowStore((state) => state.nodes);
  const edges = useFlowStore((state) => state.edges);
  const startNodeId = useFlowStore((state) => state.startNodeId);
  const clearFlow = useFlowStore((state) => state.clearFlow);
  const loadDocument = useFlowStore((state) => state.loadDocument);
  const [showStart, setShowStart] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState('自动保存已开启');
  const [hasDraft] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      return false;
    }
  });

  const validation = useMemo(
    () => validateFlow(nodes, edges, startNodeId),
    [nodes, edges, startNodeId],
  );

  const handleSave = useCallback(() => {
    saveDraft({ nodes, edges, startNodeId });
    setSaveStatus(
      `已保存 ${new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })}`,
    );
  }, [nodes, edges, startNodeId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      handleSave();
    }, 500);
    return () => window.clearTimeout(timer);
  }, [handleSave]);

  const handleNew = () => {
    clearDraft();
    clearFlow();
    setPreviewOpen(false);
    setShowStart(false);
  };

  const handleLoadSample = () => {
    loadDocument(readInitialDocument());
    setPreviewOpen(false);
    setShowStart(false);
  };

  return (
    <div className="wa-workbench">
      <TopBar
        validation={validation}
        previewOpen={previewOpen}
        onGenerate={() => setPreviewOpen((open) => !open)}
        onNew={() => setShowStart(true)}
        onLoadSample={handleLoadSample}
        onSave={handleSave}
        saveStatus={saveStatus}
      />
      <div className="wa-workbench__body">
        <Toolbar />
        <FlowCanvas />
        {previewOpen && (
          <PreviewPanel
            nodes={nodes}
            edges={edges}
            startNodeId={startNodeId}
            validation={validation}
            onClose={() => setPreviewOpen(false)}
          />
        )}
      </div>
      <StatusBar />

      {showStart && (
        <StartOverlay
          hasDraft={hasDraft}
          onNew={handleNew}
          onLoadSample={handleLoadSample}
        />
      )}
    </div>
  );
}

export function Workbench() {
  return (
    <ReactFlowProvider>
      <WorkbenchInner />
    </ReactFlowProvider>
  );
}
