import { describe, expect, it } from 'vitest';
import { createEndNode, createQuestionNode } from '../model/workflow';
import { generateStandaloneHtml } from './export';

describe('standalone export', () => {
  const question = createQuestionNode(
    { x: 0, y: 0 },
    { question: '今天想吃什么？', options: ['火锅', '烧烤'] },
  );
  const end = createEndNode(
    { x: 200, y: 0 },
    { summary: '感谢回答', isDefault: true },
  );

  it('includes Web3Forms when a key is provided', () => {
    const html = generateStandaloneHtml([question, end], [], question.id, {
      web3formsKey: 'test-key',
    });

    expect(html).toContain('https://api.web3forms.com/submit');
    expect(html).toContain('test-key');
    expect(html).toContain('结果已发送');
  });

  it('keeps copy and mail fallback when no key is provided', () => {
    const html = generateStandaloneHtml([question, end], [], question.id);

    expect(html).toContain('复制结果');
    expect(html).toContain('发送结果');
    expect(html).toContain('const WEB3FORMS_KEY = ""');
    expect(html).not.toContain('test-key');
  });
});
