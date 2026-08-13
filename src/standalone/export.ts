import type { AppNode, WorkflowEdge } from '../model/workflow';

export function generateStandaloneHtml(
  nodes: AppNode[],
  edges: WorkflowEdge[],
  startNodeId: string | null,
  options: { web3formsKey?: string } = {},
) {
  const web3formsKey = options.web3formsKey?.trim() ?? '';
  const payload = JSON.stringify({ nodes, edges, startNodeId }).replace(
    /</g,
    '\\u003c',
  );

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WebAsk 询问网页</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 24px;
      background: #f4f6f8;
      color: #172033;
      font-family: "Segoe UI", "Microsoft YaHei", system-ui, sans-serif;
    }
    .card {
      width: min(720px, 100%);
      padding: 34px;
      border: 1px solid #d8dee6;
      border-radius: 14px;
      background: #fff;
      box-shadow: 0 20px 55px rgba(15, 23, 42, 0.10);
    }
    h1 { margin: 0 0 22px; font-size: 26px; line-height: 1.4; }
    .step { margin-bottom: 10px; color: #2563eb; font-size: 12px; font-weight: 750; }
    .breadcrumb {
      display: flex; flex-wrap: wrap; gap: 6px;
      margin-bottom: 18px; color: #8a97a8; font-size: 11px;
    }
    .progress { height: 6px; margin-bottom: 18px; background: #e5eaf0; border-radius: 999px; overflow: hidden; }
    .progress span { display: block; height: 100%; background: #2563eb; }
    .choices { display: grid; gap: 10px; margin-bottom: 20px; }
    button {
      width: 100%; min-height: 48px; border: 1px solid #d8dee6; border-radius: 9px;
      background: #fff; color: #172033; font: inherit; text-align: left; cursor: pointer;
    }
    button:hover { border-color: #2563eb; background: #eaf1ff; }
    .back {
      width: auto; min-height: 36px; padding: 0 12px; color: #5d6b80;
    }
    .back:disabled { opacity: 0.42; cursor: not-allowed; }
    .row { display: grid; gap: 6px; padding: 12px; background: #f8fafc; border-radius: 9px; }
    .row small { color: #5d6b80; }
    .row strong { font-size: 15px; }
    .summary {
      padding: 14px; margin: 20px 0; border-left: 3px solid #0f766e;
      background: #e7f5f3; border-radius: 6px;
    }
    .actions {
      display: grid; gap: 9px; margin-top: 20px;
    }
    .actions button {
      text-align: center;
    }
    .submit-status {
      min-height: 22px; margin: 18px 0 0; color: #0f766e;
      font-size: 13px; font-weight: 650; text-align: center;
    }
  </style>
</head>
<body>
  <main class="card" id="app"></main>
  <script>
    const WEB3FORMS_KEY = ${JSON.stringify(web3formsKey)};
    const flow = ${payload};
    const nodes = flow.nodes;
    const edges = flow.edges;
    const startNodeId = flow.startNodeId;

    const getNode = (id) => nodes.find((node) => node.id === id);
    const resolveNext = (nodeId, answer) => {
      const outgoing = edges.filter((edge) => edge.source === nodeId);
      const choice = outgoing.find((edge) => edge.data?.kind === 'choice' && edge.data.match === answer);
      if (choice) return choice.target;
      const sequence = outgoing.find((edge) => edge.data?.kind === 'sequence');
      return sequence?.target ?? null;
    };
    const getDefaultEnd = () =>
      nodes.find((node) => node.type === 'end' && node.data.isDefault && node.data.enabled !== false) ??
      nodes.find((node) => node.type === 'end');

    let currentId = startNodeId;
    let history = [];
    let answers = {};
    let finished = false;
    let summary = '';
    let submitted = false;
    const app = document.getElementById('app');

    function render() {
      if (finished) {
        const rows = history.map((item, index) =>
          '<div class="row"><small>' + (index + 1) + '. ' + item.question + '</small><strong>' + item.answer + '</strong></div>'
        ).join('');
        app.innerHTML = '<div class="breadcrumb">' + history.map((item) => item.question).join(' → ') + '</div>' +
          '<div class="step">询问完成</div><h1>你的回答</h1>' + rows +
          '<div class="summary"><strong>总结</strong><p>' + summary + '</p></div>' +
          (WEB3FORMS_KEY ? '<div class="submit-status" id="submit-status"></div>' : '') +
          '<div class="actions">' +
          '<button onclick="copyResult()">复制结果</button>' +
          '<button onclick="sendResult()">发送结果</button>' +
          '<button onclick="restart()">重新开始</button>' +
          '</div>';
        if (WEB3FORMS_KEY) {
          submitResult();
        }
        return;
      }

      const current = getNode(currentId);
      if (!current) {
        app.innerHTML = '<h1>暂无可预览流程</h1><p>请返回编辑器添加起点。</p>';
        return;
      }

      if (current.type === 'end') {
        summary = current.data.summary;
        finished = true;
        render();
        return;
      }

      const previousAnswer = answers[current.id];
      const total = history.length + 1;
      const progress = Math.round((history.length / Math.max(1, total)) * 100);
      const breadcrumb = history.map((item) => item.question).concat(current.data.question).join(' → ');
      const options = current.data.options.map((option) =>
        '<button class="choice" data-value="' + option + '">' + option + '</button>'
      ).join('');

      app.innerHTML = '<div class="breadcrumb">' + breadcrumb + '</div>' +
        '<div class="progress"><span style="width:' + progress + '%"></span></div>' +
        '<div class="step">第 ' + (history.length + 1) + ' 个问题</div>' +
        '<h1>' + current.data.question + '</h1>' +
        '<div class="choices">' + options + '</div>' +
        '<button class="back" ' + (history.length === 0 ? 'disabled' : '') + ' onclick="goBack()">上一题</button>';

      document.querySelectorAll('.choice').forEach((button) => {
        if (button.dataset.value === previousAnswer) {
          button.style.borderColor = '#2563eb';
          button.style.background = '#eaf1ff';
        }
        button.addEventListener('click', () => advance(button.dataset.value));
      });
    }

    function advance(answer) {
      const current = getNode(currentId);
      if (!current) return;
      answers[current.id] = answer;
      const nextHistory = history.concat({ nodeId: current.id, question: current.data.question, answer });
      const nextId = resolveNext(current.id, answer);
      const next = getNode(nextId);
      history = nextHistory;
      if (next && next.type === 'end') {
        summary = next.data.summary;
        currentId = null;
        finished = true;
      } else if (nextId) {
        currentId = nextId;
      } else {
        const defaultEnd = getDefaultEnd();
        summary = defaultEnd ? defaultEnd.data.summary : '询问结束';
        currentId = null;
        finished = true;
      }
      render();
    }

    function goBack() {
      const previous = history.at(-1);
      if (!previous) return;
      history = history.slice(0, -1);
      currentId = previous.nodeId;
      finished = false;
      summary = '';
      render();
    }

    function restart() {
      currentId = startNodeId;
      history = [];
      answers = {};
      finished = false;
      summary = '';
      render();
    }

    function getResultText() {
      const lines = history.map((item, index) =>
        (index + 1) + '. ' + item.question + '\\n' + item.answer
      );
      return 'WebAsk 询问结果\\n\\n' + lines.join('\\n\\n') + '\\n\\n总结：' + summary;
    }

    function copyResult() {
      const text = getResultText();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text)
          .then(() => alert('结果已复制，可以粘贴发送给对方。'))
          .catch(() => alert('复制失败，请长按页面手动复制。'));
        return;
      }
      alert(text);
    }

    function sendResult() {
      const subject = encodeURIComponent('WebAsk 询问结果');
      const body = encodeURIComponent(getResultText());
      window.location.href = 'mailto:?subject=' + subject + '&body=' + body;
    }

    function submitResult() {
      if (submitted || !WEB3FORMS_KEY) return;
      submitted = true;
      const status = document.getElementById('submit-status');
      if (status) status.textContent = '正在发送结果...';

      const form = new FormData();
      form.append('access_key', WEB3FORMS_KEY);
      form.append('subject', 'WebAsk 询问结果');
      form.append('message', getResultText());

      fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        body: form,
      })
        .then((response) => response.json())
        .then((data) => {
          if (status) {
            status.textContent = data.success ? '结果已发送' : '自动发送失败，请使用下方按钮。';
          }
        })
        .catch(() => {
          if (status) status.textContent = '自动发送失败，请使用下方按钮。';
        });
    }

    window.advance = advance;
    window.goBack = goBack;
    window.restart = restart;
    window.copyResult = copyResult;
    window.sendResult = sendResult;
    window.submitResult = submitResult;
    render();
  </script>
</body>
</html>`;
}
